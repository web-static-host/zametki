// Общие помощники для скриншотов карточки RuStore (store-screens/*.html).
// Работают только через dev-сервер (npm run dev): импортируют модули приложения
// и наполняют его демо-данными. ВНИМАНИЕ: очищают списки в этом браузере.

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const mod = async () => ({
  db: (await import('/src/db/database.ts')).db,
  lists: (await import('/src/stores/listsStore.ts')).useListsStore,
  settings: (await import('/src/stores/settingsStore.ts')).useSettingsStore,
  APP_VERSION: (await import('/src/lib/app-version.ts')).APP_VERSION,
  bg: await import('/src/lib/backgrounds.ts'),
});

/** Очистить данные приложения и задать настройки. */
export async function resetApp(settings = {}) {
  const m = await mod();
  await m.db.transaction('rw', m.db.folders, m.db.lists, m.db.items, async () => {
    await Promise.all([m.db.folders.clear(), m.db.lists.clear(), m.db.items.clear()]);
  });
  await m.lists.getState().loadAll();
  m.settings.getState().update({
    theme: 'light',
    onboardingCompleted: true,
    permissionsConfigured: true,
    reviewInitialized: true,
    lastSeenVersion: m.APP_VERSION,
    whatsNewVersion: null,
    ...settings,
  });
  return m;
}

/**
 * Создать список с пунктами.
 * items: [name, extra?] — extra: { quantity, price, isBought, ... }
 */
export async function makeList(m, { name, preset, icon, favorite, customColor, noteFormat, background, cardStyles, items = [] }) {
  const s = m.lists.getState();
  const list = await s.createList({ name, preset, icon: { type: 'lucide', name: icon }, folderId: null, noteFormat });
  if (customColor) await s.updateList(list.id, { customColor });
  if (background) await s.updateList(list.id, { background });
  if (cardStyles) await s.updateList(list.id, { cardStyles });
  for (const [itemName, extra = {}] of items) {
    const { isBought, ...rest } = extra;
    const it = await s.addItem(list.id, itemName, Object.keys(rest).length ? rest : undefined);
    if (isBought) await s.updateItem(it.id, { isBought: true, purchasedAt: Date.now() });
  }
  if (favorite) await s.toggleFavorite(list.id);
  return list;
}

/** Плитка дудл-узора фона (как в приложении) заданным цветом — CSS background-image. */
export function doodleTile(m, bgId, color, opacity = 0.15) {
  // В тёмной теме узор рисуется «светлым» цветом списка с прозрачностью 0.15.
  const style = m.bg.getBackgroundStyle({ type: 'preset', id: bgId }, [color, color], true);
  const img = String(style.backgroundImage);
  const first = img.slice(0, img.indexOf('"),') + 2);
  return opacity === 0.15 ? first : first.replace('opacity%3D%220.15%22', `opacity%3D%22${opacity}%22`);
}

/** Загрузить приложение в iframe, дождаться отрисовки, открыть вкладку. */
export async function openApp(frame, { tab } = {}) {
  frame.src = '/';
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
  const doc = frame.contentDocument;
  // Вырез под статус-бар, как на телефоне (в браузере safe-area = 0).
  const style = doc.createElement('style');
  style.textContent = '.safe-top{padding-top:44px!important}';
  doc.head.appendChild(style);
  for (let i = 0; i < 150; i++) {
    if (doc.getElementById('root')?.innerText?.trim()) break;
    await sleep(200);
  }
  if (tab) {
    const el = [...doc.querySelectorAll('nav span, nav div')].find((e) => e.textContent.trim() === tab);
    el?.click();
  }
  await sleep(800);
  return doc;
}

/** Найти элемент (карточку) по точному тексту внутри и вернуть его прямоугольник. */
export function rectOfCard(doc, text, cardSelector) {
  const label = [...doc.querySelectorAll('span,div')].find((e) => e.childElementCount === 0 && e.textContent.trim() === text);
  const card = label?.closest(cardSelector) ?? label;
  return card?.getBoundingClientRect();
}

// ─── Общая сцена для скриншотов 2–7 ─────────────────────────────────────────

/** Фон: радиальные пятна заданных цветов + дудл-узор приложения белым. */
export function scene(m, { spots, base, doodle = 'quick-mix', doodleOpacity = 0.08 }) {
  const bg = document.querySelector('.bg');
  const pos = ['0% 0%', '100% 10%', '100% 100%', '0% 100%', '50% 50%'];
  bg.style.background = [
    ...spots.map((c, i) => `radial-gradient(820px 820px at ${pos[i % pos.length]}, ${c} 0%, transparent 70%)`),
    base,
  ].join(', ');
  document.querySelector('.doodle').style.backgroundImage = doodleTile(m, doodle, '#ffffff', doodleOpacity);
}

