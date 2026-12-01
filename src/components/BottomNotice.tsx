import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Sparkles, X } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { haptic } from '@/lib/haptics';
import { useSettingsStore } from '@/stores/settingsStore';
import { useBottomNoticeStore } from '@/stores/bottomNoticeStore';
import { changesFor } from '@/lib/changelog';
import {
  NOTICE_MAX_VISIBLE_MS, addWhatsNewShownMs, completeAppUpdate, dismissWhatsNew, snoozeUpdate, startAppUpdate,
} from '@/lib/bottom-notices';

type Kind = 'downloaded' | 'downloading' | 'available' | 'whatsNew';

/**
 * Маленькая «таблетка» над нижним меню: обновление / «Что нового».
 * Логика показа — src/lib/bottom-notices.ts. Рендерится только на главных
 * вкладках (App.tsx) и прячется, пока на экране объявление.
 */
export function BottomNotice() {
  const whatsNewVersion = useSettingsStore((s) => s.whatsNewVersion);
  const update = useBottomNoticeStore((s) => s.update);
  const announcementVisible = useBottomNoticeStore((s) => s.announcementVisible);
  const [hiddenThisSession, setHiddenThisSession] = useState<Kind | null>(null);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [whatsNewItems, setWhatsNewItems] = useState<{ version: string; items: string[] } | null>(null);
  const updateShownMs = useRef(0);

  const kind: Kind | null =
    update.status === 'downloaded' ? 'downloaded'
    : update.status === 'downloading' ? 'downloading'
    : update.status === 'available' ? 'available'
    : whatsNewVersion ? 'whatsNew'
    : null;
  const visible = !!kind && kind !== hiddenThisSession && !announcementVisible;

  useEffect(() => {
    useBottomNoticeStore.getState().set({ noticeVisible: visible });
    return () => useBottomNoticeStore.getState().set({ noticeVisible: false });
  }, [visible]);

  // Считаем время на экране: «Что нового» и «Доступна новая версия» прячутся через минуту.
  useEffect(() => {
    if (!visible || (kind !== 'whatsNew' && kind !== 'available')) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (kind === 'whatsNew') {
        addWhatsNewShownMs(1000);
      } else {
        updateShownMs.current += 1000;
        if (updateShownMs.current >= NOTICE_MAX_VISIBLE_MS) snoozeUpdate();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [visible, kind]);

  const onTap = () => {
    haptic.light();
    if (kind === 'whatsNew' && whatsNewVersion) {
      setWhatsNewItems({ version: whatsNewVersion, items: changesFor(whatsNewVersion) });
      setWhatsNewOpen(true);
      dismissWhatsNew();
    } else if (kind === 'available') {
      if (update.whatsNew?.trim()) setUpdateOpen(true);
      else startAppUpdate();
    } else if (kind === 'downloaded') {
      completeAppUpdate();
    }
  };

  const onClose = () => {
    haptic.light();
    if (kind === 'whatsNew') dismissWhatsNew();
    else if (kind === 'available') snoozeUpdate();
    else if (kind) setHiddenThisSession(kind);
  };

  const content: Record<Kind, { Icon: typeof Sparkles; text: string; action?: string }> = {
    whatsNew: { Icon: Sparkles, text: `Что нового в версии ${whatsNewVersion ?? ''}` },
    available: { Icon: Download, text: 'Доступна новая версия', action: 'Обновить' },
    downloading: { Icon: Download, text: 'Загружается обновление…' },
    downloaded: { Icon: RefreshCw, text: 'Обновление готово', action: 'Перезапустить' },
  };

  return (
    <>
      {visible && kind && (() => {
        const { Icon, text, action } = content[kind];
        return (
          <div className="fixed inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
            style={{ bottom: 'calc(var(--bottom-nav-h, 72px) + 8px)' }}>
            <div className="pointer-events-auto glass-strong rounded-full shadow-lg flex items-center gap-1 pl-1 pr-1 py-1 max-w-full">
              <button type="button" onClick={onTap} disabled={kind === 'downloading'}
                className="flex items-center gap-2 pl-2 pr-1 py-1 min-w-0">
                <span className="w-6 h-6 rounded-full bg-gradient-to-br from-teal-400 to-cyan-600 text-white flex items-center justify-center flex-shrink-0">
                  <Icon size={13} strokeWidth={2.4} />
                </span>
                <span className="text-xs font-semibold text-primary truncate">{text}</span>
                {action && <span className="text-xs font-bold text-teal-500 flex-shrink-0">· {action}</span>}
              </button>
              <button type="button" onClick={onClose} aria-label="Скрыть"
                className="w-7 h-7 rounded-full flex items-center justify-center text-faint flex-shrink-0">
                <X size={14} />
              </button>
            </div>
          </div>
        );
      })()}

      <Sheet open={whatsNewOpen} onClose={() => setWhatsNewOpen(false)}
        title={`Что нового в версии ${whatsNewItems?.version ?? ''}`}>
        <div className="space-y-4 pb-2">
          <ul className="list-disc pl-5 space-y-2 text-sm text-primary leading-relaxed">
            {whatsNewItems?.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <button type="button" onClick={() => { haptic.light(); setWhatsNewOpen(false); }}
            className="w-full py-3 rounded-2xl font-bold text-white bg-gradient-to-br from-teal-500 to-cyan-600">
            Понятно
          </button>
        </div>
      </Sheet>

      <Sheet open={updateOpen} onClose={() => setUpdateOpen(false)}
        title={update.versionName ? `Доступна версия ${update.versionName}` : 'Доступна новая версия'}>
        <div className="space-y-4 pb-2">
          <div className="text-sm text-primary leading-relaxed whitespace-pre-wrap">{update.whatsNew}</div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { haptic.light(); setUpdateOpen(false); snoozeUpdate(); }}
              className="py-3 rounded-2xl font-semibold text-primary glass">
              Позже
            </button>
            <button type="button" onClick={() => { haptic.light(); setUpdateOpen(false); startAppUpdate(); }}
              className="py-3 rounded-2xl font-bold text-white bg-gradient-to-br from-teal-500 to-cyan-600">
              Обновить
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
