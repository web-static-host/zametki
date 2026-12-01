import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { pushBackHandler } from '@/lib/back-handler';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  headerAction?: ReactNode;
}

/**
 * Bottom sheet с непрозрачным фоном — содержимое снизу не просвечивает.
 * Использует --kb-h из App.tsx для подъёма над клавиатурой.
 */
export function Sheet({ open, onClose, title, children, headerAction }: Props) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Системная кнопка Back закрывает шторку, а не уходит дальше по навигации.
  useEffect(() => {
    if (!open) return;
    const remove = pushBackHandler(() => { onClose(); return true; });
    return remove;
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex flex-col justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        aria-label="Закрыть"
      />

      <div
        className="relative w-full rounded-t-3xl flex flex-col border-t border-white/5"
        style={{
          // Непрозрачный фон — НЕ glass и НЕ полупрозрачный.
          // --bg-base в тёмной теме плотный чёрный, в светлой — белый.
          // Это гарантирует что содержимое экрана не просвечивает через шторку.
          background: 'var(--bg-base)',
          maxHeight: '90dvh',
          marginBottom: 'var(--kb-h, 0px)',
          paddingBottom: 'max(0px, env(safe-area-inset-bottom) - var(--kb-h, 0px))',
          transition: 'margin-bottom 0.15s ease-out',
          // Лёгкая верхняя тень для отделения от подложки
          boxShadow: '0 -8px 32px rgba(0, 0, 0, 0.4)',
        }}
      >
        <div className="flex justify-center pt-2 pb-1">
          <div className="w-10 h-1 rounded-full bg-faint/40" />
        </div>

        {(title || headerAction) && (
          <header className="flex items-center justify-between px-4 py-2">
            <h2 className="text-lg font-bold text-primary flex-1">{title}</h2>
            <div className="flex items-center gap-2">
              {headerAction}
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full glass flex items-center justify-center text-faint"
                aria-label="Закрыть"
              >
                <X size={20} strokeWidth={2.2} />
              </button>
            </div>
          </header>
        )}

        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
