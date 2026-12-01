export interface AnnouncementConfig {
  enabled: boolean;
  title: string;
  message: string;
  buttonText?: string;
  urls?: Record<string, string>;
  targetVersion?: string;
  dismissible?: boolean;
}

export interface AdSlotConfig {
  enabled: boolean;
  unitId?: string;
  frequency?: number;
}

export type AdSlotId =
  | 'favorites_top'
  | 'lists_top'
  | 'list_top'
  | 'list_before_bottom';

export interface RemoteConfig {
  version: number;
  ads: {
    enabled: boolean;
    network?: 'admob' | 'yandex' | 'applovin';
    slots: Record<AdSlotId, AdSlotConfig>;
  };
  announcement?: AnnouncementConfig;
  minAppVersion?: string;
}

export const DEFAULT_CONFIG: RemoteConfig = {
  version: 1,
  ads: {
    enabled: false,
    slots: {
      favorites_top: { enabled: false },
      lists_top: { enabled: false },
      list_top: { enabled: false },
      list_before_bottom: { enabled: false },
    },
  },
  announcement: { enabled: false, title: '', message: '' },
};

const CONFIG_URL = 'https://raw.githubusercontent.com/web-static-host/kitchen-timer/refs/heads/master/lists-ads.json';
const CACHE_KEY = 'lists-notes-remote-config';
const FETCH_TIMEOUT_MS = 5000;

function readCache(): RemoteConfig | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeCache(config: RemoteConfig) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(config));
  } catch {}
}

function normalize(raw: any): RemoteConfig {
  const slots = DEFAULT_CONFIG.ads.slots;
  return {
    version: typeof raw?.version === 'number' ? raw.version : 1,
    ads: {
      enabled: !!raw?.ads?.enabled,
      network: raw?.ads?.network,
      slots: {
        favorites_top: { ...slots.favorites_top, ...(raw?.ads?.slots?.favorites_top ?? {}) },
        lists_top: { ...slots.lists_top, ...(raw?.ads?.slots?.lists_top ?? {}) },
        list_top: { ...slots.list_top, ...(raw?.ads?.slots?.list_top ?? {}) },
        list_before_bottom: { ...slots.list_before_bottom, ...(raw?.ads?.slots?.list_before_bottom ?? {}) },
      },
    },
    announcement: raw?.announcement
      ? {
          enabled: !!raw.announcement.enabled,
          title: raw.announcement.title ?? '',
          message: raw.announcement.message ?? '',
          buttonText: raw.announcement.buttonText,
          urls: raw.announcement.urls ?? {},
          targetVersion: raw.announcement.targetVersion,
          dismissible: raw.announcement.dismissible !== false,
        }
      : DEFAULT_CONFIG.announcement,
    minAppVersion: raw?.minAppVersion,
  };
}

export async function fetchRemoteConfig(): Promise<RemoteConfig> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(CONFIG_URL, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const normalized = normalize(await res.json());
    writeCache(normalized);
    return normalized;
  } catch {}

  return readCache() ?? DEFAULT_CONFIG;
}
