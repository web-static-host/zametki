import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MoreVertical, Plus, Share2, Trash2, Eraser, Camera as CameraIcon, Image as ImageIcon, MessageSquare, X, Link as LinkIcon, CircleDollarSign } from 'lucide-react';
import { Share } from '@capacitor/share';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { useListsStore } from '@/stores/listsStore';
import { haptic } from '@/lib/haptics';
import { formatPrice, parsePrice } from '@/lib/format';
import { parseItemInput } from '@/lib/parse-item-input';
import { ListIconView } from '@/lib/list-icon-view';
import { useListBackgroundStyle } from '@/lib/use-list-background';
import { ItemRow } from '@/components/items/ItemRow';
import { ItemEditSheet } from '@/components/items/ItemEditSheet';
import { MoveItemSheet } from '@/components/items/MoveItemSheet';
import { ListSettingsSheet } from './ListSettingsSheet';
import { ImageViewer } from './ImageViewer';
import { Sheet } from '@/components/ui/Sheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { PaperPlane } from '@/components/ui/PaperPlane';
import { AdSlot } from '@/components/ads/AdSlot';
import { saveBase64AsFile } from '@/lib/media-storage';
import { uid } from '@/lib/uid';
import type { List, ListItem } from '@/types';

interface Props {
  listId: string;
  onClose: () => void;
}

