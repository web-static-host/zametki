import { ListIconView } from './list-icon-view';
import { PRESET_DEFAULT_ICONS, type ListPreset } from '@/types';

interface Props {
  preset: ListPreset;
  size?: number;
}

/**
 * Мини-бирка пресета — обёртка над ListIconView с дефолтной иконкой пресета.
 *
 * Раньше здесь была собственная реализация с локальными Record-таблицами
 * PRESET_COLORS / PRESET_LUCIDE — её приходилось обновлять каждый раз
 * при добавлении нового пресета. Теперь источник правды один: ListIconView
 * для цвета (PRESET_STOPS внутри) и types/index.ts для иконки (PRESET_DEFAULT_ICONS).
 *
 * Все существующие вызовы вида <PresetIcon preset={p} size={44} /> продолжают
 * работать как раньше — рендерится бирка с градиентом и контурной иконкой.
 */
export function PresetIcon({ preset, size = 44 }: Props) {
  return (
    <ListIconView
      icon={{ type: 'lucide', name: PRESET_DEFAULT_ICONS[preset] }}
      preset={preset}
      size={size}
    />
  );
}
