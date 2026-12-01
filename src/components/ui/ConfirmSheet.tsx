import { Sheet } from './Sheet';

interface Props {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Замена нативного confirm(). Показывает шторку с двумя кнопками.
 */
export function ConfirmSheet({
  open,
  title,
  description,
  confirmLabel = 'Подтвердить',
  cancelLabel = 'Отмена',
  destructive = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      {description && (
        <p className="text-faint text-sm mb-4 leading-relaxed">{description}</p>
      )}
      <div className="flex gap-2 pb-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-3 rounded-2xl glass text-primary font-semibold"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={[
            'flex-1 py-3 rounded-2xl font-semibold text-white',
            destructive
              ? 'bg-gradient-to-br from-red-500 to-red-600'
              : 'bg-gradient-to-br from-teal-500 to-cyan-600',
          ].join(' ')}
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
