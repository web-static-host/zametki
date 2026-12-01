import { useState } from 'react';
import { Ban, Check, ChevronRight, ImagePlus, Moon, Sun } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { haptic } from '@/lib/haptics';
import {
  BACKGROUNDS, DEFAULT_CUSTOM_DIM, deleteCustomBackground, getBackgroundStyle,
  getSurfaceVars, pickCustomBackground, sameBackground,
} from '@/lib/backgrounds';
import { useCustomBackgroundUri, useIsDark } from '@/lib/use-list-background';
import { PRESET_LABELS, type CardStyle, type CardStyles, type ListBackground, type ListPreset } from '@/types';

const THUMB_SCALE = 0.45;

/** Подписи плиток «Цвет пунктов» (заголовок раздела даёт контекст: «Цвет пунктов — списка / темы»). */
const CARD_STYLE_LABELS: Record<CardStyle, string> = {
  color: 'Списка',
  solid: 'Темы',
};

const CARD_STYLES: CardStyle[] = ['color', 'solid'];
const THEMES: Array<{ key: keyof CardStyles; label: string; Icon: typeof Sun }> = [
  { key: 'light', label: 'Светлая', Icon: Sun },
  { key: 'dark', label: 'Тёмная', Icon: Moon },
];

interface ThumbProps {
  bg: ListBackground;
  colors: [string, string];
  cardStyle: CardStyle;
  className?: string;
  /** Условные «пункты» поверх фона — полосками (миниатюра) или с текстом (крупное превью). */
  rows?: 'bars' | 'text' | 'none';
  scale?: number;
  /** Нарисовать в заданной теме, а не в текущей (плитки «Светлая» / «Тёмная»). */
  dark?: boolean;
}

