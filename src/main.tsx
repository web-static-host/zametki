console.log('[webview] ua chrome version: ' + (navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || 'NOT FOUND'));
console.log('[webview] old-webview: ' + document.documentElement.classList.contains('old-webview'));
const _t = document.createElement('div');
_t.style.backdropFilter = 'blur(1px)';
(_t.style as any).webkitBackdropFilter = 'blur(1px)';
console.log('[webview] backdropFilter val: ' + _t.style.backdropFilter);
console.log('[webview] webkitBF val: ' + (_t.style as any).webkitBackdropFilter);
console.log('[webview] UA: ' + navigator.userAgent.slice(0, 120));

import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashScreen } from '@capacitor/splash-screen';
import { Preferences } from '@capacitor/preferences';
import { useSettingsStore } from './stores/settingsStore';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
  
  // Sync the current theme to Native Preferences so the Splash Screen knows the theme on next boot
  Preferences.set({ key: 'app_theme', value: useSettingsStore.getState().theme }).catch(() => {});
}
