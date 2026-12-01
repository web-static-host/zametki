import { useEffect } from 'react';
import { Star, StarOff, Settings, Trash2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { haptic } from '@/lib/haptics';
import { pushBackHandler } from '@/lib/back-handler';
import type { List } from '@/types';

interface Props {
  list: List;
  /** Координаты точки где открыть меню (центр плитки) */
  x: number;
  y: number;
  onClose: () => void;
  onToggleFavorite: () => void;
  onSettings: () => void;
  onDelete: () => void;
}

/**
 * Контекстное меню плитки списка, открывается по long-press.
 * Рендерится через портал поверх всего. Закрывается тапом по фону или
 * системной кнопкой Back.
 *
 * Позиционируется так чтобы не уезжать за края экрана: по горизонтали
 * центрируется на точке, но прижимается к краям с отступом 12px.
 */
export function ListCardMenu({
  list, x, y, onClose, onToggleFavorite, onSettings, onDelete,
}: Props) {
  useEffect(() => {
    const remove = pushBackHandler(() => { onClose(); return true; });
    return remove;
  }, [onClose]);

  const MENU_WIDTH = 220;
  const margin = 12;
  const left = Math.min(
    Math.max(margin, x - MENU_WIDTH / 2),
    window.innerWidth - MENU_WIDTH - margin,
  );
  // Если точка в нижней половине экрана — открываем меню вверх, иначе вниз
  const openUp = y > window.innerHeight / 2;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999]"
      onPointerDown={(e) => { e.preventDefault(); onClose(); }}
    >
      <div
        className="absolute glass rounded-2xl p-1.5 shadow-2xl flex flex-col gap-0.5"
        style={{
          left,
          top: openUp ? undefined : y,
          bottom: openUp ? window.innerHeight - y : undefined,
          width: MENU_WIDTH,
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <MenuItem
          Icon={list.isFavorite ? StarOff : Star}
          label={list.isFavorite ? 'Убрать из избранного' : 'В избранное'}
          onClick={() => { haptic.light(); onToggleFavorite(); onClose(); }}
        />
        <MenuItem
          Icon={Settings}
          label="Настройки"
          onClick={() => { haptic.light(); onSettings(); onClose(); }}
        />
        <MenuItem
          Icon={Trash2}
          label="Удалить"
          destructive
          onClick={() => { haptic.medium(); onDelete(); onClose(); }}
        />
      </div>
    </div>,
    document.body,
  );
}

function MenuItem({
  Icon, label, onClick, destructive = false,
}: {
  Icon: typeof Star;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-xl px-3 py-2.5 flex items-center gap-3 text-left active:bg-white/5"
    >
      <Icon size={18} className={destructive ? 'text-red-500' : 'text-primary'} strokeWidth={2} />
      <span className={['text-sm font-semibold', destructive ? 'text-red-500' : 'text-primary'].join(' ')}>
        {label}
      </span>
    </button>
  );
}
