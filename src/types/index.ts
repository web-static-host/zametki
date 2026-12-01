export type ListPreset = 'quick' | 'planned' | 'travel' | 'custom' | 'note';

export type ListIcon =
  | { type: 'lucide'; name: string }
  | { type: 'custom'; path: string };

export type NoteFormat = 'canvas' | 'chat';
export type MessageType = 'text' | 'image' | 'file' | 'audio';

export type FolderColor =
  | 'slate' | 'teal' | 'cyan' | 'blue'
  | 'indigo' | 'purple' | 'pink' | 'rose'
  | 'red' | 'orange' | 'amber' | 'emerald';

export const FOLDER_COLOR_GRADIENT: Record<FolderColor, string> = {
  slate:   'linear-gradient(135deg, #94a3b8 0%, #475569 100%)',
  teal:    'linear-gradient(135deg, #2dd4bf 0%, #0d9488 100%)',
  cyan:    'linear-gradient(135deg, #22d3ee 0%, #0891b2 100%)',
  blue:    'linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)',
  indigo:  'linear-gradient(135deg, #818cf8 0%, #4338ca 100%)',
  purple:  'linear-gradient(135deg, #c084fc 0%, #7c3aed 100%)',
  pink:    'linear-gradient(135deg, #f9a8d4 0%, #db2777 100%)',
  rose:    'linear-gradient(135deg, #fda4af 0%, #e11d48 100%)',
  red:     'linear-gradient(135deg, #fca5a5 0%, #dc2626 100%)',
  orange:  'linear-gradient(135deg, #fdba74 0%, #ea580c 100%)',
  amber:   'linear-gradient(135deg, #fcd34d 0%, #d97706 100%)',
  emerald: 'linear-gradient(135deg, #6ee7b7 0%, #059669 100%)',
};

export const FOLDER_COLORS: FolderColor[] = [
  'slate', 'teal', 'cyan', 'blue',
  'indigo', 'purple', 'pink', 'rose',
  'red', 'orange', 'amber', 'emerald',
];

export interface Folder {
  id: string;
  name: string;
  iconName: string;
  color: FolderColor;
  parentFolderId: string | null;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface ListConfig {
  showQuantity: boolean;
  showPrice: boolean;
  showPhoto: boolean;
  showLink: boolean;
  showComment: boolean;
  showTotalSum: boolean;
  parseQuantityFromInput: boolean;
  splitScreenMode: boolean;
  /** Показывать кнопку-корзину на каждой строке (для пресета «Сборы»).
   *  Удалённые пункты падают в раздел «Корзина» внизу, откуда их можно
   *  вернуть или очистить. */
  showDeleteButtons: boolean;
  /** Зачёркнутые (isBought) пункты остаются на месте, а не уезжают вниз.
   *  Для «Сборов»: отметил вещь собранной — она остаётся в списке зачёркнутой.
   *  false (по умолчанию) = старое поведение (уезжают в нижнюю зону). */
  keepCheckedInPlace: boolean;
}

/** Фон открытого списка. Не задан — используется фон по умолчанию для типа
 *  (первый в BACKGROUNDS для пресета), см. src/lib/backgrounds.ts. */
export type ListBackground =
  | { type: 'none' }
  | { type: 'preset'; id: string }
  /** Своё фото. dim — затемнение/осветление 0..0.8 для читаемости пунктов. */
  | { type: 'custom'; path: string; dim: number };

/** Вид пунктов/сообщений поверх фона: 'color' — в цвет списка (по умолчанию),
 *  'solid' — плотные нейтральные карточки. */
export type CardStyle = 'color' | 'solid';

/** Цвет пунктов отдельно для светлой и тёмной темы. */
export interface CardStyles {
  light: CardStyle;
  dark: CardStyle;
}

export interface List {
  id: string;
  name: string;
  icon: ListIcon;
  preset: ListPreset;
  folderId: string | null;
  isFavorite: boolean;
  sortOrder: number;
  config: ListConfig;
  /** Кастомный градиент бирки [светлый, тёмный]. Только для пресета custom.
   *  Если не задан — используется цвет пресета из PRESET_STOPS. */
  customColor?: [string, string];
  background?: ListBackground;
  /** @deprecated Один цвет пунктов на обе темы (было в тестовых сборках) — см. cardStyles. */
  cardStyle?: CardStyle;
  cardStyles?: CardStyles;
  noteContent?: string;
  noteFormat?: NoteFormat;
  noteShowPreview?: boolean;
  notePreview?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ItemReminder {
  type: 'once' | 'recurring';
  scheduledAt: number;
  recurringIntervalDays?: number;
  notificationId: number;
}

export interface ListItem {
  id: string;
  listId: string;
  name: string;
  quantity?: string;
  price?: number;
  photoPath?: string;
  link?: string;
  comment?: string;
  reminder?: ItemReminder;
  isBought: boolean;
  purchasedAt?: number;
  /** Пункт перемещён в «Корзину» (для пресета «Сборы»). Не удалён полностью —
   *  лежит внизу списка, можно вернуть. */
  isTrashed?: boolean;
  trashedAt?: number;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;

  // ===== Поля для медиа-сообщений в чат-заметках =====
  messageType?: MessageType;
  mediaPath?: string;
  mediaMime?: string;
  mediaName?: string;
  mediaSize?: number;
  mediaDuration?: number;
  mediaWidth?: number;
  mediaHeight?: number;
  mediaCompact?: boolean;