export function ListDetailView({ listId, onClose }: Props) {
  const list = useListsStore((s) => s.lists.find((l) => l.id === listId));
  const allItems = useListsStore((s) => s.items.filter((i) => i.listId === listId));
  const addItem = useListsStore((s) => s.addItem);
  const updateItem = useListsStore((s) => s.updateItem);
  const clearPurchased = useListsStore((s) => s.clearPurchased);
  const clearAll = useListsStore((s) => s.clearAll);
  const clearTrash = useListsStore((s) => s.clearTrash);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState('');
  const [newItemComment, setNewItemComment] = useState('');
  const [newItemLink, setNewItemLink] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [commentOpen, setCommentOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ListItem | null>(null);
  const [movingItem, setMovingItem] = useState<ListItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [confirmClearTrash, setConfirmClearTrash] = useState(false);

  const [attachedImage, setAttachedImage] = useState<{base64: string, ext: string, mime: string} | null>(null);
  const [attachAnchor, setAttachAnchor] = useState<{x:number, y:number} | null>(null);
  const [imageViewerSrc, setImageViewerSrc] = useState<string | null>(null);

  // Ref на input нового пункта — нужен чтобы вернуть фокус после добавления,
  // иначе на Android клавиатура закрывается.
  const nameInputRef = useRef<HTMLTextAreaElement>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const priceInputRef = useRef<HTMLInputElement>(null);

  const { active, purchased, trashed } = useMemo(() => {
    const sorted = [...allItems].sort((a, b) => a.sortOrder - b.sortOrder);
    const notTrashed = sorted.filter((i) => !i.isTrashed);
    const trashedItems = sorted.filter((i) => i.isTrashed);

    // Для списков с корзиной (Сборы): зачёркнутые НЕ уходят в отдельную зону,
    // а остаются в общем потоке и сортируются в конец. Отдельная зона — только корзина.
    if (list?.config.showDeleteButtons) {
      const unchecked = notTrashed.filter((i) => !i.isBought);
      const checked = notTrashed.filter((i) => i.isBought);
      return {
        active: [...unchecked, ...checked],   // зачёркнутые в конце того же списка
        purchased: [] as ListItem[],          // отдельной зоны «Куплено» нет
        trashed: trashedItems,
      };
    }

    return {
      active: notTrashed.filter((i) => !i.isBought),
      purchased: notTrashed.filter((i) => i.isBought),
      trashed: trashedItems,
    };
  }, [allItems, list?.config.showDeleteButtons]);

  const backgroundStyle = useListBackgroundStyle(list);

  if (!list) {
    return (
      <div className="flex-1 flex items-center justify-center text-faint">
        Список не найден
      </div>
    );
  }

  const cfg = list.preset === 'travel'
    ? { ...list.config, showPrice: false, showTotalSum: false, showLink: false }
    : list.config;
  const hasAttachmentActions = cfg.showPhoto || cfg.showComment || cfg.showLink || cfg.showPrice;
  const totalSum = active.reduce((sum, i) => sum + (i.price ?? 0), 0);
  const useParsedInput = cfg.parseQuantityFromInput && cfg.showQuantity;

  const submitNewItem = async () => {
    let photoPath: string | undefined;
    if (attachedImage) {
      const imgId = uid();
      photoPath = await saveBase64AsFile(listId, imgId, attachedImage.base64, attachedImage.ext);
    }

    if (useParsedInput) {
      const parsed = parseItemInput(newItemName);
      if (!parsed.name) return;
      haptic.light();
      const item = await addItem(listId, parsed.name);
      
      const patch: Partial<ListItem> = {};
      if (parsed.quantity) patch.quantity = parsed.quantity;
      if (cfg.showComment && newItemComment.trim()) patch.comment = newItemComment.trim();
      if (cfg.showLink && newItemLink.trim()) patch.link = newItemLink.trim();
      if (cfg.showPrice && newItemPrice.trim()) patch.price = parsePrice(newItemPrice);
      if (photoPath) patch.photoPath = photoPath;
      if (Object.keys(patch).length > 0) {
        await updateItem(item.id, patch);
      }
      setNewItemName('');
    } else {
      const trimmed = newItemName.trim();
      if (!trimmed) return;
      haptic.light();
      const item = await addItem(listId, trimmed);
      
      const patch: Partial<ListItem> = {};
      if (cfg.showQuantity && newItemQuantity.trim()) patch.quantity = newItemQuantity.trim();
      if (cfg.showComment && newItemComment.trim()) patch.comment = newItemComment.trim();
      if (cfg.showLink && newItemLink.trim()) patch.link = newItemLink.trim();
      if (cfg.showPrice && newItemPrice.trim()) patch.price = parsePrice(newItemPrice);
      if (photoPath) patch.photoPath = photoPath;
      if (Object.keys(patch).length > 0) {
        await updateItem(item.id, patch);
      }
      setNewItemName('');
      setNewItemQuantity('');
    }
    setAttachedImage(null);
    setNewItemComment('');
    setNewItemLink('');
    setNewItemPrice('');
    setCommentOpen(false);
    setLinkOpen(false);
    setPriceOpen(false);
    if (nameInputRef.current) {
      nameInputRef.current.style.height = 'auto';
    }
    // Возвращаем фокус на input — клавиатура остаётся открытой,
    // можно сразу набирать следующий пункт.
    nameInputRef.current?.focus();
  };

  const shareList = async () => {
    haptic.light();
    const lines = [`📋 ${list.name}`, ''];
    for (const i of active) {
      const parts = [`☐ ${i.name}`];
      if (cfg.showQuantity && i.quantity) parts.push(`(${i.quantity})`);
      if (cfg.showPrice && i.price !== undefined) parts.push(`— ${formatPrice(i.price)}`);
      lines.push(parts.join(' '));
    }
    if (purchased.length > 0) {
      lines.push('');
      for (const i of purchased) lines.push(`☑ ${i.name}`);
    }
    if (cfg.showTotalSum && totalSum > 0) {
      lines.push('');
      lines.push(`Итого: ${formatPrice(totalSum)}`);
    }
    try {
      await Share.share({
        title: list.name,
        text: lines.join('\n'),
        dialogTitle: 'Поделиться списком',
      });
    } catch { /* отменили */ }
    setMenuOpen(false);
  };

  const inputPreview = useParsedInput ? parseItemInput(newItemName) : null;
  const showQtyHint = inputPreview && inputPreview.quantity && newItemName.trim();
  const hasInput = newItemName.trim().length > 0;
  const sendButtonGradient = getListAccentGradient(list);
  const hasLeadingInputControl = hasAttachmentActions || (cfg.showPhoto && attachedImage);

  useEffect(() => {
    if (!commentOpen) return;
    requestAnimationFrame(() => commentInputRef.current?.focus());
  }, [commentOpen]);

  useEffect(() => {
    if (!linkOpen) return;
    requestAnimationFrame(() => linkInputRef.current?.focus());
  }, [linkOpen]);

  useEffect(() => {
    if (!priceOpen) return;
    requestAnimationFrame(() => priceInputRef.current?.focus());
  }, [priceOpen]);

  // КЛЮЧЕВОЙ ФИКС клавиатуры: preventDefault на pointerdown кнопки и поля количества.
  // Без этого тап «отнимает» фокус у input → Android закрывает клавиатуру.
  // С preventDefault фокус остаётся на input, клавиатура открыта.
  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
  };

  const handleCameraResult = async (base64: string, format: string) => {
    const ext = (format || 'jpg').toLowerCase();
    const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
    setAttachedImage({ base64, ext, mime });
  };
  const onAttachCamera = async () => {
    setAttachAnchor(null);
    try {
      const photo = await Camera.getPhoto({ source: CameraSource.Camera, resultType: CameraResultType.Base64, quality: 70 });
      if (photo.base64String) handleCameraResult(photo.base64String, photo.format || 'jpg');
    } catch {}
  };
  const onAttachGallery = async () => {
    setAttachAnchor(null);
    try {
      const photo = await Camera.getPhoto({ source: CameraSource.Photos, resultType: CameraResultType.Base64, quality: 70 });
      if (photo.base64String) handleCameraResult(photo.base64String, photo.format || 'jpg');
    } catch {}
  };

  const onNewItemNameChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewItemName(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  };

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col"
      style={{
        ...backgroundStyle,
        paddingBottom: 'var(--kb-h, 0px)',
        transition: 'padding-bottom 0.15s ease-out',
      }}
    >
      <header className="safe-top px-3 pt-3 pb-2 flex items-center gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => { haptic.light(); onClose(); }}
          className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Назад"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <ListIconView icon={list.icon} preset={list.preset} size={36} customColor={list.preset === 'custom' ? list.customColor : undefined} />
          <h1 className="text-lg font-bold text-primary truncate">{list.name}</h1>
        </div>
        <button
          type="button"
          onClick={() => { haptic.light(); setMenuOpen(true); }}
          className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Меню"
        >
          <MoreVertical size={20} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3 pb-3 min-h-0">
        <AdSlot slotId="list_top" className="mb-2" />
        {cfg.showDeleteButtons ? (
          <TrashListView
            active={active}
            trashed={trashed}
            list={list}
            onEdit={setEditingItem}
            onClearTrash={() => setConfirmClearTrash(true)}
            onPhotoTap={setImageViewerSrc}
          />
        ) : cfg.splitScreenMode ? (
          <SplitView
            active={active}
            purchased={purchased}
            trashed={trashed}
            list={list}
            onEdit={setEditingItem}
            onClearPurchased={() => clearPurchased(listId)}
            onClearTrash={() => setConfirmClearTrash(true)}
            onPhotoTap={setImageViewerSrc}
          />
        ) : (
          <FlatView
            active={active}
            purchased={purchased}
            trashed={trashed}
            list={list}
            onEdit={setEditingItem}
            onClearTrash={() => setConfirmClearTrash(true)}
            onPhotoTap={setImageViewerSrc}
          />
        )}
      </div>

      {cfg.showTotalSum && totalSum > 0 && (
        <button
          type="button"
          onClick={() => { haptic.light(); setBreakdownOpen(true); }}
          className="mx-3 mb-2 list-card rounded-2xl p-3 flex items-center justify-between flex-shrink-0"
        >
          <span className="text-sm text-faint">Итого по списку</span>
          <span className="text-base font-bold text-primary">{formatPrice(totalSum)}</span>
        </button>
      )}

      <div
        className="px-3 pb-3 pt-1 flex-shrink-0"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {showQtyHint && (
          <div className="px-3 pb-1 text-xs text-faint">
            <span className="text-primary">{inputPreview!.name}</span>
            <span className="text-teal-500 font-semibold ml-2">× {inputPreview!.quantity}</span>
          </div>
        )}
        {cfg.showComment && commentOpen && (
          <textarea
            ref={commentInputRef}
            value={newItemComment}
            onChange={(e) => setNewItemComment(e.target.value)}
            placeholder="Комментарий..."
            rows={2}
            maxLength={500}
            className="mb-2 w-full list-input rounded-2xl px-4 py-3 text-sm text-primary outline-none resize-none"
          />
        )}
        {cfg.showLink && linkOpen && (
          <input
            ref={linkInputRef}
            type="url"
            value={newItemLink}
            onChange={(e) => setNewItemLink(e.target.value)}
            placeholder="Ссылка..."
            maxLength={500}
            className="mb-2 w-full list-input rounded-2xl px-4 py-3 text-sm text-primary outline-none"
          />
        )}
        {cfg.showPrice && priceOpen && (
          <input
            ref={priceInputRef}
            type="text"
            inputMode="decimal"
            value={newItemPrice}
            onChange={(e) => setNewItemPrice(e.target.value)}
            placeholder="Цена..."
            maxLength={40}
            className="mb-2 w-full list-input rounded-2xl px-4 py-3 text-sm text-primary outline-none"
          />
        )}
        <div className="rounded-[22px] flex items-center gap-1.5 p-0.5 list-input">
          {cfg.showPhoto && attachedImage && (
              <div className="relative w-9 h-9 rounded-full overflow-hidden flex-shrink-0 bg-black/5 dark:bg-white/5">
                <img src={`data:${attachedImage.mime};base64,${attachedImage.base64}`} alt="" className="w-full h-full object-cover" />
                <button type="button" onPointerDown={keepFocus} onClick={() => setAttachedImage(null)} className="absolute top-0.5 right-0.5 bg-black/50 rounded-full p-0.5 text-white">
                  <X size={12} strokeWidth={3} />
                </button>
              </div>
          )}
          {hasAttachmentActions && (
              <button
                type="button"
                onPointerDown={keepFocus}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setAttachAnchor({ x: rect.left, y: rect.top });
                }}
                className={[
                  'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0',
                  commentOpen || linkOpen || priceOpen || newItemComment.trim() || newItemLink.trim() || newItemPrice.trim() ? 'text-teal-500' : 'text-faint',
                ].join(' ')}
                style={{ background: 'var(--bg-elevated)' }}
                aria-label="Добавить вложение"
              >
                <Plus size={20} strokeWidth={2.4} />
              </button>
          )}
          <textarea
            ref={nameInputRef}
            value={newItemName}
            onChange={onNewItemNameChange}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submitNewItem();
              }
            }}
            placeholder={
              useParsedInput
                ? 'Напр.: молоко 2л'
                : 'Добавить пункт...'
            }
            rows={1}
            maxLength={200}
            className={[
              'flex-1 min-w-0 bg-transparent pr-2 py-1.5 text-primary text-sm outline-none resize-none placeholder:text-faint',
              hasLeadingInputControl ? 'pl-0' : 'pl-2',
            ].join(' ')}
            style={{ maxHeight: 140, lineHeight: '1.4' }}
          />
          {!useParsedInput && cfg.showQuantity && (
            <input
              type="text"
              value={newItemQuantity}
              onChange={(e) => setNewItemQuantity(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitNewItem();
                }
              }}
              placeholder="кол-во"
              maxLength={40}
              className="w-20 h-10 bg-transparent px-2 py-1 text-sm text-teal-500 font-semibold outline-none text-right rounded-full border border-teal-400/40"
            />
          )}
          <button
            type="button"
            onPointerDown={keepFocus}
            onMouseDown={keepFocus}
            onClick={submitNewItem}
            disabled={!hasInput}
            className={[
              'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors',
              hasInput ? 'text-white' : 'text-faint',
            ].join(' ')}
            style={{ background: hasInput ? sendButtonGradient : 'var(--bg-elevated)' }}
            aria-label="Добавить"
          >
            <PaperPlane size={18} strokeWidth={2.4} className="-rotate-45 mt-[3px] -ml-[1px]" />
          </button>
        </div>
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Действия">
        <div className="space-y-2">
          <MenuButton onClick={shareList} Icon={Share2}>Поделиться текстом</MenuButton>
          {purchased.length > 0 && (
            <MenuButton
              onClick={() => { clearPurchased(listId); setMenuOpen(false); }}
              Icon={Eraser}
            >
              Очистить купленные ({purchased.length})
            </MenuButton>
          )}
          {allItems.length > 0 && (
            <MenuButton
              onClick={() => { setConfirmClearAll(true); setMenuOpen(false); }}
              Icon={Trash2}
              destructive
            >
              Очистить полностью
            </MenuButton>
          )}
          <MenuButton
            onClick={() => { setSettingsOpen(true); setMenuOpen(false); }}
            Icon={MoreVertical}
          >
            Настройки списка
          </MenuButton>
        </div>
      </Sheet>

      <ItemEditSheet
        open={!!editingItem}
        onClose={() => setEditingItem(null)}
        list={list}
        item={editingItem}
        onDuplicate={() => {
          setMovingItem(editingItem);
          setEditingItem(null);
        }}
      />

      <MoveItemSheet
        open={!!movingItem}
        onClose={() => setMovingItem(null)}
        sourceItem={movingItem}
      />

      <ListSettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        list={list}
        onDeleted={onClose}
      />

      <Sheet open={breakdownOpen} onClose={() => setBreakdownOpen(false)} title="Чек по списку">
        <div className="space-y-1.5">
          {active.length === 0 ? (
            <p className="text-faint text-center py-4">Нечего считать</p>
          ) : (
            <>
              {active
                .filter((i) => i.price !== undefined)
                .map((i) => (
                  <div key={i.id} className="flex items-center justify-between text-sm py-1.5 border-b border-faint/15">
                    <span className="text-primary truncate flex-1">
                      {i.name}
                      {cfg.showQuantity && i.quantity && (
                        <span className="text-faint text-xs ml-1.5">({i.quantity})</span>
                      )}
                    </span>
                    <span className="text-primary font-semibold ml-3 whitespace-nowrap">
                      {formatPrice(i.price!)}
                    </span>
                  </div>
                ))}
              <div className="flex items-center justify-between pt-3 text-base font-bold">
                <span className="text-primary">Итого</span>
                <span className="text-primary">{formatPrice(totalSum)}</span>
              </div>
            </>
          )}
        </div>
      </Sheet>

      <ConfirmSheet
        open={confirmClearAll}
        title="Очистить весь список?"
        description="Все пункты будут удалены безвозвратно."
        confirmLabel="Очистить"
        destructive
        onConfirm={() => {
          clearAll(listId);
          setConfirmClearAll(false);
        }}
        onCancel={() => setConfirmClearAll(false)}
      />

      <ConfirmSheet
        open={confirmClearTrash}
        title="Очистить корзину?"
        description="Все пункты из корзины будут удалены безвозвратно."
        confirmLabel="Очистить"
        destructive
        onConfirm={() => {
          clearTrash(listId);
          setConfirmClearTrash(false);
        }}
        onCancel={() => setConfirmClearTrash(false)}
      />

      {attachAnchor && (
        <>
          <div className="fixed inset-0 z-40"
            onPointerDown={(e) => { e.preventDefault(); setAttachAnchor(null); }} aria-hidden />
          <div className="fixed z-50"
            style={{ left: Math.max(12, attachAnchor.x), top: attachAnchor.y, transform: 'translate(0, -100%)', marginTop: -8 }}
            onPointerDown={(e) => e.stopPropagation()}>
            <div className="glass rounded-2xl flex flex-col gap-1 p-1.5 shadow-2xl w-max min-w-[140px]">
              {cfg.showPhoto && (
                <>
                  <button type="button" onPointerDown={keepFocus} onClick={onAttachCamera} className="w-full rounded-xl p-2 flex items-center gap-3 text-left">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center flex-shrink-0">
                      <CameraIcon size={20} />
                    </div>
                    <span className="text-sm font-semibold text-primary">Камера</span>
                  </button>
                  <button type="button" onPointerDown={keepFocus} onClick={onAttachGallery} className="w-full rounded-xl p-2 flex items-center gap-3 text-left">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center flex-shrink-0">
                      <ImageIcon size={20} />
                    </div>
                    <span className="text-sm font-semibold text-primary">Галерея</span>
                  </button>
                </>
              )}
              {cfg.showLink && (
                <button
                  type="button"
                  onPointerDown={keepFocus}
                  onClick={() => {
                    haptic.light();
                    setLinkOpen((v) => !v);
                    setAttachAnchor(null);
                  }}
                  className="w-full rounded-xl p-2 flex items-center gap-3 text-left"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-400 to-blue-600 text-white flex items-center justify-center flex-shrink-0">
                    <LinkIcon size={20} />
                  </div>
                  <span className="text-sm font-semibold text-primary">Ссылка</span>
                </button>
              )}
              {cfg.showPrice && (
                <button
                  type="button"
                  onPointerDown={keepFocus}
                  onClick={() => {
                    haptic.light();
                    setPriceOpen((v) => !v);
                    setAttachAnchor(null);
                  }}
                  className="w-full rounded-xl p-2 flex items-center gap-3 text-left"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center flex-shrink-0">
                    <CircleDollarSign size={20} />
                  </div>
                  <span className="text-sm font-semibold text-primary">Цена</span>
                </button>
              )}
              {cfg.showComment && (
                <button
                  type="button"
                  onPointerDown={keepFocus}
                  onClick={() => {
                    haptic.light();
                    setCommentOpen((v) => !v);
                    setAttachAnchor(null);
                  }}
                  className="w-full rounded-xl p-2 flex items-center gap-3 text-left"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-cyan-600 text-white flex items-center justify-center flex-shrink-0">
                    <MessageSquare size={20} />
                  </div>
                  <span className="text-sm font-semibold text-primary">Комментарий</span>
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {imageViewerSrc && (
        <ImageViewer src={imageViewerSrc} onClose={() => setImageViewerSrc(null)} />
      )}
    </div>
  );
}

function MenuButton({
  onClick,
  Icon,
  children,
  destructive = false,
}: {
  onClick: () => void;
  Icon: typeof Share2;
  children: React.ReactNode;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
    >
      <Icon size={18} className={destructive ? 'text-red-500' : 'text-primary'} />
      <span className={['text-sm font-semibold', destructive ? 'text-red-500' : 'text-primary'].join(' ')}>
        {children}
      </span>
    </button>
  );
}

function getListAccentGradient(list: List): string {
  const stops: Record<List['preset'], [string, string]> = {
    quick: ['#2dd4bf', '#0891b2'],
    planned: ['#a855f7', '#6366f1'],
    travel: ['#fb923c', '#f97316'],
    custom: ['#64748b', '#475569'],
    note: ['#38bdf8', '#2563eb'],
  };
  const [from, to] = list.preset === 'custom' && list.customColor
    ? list.customColor
    : stops[list.preset];
  return `linear-gradient(135deg, ${from} 0%, ${to} 100%)`;
}

function SplitView({
  active,
  purchased,
  trashed,
  list,
  onEdit,
  onClearPurchased,
  onClearTrash,
  onPhotoTap,
}: {
  active: ListItem[];
  purchased: ListItem[];
  trashed: ListItem[];
  list: NonNullable<ReturnType<typeof useListsStore.getState>['lists'][0]>;
  onEdit: (i: ListItem) => void;
  onClearPurchased: () => void;
  onClearTrash: () => void;
  onPhotoTap: (src: string) => void;
}) {
  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex-[3] min-h-0 overflow-y-auto">
        {active.length === 0 ? (
          <p className="text-center text-faint text-sm py-8">Список пуст</p>
        ) : (
          <div className="space-y-1">
            {active.map((i) => <ItemRow key={i.id} item={i} list={list} onEdit={() => onEdit(i)} onPhotoTap={onPhotoTap} />)}
          </div>
        )}
      </div>

      {purchased.length > 0 && (
        <>
        <AdSlot slotId="list_before_bottom" className="mb-2" />
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <span className="text-xs font-bold text-faint uppercase tracking-wider">
              Куплено · {purchased.length}
            </span>
            <button
              type="button"
              onClick={() => { haptic.light(); onClearPurchased(); }}
              className="text-xs text-teal-500 font-semibold"
            >
              Очистить
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1">
            {purchased.map((i) => <ItemRow key={i.id} item={i} list={list} onEdit={() => onEdit(i)} onPhotoTap={onPhotoTap} />)}
          </div>
        </div>
        </>
      )}

      {purchased.length === 0 && trashed.length > 0 && <AdSlot slotId="list_before_bottom" className="mb-2" />}
      <BottomTrashSection trashed={trashed} list={list} onClearTrash={onClearTrash} onPhotoTap={onPhotoTap} />
    </div>
  );
}

function FlatView({
  active,
  purchased,
  trashed,
  list,
  onEdit,
  onClearTrash,
  onPhotoTap,
}: {
  active: ListItem[];
  purchased: ListItem[];
  trashed: ListItem[];
  list: NonNullable<ReturnType<typeof useListsStore.getState>['lists'][0]>;
  onEdit: (i: ListItem) => void;
  onClearTrash: () => void;
  onPhotoTap: (src: string) => void;
}) {
  const all = [...active, ...purchased];
  if (all.length === 0 && trashed.length === 0) {
    return <p className="text-center text-faint text-sm py-8">Список пуст</p>;
  }
  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex-[3] min-h-0 overflow-y-auto">
        {all.length === 0 ? (
          <p className="text-center text-faint text-sm py-8">Список пуст</p>
        ) : (
          <div className="space-y-1">
            {all.map((i) => <ItemRow key={i.id} item={i} list={list} onEdit={() => onEdit(i)} onPhotoTap={onPhotoTap} />)}
          </div>
        )}
      </div>
      {trashed.length > 0 && <AdSlot slotId="list_before_bottom" className="mb-2" />}
      <BottomTrashSection trashed={trashed} list={list} onClearTrash={onClearTrash} onPhotoTap={onPhotoTap} />
    </div>
  );
}

