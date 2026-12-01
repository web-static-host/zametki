import { useEffect } from 'react';
import { X, ArrowLeft } from 'lucide-react';
import { haptic } from '@/lib/haptics';
import { pushBackHandler } from '@/lib/back-handler';

interface Props {
  src: string;
  onClose: () => void;
}

/**
 * Полноэкранный просмотр изображения. Закрытие:
 *   - тап по фону
 *   - кнопка X
 *   - системная кнопка Back на Android — обрабатывается через pushBackHandler
 *     с LIFO-стеком. Регистрируем handler при mount, он становится сверху
 *     стека и перехватывает первое нажатие Back; чат не закрывается.
 */
export function ImageViewer({ src, onClose }: Props) {
  // Блокируем body scroll
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Регистрируем back-handler. consumeBack() в App.tsx вернёт true,
  // App не пойдёт дальше по своей логике (где openedListId → close чата).
  useEffect(() => {
    const remove = pushBackHandler(() => {
      onClose();
      return true;
    });
    return remove;
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.95)' }}
      onClick={() => { haptic.light(); onClose(); }}
    >
      <img
        src={src}
        alt=""
        className="max-w-full max-h-full object-contain"
        onClick={(e) => e.stopPropagation()}
        draggable={false}
      />
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); haptic.light(); onClose(); }}
        className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center"
        style={{ background: 'rgba(255,255,255,0.15)' }}
        aria-label="Закрыть"
      >
        <X size={22} color="white" />
      </button>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); haptic.light(); onClose(); }}
        className="absolute bottom-6 right-4 rounded-2xl flex items-center gap-2 px-4 py-3 text-white font-semibold shadow-lg"
        style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(12px)' }}
        aria-label="Назад"
      >
        <ArrowLeft size={20} />
        Назад
      </button>
    </div>
  );
}
