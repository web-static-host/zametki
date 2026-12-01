# Спека переноса темы, системных отступов и вкладки настроек

Документ описывает, как сейчас устроены темы, цвета, системные панели, splash-экран и вкладка настроек в приложении `Списки.Заметки`. Его можно передать в проект кухонного таймера и попросить сделать там так же.

## Главная идея

Приложение использует не отдельные цвета в каждом компоненте, а набор CSS-переменных на `html`.

Тема включается классом на корневом элементе:

- `html.light`
- `html.dark`

Если пользователь выбирает `system`, приложение смотрит на `prefers-color-scheme` и фактически ставит либо `light`, либо `dark`.

Основной фон приложения, фон splash-экрана и цвет системных панелей должны совпадать:

- светлая тема: `#f5f7fa`
- темная тема: `#070d12`

## CSS-переменные тем

Файл: `src/index.css`.

Светлая тема задана на `:root, .light`:

```css
:root,
.light {
  --bg-base: #f5f7fa;
  --bg-surface: rgba(255, 255, 255, 0.85);
  --bg-surface-strong: rgba(255, 255, 255, 0.95);
  --bg-elevated: rgba(15, 23, 42, 0.15);
  --bg-input: rgba(255, 255, 255, 0.8);
  --bg-card: rgba(255, 255, 255, 0.92);
  --bg-active-tab: rgba(20, 184, 166, 0.12);
  --text-primary: #0f172a;
  --text-secondary: #334155;
  --text-muted: #64748b;
  --text-faint: #94a3b8;
  --border-subtle: rgba(15, 23, 42, 0.08);
  --border-strong: rgba(15, 23, 42, 0.12);
  --overlay-noise-opacity: 0.15;
  --bg-radial-1: rgba(20, 184, 166, 0.12);
  --bg-radial-2: rgba(6, 182, 212, 0.06);
  --shadow-card: 0 8px 24px -8px rgba(15, 23, 42, 0.12);
  --brand-gradient: linear-gradient(135deg, #2dd4bf 0%, #06b6d4 50%, #0891b2 100%);
  --brand-gradient-soft: linear-gradient(135deg, rgba(45, 212, 191, 0.15) 0%, rgba(8, 145, 178, 0.15) 100%);
  --warm-gradient: linear-gradient(135deg, #fb923c 0%, #ea580c 100%);
  --system-nav-bottom: 0px;
}
```

Темная тема:

```css
.dark {
  --bg-base: #070d12;
  --bg-surface: rgba(15, 27, 35, 0.8);
  --bg-surface-strong: rgba(10, 18, 25, 0.92);
  --bg-elevated: rgba(22, 37, 49, 0.6);
  --bg-input: rgba(10, 18, 25, 0.6);
  --bg-card: rgba(15, 27, 35, 0.9);
  --bg-active-tab: rgba(20, 184, 166, 0.15);
  --text-primary: #f1f5f9;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;
  --text-faint: #64748b;
  --border-subtle: rgba(255, 255, 255, 0.06);
  --border-strong: rgba(255, 255, 255, 0.1);
  --overlay-noise-opacity: 0.5;
  --bg-radial-1: rgba(20, 184, 166, 0.15);
  --bg-radial-2: rgba(6, 182, 212, 0.08);
  --shadow-card: 0 10px 30px -10px rgba(0, 0, 0, 0.6);
}
```

Базовые классы поверх переменных:

```css
body {
  font-family: 'Manrope', system-ui, sans-serif;
  background: var(--bg-base);
  color: var(--text-primary);
}

.glass {
  background: var(--bg-surface);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--border-subtle);
}

.glass-strong {
  background: var(--bg-surface-strong);
  backdrop-filter: blur(32px) saturate(180%);
  -webkit-backdrop-filter: blur(32px) saturate(180%);
  border: 1px solid var(--border-strong);
}

.surface { background: var(--bg-surface); border: 1px solid var(--border-subtle); }
.surface-elevated { background: var(--bg-elevated); border: 1px solid var(--border-subtle); }
.surface-input { background: var(--bg-input); border: 1px solid var(--border-subtle); }
.surface-card { background: var(--bg-card); border: 1px solid var(--border-subtle); }
```

В текущей версии все обычные текстовые классы сведены к основному цвету, чтобы текст выглядел как строка `Вибрация` в настройках:

```css
.text-primary { color: var(--text-primary); }
.text-secondary { color: var(--text-primary); }
.text-muted { color: var(--text-primary); }
.text-faint { color: var(--text-primary); }
```

