import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lists.app',
  appName: 'РљСѓС…РѕРЅРЅС‹Р№ С‚Р°Р№РјРµСЂ',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    // РќРµ РґР°С‘Рј webview РїРѕРґРЅРёРјР°С‚СЊ РєРѕРЅС‚РµРЅС‚ РІРјРµСЃС‚Рµ СЃ РєР»Р°РІРёР°С‚СѓСЂРѕР№ вЂ”
    // РјС‹ СЃР°РјРё РѕР±СЂР°Р±Р°С‚С‹РІР°РµРј РєР»Р°РІРёР°С‚СѓСЂСѓ С‡РµСЂРµР· interactive-widget
    webContentsDebuggingEnabled: true,
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon',
      iconColor: '#14B8A6',
      sound: 'alarm.wav',
    },
    SplashScreen: {
      launchShowDuration: 0,
    },
    Keyboard: {
      resize: 'nnative', // РЅРµ РґРІРёРіР°С‚СЊ webview РїСЂРё РїРѕСЏРІР»РµРЅРёРё РєР»Р°РІРёР°С‚СѓСЂС‹
      style: 'DARK',
      resizeOnFullScreen: true,
    },
  },
};

export default config;

