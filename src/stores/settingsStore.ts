import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Preferences } from '@capacitor/preferences';
import type { Settings } from '@/types';

interface SettingsStore extends Settings {
  update: (partial: Partial<Settings>) => void;
  reset: () => void;
}

const defaults: Settings = {
  theme: 'system',
  vibrationEnabled: false,
  onboardingCompleted: false,
  permissionsConfigured: false,
  diagnosticLoggingEnabled: false,

  // Каталог по умолчанию в виде списка — компактнее, если списков много.
  // Избранное по умолчанию плитками — обычно там 2–6 списков, плитки красивее.
  catalogViewMode: 'list',
  favoritesViewMode: 'tiles',

  // Размер карточек по умолчанию — стандартный на обоих экранах.
  catalogCardSize: 'standard',
  favoritesCardSize: 'standard',

  // Поведение строки ввода: false — два поля (название + количество),
  // true — одно поле с парсингом «молоко 2 л».
  parseQuantityFromInput: false,

  // Цвет пунктов поверх фона списка для НОВЫХ списков, отдельно для светлой и тёмной
  // темы: в цвет списка или нейтральные «в цвет темы». На уже созданные не влияет;
  // в списке выбирается своё (List.cardStyles).
  defaultCardStyles: { light: 'color', dark: 'color' },

  // Rating prompt
  boughtItemsCount: 0,
  createdListsCount: 0,
  ratingPromptShown: false,
  ratingPromptShownAtCount: 0,

  // RuStore In-app Review
  reviewInitialized: false,
  reviewItemsAdded: 0,
  reviewFirstUseDay: null,
  reviewPending: false,
  reviewShownCount: 0,
  reviewLastShownAt: 0,
  reviewItemsAtLastShow: 0,

  // «Что нового» / обновление
  lastSeenVersion: null,
  whatsNewVersion: null,
  whatsNewShownMs: 0,
  whatsNewLaunches: 0,
  updatePromptSnoozedUntil: 0,
};

// Функция для синхронизации темы с нативной частью Android
const syncThemeToNative = async (theme: string) => {
  try {
    await Preferences.set({ key: 'app_theme', value: theme });
  } catch (e) {
    console.error('Failed to sync theme to native preferences', e);
  }
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...defaults,
      update: (partial) => {
        set((s) => {
          const next = { ...s, ...partial };
          if (partial.theme !== undefined && partial.theme !== s.theme) {
            syncThemeToNative(partial.theme);
          }
          return next;
        });
      },
      reset: () => {
        set(defaults);
        syncThemeToNative(defaults.theme);
      },
    }),
    {
      // ВАЖНО: имя ключа изменено с 'kitchen-timer-settings' на 'lists-app-settings'.
      // Это чтобы при установке приложения «Списки» на устройство, где раньше стоял
      // «Кухонный таймер», не подхватились его настройки.
      name: 'lists-app-settings',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