## Цвета Tailwind

Файл: `tailwind.config.js`.

Нужные расширения:

```js
fontFamily: {
  display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
  sans: ['Manrope', 'system-ui', 'sans-serif'],
  mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
},
colors: {
  brand: {
    50: '#ecfeff',
    100: '#cffafe',
    200: '#a5f3fc',
    300: '#67e8f9',
    400: '#22d3ee',
    500: '#06b6d4',
    600: '#0891b2',
    700: '#0e7490',
    800: '#155e75',
    900: '#164e63',
  },
  teal: {
    400: '#2dd4bf',
    500: '#14b8a6',
  },
  warm: {
    400: '#fb923c',
    500: '#f97316',
    600: '#ea580c',
  },
  ink: {
    950: '#070d12',
    900: '#0a1219',
    800: '#0f1b23',
    700: '#162531',
    600: '#1f3340',
    500: '#2a4250',
  },
}
```

Основной активный градиент кнопок:

```txt
bg-gradient-to-br from-teal-500 to-cyan-600
```

Для некоторых базовых кнопок:

```txt
bg-gradient-to-br from-teal-400 to-brand-600
```

## Как тема хранится и меняется

Файл: `src/stores/settingsStore.ts`.

Настройки хранятся в Zustand с persist:

```ts
const defaults: Settings = {
  theme: 'system',
  vibrationEnabled: false,
  ...
};
```

Ключ в `localStorage`:

```txt
lists-app-settings
```

При смене темы дополнительно пишется native preference:

```ts
Preferences.set({ key: 'app_theme', value: theme });
```

Это нужно для Android splash-экрана: нативная часть читает тему еще до запуска React и сразу красит фон окна правильным цветом.

В `src/main.tsx` после монтирования React тема также синхронизируется в Preferences:

```ts
Preferences.set({ key: 'app_theme', value: useSettingsStore.getState().theme }).catch(() => {});
```

## Применение темы до загрузки React

Файл: `index.html`.

До загрузки бандла есть inline-скрипт:

1. Читает `localStorage.getItem('lists-app-settings')`.
2. Берет `parsed.state.theme`.
3. Если тема `system`, проверяет `window.matchMedia('(prefers-color-scheme: dark)')`.
4. Ставит на `document.documentElement` класс `light` или `dark`.

Это убирает вспышку неправильной темы до загрузки React.

Еще в `index.html` есть inline-фон:

```css
html, body { background-color: #070d12; }
html.light, html.light body { background-color: #f5f7fa; }
```

И meta theme-color:

```html
<meta name="color-scheme" content="light dark" />
<meta name="theme-color" content="#070D12" media="(prefers-color-scheme: dark)" />
<meta name="theme-color" content="#f5f7fa" media="(prefers-color-scheme: light)" />
```

## Применение темы после запуска React

Файл: `src/App.tsx`.

Логика:

```ts
const apply = (t: 'light' | 'dark') => {
  root.classList.remove('light', 'dark');
  root.classList.add(t);
  if (Capacitor.isNativePlatform()) {
    StatusBar.setStyle({
      style: t === 'dark' ? Style.Dark : Style.Light,
    }).catch(() => {});
    window.AndroidSystemBars?.setNavigationBarDark(t === 'dark');
  }
};
```

Важно по `StatusBar.setStyle`:

- `Style.Dark` используется на темной теме.
- `Style.Light` используется на светлой теме.

В этом проекте это означает: верхние системные значки автоматически становятся подходящими под тему. Для нижней системной панели используется мост `AndroidSystemBars`.

При `theme === 'system'` приложение:

- смотрит `matchMedia('(prefers-color-scheme: dark)')`;
- подписывается на изменение системной темы;
- на resume повторно пересчитывает тему, потому что Android WebView не всегда присылает change event.

Также при старте:

```ts
StatusBar.setOverlaysWebView({ overlay: true });
```

То есть контент рисуется edge-to-edge под status bar, а отступ сверху дает `.safe-top`.

## Нижнее меню приложения

Файл: `src/components/layout/BottomNav.tsx`.

Вкладки:

```ts
const tabs = [
  { id: 'favorites', label: 'Избранное', icon: Star },
  { id: 'lists', label: 'Все списки', icon: ListChecks },
  { id: 'settings', label: 'Настройки', icon: SettingsIcon },
];
```

Корневой nav:

