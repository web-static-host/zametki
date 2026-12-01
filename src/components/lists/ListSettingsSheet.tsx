import { useEffect, useRef, useState } from 'react';
import { Trash2, Pencil, FolderInput, Eraser, Image as ImageIcon, ChevronRight } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { Toggle } from '@/components/ui/Toggle';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { IconPickerSheet } from './IconPickerSheet';
import { FolderPickerSheet } from './FolderPickerSheet';
import { ColorPicker } from './ColorPicker';
import { ListThemeSheet, ThemeRow } from './BackgroundPicker';
import { ListIconView } from '@/lib/list-icon-view';
import { useListsStore } from '@/stores/listsStore';
import { haptic } from '@/lib/haptics';
import {
  DEFAULT_CARD_STYLES, deleteCustomBackground, getListColors, resolveBackground, resolveCardStyles, sameBackground,
} from '@/lib/backgrounds';
import type { CardStyles, ListBackground } from '@/types';
import {
  getImageFormatPref, setImageFormatPref, type ImageFormatPref,
} from '@/lib/note-prefs';
import { PRESET_LABELS, normalizeListConfig, type List, type ListConfig, type ListPreset } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  list: List | null;
  onDeleted: () => void;
}

const PRESET_PENCIL_CLASS: Record<ListPreset, string> = {
  quick:   'text-cyan-600',
  planned: 'text-indigo-500',
  travel:  'text-orange-500',
  custom:  'text-slate-600',
  note:    'text-blue-500',
};

const TOGGLES: Array<{ key: keyof ListConfig; label: string; description?: string }> = [
  { key: 'showQuantity', label: 'Количество' },
  { key: 'parseQuantityFromInput', label: 'Количество из ввода', description: 'Одно поле вместо двух: «молоко 2л» распознается как название и количество' },
  { key: 'showPrice', label: 'Цена' },
  { key: 'showTotalSum', label: 'Общая сумма' },
  { key: 'showPhoto', label: 'Фото' },
  { key: 'showLink', label: 'Ссылка' },
  { key: 'showComment', label: 'Комментарий' },
  { key: 'splitScreenMode', label: 'Раздельный вид', description: 'Удалённые внизу, активные сверху' },
  { key: 'showDeleteButtons', label: 'Корзина', description: 'Кнопка удаления на каждой строке' },
];

const IMAGE_FORMAT_LABELS: Record<ImageFormatPref, string> = {
  ask: 'Всегда спрашивать',
  full: 'Полностью',
  compact: 'Компактно',
};

