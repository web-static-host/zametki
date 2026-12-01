import { Check } from 'lucide-react';
import { haptic } from '@/lib/haptics';

/**
 * Палитра градиентов для кастомного списка. Каждый цвет — пара [светлый, тёмный]
 * для линейного градиента бирки. null = «по умолчанию» (серый цвет пресета custom).
 */
export const CUSTOM_COLORS: Array<{ name: string; value: [string, string] }> = [
  { name: 'Бирюза',   value: ['#2dd4bf', '#0891b2'] },
  { name: 'Изумруд',  value: ['#6ee7b7', '#059669'] },
  { name: 'Небо',     value: ['#38bdf8', '#2563eb'] },
  { name: 'Индиго',   value: ['#818cf8', '#4338ca'] },
  { name: 'Фиолет',   value: ['#c084fc', '#7c3aed'] },
  { name: 'Розовый',  value: ['#f9a8d4', '#db2777'] },
  { name: 'Коралл',   value: ['#fda4af', '#e11d48'] },
  { name: 'Красный',  value: ['#fca5a5', '#dc2626'] },
  { name: 'Оранж',    value: ['#fdba74', '#ea580c'] },
  { name: 'Янтарь',   value: ['#fcd34d', '#d97706'] },
  { name: 'Серый',    value: ['#64748b', '#475569'] },
  { name: 'Графит',   value: ['#94a3b8', '#334155'] },
];

interface Props {
  /** Текущий выбранный цвет (пара значений) или null = по умолчанию */
  value: [string, string] | null;
  onChange: (color: [string, string] | null) => void;
}

export function ColorPicker({ value, onChange }: Props) {
  const isSelected = (c: [string, string]) =>
    value !== null && value[0] === c[0] && value[1] === c[1];

  return (
    <div className="grid grid-cols-6 gap-2">
      {CUSTOM_COLORS.map((c) => {
        const selected = isSelected(c.value);
        return (
          <button
            key={c.name}
            type="button"
            onClick={() => { haptic.light(); onChange(selected ? null : c.value); }}
            className="aspect-square rounded-xl flex items-center justify-center relative"
            style={{
              background: `linear-gradient(135deg, ${c.value[0]} 0%, ${c.value[1]} 100%)`,
            }}
            aria-label={c.name}
          >
            {selected && (
              <Check size={18} className="text-white drop-shadow" strokeWidth={3} />
            )}
          </button>
        );
      })}
    </div>
  );
}