```tsx
<nav ref={navRef} className="relative z-20 px-2 nav-safe-bottom flex-shrink-0">
  <div className="glass rounded-2xl p-1 flex items-center justify-around">
    ...
  </div>
</nav>
```

Кнопка вкладки:

```txt
relative flex-1 flex flex-col items-center space-y-0.5 py-1.5 rounded-xl transition-all
```

Цвет:

```txt
active: text-primary
inactive: text-faint
```

Но сейчас `text-faint` визуально тоже равен `var(--text-primary)`, поэтому текст и иконки в активном и неактивном состоянии не становятся серыми. Отличие активной вкладки делается фоном.

Активная вкладка:

```tsx
<span
  className="absolute inset-0 rounded-xl border border-teal-400/30"
  style={{ background: 'var(--bg-active-tab)' }}
/>
```

Размер иконки:

```tsx
<Icon size={20} strokeWidth={isActive ? 2.4 : 1.8} />
```

Подпись:

```txt
text-[10px] font-semibold leading-none
```

## Отступ снизу при системных кнопках навигации

Важная часть: нижнее меню само остается над системными кнопками Android, а не залезает под них.

CSS:

```css
.nav-safe-bottom { padding-bottom: max(env(safe-area-inset-bottom), 6px); }
.safe-bottom { padding-bottom: max(env(safe-area-inset-bottom), 4px); }
```

Для старых WebView:

```css
html.old-webview .safe-top { padding-top: 28px; }
html.old-webview .safe-bottom { padding-bottom: 48px; }
html.old-webview .nav-safe-bottom { padding-bottom: 48px; }
```

То есть:

- на нормальных новых WebView используется реальный `env(safe-area-inset-bottom)`;
- если inset равен 0, остается минимум 6px для нижнего меню;
- на старых WebView добавляется 48px, чтобы меню не попало под трехкнопочную Android-навигацию.

В `BottomNav.tsx` реальная высота нижней зоны записывается в CSS-переменную:

```ts
const rect = el.getBoundingClientRect();
const fromTopOfNav = window.innerHeight - rect.top;
document.documentElement.style.setProperty('--bottom-nav-h', `${fromTopOfNav}px`);
```

За изменениями следит `ResizeObserver` и `window.resize`.

Эту переменную используют модалки и плавающие кнопки. Например плюс во вкладке списков стоит так:

```ts
bottom: 'calc(var(--bottom-nav-h, 80px) + 12px)'
```

То есть по умолчанию кнопка находится на 12px выше всей нижней зоны меню.

## Android navigation bar и цвет нижних системных значков

Файл: `android/app/src/main/java/com/lists/app/MainActivity.java`.

Нижняя системная панель Android делается прозрачной:

```java
getWindow().setNavigationBarColor(Color.TRANSPARENT);
```

Для Android Q+ отключается принудительный контраст:

```java
getWindow().setNavigationBarContrastEnforced(false);
```

Цвет системных кнопок навигации меняется так:

```java
new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView())
    .setAppearanceLightNavigationBars(!isDark);
```

Расшифровка:

- светлая тема: `isDark = false`, значит `setAppearanceLightNavigationBars(true)`, системные кнопки темные;
- темная тема: `isDark = true`, значит `setAppearanceLightNavigationBars(false)`, системные кнопки светлые.

Из React это вызывается через JavaScript bridge:

```ts
window.AndroidSystemBars?.setNavigationBarDark(t === 'dark');
```

## Android status bar и верхние значки

В Android XML:

```xml
<item name="android:statusBarColor">@android:color/transparent</item>
```

В React:

```ts
StatusBar.setOverlaysWebView({ overlay: true });
StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
```

Верхние системные значки становятся светлыми или темными в зависимости от темы. Контент получает верхний отступ через:

```css
.safe-top { padding-top: max(env(safe-area-inset-top), 4px); }
```

В `App.tsx` основной контент:

```tsx
<main className="relative z-10 flex-1 flex flex-col overflow-hidden safe-top">
```

## Android XML темы

Файл: `android/app/src/main/res/values/styles.xml`.

Основная тема:

```xml
<style name="AppTheme" parent="Theme.AppCompat.DayNight.NoActionBar">
    <item name="android:background">@null</item>
    <item name="android:windowBackground">@null</item>
    <item name="android:statusBarColor">@android:color/transparent</item>
    <item name="android:navigationBarColor">@android:color/transparent</item>
    <item name="android:enforceStatusBarContrast" tools:targetApi="29">false</item>
    <item name="android:enforceNavigationBarContrast" tools:targetApi="29">false</item>
</style>
```

