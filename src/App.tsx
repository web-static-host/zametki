import { useEffect, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard } from '@capacitor/keyboard';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { BottomNav, type Tab } from '@/components/layout/BottomNav';
import { FavoritesScreen } from '@/screens/FavoritesScreen';
import { ListsScreen } from '@/screens/ListsScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { ListDetailView } from '@/components/lists/ListDetailView';
import { NoteDetailView } from '@/components/lists/NoteDetailView';
import { NoteChatView } from '@/components/lists/NoteChatView';
import { SearchView } from '@/components/SearchView';
import { useSettingsStore } from '@/stores/settingsStore';
import { useRemoteConfigStore } from '@/stores/remoteConfigStore';
import { useListsStore } from '@/stores/listsStore';
import { consumeBack } from '@/lib/back-handler';
import { AnnouncementBanner } from '@/components/ads/AnnouncementBanner';
import { initReviewCounters, shouldShowReview, showReviewAuto } from '@/lib/review';
import { detectAppUpdate, onNoticesLaunch } from '@/lib/bottom-notices';
import { useBottomNoticeStore } from '@/stores/bottomNoticeStore';
import { BottomNotice } from '@/components/BottomNotice';

/** Задержка перед окном оценки после запуска — чтобы не всплывало поверх сплэша. */
const REVIEW_DELAY_MS = 2500;
/** Возврат из фона считается «новым запуском», если приложение было свёрнуто дольше. */
const REVIEW_RESUME_AFTER_MS = 30 * 60 * 1000;

declare global {
  interface Window {
    AndroidSystemBars?: {
      setNavigationBarDark: (isDark: boolean) => void;
    };
  }
}