/** Миниатюра списка: фон + плашки пунктов выбранного цвета. */
export function ListThemeThumb({
  bg, colors, cardStyle, className = '', rows = 'bars', scale = THUMB_SCALE, dark: forceDark,
}: ThumbProps) {
  const appDark = useIsDark();
  const dark = forceDark ?? appDark;
  const customUri = useCustomBackgroundUri(bg);
  const style = {
    ...getBackgroundStyle(bg, colors, dark, { scale, customUri }),
    ...getSurfaceVars(colors, dark, cardStyle),
  };
  return (
    <div className={`relative overflow-hidden ${className}`} style={style}>
      {rows === 'bars' && (
        <div className="absolute inset-x-2 top-2.5 space-y-1.5">
          {[0.85, 0.65, 0.75].map((w, i) => (
            <div key={i} className="list-card h-3 rounded-md flex items-center px-1.5" style={{ width: `${w * 100}%` }}>
              <div className="h-1 rounded-full w-3/5 opacity-60" style={{ background: 'var(--item-fg)' }} />
            </div>
          ))}
        </div>
      )}
      {rows === 'text' && (
        <div className="absolute inset-x-3 top-3 space-y-1.5">
          {['Молоко', 'Хлеб', 'Яблоки', 'Сыр'].map((n) => (
            <div key={n} className="list-card rounded-xl px-2.5 py-2 flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-full border-2 opacity-60 flex-shrink-0" style={{ borderColor: 'var(--item-fg)' }} />
              <span className="text-xs" style={{ color: 'var(--item-fg)' }}>{n}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ThemeRowProps {
  background: ListBackground;
  colors: [string, string];
  cardStyles: CardStyles;
  onClick: () => void;
}

/** Строка «Тема» в создании/настройках списка: миниатюра + «Фон и цвет пунктов». */
export function ThemeRow({ background, colors, cardStyles, onClick }: ThemeRowProps) {
  const dark = useIsDark();
  return (
    <div>
      <label className="text-xs font-bold text-faint uppercase tracking-wider mb-1.5 block px-1">
        Тема
      </label>
      <button
        type="button"
        onClick={() => { haptic.light(); onClick(); }}
        className="w-full glass rounded-2xl p-2.5 flex items-center gap-3 text-left"
      >
        <ListThemeThumb bg={background} colors={colors} cardStyle={cardStyles[dark ? 'dark' : 'light']} scale={0.3}
          className="w-[88px] h-[58px] rounded-xl flex-shrink-0 border border-[var(--border-subtle)]" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-primary">Фон и цвет пунктов</div>
          <div className="text-xs text-faint mt-0.5">Как будет выглядеть список</div>
        </div>
        <ChevronRight size={16} className="text-faint flex-shrink-0" />
      </button>
    </div>
  );
}

function SelectMark({ small = false }: { small?: boolean }) {
  return (
    <span className={[
      'absolute rounded-full bg-teal-500 text-white flex items-center justify-center',
      small ? 'bottom-1.5 right-1.5 w-4 h-4' : 'bottom-2 right-2 w-5 h-5',
    ].join(' ')}>
      <Check size={small ? 10 : 12} strokeWidth={3} />
    </span>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">{children}</h3>
  );
}

interface CardStylesPickerProps {
  value: CardStyles;
  onChange: (v: CardStyles) => void;
  background: ListBackground;
  colors: [string, string];
}

/**
 * «Цвет пунктов» для светлой и тёмной темы — четыре квадратные плитки в ряд:
 * две под «Светлая», две под «Тёмная». Плитки рисуются в своей теме,
 * независимо от того, какая тема включена сейчас.
 */
export function CardStylesPicker({ value, onChange, background, colors }: CardStylesPickerProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {THEMES.map(({ key, label, Icon }) => (
        <div key={key} className="min-w-0">
          <div className="flex items-center justify-center gap-1 pb-1 mb-1.5 border-b border-[var(--border-subtle)] text-faint">
            <Icon size={12} strokeWidth={2.2} />
            <span className="text-[11px] font-semibold">{label}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {CARD_STYLES.map((s) => {
              const selected = value[key] === s;
              return (
                <button key={s} type="button" onClick={() => { haptic.light(); onChange({ ...value, [key]: s }); }}
                  className="flex flex-col gap-1 min-w-0">
                  <div className={[
                    'relative rounded-2xl p-0.5 transition-colors',
                    selected ? 'bg-gradient-to-br from-teal-400 to-cyan-600' : 'bg-transparent',
                  ].join(' ')}>
                    <ListThemeThumb bg={background} colors={colors} cardStyle={s} dark={key === 'dark'} scale={0.3}
                      className="aspect-square rounded-[14px] border border-[var(--border-subtle)]" />
                    {selected && <SelectMark small />}
                  </div>
                  <span className="text-[11px] text-primary font-semibold text-center truncate">{CARD_STYLE_LABELS[s]}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  preset: ListPreset;
  colors: [string, string];
  background: ListBackground;
  onBackgroundChange: (bg: ListBackground) => void;
  cardStyles: CardStyles;
  onCardStylesChange: (v: CardStyles) => void;
  /** Путь своего фото, уже сохранённого в списке — его не удаляем при замене. */
  savedCustomPath?: string | null;
}

/** Шторка «Тема списка»: живое превью, цвет пунктов, фон. */
export function ListThemeSheet({
  open, onClose, preset, colors, background, onBackgroundChange, cardStyles, onCardStylesChange, savedCustomPath,
}: SheetProps) {
  const [picking, setPicking] = useState(false);
  const dark = useIsDark();
  const cardStyle = cardStyles[dark ? 'dark' : 'light'];

  const own = BACKGROUNDS.filter((b) => b.preset === preset);
  const others = BACKGROUNDS.filter((b) => b.preset !== preset);

  const changeBg = (next: ListBackground) => {
    haptic.light();
    // Выбранное, но не сохранённое в списке фото больше не нужно — удаляем файл.
    if (background.type === 'custom' && background.path !== savedCustomPath
        && !(next.type === 'custom' && next.path === background.path)) {
      deleteCustomBackground(background);
    }
    onBackgroundChange(next);
  };

  const pickPhoto = async () => {
    haptic.light();
    setPicking(true);
    const path = await pickCustomBackground();
    setPicking(false);
    if (!path) return;
    changeBg({ type: 'custom', path, dim: background.type === 'custom' ? background.dim : DEFAULT_CUSTOM_DIM });
  };

  const bgTile = (bg: ListBackground, label: string, key: string) => {
    const selected = sameBackground(bg, background);
    return (
      <button key={key} type="button" onClick={() => changeBg(bg)} className="flex flex-col gap-1 text-left min-w-0">
        <div className={[
          'relative rounded-2xl p-0.5 transition-colors',
          selected ? 'bg-gradient-to-br from-teal-400 to-cyan-600' : 'bg-transparent',
        ].join(' ')}>
          <ListThemeThumb bg={bg} colors={colors} cardStyle={cardStyle}
            className="aspect-[3/4] rounded-[14px] border border-[var(--border-subtle)]" />
          {selected && <SelectMark />}
        </div>
        <span className="text-xs text-primary font-semibold px-0.5 truncate">{label}</span>
      </button>
    );
  };

  return (
    <Sheet open={open} onClose={onClose} title="Тема списка">
      <div className="space-y-4 pb-2">
        <ListThemeThumb bg={background} colors={colors} cardStyle={cardStyle} rows="text" scale={0.6}
          className="h-44 rounded-2xl border border-[var(--border-subtle)]" />

        <section>
          <SectionTitle>Цвет пунктов</SectionTitle>
          <CardStylesPicker value={cardStyles} onChange={onCardStylesChange} background={background} colors={colors} />
        </section>

        <section>
          <SectionTitle>Фон · {PRESET_LABELS[preset]}</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            {own.map((b) => bgTile({ type: 'preset', id: b.id }, b.name, b.id))}
          </div>
        </section>

        <section>
          <SectionTitle>Своё</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => changeBg({ type: 'none' })} className="flex flex-col gap-1 text-left">
              <div className={[
                'relative rounded-2xl p-0.5',
                background.type === 'none' ? 'bg-gradient-to-br from-teal-400 to-cyan-600' : 'bg-transparent',
              ].join(' ')}>
                <div className="aspect-[3/4] rounded-[14px] border border-[var(--border-subtle)] flex items-center justify-center text-faint"
                  style={{ background: 'var(--bg-base)' }}>
                  <Ban size={22} />
                </div>
                {background.type === 'none' && <SelectMark />}
              </div>
              <span className="text-xs text-primary font-semibold px-0.5">Без фона</span>
            </button>

            {background.type === 'custom' && bgTile(background, 'Своё фото', 'custom')}

            <button type="button" onClick={pickPhoto} disabled={picking} className="flex flex-col gap-1 text-left">
              <div className="p-0.5">
                <div className="aspect-[3/4] rounded-[14px] border-2 border-dashed border-[var(--border-strong)] flex flex-col items-center justify-center gap-1 text-teal-500">
                  <ImagePlus size={22} />
                </div>
              </div>
              <span className="text-xs text-primary font-semibold px-0.5">
                {background.type === 'custom' ? 'Другое фото' : 'Своё фото'}
              </span>
            </button>
          </div>

          {background.type === 'custom' && (
            <div className="mt-3 surface rounded-2xl px-4 py-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-primary">Приглушить фото</span>
                <span className="text-xs text-faint">{Math.round(background.dim * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={Math.round(background.dim * 100)}
                onChange={(e) => onBackgroundChange({ ...background, dim: Number(e.target.value) / 100 })}
                className="range-accent w-full"
                style={{ ['--val' as string]: `${(background.dim / 0.8) * 100}%` }}
              />
              <div className="text-xs text-faint mt-1.5">
                Чем сильнее, тем лучше читаются пункты поверх фото
              </div>
            </div>
          )}
        </section>

        <section>
          <SectionTitle>Другие фоны</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            {others.map((b) => bgTile({ type: 'preset', id: b.id }, b.name, b.id))}
          </div>
        </section>
      </div>
    </Sheet>
  );
}

/** Цвет пунктов по умолчанию для новых списков (общие настройки приложения). */
export function DefaultCardStylesPicker({ value, onChange }: { value: CardStyles; onChange: (v: CardStyles) => void }) {
  return (
    <CardStylesPicker
      value={value}
      onChange={onChange}
      background={{ type: 'preset', id: 'quick-mix' }}
      colors={['#2dd4bf', '#0891b2']}
    />
  );
}
