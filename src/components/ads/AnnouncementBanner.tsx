import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useRemoteConfigStore } from '@/stores/remoteConfigStore';
import { useBottomNoticeStore } from '@/stores/bottomNoticeStore';
import { haptic } from '@/lib/haptics';
import { APP_VERSION, compareVersions } from '@/lib/app-version';

const DISMISSED_KEY = 'announcement-dismissed';

export function AnnouncementBanner() {
  const announcement = useRemoteConfigStore((s) => s.config.announcement);
  const [visible, setVisible] = useState(false);

  // Пока объявление на экране, плашки «Обновление» / «Что нового» не показываются.
  const shown = !!announcement?.enabled && visible;
  useEffect(() => {
    useBottomNoticeStore.getState().set({ announcementVisible: shown });
    return () => useBottomNoticeStore.getState().set({ announcementVisible: false });
  }, [shown]);
  const bannerId = useMemo(
    () => `${announcement?.targetVersion ?? 'any'}:${announcement?.title ?? ''}`,
    [announcement?.targetVersion, announcement?.title],
  );

  useEffect(() => {
    if (!announcement?.enabled) return;
    if (announcement.targetVersion && compareVersions(APP_VERSION, announcement.targetVersion) >= 0) return;
    if (localStorage.getItem(DISMISSED_KEY) === bannerId) return;
    const t = window.setTimeout(() => setVisible(true), 600);
    return () => window.clearTimeout(t);
  }, [announcement, bannerId]);

  if (!announcement?.enabled || !visible) return null;

  const close = () => {
    haptic.light();
    if (announcement.dismissible !== false) localStorage.setItem(DISMISSED_KEY, bannerId);
    setVisible(false);
  };

  const open = () => {
    haptic.light();
    const url = announcement.urls?.rustore || announcement.urls?.fallback;
    if (url) window.open(url, '_blank');
  };

  return (
    <div className="fixed left-3 right-3 z-40" style={{ bottom: 'calc(var(--bottom-nav-h, 72px) + 8px)' }}>
      <div className="glass rounded-2xl p-3 shadow-xl border border-[var(--border-subtle)]">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-primary">{announcement.title}</div>
            <div className="mt-0.5 text-xs text-faint leading-relaxed">{announcement.message}</div>
            {announcement.buttonText && (
              <button type="button" onClick={open} className="mt-2 text-xs font-bold text-teal-500">
                {announcement.buttonText}
              </button>
            )}
          </div>
          {announcement.dismissible !== false && (
            <button type="button" onClick={close} className="w-8 h-8 rounded-full glass flex items-center justify-center text-primary">
              <X size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
