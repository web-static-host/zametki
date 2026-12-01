import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

/**
 * Диагностический overlay для проблем с клавиатурой.
 * Показывает в реальном времени все ключевые значения связанные с layout
 * и клавиатурой. Включается временно для дебага, потом удаляется.
 *
 * Использование: импорт + рендер где-нибудь в дереве компонентов.
 *   <KeyboardDebugOverlay />
 */
export function KeyboardDebugOverlay() {
  const [state, setState] = useState({
    native: false,
    innerH: 0,
    innerW: 0,
    vvH: 0,
    vvW: 0,
    vvOffsetTop: 0,
    kbH: '',
    focused: '',
    keyboardPluginEvent: 'none',
    keyboardPluginHeight: 0,
    keyboardPluginAvailable: false,
  });

  useEffect(() => {
    let lastKbEvent = 'none';
    let lastKbHeight = 0;
    let pluginAvailable = false;

    // Пробуем подписаться на события @capacitor/keyboard
    (async () => {
      try {
        const { Keyboard } = await import('@capacitor/keyboard');
        pluginAvailable = true;
        Keyboard.addListener('keyboardWillShow', (info) => {
          lastKbEvent = `willShow ${Date.now() % 100000}`;
          lastKbHeight = info.keyboardHeight;
        });
        Keyboard.addListener('keyboardDidShow', (info) => {
          lastKbEvent = `didShow ${Date.now() % 100000}`;
          lastKbHeight = info.keyboardHeight;
        });
        Keyboard.addListener('keyboardWillHide', () => {
          lastKbEvent = `willHide ${Date.now() % 100000}`;
        });
        Keyboard.addListener('keyboardDidHide', () => {
          lastKbEvent = `didHide ${Date.now() % 100000}`;
        });
      } catch (err) {
        lastKbEvent = 'plugin-import-failed';
      }
    })();

    const update = () => {
      const vv = window.visualViewport;
      const focused = document.activeElement;
      const focusedDesc = focused
        ? `${focused.tagName.toLowerCase()}${focused.id ? '#' + focused.id : ''}`
        : 'null';
      setState({
        native: Capacitor.isNativePlatform(),
        innerH: window.innerHeight,
        innerW: window.innerWidth,
        vvH: vv?.height ?? 0,
        vvW: vv?.width ?? 0,
        vvOffsetTop: vv?.offsetTop ?? 0,
        kbH: getComputedStyle(document.documentElement)
          .getPropertyValue('--kb-h').trim() || '0px',
        focused: focusedDesc,
        keyboardPluginEvent: lastKbEvent,
        keyboardPluginHeight: lastKbHeight,
        keyboardPluginAvailable: pluginAvailable,
      });
    };

    update();
    const interval = setInterval(update, 100);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 999999,
        background: 'rgba(0, 0, 0, 0.85)',
        color: '#0f0',
        fontFamily: 'monospace',
        fontSize: 10,
        padding: '4px 6px',
        lineHeight: 1.3,
        pointerEvents: 'none',
        whiteSpace: 'pre',
        maxWidth: 280,
        wordBreak: 'break-all',
      }}
    >
      {`native: ${state.native}
plugin: ${state.keyboardPluginAvailable ? 'OK' : 'NO'}
innerH×W: ${state.innerH}×${state.innerW}
vvH×W: ${state.vvH}×${state.vvW}
vvOffTop: ${state.vvOffsetTop}
--kb-h: ${state.kbH}
focused: ${state.focused}
kbEvent: ${state.keyboardPluginEvent}
kbHeight: ${state.keyboardPluginHeight}`}
    </div>
  );
}
