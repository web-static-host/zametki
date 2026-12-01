import { Capacitor, registerPlugin } from '@capacitor/core';
import { useSettingsStore } from '@/stores/settingsStore';
import { useBottomNoticeStore } from '@/stores/bottomNoticeStore';
import { APP_VERSION, compareVersions } from '@/lib/app-version';
import { changesFor } from '@/lib/changelog';

/**
 * Ненавязчивые плашки над нижним меню (компонент BottomNotice):
 *
 * 1. «Что нового в X» — после обновления приложения (не на свежей установке).
 *    Пропадает после нажатия / «×» / сама: суммарно минута на экране или 3 запуска.
 * 2. «Доступна новая версия» — через RuStore In-app Updates (FLEXIBLE).
 *    После «×» или минуты на экране — не предлагаем 3 дня.
 * 3. «Обновление готово · Перезапустить» — когда новая версия скачана.
 *
 * Показывается одна плашка: готово > доступно > что нового. Объявление из
 * удалённого конфига (AnnouncementBanner) важнее всех.
 */

interface RuStoreUpdatePlugin {
  checkUpdate(): Promise<{ available: boolean; installStatus: number; versionName?: string; whatsNew?: string }>;
  startUpdate(): Promise<{ resultCode: number }>;
  completeUpdate(): Promise<void>;
  addListener(event: 'installState', cb: (s: { status: number }) => void): Promise<{ remove: () => void }>;
}

const RuStoreUpdate = registerPlugin<RuStoreUpdatePlugin>('RuStoreUpdate');

// InstallStatus из RuStore SDK
const STATUS_DOWNLOADED = 1;
const STATUS_DOWNLOADING = 2;
const STATUS_PENDING = 5;

export const NOTICE_MAX_VISIBLE_MS = 60 * 1000;
const WHATS_NEW_MAX_LAUNCHES = 3;
const UPDATE_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

let listenerAdded = false;

/**
 * Один раз за холодный старт, после загрузки данных: заметить обновление
 * приложения. hasData — есть ли у пользователя списки (у тех, кто обновился
 * с версии без этой функции, lastSeenVersion ещё нет).
 */
export function detectAppUpdate(hasData: boolean) {
  const s = useSettingsStore.getState();
  const last = s.lastSeenVersion;
  if (last === APP_VERSION) return;
  const updated = last ? compareVersions(APP_VERSION, last) > 0 : hasData;
  s.update({
    lastSeenVersion: APP_VERSION,
    ...(updated && changesFor(APP_VERSION).length > 0
      ? { whatsNewVersion: APP_VERSION, whatsNewShownMs: 0, whatsNewLaunches: 0 }
      : {}),
  });
}

/** «Запуск» (холодный старт или возврат после долгого перерыва). */
export function onNoticesLaunch() {
  const s = useSettingsStore.getState();
  if (s.whatsNewVersion) {
    const launches = s.whatsNewLaunches + 1;
    if (launches > WHATS_NEW_MAX_LAUNCHES || s.whatsNewVersion !== APP_VERSION) {
      s.update({ whatsNewVersion: null });
    } else {
      s.update({ whatsNewLaunches: launches });
    }
  }
  checkForUpdate();
}

function setUpdate(patch: Partial<ReturnType<typeof useBottomNoticeStore.getState>['update']>) {
  const st = useBottomNoticeStore.getState();
  st.set({ update: { ...st.update, ...patch } });
}

function applyInstallStatus(status: number) {
  if (status === STATUS_DOWNLOADED) setUpdate({ status: 'downloaded' });
  else if (status === STATUS_DOWNLOADING || status === STATUS_PENDING) setUpdate({ status: 'downloading' });
}

async function checkForUpdate() {
  if (!Capacitor.isNativePlatform()) return;
  if (!listenerAdded) {
    listenerAdded = true;
    RuStoreUpdate.addListener('installState', (s) => applyInstallStatus(s.status)).catch(() => {});
  }
  try {
    const info = await RuStoreUpdate.checkUpdate();
    if (info.installStatus === STATUS_DOWNLOADED) {
      setUpdate({ status: 'downloaded', versionName: info.versionName, whatsNew: info.whatsNew });
      return;
    }
    if (!info.available) return;
    const snoozed = Date.now() < (useSettingsStore.getState().updatePromptSnoozedUntil ?? 0);
    if (snoozed && useBottomNoticeStore.getState().update.status === 'none') return;
    setUpdate({ status: 'available', versionName: info.versionName, whatsNew: info.whatsNew });
  } catch {
    // Нет RuStore / не авторизован / приложение не из RuStore — просто молчим.
  }
}

export async function startAppUpdate() {
  try {
    const { resultCode } = await RuStoreUpdate.startUpdate();
    // RESULT_OK (-1) — пользователь согласился, дальше статус придёт через installState.
    if (resultCode === -1) setUpdate({ status: 'downloading' });
  } catch {
    snoozeUpdate();
  }
}

export async function completeAppUpdate() {
  try {
    await RuStoreUpdate.completeUpdate();
  } catch {
    // Если не вышло — плашка останется, можно нажать ещё раз.
  }
}

/** «×» или авто-скрытие предложения обновиться — не беспокоим 3 дня. */
export function snoozeUpdate() {
  useSettingsStore.getState().update({ updatePromptSnoozedUntil: Date.now() + UPDATE_SNOOZE_MS });
  setUpdate({ status: 'none' });
}

export function dismissWhatsNew() {
  useSettingsStore.getState().update({ whatsNewVersion: null });
}

/** Время, пока «Что нового» на экране; после минуты — прячем. */
export function addWhatsNewShownMs(ms: number) {
  const s = useSettingsStore.getState();
  if (!s.whatsNewVersion) return;
  const total = s.whatsNewShownMs + ms;
  if (total >= NOTICE_MAX_VISIBLE_MS) s.update({ whatsNewVersion: null });
  else s.update({ whatsNewShownMs: total });
}
