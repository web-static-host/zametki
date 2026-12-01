import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { useSettingsStore } from '@/stores/settingsStore';

const isNative = (() => {
  try {
    return typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.();
  } catch {
    return false;
  }
})();

export const haptic = {
  light: async () => {
    if (!isNative || !useSettingsStore.getState().vibrationEnabled) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {}
  },
  medium: async () => {
    if (!isNative || !useSettingsStore.getState().vibrationEnabled) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch {}
  },
  heavy: async () => {
    if (!isNative || !useSettingsStore.getState().vibrationEnabled) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Heavy });
    } catch {}
  },
  selection: async () => {
    if (!isNative || !useSettingsStore.getState().vibrationEnabled) return;
    try {
      await Haptics.selectionStart();
      await Haptics.selectionEnd();
    } catch {}
  },
};
