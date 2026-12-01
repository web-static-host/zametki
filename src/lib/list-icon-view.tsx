import { useId } from 'react';
import { ICON_MAP } from './icon-map';
import type { ListIcon as ListIconType, ListPreset } from '@/types';

interface Props {
  icon: ListIconType;
  preset: ListPreset;
  size?: number;
  /** Кастомный градиент [светлый, тёмный]. Переопределяет цвет пресета.
   *  Используется для пресета custom со своим выбранным цветом. */
  customColor?: [string, string];
}

export const PRESET_STOPS: Record<ListPreset, [string, string]> = {
  quick:   ['#2dd4bf', '#0891b2'],
  planned: ['#a855f7', '#6366f1'],
  travel:  ['#fb923c', '#f97316'],
  custom:  ['#64748b', '#475569'],
  /** Заметка — небесный: светлый sky-400 → насыщенный blue-600.
   *  Вариант A из обсуждения цветов бирки. */
  note:    ['#38bdf8', '#2563eb'],
};

const TAG_PATH =
  'M14 6 C14 4, 16 4, 18 4 L30 4 C32 4, 34 4, 34 6 L42 38 C42 42, 38 44, 34 44 L14 44 C10 44, 6 42, 6 38 Z';

export function ListIconView({ icon, preset, size = 44, customColor }: Props) {
  const [stop0, stop1] = customColor ?? PRESET_STOPS[preset];
  const rawId = useId().replace(/:/g, '');
  const gradId = `tag-grad-${rawId}`;

  if (icon.type !== 'lucide') {
    return (
      <div
        className="flex items-center justify-center rounded-2xl flex-shrink-0"
        style={{
          width: size,
          height: size,
          background: `linear-gradient(135deg, ${stop0} 0%, ${stop1} 100%)`,
        }}
      >
        <span style={{ fontSize: size * 0.5 }}>🖼️</span>
      </div>
    );
  }

  const Icon = ICON_MAP[icon.name] || ICON_MAP.HelpCircle;
  const iconSize = size * 0.40;
  const iconTop = size * 0.625 - iconSize / 2;

  return (
    <div
      className="relative flex-shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        style={{ display: 'block' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stop0} />
            <stop offset="100%" stopColor={stop1} />
          </linearGradient>
        </defs>
        <path d={TAG_PATH} fill={`url(#${gradId})`} />
        <circle cx="24" cy="11" r="2.5" fill="rgba(255, 255, 255, 0.4)" />
      </svg>

      <div
        className="absolute flex justify-center items-center"
        style={{
          left: 0,
          right: 0,
          top: iconTop,
          height: iconSize,
        }}
      >
        <Icon size={iconSize} color="white" strokeWidth={1.8} />
      </div>
    </div>
  );
}
