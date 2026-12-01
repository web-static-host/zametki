import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, MoreVertical, Bold, Italic, Underline as UnderlineIcon,
  Strikethrough, Heading2, Quote, List as ListIconLucide, ListOrdered,
  Palette, Highlighter, Type, RemoveFormatting, Share2, Trash2,
} from 'lucide-react';
import { Share } from '@capacitor/share';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import UnderlineExtension from '@tiptap/extension-underline';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import { FontFamily } from '@tiptap/extension-font-family';
import Placeholder from '@tiptap/extension-placeholder';
import { useListsStore } from '@/stores/listsStore';
import { haptic } from '@/lib/haptics';
import { ListIconView } from '@/lib/list-icon-view';
import { useListBackgroundStyle } from '@/lib/use-list-background';
import { Sheet } from '@/components/ui/Sheet';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { ListSettingsSheet } from './ListSettingsSheet';
import type { List } from '@/types';

import './note-editor.css';

interface Props {
  list: List;
  onClose: () => void;
}

const TEXT_COLORS: Array<{ label: string; value: string }> = [
  { label: 'Авто',      value: '' },
  { label: 'Красный',   value: '#dc2626' },
  { label: 'Оранжевый', value: '#ea580c' },
  { label: 'Янтарный',  value: '#d97706' },
  { label: 'Зелёный',   value: '#059669' },
  { label: 'Бирюзовый', value: '#0891b2' },
  { label: 'Синий',     value: '#2563eb' },
  { label: 'Фиолетовый',value: '#7c3aed' },
  { label: 'Розовый',   value: '#db2777' },
];

const HIGHLIGHT_COLORS: Array<{ label: string; value: string }> = [
  { label: 'Жёлтый',    value: '#fef3c7' },
  { label: 'Зелёный',   value: '#dcfce7' },
  { label: 'Голубой',   value: '#dbeafe' },
  { label: 'Розовый',   value: '#fce7f3' },
  { label: 'Оранжевый', value: '#fed7aa' },
  { label: 'Фиолетовый',value: '#f3e8ff' },
];

const FONT_FAMILIES: Array<{ id: string; label: string; family: string }> = [
  { id: 'sans',    label: 'Sans',    family: 'Manrope, system-ui, sans-serif' },
  { id: 'display', label: 'Display', family: '"Bricolage Grotesque", serif' },
  { id: 'mono',    label: 'Mono',    family: '"JetBrains Mono", ui-monospace, monospace' },
];

const PREVIEW_LIMIT = 80;

/**
 * Генерит preview-строку из текста редактора. Берёт первые ~PREVIEW_LIMIT
 * символов, склеивает переносы в пробелы, схлопывает множественные пробелы.
 * Возвращает undefined если текст пустой — это сигнал что preview надо очистить.
 */
function makePreview(plainText: string): string | undefined {
  const cleaned = plainText.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return cleaned.length > PREVIEW_LIMIT
    ? cleaned.slice(0, PREVIEW_LIMIT) + '…'
    : cleaned;
}