Launcher/splash тема:

```xml
<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
    <item name="windowSplashScreenBackground">@color/windowBg</item>
    <item name="windowSplashScreenAnimatedIcon">@drawable/logo_splash_padded</item>
    <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
</style>
```

В `AndroidManifest.xml`:

```xml
<application android:theme="@style/AppTheme">
  <activity
      android:name="..."
      android:theme="@style/AppTheme.NoActionBarLaunch"
      android:windowSoftInputMode="adjustResize">
```

## Цвет фона splash-экрана

Файлы:

- `android/app/src/main/res/values/splash_colors.xml`
- `android/app/src/main/res/values-night/splash_colors.xml`

Светлая тема:

```xml
<color name="splashBackgroundLight">#F5F7FA</color>
<color name="splashBackgroundDark">#070D12</color>
<color name="windowBg">#F5F7FA</color>
```

Темная тема:

```xml
<color name="splashBackgroundLight">#070D12</color>
<color name="splashBackgroundDark">#070D12</color>
<color name="windowBg">#070D12</color>
```

Дополнительно `MainActivity.java` до `super.onCreate` читает `app_theme`, вычисляет фон и красит окно:

```java
return isDark ? 0xFF070D12 : 0xFFF5F7FA;
getWindow().setBackgroundDrawable(new ColorDrawable(bgColor));
```

После `super.onCreate` он красит и WebView:

```java
wv.setBackgroundColor(bgColor);
```

Это нужно, чтобы при запуске не было черного/белого мигания между native splash и React.

## Логотип на splash-экране

Файлы:

- `android/app/src/main/res/drawable/logo_splash.png`
- `android/app/src/main/res/drawable/logo_splash_padded.png`
- `android/app/src/main/res/drawable/splash.xml`

Размер обоих PNG:

```txt
960 x 960 px
```

В Android 12+ splash используется:

```xml
<item name="windowSplashScreenAnimatedIcon">@drawable/logo_splash_padded</item>
```

То есть для системного SplashScreen API берется именно `logo_splash_padded.png`.

Есть еще `splash.xml` для drawable-слоя:

```xml
<layer-list android:opacity="opaque">
    <item>
        <color android:color="@color/windowBg" />
    </item>
    <item
        android:width="200dp"
        android:height="200dp"
        android:gravity="center">
        <bitmap
            android:src="@drawable/logo_splash"
            android:gravity="center"
            android:tileMode="disabled" />
    </item>
</layer-list>
```

Практический вывод для переноса:

- фон splash должен совпадать с `--bg-base`;
- светлый фон: `#F5F7FA`;
- темный фон: `#070D12`;
- для Android 12+ использовать padded-логотип, чтобы его не обрезало системной маской;
- исходник логотипа 960x960 px;
- если используется `splash.xml`, визуальный контейнер логотипа 200dp по центру.

## Стиль вкладки настроек

Файл: `src/screens/SettingsScreen.tsx`.

Корневой layout:

```tsx
<div className="flex-1 flex flex-col overflow-y-auto">
```

Header:

```tsx
<header className="px-4 py-3">
  <h1 className="text-2xl font-bold text-primary">Настройки</h1>
</header>
```

Контент:

```tsx
<div className="px-4 pb-4 space-y-4">
```

Каждый раздел:

```tsx
<section>
  <h2 className="text-xs font-bold text-faint uppercase tracking-wider mb-2 px-1">
    ...
  </h2>
  ...
</section>
```

Сегмент выбора темы:

```tsx
<div className="glass rounded-2xl p-1 grid grid-cols-3 gap-1">
```

Кнопка темы:

```txt
relative flex flex-col items-center gap-1 py-2.5 rounded-xl transition-all
```

Активная кнопка темы:

```tsx
<span
  className="absolute inset-0 rounded-xl border border-teal-400/30"
  style={{ background: 'var(--bg-active-tab)' }}
/>
```

Иконки темы:

```tsx
<Icon size={20} strokeWidth={theme === id ? 2.4 : 1.8} />
```

Текст кнопки темы:

```txt
text-xs font-semibold
```

Раздел поведения с toggle:

```tsx
<div className="space-y-2">
  <div className="surface rounded-2xl px-4 py-3">
    <Toggle ... />
  </div>
</div>
```

Раздел резервной копии:

```tsx
<div className="glass rounded-2xl p-3 space-y-3">
  <p className="text-sm text-faint">...</p>
  <div className="grid grid-cols-2 gap-2">
    ...
  </div>
</div>
```

