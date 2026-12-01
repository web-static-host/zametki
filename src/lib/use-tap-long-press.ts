import { useRef, useCallback } from 'react';

interface Options {
  onTap?: () => void;
  onLongPress?: () => void;
  /** Время удержания для long-press, мс. По умолчанию 450мс. */
  longPressDelay?: number;
  /** Дистанция в пикселях, после которой жест считается прокруткой и отменяется. */
  cancelDistance?: number;
}

/**
 * Возвращает обработчики для onTouchStart/onTouchEnd/onTouchMove.
 * Различает короткий тап и удержание (длинное нажатие).
 *
 * Использует Touch события (а не Pointer) — на Android это надёжнее
 * работает в WebView. Pointer события иногда не срабатывают на тач-устройствах.
 */
export function useTapAndLongPress({
  onTap,
  onLongPress,
  longPressDelay = 450,
  cancelDistance = 10,
}: Options) {
  const timerRef = useRef<number | null>(null);
  const startPos = useRef<{ x: number; y: number } | null>(null);
  const longPressFired = useRef(false);

  const start = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    startPos.current = { x: t.clientX, y: t.clientY };
    longPressFired.current = false;
    timerRef.current = window.setTimeout(() => {
      longPressFired.current = true;
      onLongPress?.();
    }, longPressDelay);
  }, [onLongPress, longPressDelay]);

  const move = useCallback((e: React.TouchEvent) => {
    if (!startPos.current) return;
    const t = e.touches[0];
    const dx = t.clientX - startPos.current.x;
    const dy = t.clientY - startPos.current.y;
    if (Math.hypot(dx, dy) > cancelDistance) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      startPos.current = null;
    }
  }, [cancelDistance]);

  const end = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (startPos.current && !longPressFired.current) {
      onTap?.();
    }
    startPos.current = null;
  }, [onTap]);

  const cancel = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPos.current = null;
  }, []);

  return {
    onTouchStart: start,
    onTouchMove: move,
    onTouchEnd: end,
    onTouchCancel: cancel,
  };
}
