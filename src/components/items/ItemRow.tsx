import { useEffect, useState } from 'react';
import { Link as LinkIcon, MessageSquare, Trash2, RotateCcw, Image as ImageIcon } from 'lucide-react';
import { haptic } from '@/lib/haptics';
import { useListsStore } from '@/stores/listsStore';
import { useTapAndLongPress } from '@/lib/use-tap-long-press';
import { formatPrice } from '@/lib/format';
import { getMediaUri } from '@/lib/media-storage';
import type { List, ListItem } from '@/types';

interface Props {
  item: ListItem;
  list: List;
  onEdit: () => void;
  /** Если true — строка в режиме «в корзине»: показывает кнопку возврата
   *  вместо корзины, tap по строке ничего не переключает. */
  inTrash?: boolean;
  onPhotoTap?: (src: string) => void;
}

/**
 * Универсальная строка пункта во всех типах списков.
 *
 *   – Tap по строке = отметить купленным / отменить (зачёркивание)
 *   – Long-press = открыть редактор пункта
 *   – Цена справа
 *   – Если list.config.showDeleteButtons (пресет «Сборы») — справа кнопка
 *     корзины: перемещает пункт в раздел «Корзина» внизу (не удаляет совсем)
 *   – В режиме inTrash вместо корзины — кнопка возврата
 */
export function ItemRow({ item, list, onEdit, inTrash = false, onPhotoTap }: Props) {
  const toggleBought = useListsStore((s) => s.toggleBought);
  const trashItem = useListsStore((s) => s.trashItem);
  const restoreItem = useListsStore((s) => s.restoreItem);
  const cfg = list.preset === 'travel'
    ? { ...list.config, showPrice: false, showTotalSum: false, showLink: false }
    : list.config;

  const [imgSrc, setImgSrc] = useState<string | null>(null);
  useEffect(() => {
    if (cfg.showPhoto && item.photoPath) {
      let cancelled = false;
      getMediaUri(item.photoPath).then(u => { if (!cancelled) setImgSrc(u); });
      return () => { cancelled = true; };
    }
  }, [cfg.showPhoto, item.photoPath]);

  const tapHandlers = useTapAndLongPress({
    onTap: () => {
      if (inTrash) return; // в корзине tap не зачёркивает
      haptic.light();
      toggleBought(item.id);
    },
    onLongPress: () => {
      if (inTrash) return;
      haptic.medium();
      onEdit();
    },
  });

  const rowTapHandlers = inTrash ? {} : {
    ...tapHandlers,
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
        e.preventDefault();
      }
    },
    onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
        e.preventDefault();
      }
      tapHandlers.onTouchStart(e);
    },
  };

  const openLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    if (item.link) window.open(item.link, '_blank');
  };

  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    if ('nativeEvent' in e && (e.nativeEvent as Event).stopImmediatePropagation) {
      (e.nativeEvent as Event).stopImmediatePropagation();
    }
  };

  const onTrash = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    haptic.medium();
    trashItem(item.id);
  };

  const onRestore = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    haptic.light();
    restoreItem(item.id);
  };

  const onPhotoClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    if (imgSrc && onPhotoTap) {
      onPhotoTap(imgSrc);
    }
  };

  const hasMeta =
    (cfg.showLink && item.link) ||
    (cfg.showComment && item.comment);

  return (
    <div
      {...rowTapHandlers}
      className={[
        'w-full list-card rounded-2xl px-3 py-2.5 flex items-center gap-2 select-none',
        item.isBought && !inTrash ? 'opacity-60' : '',
        inTrash ? 'opacity-70' : '',
      ].join(' ')}
      style={{ touchAction: 'manipulation' }}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={[
              'text-sm font-semibold text-primary',
              item.isBought && !inTrash ? 'line-through' : '',
            ].join(' ')}
          >
            {item.name}
          </span>
          {cfg.showQuantity && item.quantity && (
            <span className="text-xs text-teal-500 font-semibold whitespace-nowrap px-1.5 py-0.5 rounded-md border border-teal-400/40">
              {item.quantity}
            </span>
          )}
        </div>

        {hasMeta && (
          <div className="flex items-center gap-2 mt-1 text-xs text-faint">
            {cfg.showLink && item.link && (
              <button
                type="button"
                onPointerDown={stopBubble}
                onTouchStart={stopBubble}
                onClick={openLink}
                className="flex items-center gap-1 text-teal-500"
              >
                <LinkIcon size={12} strokeWidth={2.4} />
                ссылка
              </button>
            )}
            {cfg.showComment && item.comment && (
              <span className="flex items-center gap-1 truncate min-w-0">
                <MessageSquare size={12} strokeWidth={2.4} className="flex-shrink-0" />
                <span className="truncate">{item.comment}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {cfg.showPrice && item.price !== undefined && (
        <span className="text-xs font-bold text-primary whitespace-nowrap flex-shrink-0">
          {formatPrice(item.price)}
        </span>
      )}

      {cfg.showPhoto && item.photoPath && (
        <button
          type="button"
          onPointerDown={stopBubble}
          onTouchStart={stopBubble}
          onClick={onPhotoClick}
          className={[
            "w-8 h-8 -my-1.5 rounded-xl overflow-hidden flex-shrink-0 bg-black/5 dark:bg-white/5 ml-1",
            !cfg.showDeleteButtons ? "-mr-2" : ""
          ].join(' ')}
        >
          {imgSrc ? (
            <img src={imgSrc} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-faint">
              <ImageIcon size={14} />
            </div>
          )}
        </button>
      )}

      {/* Кнопка корзины / возврата — только для пресета со showDeleteButtons */}
      {cfg.showDeleteButtons && (
        <button
          type="button"
          onPointerDown={stopBubble}
          onTouchStart={stopBubble}
          onClick={inTrash ? onRestore : onTrash}
          className="w-10 h-10 -my-2.5 -mr-2 rounded-2xl flex items-center justify-center flex-shrink-0 text-faint"
          aria-label={inTrash ? 'Вернуть' : 'В корзину'}
        >
          {inTrash ? (
            <RotateCcw size={16} strokeWidth={2.2} />
          ) : (
            <Trash2 size={16} strokeWidth={2.2} />
          )}
        </button>
      )}
    </div>
  );
}