/** Уменьшить заголовок, если самая длинная строка не помещается в ширину (поля по 50 px). */
export async function fitTitle(maxWidth = 980) {
  const h1 = document.querySelector('h1');
  if (!h1) return;
  await document.fonts.ready;
  // Меряем текст, а не блок: копия заголовка с шириной «по содержимому»
  const probe = h1.cloneNode(true);
  Object.assign(probe.style, { position: 'absolute', left: '0', right: 'auto', width: 'auto', whiteSpace: 'nowrap', visibility: 'hidden' });
  document.body.appendChild(probe);
  let size = parseFloat(getComputedStyle(h1).fontSize);
  while (probe.getBoundingClientRect().width > maxWidth && size > 60) {
    size -= 2;
    probe.style.fontSize = `${size}px`;
  }
  probe.remove();
  h1.style.fontSize = `${size}px`;
}

const STATUS_ICONS = (c) => `
  <svg width="32" height="24" viewBox="0 0 30 22"><path d="M2 20h4v-6H2zM9 20h4V10H9zM16 20h4V6h-4zM23 20h4V2h-4z" fill="${c}"/></svg>
  <svg width="32" height="24" viewBox="0 0 24 18"><path d="M12 17.5 1 6.5a15.5 15.5 0 0 1 22 0z" fill="${c}"/></svg>
  <svg width="46" height="24" viewBox="0 0 44 22"><rect x="1" y="2" width="36" height="18" rx="5" fill="none" stroke="${c}" stroke-width="2.5"/><rect x="5" y="6" width="26" height="10" rx="2" fill="${c}"/><rect x="39" y="8" width="3" height="6" rx="1.5" fill="${c}"/></svg>`;

/**
 * Телефон с живым приложением. cx — центр по горизонтали, top — верх рамки,
 * width — ширина рамки. Экран всегда 390×868 логических точек (как телефон).
 * Возвращает { frame, screenX, screenY, scale } для расчёта «выпрыгивающих» элементов.
 */
export function mountPhone({ cx = 540, top = 520, width = 700, rotate = 0, dark = false, z = 1, screenH = 868 } = {}) {
  // screenH — высота экрана приложения в логических точках. Меньше 868 — когда
  // нужно, чтобы низ интерфейса (строка ввода) попал в видимую часть картинки.
  const scale = (width - 36) / 390;
  const height = 868 * scale + 36;
  const phone = document.createElement('div');
  phone.className = 'phone';
  Object.assign(phone.style, {
    left: `${cx - width / 2}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`,
    transform: rotate ? `translateZ(0) rotate(${rotate}deg)` : '', zIndex: String(z),
  });
  const color = dark ? '#f1f5f9' : '#0f172a';
  phone.innerHTML = `<div class="screen" style="background:${dark ? '#070d12' : '#f5f7fa'}">
    <div class="statusbar${dark ? ' dark' : ''}"><span>9:41</span><span class="icons">${STATUS_ICONS(color)}</span></div>
    <div class="camera"></div><iframe title="Списки.Заметки"></iframe></div>`;
  document.body.appendChild(phone);
  const frame = phone.querySelector('iframe');
  frame.style.transform = `scale(${scale})`;
  frame.style.height = `${screenH}px`;
  return { frame, screenX: cx - width / 2 + 18, screenY: top + 18, scale, screenH };
}

/** Открыть список по названию на вкладке «Все списки». */
export async function openList(doc, name) {
  const el = [...doc.querySelectorAll('span,div')].find((e) => e.childElementCount === 0 && e.textContent.trim() === name);
  el?.click();
  await sleep(1200);
}

/** Тёмная тема только в этом iframe (настройки общие на все iframe). */
export async function forceDark(doc) {
  doc.documentElement.classList.remove('light');
  doc.documentElement.classList.add('dark');
  await sleep(400);
}

/** Ввести текст в поле (React-совместимо). */
export async function typeInto(el, text) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(300);
}

/**
 * «Выпрыгивающий» фрагмент: отдельная копия приложения (готовится той же
 * функцией prepare), обрезанная по прямоугольнику rect и увеличенная.
 * Позиция — над тем же местом на телефоне, со сдвигом dx/dy и поворотом rot.
 */
export async function popOut(phone, rect, prepare, { zoom = 1.16, dx = 0, dy = 0, rot = 0, radius = 16, pad = 0 } = {}) {
  const r = { x: rect.x - pad, y: rect.y - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  const s = phone.scale * zoom;
  const w = r.width * s, h = r.height * s;
  const cx = phone.screenX + (r.x + r.width / 2) * phone.scale + dx;
  const cy = phone.screenY + (r.y + r.height / 2) * phone.scale + dy;
  const box = document.createElement('div');
  box.className = 'pop';
  Object.assign(box.style, {
    left: `${cx - w / 2}px`, top: `${cy - h / 2}px`, width: `${w}px`, height: `${h}px`,
    borderRadius: `${radius * s}px`, transform: rot ? `rotate(${rot}deg)` : '',
  });
  const f = document.createElement('iframe');
  Object.assign(f.style, {
    left: `${-r.x * s}px`, top: `${-r.y * s}px`, transform: `scale(${s})`,
    height: `${phone.screenH ?? 868}px`, // та же высота экрана — чтобы раскладка совпала
  });
  box.appendChild(f);
  document.body.appendChild(box);
  await prepare(f);
  return box;
}