Кнопки резервной копии:

```txt
min-h-12 rounded-2xl flex items-center justify-center gap-2 px-3 text-sm font-semibold text-white bg-gradient-to-br from-teal-500 to-cyan-600 shadow-card disabled:opacity-60 disabled:grayscale
```

Статус успешной резервной копии:

```txt
text-teal-500 bg-teal-500/10
```

Статус ошибки:

```txt
text-rose-500 bg-rose-500/10
```

Статистика:

```tsx
<div className="glass rounded-2xl p-3 space-y-1.5">
```

Строка статистики:

```tsx
<div className="flex items-center justify-between text-sm">
  <span className="text-faint">{label}</span>
  <span className="text-primary font-semibold">{value}</span>
</div>
```

Раздел "О приложении":

```tsx
<div className="glass rounded-2xl p-3 text-sm text-faint">
```

## Стиль toggle

Файл: `src/components/ui/Toggle.tsx`.

Корневой блок:

```txt
flex items-center justify-between gap-4
```

Текст:

```txt
label: text-sm leading-5 font-medium text-primary
description: text-xs leading-4 text-muted mt-0.5
```

Кнопка:

```txt
relative shrink-0 w-11 h-6 rounded-full transition-colors duration-200
```

Включенное состояние:

```txt
bg-gradient-to-r from-teal-400 to-brand-500
```

Выключенное состояние:

```txt
bg-slate-600/40
```

Ползунок:

```txt
absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200
```

Позиция:

```txt
checked: translate-x-5
unchecked: translate-x-0
```

## Старые Android WebView

В `index.html` есть детект Chromium `< 76`:

```js
var m = navigator.userAgent.match(/Chrome\/(\d+)/);
var v = m ? parseInt(m[1], 10) : 0;
if (v > 0 && v < 76) {
  document.documentElement.classList.add('old-webview');
}
```

Для `old-webview` отключается надежда на blur и используются плотные поверхности.

Темная old-webview:

```css
html.old-webview {
  --bg-surface: #0f1b23;
  --bg-surface-strong: #0a1219;
  --bg-elevated: #16252c;
  --bg-input: #0a1219;
  --bg-card: #0f1b23;
  --border-subtle: rgba(255, 255, 255, 0.12);
  --border-strong: rgba(255, 255, 255, 0.18);
  --bg-active-tab: rgba(20, 184, 166, 0.30);
}
```

Светлая old-webview:

```css
html.old-webview.light {
  --bg-surface: #ffffff;
  --bg-surface-strong: #ffffff;
  --bg-elevated: #ffffff;
  --bg-input: #ffffff;
  --bg-card: #ffffff;
  --border-subtle: rgba(15, 23, 42, 0.15);
  --border-strong: rgba(15, 23, 42, 0.22);
  --bg-active-tab: rgba(20, 184, 166, 0.30);
}
```

## Что перенести в кухонный таймер

Минимальный список:

1. CSS-переменные из `src/index.css`, включая `.light`, `.dark`, `.glass`, `.surface*`, `.text-*`, `.safe-*`, `.old-webview`.
2. Inline-скрипт из `index.html`, который ставит `light/dark` до загрузки React.
3. Хранилище настройки темы: `theme: 'system' | 'light' | 'dark'`, persist в localStorage, sync в `Preferences` по ключу `app_theme`.
4. Логику из `App.tsx`: `StatusBar.setOverlaysWebView`, `StatusBar.setStyle`, `matchMedia`, resume-перепроверка, вызов `AndroidSystemBars.setNavigationBarDark`.
5. Android `MainActivity.java`: чтение `app_theme`, `themeBgColor`, прозрачный navigation bar, `setAppearanceLightNavigationBars`, установка background до и после `super.onCreate`, WebView background.
6. Android XML: прозрачные status/navigation bars, `Theme.SplashScreen`, `windowSplashScreenAnimatedIcon`, `windowBg` в `values` и `values-night`.
7. `BottomNav.tsx`: `nav-safe-bottom`, `glass rounded-2xl p-1`, активный фон через `--bg-active-tab`, расчет `--bottom-nav-h`.
8. Полностью `SettingsScreen.tsx` по структуре выше.
9. `Toggle.tsx` в текущем стиле.
10. Splash assets: padded PNG 960x960 для Android 12+, фон `#F5F7FA`/`#070D12`, при layer-list контейнер `200dp`.