export function NoteDetailView({ list, onClose }: Props) {
  const backgroundStyle = useListBackgroundStyle(list);
  const updateList = useListsStore((s) => s.updateList);
  const deleteList = useListsStore((s) => s.deleteList);

  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [highlightOpen, setHighlightOpen] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<Editor | null>(null);
  // Держим актуальное значение noteShowPreview в ref, чтобы cleanup-функция
  // на unmount могла прочитать актуальный флаг (а не закрытое значение из mount-времени)
  const showPreviewRef = useRef<boolean>(list.noteShowPreview ?? false);
  useEffect(() => {
    showPreviewRef.current = list.noteShowPreview ?? false;
  }, [list.noteShowPreview]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      UnderlineExtension,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      FontFamily,
      Placeholder.configure({
        placeholder: 'Начни писать...',
      }),
    ],
    content: list.noteContent ?? '',
    autofocus: list.noteContent ? false : 'end',
    onUpdate: ({ editor }) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        const html = editor.getHTML();
        const patch: Parameters<typeof updateList>[1] = { noteContent: html };
        // Обновляем preview только если включён — иначе зря пишем в БД.
        if (showPreviewRef.current) {
          patch.notePreview = makePreview(editor.getText());
        }
        updateList(list.id, patch);
      }, 500);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const ed = editorRef.current;
      if (ed && !ed.isDestroyed) {
        const html = ed.getHTML();
        const patch: Parameters<typeof updateList>[1] = { noteContent: html };
        if (showPreviewRef.current) {
          patch.notePreview = makePreview(ed.getText());
        }
        updateList(list.id, patch).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.id]);

  const shareText = async () => {
    haptic.light();
    const text = editor?.getText() ?? '';
    try {
      await Share.share({
        title: list.name,
        text: `📒 ${list.name}\n\n${text}`,
        dialogTitle: 'Поделиться заметкой',
      });
    } catch { /* отмена */ }
    setMenuOpen(false);
  };

  const handleDelete = async () => {
    haptic.medium();
    await deleteList(list.id);
    setConfirmDelete(false);
    onClose();
  };

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col"
      style={{
        ...backgroundStyle,
        paddingBottom: 'var(--kb-h, 0px)',
        transition: 'padding-bottom 0.15s ease-out',
      }}
    >
      <header className="safe-top px-3 pt-3 pb-2 flex items-center gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => { haptic.light(); onClose(); }}
          className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Назад"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <ListIconView icon={list.icon} preset={list.preset} size={36} />
          <h1 className="text-lg font-bold text-primary truncate">{list.name}</h1>
        </div>
        <button
          type="button"
          onClick={() => { haptic.light(); setMenuOpen(true); }}
          className="w-10 h-10 rounded-2xl glass flex items-center justify-center text-primary"
          aria-label="Меню"
        >
          <MoreVertical size={20} />
        </button>
      </header>

      {editor && (
        <Toolbar
          editor={editor}
          onColor={() => setColorOpen(true)}
          onHighlight={() => setHighlightOpen(true)}
          onFont={() => setFontOpen(true)}
        />
      )}

      {/* Текст на непрозрачной плашке — чтобы не лежал прямо на узоре фона */}
      <div className="flex-1 overflow-y-auto list-card rounded-2xl mx-3 mb-3">
        <EditorContent editor={editor} />
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Действия">
        <div className="space-y-2">
          <MenuButton onClick={shareText} Icon={Share2}>
            Поделиться текстом
          </MenuButton>
          <MenuButton onClick={() => { setSettingsOpen(true); setMenuOpen(false); }} Icon={MoreVertical}>
            Настройки заметки
          </MenuButton>
          <MenuButton
            onClick={() => { setConfirmDelete(true); setMenuOpen(false); }}
            Icon={Trash2}
            destructive
          >
            Удалить заметку
          </MenuButton>
        </div>
      </Sheet>

      <ListSettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        list={list}
        onDeleted={onClose}
      />

      <ConfirmSheet
        open={confirmDelete}
        title="Удалить заметку?"
        description={`«${list.name}» будет удалена безвозвратно.`}
        confirmLabel="Удалить"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      <Sheet open={colorOpen} onClose={() => setColorOpen(false)} title="Цвет текста">
        <div className="grid grid-cols-3 gap-2 pb-2">
          {TEXT_COLORS.map(({ label, value }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (value === '') {
                  editor?.chain().focus().unsetColor().run();
                } else {
                  editor?.chain().focus().setColor(value).run();
                }
                setColorOpen(false);
              }}
              className="glass rounded-2xl py-3 px-2 flex flex-col items-center gap-1.5"
            >
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{
                  background: value || 'transparent',
                  border: value ? '2px solid white' : '2px dashed var(--text-faint)',
                  color: value ? 'white' : 'var(--text-faint)',
                  fontWeight: 700,
                }}
              >
                {value === '' ? '—' : 'A'}
              </span>
              <span className="text-xs text-primary">{label}</span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={highlightOpen} onClose={() => setHighlightOpen(false)} title="Выделение">
        <div className="grid grid-cols-3 gap-2 pb-2">
          {HIGHLIGHT_COLORS.map(({ label, value }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                editor?.chain().focus().toggleHighlight({ color: value }).run();
                setHighlightOpen(false);
              }}
              className="glass rounded-2xl py-3 px-2 flex flex-col items-center gap-1.5"
            >
              <span
                className="w-12 h-7 rounded-md flex items-center justify-center text-xs font-bold"
                style={{ background: value, color: '#0f172a' }}
              >
                Abc
              </span>
              <span className="text-xs text-primary">{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              editor?.chain().focus().unsetHighlight().run();
              setHighlightOpen(false);
            }}
            className="glass rounded-2xl py-3 px-2 flex flex-col items-center gap-1.5 col-span-3"
          >
            <span className="text-sm text-primary">Убрать выделение</span>
          </button>
        </div>
      </Sheet>

      <Sheet open={fontOpen} onClose={() => setFontOpen(false)} title="Шрифт">
        <div className="space-y-2 pb-2">
          {FONT_FAMILIES.map(({ id, label, family }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                editor?.chain().focus().setFontFamily(family).run();
                setFontOpen(false);
              }}
              className="w-full glass rounded-2xl p-3 text-left"
            >
              <div className="text-base font-semibold text-primary" style={{ fontFamily: family }}>
                {label}
              </div>
              <div className="text-sm text-faint mt-0.5" style={{ fontFamily: family }}>
                Привет, как дела? Aa Bb 123
              </div>
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              editor?.chain().focus().unsetFontFamily().run();
              setFontOpen(false);
            }}
            className="w-full glass rounded-2xl p-3 text-center text-sm text-primary"
          >
            Сбросить шрифт
          </button>
        </div>
      </Sheet>
    </div>
  );
}

