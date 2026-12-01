import { useRef } from 'react';
import { Star } from 'lucide-react';
import { ListIconView } from '@/lib/list-icon-view';
import { haptic } from '@/lib/haptics';
import { useListsStore } from '@/stores/listsStore';
import type { List, ViewMode, CardSize } from '@/types';
import { formatPrice } from '@/lib/format';

interface Props {
  list: List;
  viewMode: ViewMode;
  onOpen: () => void;
  /** Размер карточки. По умолчанию standard. */
  size?: CardSize;
  /** Если true — звёздочка не показывается (управление через long-press меню). */
  hideStar?: boolean;
  /** Колбэк long-press. Если задан — по долгому нажатию открывается меню. */
  onLongPress?: (x: number, y: number) => void;
}

// Размерные параметры для плиток и строк.
const TILE_SIZES: Record<CardSize, { pad: string; icon: number; title: string; gap: string; summary: boolean }> = {
  compact:  { pad: 'p-2',  icon: 30, title: 'text-xs',  gap: 'gap-1',   summary: false },
  standard: { pad: 'p-3',  icon: 48, title: 'text-sm',  gap: 'gap-2',   summary: true },
  large:    { pad: 'p-4',  icon: 60, title: 'text-base', gap: 'gap-2.5', summary: true },
};

const ROW_SIZES: Record<CardSize, { pad: string; icon: number; title: string; gap: string; summary: boolean }> = {
  compact:  { pad: 'px-2.5 py-1.5', icon: 28, title: 'text-xs',  gap: 'gap-2',  summary: false },
  standard: { pad: 'p-3',           icon: 44, title: 'text-sm',  gap: 'gap-3',  summary: true },
  large:    { pad: 'p-4',           icon: 56, title: 'text-base', gap: 'gap-3.5', summary: true },
};

export function ListCard({ list, viewMode, onOpen, size = 'standard', hideStar = false, onLongPress }: Props) {
  const items = useListsStore((s) => s.items.filter((i) => i.listId === list.id));
  const toggleFavorite = useListsStore((s) => s.toggleFavorite);

  const activeItems = items.filter((i) => !i.isBought);
  const total = list.config.showTotalSum
    ? activeItems.reduce((sum, i) => sum + (i.price ?? 0), 0)
    : 0;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const startPos = useRef<{ x: number; y: number } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!onLongPress) return;
    longPressed.current = false;
    startPos.current = { x: e.clientX, y: e.clientY };
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      longPressed.current = true;
      haptic.medium();
      onLongPress(cx, cy);
    }, 500);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!startPos.current) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;
    if (Math.sqrt(dx * dx + dy * dy) > 10) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const onPointerUp = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    startPos.current = null;
  };

  const handleClick = () => {
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    haptic.light();
    onOpen();
  };

  const onStar = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptic.light();
    toggleFavorite(list.id);
  };

  const summary = buildSummary(list, items);
  const customColor = list.preset === 'custom' ? list.customColor : undefined;

  if (viewMode === 'tiles') {
    const sz = TILE_SIZES[size];
    return (
      <button
        type="button"
        onClick={handleClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={['glass rounded-2xl flex flex-col text-left relative', sz.pad, sz.gap].join(' ')}
        style={{ touchAction: 'pan-y' }}
      >
        <div className="flex items-start justify-between gap-2">
          <ListIconView icon={list.icon} preset={list.preset} size={sz.icon} customColor={customColor} />
          {!hideStar && (
            <button
              type="button"
              onClick={onStar}
              onPointerDown={(e) => e.stopPropagation()}
              className={list.isFavorite ? 'text-yellow-400' : 'text-faint'}
              aria-label="Избранное"
            >
              <Star size={size === 'compact' ? 14 : 18} fill={list.isFavorite ? 'currentColor' : 'none'} strokeWidth={2} />
            </button>
          )}
        </div>
        <div className={[sz.title, 'font-semibold text-primary line-clamp-2'].join(' ')}>{list.name}</div>
        {sz.summary && summary && (
          <div className="flex items-center justify-between text-xs text-faint">
            <span className="line-clamp-2">{summary}</span>
          </div>
        )}
        {sz.summary && list.config.showTotalSum && total > 0 && (
          <div className="text-xs font-bold text-primary">{formatPrice(total)}</div>
        )}
      </button>
    );
  }

  // viewMode === 'list'
  const sz = ROW_SIZES[size];
  return (
    <button
      type="button"
      onClick={handleClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className={['glass rounded-2xl flex items-center text-left w-full', sz.pad, sz.gap].join(' ')}
      style={{ touchAction: 'pan-y' }}
    >
      <ListIconView icon={list.icon} preset={list.preset} size={sz.icon} customColor={customColor} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <div className={[sz.title, 'font-semibold text-primary truncate'].join(' ')}>{list.name}</div>
        </div>
        {sz.summary && summary && (
          <div className="text-xs text-faint mt-0.5 line-clamp-1">
            {summary}
            {list.config.showTotalSum && total > 0 && ` · ${formatPrice(total)}`}
          </div>
        )}
      </div>
      {!hideStar && (
        <button
          type="button"
          onClick={onStar}
          onPointerDown={(e) => e.stopPropagation()}
          className={list.isFavorite ? 'text-yellow-400' : 'text-faint'}
          aria-label="Избранное"
        >
          <Star size={size === 'compact' ? 14 : 18} fill={list.isFavorite ? 'currentColor' : 'none'} strokeWidth={2} />
        </button>
      )}
    </button>
  );
}

function buildSummary(list: List, items: { isBought: boolean }[]): string | null {
  if (list.preset === 'note') {
    const format = list.noteFormat ?? 'canvas';
    const showPreview = list.noteShowPreview ?? false;
    if (showPreview && list.notePreview) return list.notePreview;
    if (format === 'chat') {
      const count = items.length;
      return `${count} ${plural(count, ['сообщение', 'сообщения', 'сообщений'])}`;
    }
    return null;
  }
  const activeCount = items.filter((i) => !i.isBought).length;
  return `${activeCount} ${plural(activeCount, ['пункт', 'пункта', 'пунктов'])}`;
}

function plural(n: number, forms: [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 14) return forms[2];
  if (mod10 === 1) return forms[0];
  if (mod10 >= 2 && mod10 <= 4) return forms[1];
  return forms[2];
}
