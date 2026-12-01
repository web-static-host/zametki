import { useRef } from 'react';
import * as LucideIcons from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { haptic } from '@/lib/haptics';
import { useListsStore } from '@/stores/listsStore';
import { FOLDER_COLOR_GRADIENT, type Folder, type ViewMode, type CardSize } from '@/types';

interface Props {
  folder: Folder;
  viewMode: ViewMode;
  onOpen: () => void;
  /** Long-press на карточку — открыть настройки папки. */
  onEdit: () => void;
  /** Размер карточки. По умолчанию standard. */
  size?: CardSize;
}

const TILE_SIZES: Record<CardSize, { pad: string; box: number; icon: number; title: string; gap: string; meta: boolean }> = {
  compact:  { pad: 'p-2',  box: 30, icon: 16, title: 'text-xs',   gap: 'gap-1',   meta: false },
  standard: { pad: 'p-3',  box: 48, icon: 26, title: 'text-sm',   gap: 'gap-2',   meta: true },
  large:    { pad: 'p-4',  box: 60, icon: 32, title: 'text-base', gap: 'gap-2.5', meta: true },
};

const ROW_SIZES: Record<CardSize, { pad: string; box: number; icon: number; title: string; gap: string; meta: boolean }> = {
  compact:  { pad: 'px-2.5 py-1.5', box: 28, icon: 15, title: 'text-xs',   gap: 'gap-2',   meta: false },
  standard: { pad: 'p-3',           box: 44, icon: 22, title: 'text-sm',   gap: 'gap-3',   meta: true },
  large:    { pad: 'p-4',           box: 56, icon: 28, title: 'text-base', gap: 'gap-3.5', meta: true },
};

export function FolderCard({ folder, viewMode, onOpen, onEdit, size = 'standard' }: Props) {
  const listsInside = useListsStore((s) => s.lists.filter((l) => l.folderId === folder.id));
  const subfolders = useListsStore((s) => s.folders.filter((f) => f.parentFolderId === folder.id));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Icon = (LucideIcons as Record<string, any>)[folder.iconName] || LucideIcons.Folder;
  const gradient = FOLDER_COLOR_GRADIENT[folder.color ?? 'slate'];

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const startLongPress = (e: React.PointerEvent) => {
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      longPressFiredRef.current = true;
      haptic.medium();
      onEdit();
    }, 500);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!pointerStartRef.current || longPressTimerRef.current === null) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    if (dx * dx + dy * dy > 100) {
      cancelLongPress();
    }
  };

  const handleClick = () => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    haptic.light();
    onOpen();
  };

  const commonProps = {
    type: 'button' as const,
    onClick: handleClick,
    onPointerDown: startLongPress,
    onPointerUp: cancelLongPress,
    onPointerLeave: cancelLongPress,
    onPointerCancel: cancelLongPress,
    onPointerMove: handlePointerMove,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  const count = listsInside.length + subfolders.length;

  if (viewMode === 'tiles') {
    const sz = TILE_SIZES[size];
    return (
      <button
        {...commonProps}
        className={['glass rounded-2xl flex flex-col text-left', sz.pad, sz.gap].join(' ')}
      >
        <div
          className="rounded-2xl flex items-center justify-center"
          style={{ width: sz.box, height: sz.box, background: gradient }}
        >
          <Icon size={sz.icon} color="white" strokeWidth={2} />
        </div>
        <div className={[sz.title, 'font-semibold text-primary line-clamp-2'].join(' ')}>{folder.name}</div>
        {sz.meta && (
          <div className="text-xs text-faint">{count} элементов</div>
        )}
      </button>
    );
  }

  const sz = ROW_SIZES[size];
  return (
    <button
      {...commonProps}
      className={['glass rounded-2xl flex items-center text-left w-full', sz.pad, sz.gap].join(' ')}
    >
      <div
        className="rounded-2xl flex items-center justify-center flex-shrink-0"
        style={{ width: sz.box, height: sz.box, background: gradient }}
      >
        <Icon size={sz.icon} color="white" strokeWidth={2} />
      </div>
      <div className="flex-1 min-w-0">
        <div className={[sz.title, 'font-semibold text-primary truncate'].join(' ')}>{folder.name}</div>
        {sz.meta && (
          <div className="text-xs text-faint mt-0.5">{count} элементов</div>
        )}
      </div>
      <ChevronRight size={size === 'compact' ? 14 : 18} className="text-faint" />
    </button>
  );
}
