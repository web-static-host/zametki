import { useState } from 'react';
import { Pencil, FileText as FileTextIcon, MessageSquare } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { Toggle } from '@/components/ui/Toggle';
import { IconPickerSheet } from './IconPickerSheet';
import { ColorPicker } from './ColorPicker';
import { ListThemeSheet, ThemeRow } from './BackgroundPicker';
import { ListIconView } from '@/lib/list-icon-view';
import { haptic } from '@/lib/haptics';
import { DEFAULT_CARD_STYLES, defaultBackground, deleteCustomBackground, getListColors } from '@/lib/backgrounds';
import { useListsStore } from '@/stores/listsStore';
import { useSettingsStore } from '@/stores/settingsStore';
import {
  type CardStyles,
  type ListBackground,
  PRESET_LABELS,
  PRESET_DESCRIPTIONS,
  PRESET_DEFAULTS,
  PRESET_DEFAULT_ICONS,
  type ListPreset,
  type ListConfig,
  type NoteFormat,
} from '@/types';

interface Props {
  open: boolean;
  onClose: () => void;
  folderId: string | null;
  onCreated: (listId: string) => void;
}

const PRESETS: ListPreset[] = ['quick', 'planned', 'travel', 'custom', 'note'];

const PRESET_PENCIL_CLASS: Record<ListPreset, string> = {
  quick:   'text-cyan-600',
  planned: 'text-indigo-500',
  travel:  'text-orange-500',
  custom:  'text-slate-600',
  note:    'text-blue-500',
};

const TOGGLES: Array<{ key: keyof ListConfig; label: string; description?: string }> = [
  { key: 'showQuantity', label: 'Количество' },
  { key: 'parseQuantityFromInput', label: 'Количество из ввода', description: 'Одно поле вместо двух: «молоко 2л» распознается как название и количество' },
  { key: 'showPrice', label: 'Цена' },
  { key: 'showTotalSum', label: 'Общая сумма' },
  { key: 'showPhoto', label: 'Фото' },
  { key: 'showLink', label: 'Ссылка' },
  { key: 'showComment', label: 'Комментарий' },
  { key: 'splitScreenMode', label: 'Раздельный вид', description: 'Удалённые внизу, активные сверху' },
  { key: 'showDeleteButtons', label: 'Корзина', description: 'Кнопка удаления на каждой строке' },
];

const HIDDEN_TOGGLES: Partial<Record<ListPreset, Array<keyof ListConfig>>> = {
  quick: ['showPrice', 'showTotalSum', 'showLink', 'showDeleteButtons'],
  travel: ['showPrice', 'showTotalSum', 'showLink'],
};

/**
 * Для заметок добавлен промежуточный шаг 'noteFormat' — выбор между
 * canvas (свободный текст) и chat (лента сообщений). Шаг не повторяется
 * для не-note пресетов: они переходят с 'preset' сразу на 'details'.
 */
type Step = 'preset' | 'noteFormat' | 'details';

