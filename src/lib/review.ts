import { Capacitor, registerPlugin } from '@capacitor/core';
import { useSettingsStore } from '@/stores/settingsStore';

/**
 * Окно оценки RuStore (In-app Review SDK) — показывается прямо в приложении.
 *
 * Правила показа:
 * - 1-й показ: добавлено ≥ 10 пунктов (в любых списках) и приложение
 *   использовалось минимум в 2 разных дня;
 * - 2-й и 3-й: прошло ≥ 30 дней с прошлого показа и добавлено ещё ≥ 20 пунктов;
 * - максимум 3 показа за всё время.
 *
 * Окно никогда не всплывает в момент работы со списком: условия проверяются
 * только при запуске приложения (холодный старт или возврат из фона после
 * долгого перерыва), с задержкой, на главном экране — см. App.tsx.
 */

interface RuStoreReviewPlugin {
  requestReview(): Promise<{ shown: boolean }>;
}

const RuStoreReview = registerPlugin<RuStoreReviewPlugin>('RuStoreReview');

const FIRST_SHOW_ITEMS = 10;
const NEXT_SHOW_ITEMS = 20;
const NEXT_SHOW_DAYS = 30;
const MAX_SHOWS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export const RUSTORE_APP_URL = 'rustore://apps.rustore.ru/app/com.lists.app';

function today(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Вызывается один раз после загрузки данных. Новые счётчики стартуют с нуля
 * у всех (старые ratingPrompt* игнорируются). Тем, у кого уже есть списки,
 * сразу ставим reviewPending — окно появится при следующем запуске.
 */
export function initReviewCounters(hasData: boolean) {
  const s = useSettingsStore.getState();
  if (s.reviewInitialized) return;
  s.update({
    reviewInitialized: true,
    reviewFirstUseDay: today(),
    reviewPending: hasData,
  });
}

export function trackItemAdded() {
  const s = useSettingsStore.getState();
  s.update({ reviewItemsAdded: (s.reviewItemsAdded ?? 0) + 1 });
}

export function shouldShowReview(): boolean {
  if (!Capacitor.isNativePlatform()) return false;
  const s = useSettingsStore.getState();
  if (!s.reviewInitialized) return false;
  if (s.reviewShownCount >= MAX_SHOWS) return false;

  if (s.reviewShownCount === 0) {
    if (s.reviewPending) return true;
    return (
      s.reviewItemsAdded >= FIRST_SHOW_ITEMS &&
      !!s.reviewFirstUseDay &&
      s.reviewFirstUseDay !== today()
    );
  }

  return (
    Date.now() - s.reviewLastShownAt >= NEXT_SHOW_DAYS * DAY_MS &&
    s.reviewItemsAdded - s.reviewItemsAtLastShow >= NEXT_SHOW_ITEMS
  );
}

/** Автоматический показ по правилам. Ошибки SDK молча игнорируются. */
export async function showReviewAuto() {
  const s = useSettingsStore.getState();
  s.update({
    reviewPending: false,
    reviewShownCount: s.reviewShownCount + 1,
    reviewLastShownAt: Date.now(),
    reviewItemsAtLastShow: s.reviewItemsAdded,
  });
  try {
    await RuStoreReview.requestReview();
  } catch (e) {
    // Отзыв уже оставлен — больше не беспокоим.
    if ((e as { code?: string })?.code === 'RuStoreReviewExists') {
      useSettingsStore.getState().update({ reviewShownCount: MAX_SHOWS });
    }
  }
}

/**
 * Ручной вызов из настроек: сначала окно RuStore, если не вышло —
 * открываем страницу приложения в RuStore.
 */
export async function requestReviewManual() {
  if (Capacitor.isNativePlatform()) {
    try {
      await RuStoreReview.requestReview();
      return;
    } catch {
      // fallback ниже
    }
  }
  window.open(RUSTORE_APP_URL, '_blank');
}
