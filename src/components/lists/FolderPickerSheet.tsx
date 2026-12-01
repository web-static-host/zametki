import { Folder as FolderIcon, FolderRoot } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { useListsStore } from '@/stores/listsStore';
import { ICON_MAP } from '@/lib/icon-map';
import { haptic } from '@/lib/haptics';

interface Props {
  open: boolean;
  onClose: () => void;
  currentFolderId: string | null;
  onSelect: (folderId: string | null) => void;
}

/**
 * Выбор папки для размещения списка. Плоский список папок без иерархии —
 * вложенность можно использовать, но в селекторе показываем все папки как простой список.
 */
export function FolderPickerSheet({ open, onClose, currentFolderId, onSelect }: Props) {
  const folders = useListsStore((s) => s.folders);

  const handle = (id: string | null) => {
    haptic.light();
    onSelect(id);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Переместить в...">
      <div className="space-y-2 pb-2">
        <button
          type="button"
          onClick={() => handle(null)}
          className={[
            'w-full rounded-2xl p-3 flex items-center gap-3 text-left',
            currentFolderId === null
              ? 'bg-gradient-to-br from-teal-500/20 to-cyan-600/20 border border-teal-400/40'
              : 'glass',
          ].join(' ')}
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center flex-shrink-0">
            <FolderRoot size={20} color="white" />
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold text-primary">В корне</div>
            <div className="text-xs text-faint">Без папки</div>
          </div>
        </button>

        {folders.map((f) => {
          const Icon = ICON_MAP[f.iconName] || FolderIcon;
          const isCurrent = currentFolderId === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => handle(f.id)}
              className={[
                'w-full rounded-2xl p-3 flex items-center gap-3 text-left',
                isCurrent
                  ? 'bg-gradient-to-br from-teal-500/20 to-cyan-600/20 border border-teal-400/40'
                  : 'glass',
              ].join(' ')}
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center flex-shrink-0">
                <Icon size={20} color="white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-primary truncate">{f.name}</div>
              </div>
            </button>
          );
        })}

        {folders.length === 0 && (
          <p className="text-xs text-faint text-center py-4">
            Папок пока нет. Создайте папку из главного экрана.
          </p>
        )}
      </div>
    </Sheet>
  );
}
