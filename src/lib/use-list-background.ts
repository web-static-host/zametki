import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import { getMediaUri } from '@/lib/media-storage';
import { getBackgroundStyle, getListColors, getSurfaceVars, resolveBackground, resolveCardStyles } from '@/lib/backgrounds';
import type { List, ListBackground } from '@/types';

/** Текущая тема: App.tsx вешает класс light/dark на <html>. */
function subscribeTheme(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => obs.disconnect();
}

export function useIsDark(): boolean {
  return useSyncExternalStore(subscribeTheme, () => document.documentElement.classList.contains('dark'));
}

/** URI файла своего фона для <img>/CSS. null — пока не загружен или нет файла. */
export function useCustomBackgroundUri(bg: ListBackground | null | undefined): string | null {
  const path = bg?.type === 'custom' ? bg.path : null;
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUri(null);
    if (!path) return;
    getMediaUri(path).then((u) => { if (alive) setUri(u); }).catch(() => {});
    return () => { alive = false; };
  }, [path]);
  return uri;
}

/** Стиль фона для корня открытого списка/заметки. */
export function useListBackgroundStyle(list: List | null | undefined): CSSProperties {
  const dark = useIsDark();
  const bg = list ? resolveBackground(list) : null;
  const customUri = useCustomBackgroundUri(bg);
  const colors = list ? getListColors(list.preset, list.customColor) : null;
  // Цвет пунктов — свой для светлой и тёмной темы. Общая настройка «по умолчанию»
  // применяется только при создании списка; у старых списков — «в цвет списка».
  const cardStyle = list ? resolveCardStyles(list)[dark ? 'dark' : 'light'] : 'color';
  const key = JSON.stringify([bg, colors, dark, customUri, cardStyle]);
  return useMemo(
    () => (bg && colors
      ? { ...getBackgroundStyle(bg, colors, dark, { customUri }), ...getSurfaceVars(colors, dark, cardStyle) }
      : { background: 'var(--bg-base)' }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
}