export function App() {
  const [tab, setTab] = useState<Tab>('favorites');
  const [openedListId, setOpenedListId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const theme = useSettingsStore((s) => s.theme);
  const loadAll = useListsStore((s) => s.loadAll);

  const openedList = useListsStore((s) =>
    openedListId ? s.lists.find((l) => l.id === openedListId) : null
  );

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
  }, []);

  /**
   * Расчёт высоты клавиатуры через @capacitor/keyboard.
   *
   * Native плагин вызывается из Android и точно знает реальную высоту
   * клавиатуры — это самый надёжный источник на любом устройстве и оболочке
   * (HyperOS, OriginOS, AOSP). Раньше использовался visualViewport, но он
   * нестабилен в overlay-режиме статусбара.
   *
   * Конфиг должен быть Keyboard.resize: 'none' — иначе Android тоже пытается
   * сжать WebView, и получается двойной учёт высоты.
   *
   * Web fallback — visualViewport (для разработки в браузере).
   */
  useEffect(() => {
    document.documentElement.style.setProperty('--kb-h', '0px');
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const apply = (t: 'light' | 'dark') => {
      root.classList.remove('light', 'dark');
      root.classList.add(t);
      root.style.colorScheme = t;
      if (Capacitor.isNativePlatform()) {
        StatusBar.setStyle({
          style: t === 'dark' ? Style.Dark : Style.Light,
        }).catch(() => {});
        window.AndroidSystemBars?.setNavigationBarDark(t === 'dark');
      }
    };
    const applyCurrentTheme = () => {
      if (useSettingsStore.getState().theme === 'system') {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        apply(mq.matches ? 'dark' : 'light');
        return;
      }
      apply(useSettingsStore.getState().theme as 'light' | 'dark');
    };
    let resumeListener: any = null;
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          applyCurrentTheme();
        }
      }).then(l => { resumeListener = l; });
    }

    const handleWindowResume = () => applyCurrentTheme();
    const handleVisibilityChange = () => {
      if (!document.hidden) applyCurrentTheme();
    };
    window.addEventListener('focus', handleWindowResume);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      apply(mq.matches ? 'dark' : 'light');
      const listener = (e: MediaQueryListEvent) => apply(e.matches ? 'dark' : 'light');
      if ('addEventListener' in mq) {
        mq.addEventListener('change', listener);
      } else {
        (mq as MediaQueryList & { addListener: (listener: (e: MediaQueryListEvent) => void) => void }).addListener(listener);
      }
      return () => {
        if ('removeEventListener' in mq) {
          mq.removeEventListener('change', listener);
        } else {
          (mq as MediaQueryList & { removeListener: (listener: (e: MediaQueryListEvent) => void) => void }).removeListener(listener);
        }
        window.removeEventListener('focus', handleWindowResume);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        resumeListener?.remove();
      };
    }
    apply(theme);
    return () => {
      window.removeEventListener('focus', handleWindowResume);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resumeListener?.remove();
    };
  }, [theme]);

  const loadPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    loadPromiseRef.current = loadAll();
    useRemoteConfigStore.getState().load().catch(() => {});
    // Hide splash screen after React has mounted and data loading has started.
    // The delay ensures the UI is painted before the splash fades.
    setTimeout(() => {
      SplashScreen.hide().catch(() => {});
    }, 500);
  }, [loadAll]);

  const stateRef = useRef({ tab, openedListId, searchOpen });
  useEffect(() => {
    stateRef.current = { tab, openedListId, searchOpen };
  }, [tab, openedListId, searchOpen]);

  useEffect(() => {
    let removeListener: (() => void) | null = null;
    CapacitorApp.addListener('backButton', () => {
      if (consumeBack()) return;
      if (stateRef.current.searchOpen) { setSearchOpen(false); return; }
      if (stateRef.current.openedListId) { setOpenedListId(null); return; }
      if (stateRef.current.tab !== 'favorites') { setTab('favorites'); return; }
      CapacitorApp.minimizeApp().catch(() => {});
    })
      .then((l) => { removeListener = () => l.remove(); })
      .catch(() => {});
    return () => { removeListener?.(); };
  }, []);

  /**
   * Окно оценки RuStore. Проверяется только при запуске (холодный старт или
   * возврат из фона после 30+ минут), с задержкой и только на главном экране —
   * чтобы не мешать работе со списком. Правила — в src/lib/review.ts.
   */
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let backgroundedAt = 0;

    const scheduleReview = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const { openedListId, searchOpen } = stateRef.current;
        if (openedListId || searchOpen || document.hidden) return;
        // Над меню уже плашка «Обновление» / «Что нового» — окно оценки не в этот раз.
        if (useBottomNoticeStore.getState().noticeVisible) return;
        if (shouldShowReview()) showReviewAuto();
      }, REVIEW_DELAY_MS);
    };

    (loadPromiseRef.current ?? Promise.resolve()).then(() => {
      const { lists, items } = useListsStore.getState();
      const hasData = lists.length > 0 || items.length > 0;
      detectAppUpdate(hasData);
      onNoticesLaunch();
      if (!useSettingsStore.getState().reviewInitialized) {
        // Первый запуск версии с новым окном оценки: только инициализация,
        // показ — не раньше следующего запуска.
        initReviewCounters(hasData);
        return;
      }
      scheduleReview();
    }).catch(() => {});

    let stateListener: { remove: () => void } | null = null;
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) {
          backgroundedAt = Date.now();
          if (timer) { clearTimeout(timer); timer = null; }
          return;
        }
        if (backgroundedAt && Date.now() - backgroundedAt >= REVIEW_RESUME_AFTER_MS) {
          onNoticesLaunch();
          scheduleReview();
        }
      }).then((l) => { stateListener = l; }).catch(() => {});
    }

    return () => {
      if (timer) clearTimeout(timer);
      stateListener?.remove();
    };
  }, []);

  const listsScreenVisible = !openedListId && !searchOpen;

  const renderOpenedList = () => {
    if (!openedList) return null;
    if (openedList.preset === 'note') {
      const format = openedList.noteFormat ?? 'canvas';
      if (format === 'chat') {
        return <NoteChatView list={openedList} onClose={() => setOpenedListId(null)} />;
      }
      return <NoteDetailView list={openedList} onClose={() => setOpenedListId(null)} />;
    }
    return <ListDetailView listId={openedList.id} onClose={() => setOpenedListId(null)} />;
  };

  return (
    <div className="relative flex flex-col h-full">
      <main className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden safe-top">
        {tab === 'favorites' && <FavoritesScreen onOpenList={setOpenedListId} />}
        {tab === 'lists' && (
          <ListsScreen onOpenList={setOpenedListId}
            onOpenSearch={() => setSearchOpen(true)}
            visible={listsScreenVisible} />
        )}
        {tab === 'settings' && <SettingsScreen />}
      </main>
      {!openedListId && !searchOpen && <BottomNav current={tab} onChange={setTab} />}
      {renderOpenedList()}
      {searchOpen && (
        <SearchView onClose={() => setSearchOpen(false)}
          onOpenList={(id) => { setSearchOpen(false); setOpenedListId(id); }} />
      )}
      {!openedListId && !searchOpen && <AnnouncementBanner />}
      {!openedListId && !searchOpen && <BottomNotice />}
    </div>
  );
}
