import { Sheet } from '@/components/ui/Sheet';
import { ICON_MAP, LIST_ICONS, FOLDER_ICONS } from '@/lib/icon-map';
import { ListIconView } from '@/lib/list-icon-view';
import { haptic } from '@/lib/haptics';
import { FOLDER_COLOR_GRADIENT, type ListPreset, type FolderColor } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  selected: string;
  onSelect: (name: string) => void;
  type: 'list' | 'folder';
  /** Преcет — для type='list', определяет цвет всех иконок-бирок в списке. */
  preset?: ListPreset;
  /** Цвет — для type='folder', определяет цвет активной иконки. */
  folderColor?: FolderColor;
  customColor?: [string, string] | null;
}

export function IconPickerSheet({
  open,
  onClose,
  selected,
  onSelect,
  type,
  preset,
  folderColor,
  customColor,
}: Props) {
  const icons = type === 'list' ? LIST_ICONS : FOLDER_ICONS;

  const handle = (name: string) => {
    haptic.light();
    onSelect(name);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Выберите иконку">
      <div className="grid grid-cols-5 gap-2 pb-4">
        {icons.map(({ name, label }) => {
          const Icon = ICON_MAP[name] || ICON_MAP.HelpCircle;
          const isActive = selected === name;

          // Для списков — ВСЕ иконки в форме бирки.
          // Активная выделяется лёгким увеличением (scale-110) и тенью.
          // Неактивные — слегка приглушены через opacity для контраста.
          if (type === 'list') {
            return (
              <button
                key={name}
                type="button"
                onClick={() => handle(name)}
                title={label}
                className={[
                  'aspect-square flex items-center justify-center transition-all',
                  isActive ? 'scale-110' : 'opacity-70',
                ].join(' ')}
                style={
                  isActive
                    ? { filter: 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.25))' }
                    : undefined
                }
              >
                <ListIconView
                  icon={{ type: 'lucide', name }}
                  preset={preset ?? 'quick'}
                  size={48}
                  customColor={preset === 'custom' ? customColor ?? undefined : undefined}
                />
              </button>
            );
          }

          // Для папок — квадратные иконки. Активная закрашена цветом папки.
          const activeFolderGradient = FOLDER_COLOR_GRADIENT[folderColor ?? 'slate'];

          return (
            <button
              key={name}
              type="button"
              onClick={() => handle(name)}
              title={label}
              className={[
                'aspect-square rounded-2xl flex items-center justify-center transition-all',
                isActive ? 'text-white' : 'glass text-faint',
              ].join(' ')}
              style={isActive ? { background: activeFolderGradient } : undefined}
            >
              <Icon size={22} strokeWidth={isActive ? 2.4 : 1.8} />
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