/**
 * Вид для списков с корзиной (Сборы). Идентичен FlatView по структуре —
 * обычный поток строк (space-y-1.5, та же высота что в остальных списках),
 * активные сверху, зачёркнутые в конце. Корзина — отдельная нижняя зона.
 */
function TrashListView({
  active,
  trashed,
  list,
  onEdit,
  onClearTrash,
  onPhotoTap,
}: {
  active: ListItem[];
  trashed: ListItem[];
  list: NonNullable<ReturnType<typeof useListsStore.getState>['lists'][0]>;
  onEdit: (i: ListItem) => void;
  onClearTrash: () => void;
  onPhotoTap: (src: string) => void;
}) {
  if (active.length === 0 && trashed.length === 0) {
    return <p className="text-center text-faint text-sm py-8">Список пуст</p>;
  }
  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex-[3] min-h-0 overflow-y-auto">
        {active.length === 0 ? (
          <p className="text-center text-faint text-sm py-8">Список пуст</p>
        ) : (
          <div className="space-y-1">
            {active.map((i) => (
              <ItemRow key={i.id} item={i} list={list} onEdit={() => onEdit(i)} onPhotoTap={onPhotoTap} />
            ))}
          </div>
        )}
      </div>
      {trashed.length > 0 && <AdSlot slotId="list_before_bottom" className="mb-2" />}
      <BottomTrashSection trashed={trashed} list={list} onClearTrash={onClearTrash} onPhotoTap={onPhotoTap} />
    </div>
  );
}

/**
 * Раздел «Корзина» внизу списка. Показывается только если есть удалённые пункты.
 * Каждый пункт можно вернуть (кнопка возврата в ItemRow через inTrash),
 * либо очистить всю корзину сразу.
 */
function BottomTrashSection({
  trashed,
  list,
  onClearTrash,
  onPhotoTap,
}: {
  trashed: ListItem[];
  list: NonNullable<ReturnType<typeof useListsStore.getState>['lists'][0]>;
  onClearTrash: () => void;
  onPhotoTap: (src: string) => void;
}) {
  if (trashed.length === 0) return null;
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-center justify-between mb-1.5 px-1">
        <span className="text-xs font-bold text-faint uppercase tracking-wider">
          Корзина · {trashed.length}
        </span>
        <button
          type="button"
          onClick={() => { haptic.light(); onClearTrash(); }}
          className="text-xs text-red-500 font-semibold"
        >
          Очистить
        </button>
      </div>
      <div className="flex-1 overflow-y-auto space-y-1">
        {trashed.map((i) => (
          <ItemRow key={i.id} item={i} list={list} onEdit={() => {}} inTrash onPhotoTap={onPhotoTap} />
        ))}
      </div>
    </div>
  );
}