export function ListSettingsSheet({ open, onClose, list, onDeleted }: Props) {
  const updateList = useListsStore((s) => s.updateList);
  const deleteList = useListsStore((s) => s.deleteList);
  const clearAll = useListsStore((s) => s.clearAll);
  const folders = useListsStore((s) => s.folders);

  const [name, setName] = useState('');
  const [iconName, setIconName] = useState('ShoppingCart');
  const [folderId, setFolderId] = useState<string | null>(null);
  const [config, setConfig] = useState<ListConfig | null>(null);
  const [noteShowPreview, setNoteShowPreview] = useState(false);
  const [imageFormat, setImageFormat] = useState<ImageFormatPref>('ask');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [customColor, setCustomColor] = useState<[string, string] | null>(null);
  const [imageFormatPickerOpen, setImageFormatPickerOpen] = useState(false);
  const [background, setBackground] = useState<ListBackground>({ type: 'none' });
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [cardStyles, setCardStyles] = useState<CardStyles>(DEFAULT_CARD_STYLES);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (list) {
      setName(list.name);
      setIconName(list.icon.type === 'lucide' ? list.icon.name : 'ShoppingCart');
      setFolderId(list.folderId);
      setConfig(normalizeListConfig(list.preset, list.config));
      setNoteShowPreview(list.noteShowPreview ?? false);
      setImageFormat(getImageFormatPref());
      setCustomColor(list.customColor ?? null);
      setBackground(resolveBackground(list));
      setCardStyles(resolveCardStyles(list));
    }
  }, [list, open]);

  const savedBackground = list ? resolveBackground(list) : null;
  const backgroundChanged = !!savedBackground && !sameBackground(background, savedBackground);
  const cardStyleChanged = !!list && JSON.stringify(cardStyles) !== JSON.stringify(resolveCardStyles(list));

  const isNote = list?.preset === 'note';
  const noteFormat = list?.noteFormat ?? 'canvas';
  const isChatNote = isNote && noteFormat === 'chat';

  const persistSettings = async () => {
    const trimmed = name.trim();
    if (!list || !config || !trimmed) return;
    const savedConfig = normalizeListConfig(list.preset, config);
    if (backgroundChanged && savedBackground?.type === 'custom'
        && !(background.type === 'custom' && background.path === savedBackground.path)) {
      deleteCustomBackground(savedBackground);
    }
    await updateList(list.id, {
      ...(backgroundChanged ? { background } : {}),
      ...(cardStyleChanged ? { cardStyles } : {}),
      name: trimmed,
      icon: { type: 'lucide', name: iconName },
      folderId,
      ...(isNote
        ? {
            noteShowPreview,
            ...(noteShowPreview ? {} : { notePreview: undefined }),
          }
        : { config: savedConfig }),
      ...(list.preset === 'custom' ? { customColor: customColor ?? undefined } : {}),
    });
  };

  const sameCustomColor = JSON.stringify(customColor ?? null) === JSON.stringify(list?.customColor ?? null);
  const savedConfig = list && config ? normalizeListConfig(list.preset, config) : config;
  const currentListConfig = list ? normalizeListConfig(list.preset, list.config) : undefined;
  const hasSettingsChanges =
    list && config && name.trim() &&
    (
      name.trim() !== list.name ||
      iconName !== (list.icon.type === 'lucide' ? list.icon.name : 'ShoppingCart') ||
      folderId !== list.folderId ||
      (!isNote && JSON.stringify(savedConfig) !== JSON.stringify(currentListConfig)) ||
      (isNote && noteShowPreview !== (list.noteShowPreview ?? false)) ||
      (list.preset === 'custom' && !sameCustomColor) ||
      backgroundChanged ||
      cardStyleChanged
    );

  useEffect(() => {
    if (!open || !list || !config || !hasSettingsChanges) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      persistSettings();
      saveTimerRef.current = null;
    }, 450);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [open, list, config, hasSettingsChanges, name, iconName, folderId, noteShowPreview, customColor, background, cardStyles]);

  const handleClose = () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    persistSettings();
    onClose();
  };

  const remove = async () => {
    if (!list) return;
    haptic.medium();
    await deleteList(list.id);
    setConfirmDelete(false);
    onClose();
    onDeleted();
  };


  const pickImageFormat = (v: ImageFormatPref) => {
    haptic.light();
    setImageFormat(v);
    setImageFormatPref(v);
    setImageFormatPickerOpen(false);
  };

  const currentFolder = folderId ? folders.find((f) => f.id === folderId) : null;

  const hiddenToggles: Partial<Record<ListPreset, Array<keyof ListConfig>>> = {
    quick: ['showPrice', 'showTotalSum', 'showLink', 'showDeleteButtons'],
    travel: ['showPrice', 'showTotalSum', 'showLink'],
  };
  const visibleToggles = TOGGLES.filter(t => !(list ? hiddenToggles[list.preset] ?? [] : []).includes(t.key));

  if (!list || !config) return null;

  return (
    <>
      <Sheet
        open={open}
        onClose={handleClose}
        title={isNote ? 'Настройки заметки' : 'Настройки списка'}
      >
        <div className="space-y-4 pb-2">
          <div className="text-xs text-faint px-1">
            Тип: <span className="font-bold text-primary">{PRESET_LABELS[list.preset]}</span>
            {isNote && (
              <span className="ml-2">
                · Формат: <span className="font-bold text-primary">
                  {noteFormat === 'canvas' ? 'Свободный текст' : 'Чат с собой'}
                </span>
              </span>
            )}
          </div>
          {isNote && (
            <div className="text-xs text-faint italic px-1 -mt-2">
              Формат заметки фиксируется при создании и не меняется.
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
              Название и иконка
            </label>
            <div className="flex gap-2 items-center">
              <button
                type="button"
                onClick={() => { haptic.light(); setIconPickerOpen(true); }}
                className="relative flex-shrink-0"
                aria-label="Выбрать иконку"
              >
                <ListIconView
                  customColor={list.preset === 'custom' ? customColor ?? undefined : undefined}
                  icon={{ type: 'lucide', name: iconName }}
                  preset={list.preset}
                  size={56}
                />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white flex items-center justify-center shadow-md">
                  <Pencil size={10} strokeWidth={2.4} className={PRESET_PENCIL_CLASS[list.preset]} />
                </span>
              </button>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                className="flex-1 glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
              Папка
            </label>
            <button
              type="button"
              onClick={() => { haptic.light(); setFolderPickerOpen(true); }}
              className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
            >
              <FolderInput size={20} className="text-faint flex-shrink-0" />
              <div className="flex-1 text-sm font-semibold text-primary">
                {currentFolder ? currentFolder.name : 'В корне (без папки)'}
              </div>
              <span className="text-xs text-teal-500 font-semibold">Изменить</span>
            </button>
          </div>

          {list.preset === 'custom' && (
            <div>
              <label className="text-xs font-bold text-faint uppercase tracking-wider mb-2 block px-1">
                Цвет
              </label>
              <ColorPicker value={customColor} onChange={setCustomColor} />
            </div>
          )}

          <ThemeRow
            background={background}
            colors={getListColors(list.preset, customColor)}
            cardStyles={cardStyles}
            onClick={() => setBgPickerOpen(true)}
          />

          {isNote && (
            <div className="surface rounded-2xl px-4 py-3">
              <Toggle
                checked={noteShowPreview}
                onChange={(v) => { haptic.light(); setNoteShowPreview(v); }}
                label="Показывать превью в карточке"
                description={
                  noteFormat === 'chat'
                    ? 'Вместо счётчика сообщений — текст последнего'
                    : 'Вместо названия — первые строки заметки'
                }
              />
            </div>
          )}

          {/* Настройка формата фото — только для chat-заметок */}
          {isChatNote && (
            <div>
              <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
                Формат фото
              </label>
              <button
                type="button"
                onClick={() => { haptic.light(); setImageFormatPickerOpen(true); }}
                className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
              >
                <ImageIcon size={20} className="text-faint flex-shrink-0" />
                <div className="flex-1">
                  <div className="text-sm font-semibold text-primary">
                    {IMAGE_FORMAT_LABELS[imageFormat]}
                  </div>
                  <div className="text-xs text-faint mt-0.5">
                    {imageFormat === 'ask'
                      ? 'Спрашивать при каждой отправке'
                      : 'Применяется автоматически'}
                  </div>
                </div>
                <ChevronRight size={16} className="text-faint" />
              </button>
            </div>
          )}

          {!isNote && (
            <div>
              <label className="text-xs font-bold text-faint uppercase tracking-wider mb-2 block px-1">
                Что показывать
              </label>
              <div className="space-y-1">
                {visibleToggles.map(({ key, label, description }) => (
                  <div key={key} className="surface rounded-2xl px-4 py-3">
                    <Toggle
                      checked={config[key]}
                      onChange={(v) => { haptic.light(); setConfig({ ...config, [key]: v }); }}
                      label={label}
                      description={description}
                    />
                  </div>
                ))}

              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-faint uppercase tracking-wider mb-2 block px-1">
              Действия
            </label>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full rounded-2xl py-3 flex items-center justify-center gap-2 text-white font-semibold bg-gradient-to-br from-red-500 to-red-600"
              >
                <Trash2 size={16} />
                {isNote ? 'Удалить заметку' : 'Удалить список'}
              </button>
            </div>
          </div>
        </div>
      </Sheet>

      <IconPickerSheet
        open={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        selected={iconName}
        onSelect={setIconName}
        type="list"
        preset={list.preset}
        customColor={list.preset === 'custom' ? customColor : null}
      />

      <ListThemeSheet
        open={bgPickerOpen}
        onClose={() => setBgPickerOpen(false)}
        preset={list.preset}
        colors={getListColors(list.preset, customColor)}
        background={background}
        onBackgroundChange={setBackground}
        cardStyles={cardStyles}
        onCardStylesChange={setCardStyles}
        savedCustomPath={savedBackground?.type === 'custom' ? savedBackground.path : null}
      />

      <FolderPickerSheet
        open={folderPickerOpen}
        onClose={() => setFolderPickerOpen(false)}
        currentFolderId={folderId}
        onSelect={setFolderId}
      />

      {/* Sub-sheet выбора формата фото */}
      <Sheet
        open={imageFormatPickerOpen}
        onClose={() => setImageFormatPickerOpen(false)}
        title="Формат фото"
      >
        <div className="space-y-2 pb-2">
          {(['ask', 'full', 'compact'] as ImageFormatPref[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => pickImageFormat(v)}
              className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
            >
              <div className={[
                'w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                imageFormat === v ? 'border-sky-500' : 'border-faint',
              ].join(' ')}>
                {imageFormat === v && (
                  <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-sky-400 to-blue-600" />
                )}
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-primary">
                  {IMAGE_FORMAT_LABELS[v]}
                </div>
                <div className="text-xs text-faint mt-0.5">
                  {v === 'ask' && 'При каждой отправке предлагается выбор'}
                  {v === 'full' && 'Фото отправляется в полном размере, видно целиком'}
                  {v === 'compact' && 'Фото отправляется как маленький квадрат 120×120'}
                </div>
              </div>
            </button>
          ))}
        </div>
      </Sheet>

      <ConfirmSheet
        open={confirmDelete}
        title={isNote ? 'Удалить заметку?' : 'Удалить список?'}
        description={isNote
          ? `Заметка «${list.name}» будет удалена безвозвратно.`
          : `«${list.name}» и все его пункты будут удалены безвозвратно.`}
        confirmLabel="Удалить"
        destructive
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
