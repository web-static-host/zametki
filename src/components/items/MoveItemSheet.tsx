import { Sheet } from '@/components/ui/Sheet';
import { ListIconView } from '@/lib/list-icon-view';
import { PresetIcon } from '@/lib/preset-icons';
import { useListsStore } from '@/stores/listsStore';
import { haptic } from '@/lib/haptics';
import type { ListItem } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  sourceItem: ListItem | null;
}

export function MoveItemSheet({ open, onClose, sourceItem }: Props) {
  const lists = useListsStore((s) => s.lists);
  const duplicate = useListsStore((s) => s.duplicateItemTo);

  if (!sourceItem) return null;

  const targets = lists.filter((l) => l.id !== sourceItem.listId);

  const handleSelect = async (listId: string) => {
    haptic.medium();
    await duplicate(sourceItem.id, listId);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Добавить в список">
      <p className="text-xs text-faint mb-3 px-1">
        Копия пункта «{sourceItem.name}» будет добавлена в выбранный список.
      </p>
      {targets.length === 0 ? (
        <p className="text-center text-faint text-sm py-8">
          Нет других списков. Сначала создайте ещё один список.
        </p>
      ) : (
        <div className="space-y-2">
          {targets.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => handleSelect(l.id)}
              className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
            >
              <ListIconView icon={l.icon} preset={l.preset} size={36} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-primary truncate">{l.name}</div>
              </div>
              <PresetIcon preset={l.preset} size={16} />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
