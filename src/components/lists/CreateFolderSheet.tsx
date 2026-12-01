import { useState } from 'react';
import { Pencil, Check } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { IconPickerSheet } from './IconPickerSheet';
import { ICON_MAP, DEFAULT_FOLDER_ICON } from '@/lib/icon-map';
import { haptic } from '@/lib/haptics';
import { useListsStore } from '@/stores/listsStore';
import { FOLDER_COLOR_GRADIENT, FOLDER_COLORS, type FolderColor } from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  parentFolderId: string | null;
}

export function CreateFolderSheet({ open, onClose, parentFolderId }: Props) {
  const [name, setName] = useState('');
  const [iconName, setIconName] = useState(DEFAULT_FOLDER_ICON);
  const [color, setColor] = useState<FolderColor>('slate');
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const createFolder = useListsStore((s) => s.createFolder);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    haptic.medium();
    await createFolder(trimmed, iconName, parentFolderId, color);
    setName('');
    setIconName(DEFAULT_FOLDER_ICON);
    setColor('slate');
    onClose();
  };

  const SelectedIcon = ICON_MAP[iconName] || ICON_MAP.Folder;
  const currentGradient = FOLDER_COLOR_GRADIENT[color];

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Новая папка">
        <div className="space-y-4 pb-2">
          <div>
            <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
              Название и иконка
            </label>
            <div className="flex gap-2 items-center">
              <button
                type="button"
                onClick={() => { haptic.light(); setIconPickerOpen(true); }}
                className="relative w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                style={{ background: currentGradient }}
                aria-label="Выбрать иконку"
              >
                <SelectedIcon size={26} color="white" strokeWidth={2} />
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white flex items-center justify-center shadow-md">
                  <Pencil size={10} strokeWidth={2.4} className="text-slate-600" />
                </span>
              </button>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например, Магазины у дома"
                autoFocus
                maxLength={60}
                className="flex-1 glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
              Цвет
            </label>
            <div className="grid grid-cols-6 gap-2">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => { haptic.light(); setColor(c); }}
                  className="relative aspect-square rounded-2xl flex items-center justify-center"
                  style={{ background: FOLDER_COLOR_GRADIENT[c] }}
                  aria-label={`Цвет ${c}`}
                >
                  {color === c && (
                    <Check size={18} color="white" strokeWidth={3} />
                  )}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={!name.trim()}
            className={[
              'w-full py-3 rounded-2xl font-bold text-white',
              name.trim()
                ? 'bg-gradient-to-br from-teal-500 to-cyan-600'
                : 'cursor-not-allowed',
            ].join(' ')}
            style={!name.trim() ? { background: 'var(--bg-elevated)', color: 'var(--text-faint)' } : undefined}
          >
            Создать папку
          </button>
        </div>
      </Sheet>

      <IconPickerSheet
        open={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        selected={iconName}
        onSelect={setIconName}
        type="folder"
        folderColor={color}
      />
    </>
  );
}
