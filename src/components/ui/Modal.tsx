import { motion, AnimatePresence } from 'framer-motion';
import { type ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  fullScreen?: boolean;
}

export function Modal({ open, onClose, title, children, fullScreen }: Props) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            className={[
              'relative w-full glass-strong rounded-t-3xl sm:rounded-3xl',
              // На мобиле модалка тянется до самого низа экрана, чтобы фон уходил под BottomNav без обрыва.
              // Высота ограничивается на десктопе.
              fullScreen ? 'sm:h-auto sm:max-h-[90vh]' : 'sm:max-h-[88vh]',
              'overflow-hidden flex flex-col',
              'max-w-xl mx-auto',
            ].join(' ')}
            style={
              fullScreen
                ? { height: '100dvh' }
                : { maxHeight: 'calc(100dvh - 40px)', height: '88dvh' }
            }
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
          >
            {title && (
              <div className={[
                'flex items-center gap-2 px-5 pb-2',
                // Для fullScreen-модалок (создание/редактирование шаблона) шапка
                // на самом верху экрана под status bar — нужен safe-top отступ.
                // Для обычных floating-модалок safe-top не нужен (между ними и status bar и так пустота).
                fullScreen ? 'pt-4 safe-top' : 'pt-4',
              ].join(' ')}>
                <div className="flex-1 min-w-0 font-display text-lg font-bold text-primary">
                  {title}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-xl surface-elevated flex items-center justify-center text-muted shrink-0"
                >
                  <X size={18} />
                </button>
              </div>
            )}
            <div
              className="flex-1 overflow-y-auto px-5 pb-4"
              style={{ paddingBottom: 'calc(var(--bottom-nav-h, 72px) + 16px)' }}
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
