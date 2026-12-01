import { useEffect, useState } from 'react';
import { Trash2, Pencil, Check } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { IconPickerSheet } from './IconPickerSheet';
import { ICON_MAP } from '@/lib/icon-map';
import { useListsStore } from '@/stores/listsStore';
import { haptic } from '@/lib/haptics';
import {
  FOLDER_COLOR_GRADIENT,
  FOLDER_COLORS,
  type Folder,
  type FolderColor,
} from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  folder: Folder | null;
}

export function FolderSettingsSheet({ open, onClose, folder }: Props) {
  const updateFolder = useListsStore((s) => s.updateFolder);
  const deleteFolder = useListsStore((s) => s.deleteFolder);

  const [name, setName] = useState('');
  const [iconName, setIconName] = useState('Folder');
  const [color, setColor] = useState<FolderColor>('slate');
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (folder) {
      setName(folder.name);
      setIconName(folder.iconName);
      setColor(folder.color ?? 'slate');
    }
  }, [folder, open]);

  if (!folder) return null;

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    haptic.medium();
    await updateFolder(folder.id, {
      name: trimmed,
      iconName,
      color,
    });
    onClose();
  };

  const remove = async () => {
    haptic.medium();
    await deleteFolder(folder.id);
    setConfirmDelete(false);
    onClose();
  };

  const SelectedIcon = ICON_MAP[iconName] || ICON_MAP.Folder;
  const currentGradient = FOLDER_COLOR_GRADIENT[color];

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="Настройки папки"
        headerAction={
          <button
            type="button"
            onClick={save}
            disabled={!name.trim()}
            className={[
              'px-3 py-1.5 rounded-xl text-sm font-bold text-white',
              name.trim() ? 'bg-gradient-to-br from-teal-500 to-cyan-600' : '',
            ].join(' ')}
            style={!name.trim() ? { background: 'var(--bg-elevated)', color: 'var(--text-faint)' } : undefined}
          >
            Готово
          </button>
        }
      >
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
            onClick={() => setConfirmDelete(true)}
            className="w-full rounded-2xl py-3 flex items-center justify-center gap-2 text-white font-semibold bg-gradient-to-br from-red-500 to-red-600"
          >
            <Trash2 size={16} />
            Удалить папку
          </button>
          <p className="text-xs text-faint text-center px-2">
            Списки внутри папки не удалятся — переедут в корень
          </p>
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

      <ConfirmSheet
        open={confirmDelete}
        title="Удалить папку?"
        description={`Папка «${folder.name}» будет удалена. Списки внутри переместятся в корень.`}
        confirmLabel="Удалить"
        destructive
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