export function CreateListSheet({ open, onClose, folderId, onCreated }: Props) {
  const [step, setStep] = useState<Step>('preset');
  const [preset, setPreset] = useState<ListPreset>('quick');
  const [noteFormat, setNoteFormat] = useState<NoteFormat>('canvas');
  const [noteShowPreview, setNoteShowPreview] = useState(false);
  const [name, setName] = useState('');
  const [iconName, setIconName] = useState(PRESET_DEFAULT_ICONS.quick);
  const [config, setConfig] = useState<ListConfig>(PRESET_DEFAULTS.quick);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [customColor, setCustomColor] = useState<[string, string] | null>(null);
  const [background, setBackground] = useState<ListBackground>(defaultBackground('quick'));
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [cardStyles, setCardStyles] = useState<CardStyles>(
    () => useSettingsStore.getState().defaultCardStyles ?? DEFAULT_CARD_STYLES,
  );

  const createList = useListsStore((s) => s.createList);

  const reset = () => {
    setBackground(defaultBackground('quick'));
    setCardStyles(useSettingsStore.getState().defaultCardStyles ?? DEFAULT_CARD_STYLES);
    setStep('preset');
    setPreset('quick');
    setNoteFormat('canvas');
    setNoteShowPreview(false);
    setName('');
    setIconName(PRESET_DEFAULT_ICONS.quick);
    setConfig(PRESET_DEFAULTS.quick);
    setCustomColor(null);
  };

  const handleClose = () => {
    // Список не создан — выбранное своё фото больше не нужно.
    deleteCustomBackground(background);
    reset();
    onClose();
  };

  const selectPreset = (p: ListPreset) => {
    haptic.light();
    setPreset(p);
    setConfig(PRESET_DEFAULTS[p]);
    setIconName(PRESET_DEFAULT_ICONS[p]);
    setCardStyles(useSettingsStore.getState().defaultCardStyles ?? DEFAULT_CARD_STYLES);
    if (p !== preset || background.type === 'preset') {
      deleteCustomBackground(background);
      setBackground(defaultBackground(p));
    }
    if (p === 'note') {
      // Для заметки сначала выбираем формат
      setStep('noteFormat');
    } else {
      setStep('details');
    }
  };

  const selectNoteFormat = (fmt: NoteFormat) => {
    haptic.light();
    setNoteFormat(fmt);
    setIconName(fmt === 'canvas' ? 'FileText' : 'Bookmark');
    setStep('details');
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    haptic.medium();
    const list = await createList({
      name: trimmed,
      preset,
      icon: { type: 'lucide', name: iconName },
      folderId,
      noteFormat: preset === 'note' ? noteFormat : undefined,
      noteShowPreview: preset === 'note' ? noteShowPreview : undefined,
    });
    // Применяем кастомизированный конфиг (для не-заметок). Для заметок конфиг
    // дефолтный и не настраивается на этом шаге.
    await useListsStore.getState().updateList(list.id, {
      background,
      // Цвет пунктов сохраняем всегда: общая настройка задаёт только начальный
      // выбор при создании и на уже созданные списки не влияет.
      cardStyles,
      ...(preset !== 'note' ? { config } : {}),
      ...(preset === 'custom' && customColor ? { customColor } : {}),
    });
    reset();
    onClose();
    onCreated(list.id);
  };

  const keepButtonTap = (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
  };

  const isNote = preset === 'note';
  const visibleToggles = TOGGLES.filter(t => !(HIDDEN_TOGGLES[preset] ?? []).includes(t.key));

  return (
    <>
      <Sheet
        open={open}
        onClose={handleClose}
        title={
          step === 'preset' ? 'Какой тип списка?' :
          step === 'noteFormat' ? 'Формат заметки' :
          isNote ? 'Новая заметка' : 'Новый список'
        }
      >
        {/* ===== Шаг 1: выбор пресета ===== */}
        {step === 'preset' && (
          <div className="space-y-2 pb-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => selectPreset(p)}
                className="w-full glass rounded-2xl p-3 flex items-center gap-3 text-left"
              >
                <ListIconView
                  icon={{ type: 'lucide', name: PRESET_DEFAULT_ICONS[p] }}
                  preset={p}
                  size={44}
                />
                <div className="flex-1">
                  <div className="text-sm font-bold text-primary">{PRESET_LABELS[p]}</div>
                  <div className="text-xs text-faint leading-snug mt-0.5">
                    {PRESET_DESCRIPTIONS[p]}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* ===== Шаг 1.5: выбор формата для заметки ===== */}
        {step === 'noteFormat' && (
          <div className="space-y-2 pb-2">
            <button
              type="button"
              onClick={() => setStep('preset')}
              className="text-xs text-faint underline mb-1"
            >
              ← Назад
            </button>

            <button
              type="button"
              onClick={() => selectNoteFormat('canvas')}
              className="w-full glass rounded-2xl p-3 flex items-start gap-3 text-left"
            >
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                   style={{ background: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)' }}>
                <FileTextIcon size={22} color="white" strokeWidth={2} />
              </div>
              <div className="flex-1">
                <div className="text-sm font-bold text-primary">Свободный текст</div>
                <div className="text-xs text-faint leading-snug mt-0.5">
                  Один документ с форматированием — для рецептов, инструкций, идей
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => selectNoteFormat('chat')}
              className="w-full glass rounded-2xl p-3 flex items-start gap-3 text-left"
            >
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                   style={{ background: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)' }}>
                <MessageSquare size={22} color="white" strokeWidth={2} />
              </div>
              <div className="flex-1">
                <div className="text-sm font-bold text-primary">Чат с самим собой</div>
                <div className="text-xs text-faint leading-snug mt-0.5">
                  Лента сообщений с временными метками — для дневника, идей, заметок на ходу
                </div>
              </div>
            </button>
          </div>
        )}

        {/* ===== Шаг 2: название, иконка, настройки ===== */}
        {step === 'details' && (
          <div className="space-y-4 pb-4">
            <button
              type="button"
              onClick={() => setStep(isNote ? 'noteFormat' : 'preset')}
              className="text-xs text-faint underline"
            >
              ← Назад
            </button>

            <div className="flex items-center gap-3 glass rounded-2xl p-3">
              <ListIconView
                icon={{ type: 'lucide', name: PRESET_DEFAULT_ICONS[preset] }}
                preset={preset}
                size={32}
              />
              <div className="flex-1">
                <div className="text-sm font-semibold text-primary">{PRESET_LABELS[preset]}</div>
                {isNote && (
                  <div className="text-xs text-faint">
                    {noteFormat === 'canvas' ? 'Свободный текст' : 'Чат с собой'}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
                Название и иконка
              </label>
              <div className="flex gap-2 items-center">
                <button
                  type="button"
                  onClick={() => { haptic.light(); setIconPickerOpen(true); }}
                  className="relative flex-shrink-0"
                  aria-label="Выбрать иконку"
                >
                  <ListIconView
                    icon={{ type: 'lucide', name: iconName }}
                    preset={preset}
                    size={56}
                    customColor={preset === 'custom' ? customColor ?? undefined : undefined}
                  />
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white flex items-center justify-center shadow-md">
                    <Pencil size={10} strokeWidth={2.4} className={PRESET_PENCIL_CLASS[preset]} />
                  </span>
                </button>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isNote
                    ? (noteFormat === 'chat' ? 'Например, Дневник' : 'Например, Рецепт борща')
                    : 'Например, Продукты'}
                  autoFocus
                  maxLength={60}
                  className="flex-1 glass rounded-2xl px-4 py-3 text-primary bg-transparent border-none outline-none"
                />
              </div>
            </div>

            {/* Выбор цвета — только для custom */}
            {preset === 'custom' && (
              <div>
                <label className="text-xs font-bold text-faint uppercase tracking-wider mb-2 block px-1">
                  Цвет
                </label>
                <ColorPicker value={customColor} onChange={setCustomColor} />
              </div>
            )}

            <ThemeRow
              background={background}
              colors={getListColors(preset, customColor)}
              cardStyles={cardStyles}
              onClick={() => setBgPickerOpen(true)}
            />

            {/* Опция превью для заметки */}
            {isNote && (
              <div className="surface rounded-2xl px-4 py-3">
                <Toggle
                  checked={noteShowPreview}
                  onChange={(v) => { haptic.light(); setNoteShowPreview(v); }}
                  label="Показывать превью в карточке"
                  description={
                    noteFormat === 'chat'
                      ? 'Вместо счётчика сообщений — текст последнего'
                      : 'Вместо названия — первые строки заметки'
                  }
                />
              </div>
            )}

            {/* Тогглы видимости полей — не для заметок */}
            {!isNote && (
              <div>
                <label className="text-xs font-bold text-faint uppercase tracking-wider mb-2 block px-1">
                  Что показывать
                </label>
                <div className="space-y-1">
                  {visibleToggles.map(({ key, label, description }) => (
                    <div key={key} className="surface rounded-2xl px-4 py-3">
                      <Toggle
                        checked={config[key]}
                        onChange={(v) => { haptic.light(); setConfig({ ...config, [key]: v }); }}
                        label={label}
                        description={description}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onPointerDown={keepButtonTap}
              onMouseDown={keepButtonTap}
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
              {isNote ? 'Создать заметку' : 'Создать список'}
            </button>
          </div>
        )}
      </Sheet>

      <IconPickerSheet
        open={iconPickerOpen}
        onClose={() => setIconPickerOpen(false)}
        selected={iconName}
        onSelect={setIconName}
        type="list"
        preset={preset}
        customColor={preset === 'custom' ? customColor : null}
      />

      <ListThemeSheet
        open={bgPickerOpen}
        onClose={() => setBgPickerOpen(false)}
        preset={preset}
        colors={getListColors(preset, customColor)}
        background={background}
        onBackgroundChange={setBackground}
        cardStyles={cardStyles}
        onCardStylesChange={setCardStyles}
      />
    </>
  );
}