interface ToolbarProps {
  editor: Editor;
  onColor: () => void;
  onHighlight: () => void;
  onFont: () => void;
}

function Toolbar({ editor, onColor, onHighlight, onFont }: ToolbarProps) {
  const keepFocus = (e: React.MouseEvent | React.PointerEvent) => {
    e.preventDefault();
  };

  return (
    <div
      className="flex items-center gap-1 px-2 py-2 mx-3 mb-2 list-card rounded-2xl overflow-x-auto flex-shrink-0"
      style={{ scrollbarWidth: 'none' }}
    >
      <TButton active={editor.isActive('bold')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBold().run()} Icon={Bold} label="Жирный" />
      <TButton active={editor.isActive('italic')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleItalic().run()} Icon={Italic} label="Курсив" />
      <TButton active={editor.isActive('underline')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleUnderline().run()} Icon={UnderlineIcon} label="Подчёркивание" />
      <TButton active={editor.isActive('strike')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleStrike().run()} Icon={Strikethrough} label="Зачёркивание" />

      <Divider />

      <TButton active={editor.isActive('heading', { level: 2 })} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} Icon={Heading2} label="Заголовок" />
      <TButton active={editor.isActive('blockquote')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBlockquote().run()} Icon={Quote} label="Цитата" />

      <Divider />

      <TButton active={editor.isActive('bulletList')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBulletList().run()} Icon={ListIconLucide} label="Маркированный" />
      <TButton active={editor.isActive('orderedList')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleOrderedList().run()} Icon={ListOrdered} label="Нумерованный" />

      <Divider />

      <TButton onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={onColor} Icon={Palette} label="Цвет текста" />
      <TButton active={editor.isActive('highlight')} onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={onHighlight} Icon={Highlighter} label="Выделение" />
      <TButton onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={onFont} Icon={Type} label="Шрифт" />

      <Divider />

      <TButton onPointerDown={keepFocus} onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        Icon={RemoveFormatting} label="Очистить" />
    </div>
  );
}

interface TButtonProps {
  active?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Icon: any;
  label: string;
  onClick: () => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onMouseDown: (e: React.MouseEvent) => void;
}

function TButton({ active = false, Icon, label, onClick, onPointerDown, onMouseDown }: TButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      title={label}
      aria-label={label}
      className={[
        'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors',
        active ? 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white' : 'text-primary',
      ].join(' ')}
    >
      <Icon size={18} strokeWidth={active ? 2.4 : 2} />
    </button>
  );
}

function Divider() {
  return <span className="w-px h-6 bg-white/10 mx-1 flex-shrink-0" aria-hidden />;
}

function MenuButton({
  onClick,
  Icon,
  children,
  destructive = false,
}: {
  onClick: () => void;
  Icon: typeof Share2;
  children: React.ReactNode;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
    >
      <Icon size={18} className={destructive ? 'text-red-500' : 'text-primary'} />
      <span className={['text-sm font-semibold', destructive ? 'text-red-500' : 'text-primary'].join(' ')}>
        {children}
      </span>
    </button>
  );
}