  /** Громкость голоса по времени (0..1, ~40 точек) — отрисовывается
   *  в audio-сообщении полосками как в Telegram. Заполняется при записи. */
  mediaWaveform?: number[];
}

export interface AutocompleteEntry {
  id: string;
  name: string;
  preset: ListPreset;
  usageCount: number;
  lastUsedAt: number;
}

export type ViewMode = 'tiles' | 'list';
export type CardSize = 'compact' | 'standard' | 'large';

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  vibrationEnabled: boolean;
  onboardingCompleted: boolean;
  permissionsConfigured: boolean;
  diagnosticLoggingEnabled: boolean;
  catalogViewMode: ViewMode;
  favoritesViewMode: ViewMode;
  /** Размер карточек на экране «Все списки» и «Избранное». Циклически
   *  переключается кнопкой: compact → standard → large. */
  catalogCardSize: CardSize;
  favoritesCardSize: CardSize;
  parseQuantityFromInput: boolean;
  /** Цвет пунктов (для каждой темы), который выбирается при создании нового списка. */
  defaultCardStyles: CardStyles;
  boughtItemsCount: number;
  createdListsCount: number;
  /** @deprecated Старая плашка оценки. Больше не используется — см. review*. */
  ratingPromptShown: boolean;
  /** @deprecated Старая плашка оценки. Больше не используется — см. review*. */
  ratingPromptShownAtCount: number;

  // Окно оценки RuStore (In-app Review) — логика в src/lib/review.ts
  /** Счётчики уже инициализированы (первый запуск версии с новым окном оценки). */
  reviewInitialized: boolean;
  /** Сколько пунктов добавлено за всё время (с момента инициализации). */
  reviewItemsAdded: number;
  /** День первого использования, YYYY-MM-DD — для условия «2 разных дня». */
  reviewFirstUseDay: string | null;
  /** Показать окно при следующем запуске без проверки порогов (опытные пользователи). */
  reviewPending: boolean;
  reviewShownCount: number;
  reviewLastShownAt: number;
  reviewItemsAtLastShow: number;

  // «Что нового» после обновления и предложение обновиться — src/lib/bottom-notices.ts
  /** Версия приложения при прошлом запуске — чтобы понять, что было обновление. */
  lastSeenVersion: string | null;
  /** Версия, для которой ещё показывается плашка «Что нового» (null — не показываем). */
  whatsNewVersion: string | null;
  /** Сколько плашка «Что нового» уже была на экране, мс. */
  whatsNewShownMs: number;
  /** В скольких запусках плашка «Что нового» уже показывалась. */
  whatsNewLaunches: number;
  /** До какого момента не предлагать обновление (после «×» или авто-скрытия). */
  updatePromptSnoozedUntil: number;
}

export const PRESET_LABELS: Record<ListPreset, string> = {
  quick: 'Быстрые покупки', planned: 'Хочу купить',
  travel: 'Сборы', custom: 'Свой список', note: 'Заметка',
};

export const PRESET_DESCRIPTIONS: Record<ListPreset, string> = {
  quick: 'Для похода в магазин — куплено/не куплено в одном касании',
  planned: 'Планируемые покупки — с ценами, ссылками и фото',
  travel: 'Сборы в дорогу, поход, отпуск — простой чек-лист',
  custom: 'Чистый список — настроишь под себя',
  note: 'Произвольный текст или чат с самим собой',
};

export const PRESET_DEFAULT_ICONS: Record<ListPreset, string> = {
  quick: 'ShoppingCart', planned: 'Gem',
  travel: 'Plane', custom: 'FileText', note: 'FileText',
};

export const PRESET_DEFAULTS: Record<ListPreset, ListConfig> = {
  quick: { showQuantity: true, showPrice: false, showPhoto: true, showLink: false,
    showComment: true, showTotalSum: false, parseQuantityFromInput: true, splitScreenMode: true, showDeleteButtons: false, keepCheckedInPlace: false },
  planned: { showQuantity: true, showPrice: true, showPhoto: true, showLink: true,
    showComment: true, showTotalSum: true, parseQuantityFromInput: true, splitScreenMode: true, showDeleteButtons: true, keepCheckedInPlace: false },
  travel: { showQuantity: true, showPrice: false, showPhoto: true, showLink: false,
    showComment: true, showTotalSum: false, parseQuantityFromInput: true, splitScreenMode: true, showDeleteButtons: true, keepCheckedInPlace: false },
  custom: { showQuantity: false, showPrice: false, showPhoto: false, showLink: false,
    showComment: false, showTotalSum: false, parseQuantityFromInput: false, splitScreenMode: false, showDeleteButtons: false, keepCheckedInPlace: false },
  note: { showQuantity: false, showPrice: false, showPhoto: false, showLink: false,
    showComment: false, showTotalSum: false, parseQuantityFromInput: false, splitScreenMode: false, showDeleteButtons: false, keepCheckedInPlace: false },
};

export function normalizeListConfig(preset: ListPreset, config?: Partial<ListConfig>): ListConfig {
  const merged = { ...PRESET_DEFAULTS[preset], ...config };
  if (preset === 'quick') {
    return {
      ...merged,
      showPrice: false,
      showTotalSum: false,
      showLink: false,
      showDeleteButtons: false,
    };
  }
  if (preset === 'travel') {
    return {
      ...merged,
      showPrice: false,
      showTotalSum: false,
      showLink: false,
    };
  }
  return merged;
}

export interface BackupFile {
  version: 1;
  exportedAt: number;
  appVersion: string;
  data: {
    folders: Folder[];
    lists: List[];
    items: ListItem[];
    autocomplete: AutocompleteEntry[];
    settings: Settings;
    media: Array<{
      path: string;
      data: string;
    }>;
  };
}
