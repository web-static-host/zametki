import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlarmClock, Anchor, Apple, Armchair, Asterisk, AtSign, Axe, Backpack, BadgePercent, Banana,
  Barcode, Bath, Bean, Bed, BedDouble, Beef, Beer, Bell, Bike, Binoculars, Bird, Bluetooth,
  BookOpen, Bookmark, Brain, Briefcase, Bus, Cake, CakeSlice, Calendar, Camera as CameraIcon, Candy, Car,
  Carrot, Castle, Cherry, Circle, CircleCheck, Citrus, Clock, Cloud, CloudMoon, CloudRain,
  CloudSun, Coffee, Coins, Compass, Cone, Cookie, CookingPot, Cpu, CreditCard, Croissant, Crown,
  CupSoda, Cylinder, Diamond, Donut, Drill, Droplets, Drumstick, Earth, Egg, EggFried, Eraser,
  Feather, Fence, Fish, Flag, Flame, FlameKindling, Flashlight, Flower, Flower2, Footprints,
  Frame, Gamepad2, Gem, Gift, Glasses, Globe, Grape, Ham, Hammer, HardDrive, Hash, Headphones,
  Heart, Hexagon, Highlighter, Hotel, Hourglass, House, IceCreamCone, Image, Joystick, Key,
  Keyboard, Lamp, LampDesk, Landmark, Laptop, Laugh, Leaf, Lightbulb, ListChecks, Lollipop,
  Luggage, Mail, Map as MapIcon, MapPin, MessageCircle, MessageSquare, Mic, Microwave, Milk, Monitor, Moon,
  MoonStar, Mountain, MountainSnow, Mouse, Music, Notebook, Nut, Octagon, Orbit, Package,
  Paintbrush, Palette, Paperclip, PartyPopper, PenLine, PenTool, Pencil, Pentagon, Percent,
  Phone, Pin, Pizza, Plane, PlaneLanding, PlaneTakeoff, Plug, Plus, Popcorn, Printer, Puzzle,
  Quote, Rabbit, Radio, Receipt, Refrigerator, Ribbon, Rocket, Route, Router, Sailboat, Salad,
  Sandwich, Satellite, Scale, Scissors, Send, Shapes, Shell, Ship, Shirt, ShoppingBag,
  ShoppingBasket, ShoppingCart, Signpost, Smartphone, Smile, Snail, Snowflake, Sofa, Soup,
  Sparkle, Sparkles, Speaker, Spline, Sprout, Square, SquareCheck, Squircle, Squirrel, Star,
  Sticker, Store, Sun, Sunrise, Sunset, Tablet, Tag, Tags, Target, Telescope, Tent, TentTree,
  ThumbsUp, Ticket, Torus, TrainFront, TreePalm, TreePine, Trees, Triangle, Trophy, Truck,
  Turtle, Tv, Umbrella, Usb, Wallet, WashingMachine, Watch, Waves, Wheat, Wifi, Wind, Wine,
  Wrench, Zap,
} from 'lucide-react';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { PRESET_STOPS } from '@/lib/list-icon-view';
import { deleteMedia } from '@/lib/media-storage';
import { uid } from '@/lib/uid';
import type { CardStyle, CardStyles, List, ListBackground, ListPreset } from '@/types';

/**
 * Фоны открытого списка.
 *
 * Узорные фоны — «дудлы» как в обоях мессенджеров: иконки lucide разного
 * размера и поворота, хаотично разбросанные по бесшовному тайлу T×T, плюс
 * мелкие точки/звёздочки в промежутках. Одинаковые иконки разносятся
 * подальше друг от друга. Раскладка детерминированная (seed = id фона) и
 * кэшируется, а цвет подставляется при сборке SVG — поэтому один и тот же
 * узор перекрашивается под цвет списка и тему без отдельных картинок.
 */

type BackgroundKind = 'icons' | 'grid' | 'lines' | 'watercolor';

export interface BackgroundDef {
  id: string;
  name: string;
  preset: ListPreset;
  kind: BackgroundKind;
  icons?: LucideIcon[];
}

// Порядок важен: первый фон типа — фон по умолчанию для новых и старых списков.
export const BACKGROUNDS: BackgroundDef[] = [
  { id: 'quick-mix', name: 'Микс', preset: 'quick', kind: 'icons', icons: [
    Apple, Carrot, Cherry, Citrus, Grape, Banana, Egg, Fish, Milk, Croissant, Sandwich, Pizza,
    Cookie, Donut, IceCreamCone, CakeSlice, Coffee, CupSoda, Wine, Beef, Drumstick, Salad, Soup,
    Wheat, Candy, Lollipop, Ham, ShoppingCart, ShoppingBasket, ShoppingBag, Tag, Receipt, Barcode,
    Coins, Percent, Wallet, Store, Scale] },
  { id: 'quick-food', name: 'Продукты', preset: 'quick', kind: 'icons', icons: [
    Apple, Carrot, Cherry, Citrus, Grape, Banana, Egg, Fish, Milk, Croissant, Sandwich, Pizza,
    Cookie, Donut, IceCreamCone, CakeSlice, Coffee, CupSoda, Wine, Beef, Drumstick, Salad, Soup,
    Wheat, Popcorn, Candy, Lollipop, EggFried, Ham, Leaf, Nut, Bean, Cake, Beer] },
  { id: 'quick-shop', name: 'Покупки', preset: 'quick', kind: 'icons', icons: [
    ShoppingCart, ShoppingBasket, ShoppingBag, Tag, Tags, Receipt, Barcode, Coins, Percent, Wallet,
    CreditCard, Store, Scale, ListChecks, Gift, BadgePercent, Package, Truck, Milk, Apple, Carrot,
    Croissant, Egg, Coffee] },

  { id: 'planned-wishlist', name: 'Вишлист', preset: 'planned', kind: 'icons', icons: [
    Gift, Heart, Star, Sparkles, PartyPopper, Cake, Gem, Crown, Ribbon, Flower, Flower2, Music,
    CameraIcon, Headphones, Watch, Glasses, Shirt, Gamepad2, BookOpen, Palette, Candy, Wine] },
  { id: 'planned-tech', name: 'Техника', preset: 'planned', kind: 'icons', icons: [
    Smartphone, Laptop, Headphones, Watch, CameraIcon, Gamepad2, Tv, Monitor, Keyboard, Mouse, Speaker,
    Tablet, Printer, Cpu, HardDrive, Plug, Joystick, Radio, Lightbulb, Microwave, Refrigerator,
    WashingMachine, Router, Usb, Bluetooth, Wifi] },
  { id: 'planned-home', name: 'Дом', preset: 'planned', kind: 'icons', icons: [
    Sofa, Lamp, LampDesk, Armchair, Bed, BedDouble, Bath, Flower2, Sprout, Frame, Clock,
    CookingPot, Microwave, Refrigerator, House, Key, Paintbrush, Hammer, Wrench, Drill, Bike,
    Shirt, Coffee, Fence, Trees] },

  { id: 'travel-sea', name: 'Море', preset: 'travel', kind: 'icons', icons: [
    TreePalm, Sun, Waves, Umbrella, Shell, Fish, Anchor, Sailboat, Ship, Glasses, Shirt, CameraIcon,
    IceCreamCone, Sunrise, Sunset, CloudSun, Plane, Luggage, Snail, Turtle, Citrus, Droplets,
    Wind, Bird] },
  { id: 'travel-hike', name: 'Поход', preset: 'travel', kind: 'icons', icons: [
    Tent, TentTree, Trees, TreePine, Mountain, MountainSnow, Flame, FlameKindling, Compass, MapIcon,
    Backpack, Flashlight, Axe, Fish, Footprints, Bird, Rabbit, Squirrel, Leaf, Moon, Coffee, Bike,
    Binoculars, Sprout, CloudRain, Snowflake] },
  { id: 'travel-trip', name: 'Путешествие', preset: 'travel', kind: 'icons', icons: [
    Plane, PlaneTakeoff, PlaneLanding, Luggage, Briefcase, MapIcon, MapPin, Globe, Earth, Ticket,
    TrainFront, Car, Bus, Ship, CameraIcon, Hotel, Landmark, Castle, Route, Signpost, Compass,
    Mountain, Coffee, Sun] },

  { id: 'custom-checklist', name: 'Чек-лист', preset: 'custom', kind: 'icons', icons: [
    ListChecks, SquareCheck, CircleCheck, Pencil, PenLine, Notebook, Bookmark, Calendar, Clock,
    Pin, Paperclip, Flag, Target, Lightbulb, Star, Heart, Zap, Trophy, Rocket, Puzzle, Sparkles,
    AlarmClock, Hourglass, Scissors] },
  { id: 'custom-shapes', name: 'Фигуры', preset: 'custom', kind: 'icons', icons: [
    Circle, Square, Triangle, Hexagon, Diamond, Octagon, Pentagon, Star, Heart, Plus, Asterisk,
    Hash, Squircle, Cone, Cylinder, Torus, Spline, Shapes] },
  { id: 'custom-grid', name: 'Тетрадь в клетку', preset: 'custom', kind: 'grid' },
  { id: 'custom-lines', name: 'Блокнот в линейку', preset: 'custom', kind: 'lines' },

  { id: 'note-thoughts', name: 'Мысли', preset: 'note', kind: 'icons', icons: [
    Lightbulb, Pencil, PenTool, Feather, Brain, MessageCircle, Quote, Bookmark, BookOpen,
    Notebook, Coffee, Music, Sparkles, Star, Cloud, Moon, Heart, Paperclip, Pin, Palette, Eraser,
    Highlighter] },
  { id: 'note-chat', name: 'Переписка', preset: 'note', kind: 'icons', icons: [
    MessageCircle, MessageSquare, Send, Smile, Laugh, ThumbsUp, Heart, AtSign, Hash, Mic, Image,
    CameraIcon, Paperclip, Mail, Phone, Bell, Sticker, Music, MapPin, Gift, PartyPopper, Headphones] },
  { id: 'note-night', name: 'Ночное небо', preset: 'note', kind: 'icons', icons: [
    Moon, MoonStar, Star, Sparkles, Cloud, CloudMoon, Rocket, Satellite, Orbit, Telescope, Sparkle,
    Sun, Earth] },
  { id: 'note-watercolor', name: 'Акварель', preset: 'note', kind: 'watercolor' },
];

const BY_ID = new Map(BACKGROUNDS.map((b) => [b.id, b]));

export function getBackgroundDef(id: string): BackgroundDef | undefined {
  return BY_ID.get(id);
}

export function defaultBackground(preset: ListPreset): ListBackground {
  const def = BACKGROUNDS.find((b) => b.preset === preset);
  return def ? { type: 'preset', id: def.id } : { type: 'none' };
}

/** Фон списка с учётом умолчания: у списков без явного фона (в т.ч. всех,
 *  созданных до появления фонов) — первый фон своего типа. */
export function resolveBackground(list: Pick<List, 'preset' | 'background'>): ListBackground {
  const bg = list.background;
  if (!bg) return defaultBackground(list.preset);
  if (bg.type === 'preset' && !BY_ID.has(bg.id)) return defaultBackground(list.preset);
  return bg;
}

export function backgroundLabel(bg: ListBackground): string {
  if (bg.type === 'none') return 'Без фона';
  if (bg.type === 'custom') return 'Своё фото';
  return BY_ID.get(bg.id)?.name ?? 'Без фона';
}

export function sameBackground(a: ListBackground, b: ListBackground): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function getListColors(preset: ListPreset, customColor?: [string, string] | null): [string, string] {
  return (preset === 'custom' && customColor) ? customColor : PRESET_STOPS[preset];
}

// ─── Раскладка узора ───────────────────────────────────────────────────────

const T = 380;
const LIGHT_BASE = '#F5F7FA';
const DARK_BASE = '#070D12';
/** Одинаковые иконки — не ближе этого расстояния (с учётом бесшовного повтора). */
const SAME_ICON_MIN_DIST = 150;

const FILLERS = [
  'M12 7a5 5 0 1 0 .1 0',
  'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
  'M12 3l2.5 6 6.5.5-5 4.5 1.5 6.5-5.5-3.5-5.5 3.5 1.5-6.5-5-4.5 6.5-.5z',
];

interface Pt { x: number; y: number; s: number; rad: number; rot: number; icon: number; filler: number }

type IconNode = Array<[string, Record<string, string | number>]>;

/** Достаёт iconNode из компонента lucide-react (forwardRef → Icon с prop iconNode). */
function iconNodeOf(Icon: LucideIcon): IconNode {
  try {
    const el = (Icon as unknown as { render: (p: object, r: null) => { props: { iconNode?: IconNode } } })
      .render({}, null);
    return el?.props?.iconNode ?? [];
  } catch {
    return [];
  }
}

const iconMarkupCache = new WeakMap<LucideIcon, string>();
function iconMarkup(Icon: LucideIcon): string {
  let m = iconMarkupCache.get(Icon);
  if (m === undefined) {
    m = iconNodeOf(Icon)
      .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs)
        .filter(([k]) => k !== 'key')
        .map(([k, v]) => `${k}="${v}"`).join(' ')}/>`)
      .join('');
    iconMarkupCache.set(Icon, m);
  }
  return m;
}

function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h;
}

/** Расстояние на торе T×T — чтобы узор был бесшовным на стыках тайлов. */
function torusDist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  let dx = Math.abs(a.x - b.x);
  let dy = Math.abs(a.y - b.y);
  dx = Math.min(dx, T - dx);
  dy = Math.min(dy, T - dy);
  return Math.hypot(dx, dy);
}

/** Пространственная сетка для быстрых проверок пересечения (иначе O(n²) на каждую попытку). */
class Grid {
  private cells: Pt[][];
  private n: number;
  private size: number;
  constructor(cell: number) {
    this.n = Math.max(1, Math.floor(T / cell));
    this.size = T / this.n;
    this.cells = Array.from({ length: this.n * this.n }, () => []);
  }
  add(p: Pt) {
    const cx = Math.floor(p.x / this.size) % this.n;
    const cy = Math.floor(p.y / this.size) % this.n;
    this.cells[cy * this.n + cx].push(p);
  }
  fits(p: Pt, gap: number, reach: number): boolean {
    const r = Math.ceil(reach / this.size);
    const cx = Math.floor(p.x / this.size);
    const cy = Math.floor(p.y / this.size);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = ((cx + dx) % this.n + this.n) % this.n;
        const y = ((cy + dy) % this.n + this.n) % this.n;
        for (const q of this.cells[y * this.n + x]) {
          if (torusDist(p, q) <= p.rad + q.rad + gap) return false;
        }
      }
    }
    return true;
  }
}

const layoutCache = new Map<string, Pt[]>();

function layoutFor(def: BackgroundDef): Pt[] {
  const cached = layoutCache.get(def.id);
  if (cached) return cached;
  const icons = def.icons ?? [];
  const r = rng(hashString(def.id));
  const grid = new Grid(42);
  const iconPts: Pt[] = [];

  for (let i = 0; i < 5000; i++) {
    const s = 19 + r() * 15;
    const p: Pt = { x: r() * T, y: r() * T, s, rad: s * 0.6, rot: (r() - 0.5) * 60, icon: -1, filler: -1 };
    if (grid.fits(p, 5, 50)) { grid.add(p); iconPts.push(p); }
  }

  // Назначаем иконки: берём ту, чей ближайший двойник дальше SAME_ICON_MIN_DIST,
  // предпочитая менее использованные — так иконки распределяются равномерно.
  const used = icons.map(() => 0);
  const order = iconPts.slice().sort(() => r() - 0.5);
  for (const p of order) {
    const candidates = icons.map((_, i) => i).sort((a, b) => used[a] - used[b] || r() - 0.5);
    let best = candidates[0] ?? 0;
    let bestScore = -Infinity;
    for (const i of candidates) {
      let md = Infinity;
      for (const q of order) if (q.icon === i) md = Math.min(md, torusDist(p, q));
      if (md >= SAME_ICON_MIN_DIST) { best = i; break; }
      const score = Math.min(md, 1000) - used[i] * 8;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    p.icon = best;
    used[best]++;
  }

  const pts = iconPts.slice();
  for (let i = 0; i < 4000; i++) {
    const s = 4 + r() * 5;
    const p: Pt = { x: r() * T, y: r() * T, s, rad: s * 0.6, rot: r() * 90, icon: -1, filler: Math.floor(r() * FILLERS.length) };
    if (grid.fits(p, 6, 50)) { grid.add(p); pts.push(p); }
  }

  layoutCache.set(def.id, pts);
  return pts;
}

const tileCache = new Map<string, string>();

/**
 * stroke — непрозрачный цвет, opacity — прозрачность всего узора. Прозрачность
 * задаётся на общей группе, а не в цвете линий: иначе в местах, где контуры
 * пересекаются, полупрозрачные линии складываются и получаются темнее.
 */
function iconTile(def: BackgroundDef, stroke: string, opacity: number): string {
  const key = `${def.id}|${stroke}|${opacity}`;
  const cached = tileCache.get(key);
  if (cached) return cached;
  const icons = def.icons ?? [];
  let g = '';
  for (const p of layoutFor(def)) {
    for (const ox of [-T, 0, T]) {
      for (const oy of [-T, 0, T]) {
        const x = p.x + ox;
        const y = p.y + oy;
        if (x < -40 || y < -40 || x > T + 40 || y > T + 40) continue;
        const sc = p.s / 24;
        const h = (p.s / 2).toFixed(1);
        const attr = p.filler >= 0
          ? ` fill="${stroke}" stroke="none"`
          : ` stroke-width="${(1.4 / sc).toFixed(2)}"`;
        const body = p.filler >= 0 ? `<path d="${FILLERS[p.filler]}"/>` : iconMarkup(icons[p.icon]);
        g += `<g transform="translate(${(x - p.s / 2).toFixed(1)} ${(y - p.s / 2).toFixed(1)}) rotate(${p.rot.toFixed(0)} ${h} ${h}) scale(${sc.toFixed(3)})"${attr}>${body}</g>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}" viewBox="0 0 ${T} ${T}"><g opacity="${opacity}" fill="none" stroke="${stroke}" stroke-linecap="round" stroke-linejoin="round">${g}</g></svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  tileCache.set(key, url);
  return url;
}

// ─── Цвета ─────────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return `rgb(${x.map((v, i) => Math.round(v * (1 - t) + y[i] * t)).join(',')})`;
}

function rgba(hex: string, a: number): string {
  return `rgba(${hexToRgb(hex).join(',')},${a})`;
}

/**
 * Цвета «плашек» поверх фона (пункты, сообщения, поле ввода) — CSS-переменные
 * для корня открытого списка. Используются классами .list-card / .list-input (index.css).
 *
 * Фон от выбора не зависит — меняются только плашки.
 * 'color' («В цвет списка», по умолчанию): в светлой теме — середина градиента
 * иконки списка с белым текстом; в тёмной — тёмный оттенок цвета списка.
 * 'solid' («В цвет темы»): нейтральные белые / тёмно-серые плашки.
 */
export function getSurfaceVars(colors: [string, string], dark: boolean, cardStyle: CardStyle = 'color'): CSSProperties {
  const [l, d] = colors;
  const tinted = cardStyle !== 'solid';
  // Светлая тема «в цвет списка»: заливка серединой градиента иконки списка,
  // белый текст. Цвета текста задаём явно для обеих тем — чтобы миниатюра
  // тёмной темы правильно рисовалась и при включённой светлой (и наоборот).
  const lightTinted = !dark && tinted;
  const fg = lightTinted ? '#ffffff' : dark ? '#f1f5f9' : '#0f172a';
  return {
    ['--item-fg' as string]: fg,
    ['--item-accent' as string]: lightTinted ? '#ffffff' : '#14b8a6',
    ['--item-accent-border' as string]: lightTinted ? 'rgba(255,255,255,0.6)' : 'rgba(45,212,191,0.4)',
    ['--item-bg' as string]: dark ? (tinted ? mix('#0b141b', d, 0.5) : '#1a2530') : (lightTinted ? mix(l, d, 0.5) : '#ffffff'),
    ['--input-bg' as string]: dark ? '#1a2530' : '#ffffff',
    ['--item-shadow' as string]: dark ? '0 1px 2px rgba(0,0,0,0.5)' : '0 1px 3px rgba(15,23,42,0.16)',
  };
}

export const DEFAULT_CARD_STYLES: CardStyles = { light: 'color', dark: 'color' };

/** Цвет пунктов списка для обеих тем. Старое поле cardStyle (одно на обе темы,
 *  было только в тестовых сборках) переносим на обе темы. */
export function resolveCardStyles(list: Pick<List, 'cardStyles' | 'cardStyle'>): CardStyles {
  if (list.cardStyles) return list.cardStyles;
  if (list.cardStyle) return { light: list.cardStyle, dark: list.cardStyle };
  return DEFAULT_CARD_STYLES;
}

// ─── Стиль ─────────────────────────────────────────────────────────────────

interface StyleOpts {
  /** Масштаб узора (для миниатюр в выборе фона). */
  scale?: number;
  /** URI своего фото (для type: 'custom'). */
  customUri?: string | null;
}

/** CSS фона для корня открытого списка (или миниатюры). */
export function getBackgroundStyle(
  bg: ListBackground,
  colors: [string, string],
  dark: boolean,
  opts: StyleOpts = {},
): CSSProperties {
  const scale = opts.scale ?? 1;
  const base = dark ? DARK_BASE : LIGHT_BASE;
  const [l, d] = colors;

  if (bg.type === 'none') return { background: base };

  if (bg.type === 'custom') {
    if (!opts.customUri) return { background: 'var(--bg-base)' };
    const wash = rgba(base, bg.dim);
    return {
      backgroundColor: base,
      backgroundImage: `linear-gradient(${wash}, ${wash}), url("${opts.customUri}")`,
      backgroundSize: '100% 100%, cover',
      backgroundPosition: 'center, center',
      backgroundRepeat: 'no-repeat, no-repeat',
    };
  }

  const def = BY_ID.get(bg.id);
  if (!def) return { background: 'var(--bg-base)' };

  // Фон не зависит от цвета пунктов (cardStyle) — в обоих режимах одинаковый.
  const g1 = dark ? mix(DARK_BASE, d, 0.24) : mix(LIGHT_BASE, l, 0.32);
  const g2 = dark ? mix(DARK_BASE, l, 0.07) : mix(LIGHT_BASE, d, 0.08);
  const grad = `linear-gradient(165deg, ${g1}, ${g2})`;

  switch (def.kind) {
    case 'icons': {
      const stroke = dark ? `rgb(${hexToRgb(l).join(',')})` : `rgb(${hexToRgb(d).join(',')})`;
      const opacity = dark ? 0.15 : 0.17;
      const size = T * scale;
      return {
        backgroundColor: base,
        backgroundImage: `${iconTile(def, stroke, opacity)}, ${grad}`,
        backgroundSize: `${size}px ${size}px, 100% 100%`,
      };
    }
    case 'grid': {
      const ln = dark ? rgba(l, 0.13) : rgba(d, 0.14);
      const c = 22 * scale;
      return {
        backgroundColor: base,
        backgroundImage: `linear-gradient(${ln} 1px, transparent 1px), linear-gradient(90deg, ${ln} 1px, transparent 1px), ${grad}`,
        backgroundSize: `${c}px ${c}px, ${c}px ${c}px, 100% 100%`,
      };
    }
    case 'lines': {
      const ln = dark ? rgba(l, 0.16) : rgba(d, 0.16);
      const mg = dark ? 'rgba(251,113,133,0.35)' : 'rgba(225,29,72,0.35)';
      const step = 28 * scale;
      const m = 30 * scale;
      return {
        backgroundColor: base,
        backgroundImage: `linear-gradient(90deg, transparent ${m}px, ${mg} ${m}px, ${mg} ${m + 1.5}px, transparent ${m + 1.5}px), linear-gradient(transparent ${step - 1}px, ${ln} ${step - 1}px), ${grad}`,
        backgroundSize: `100% 100%, 100% ${step}px, 100% 100%`,
      };
    }
    case 'watercolor': {
      const wb = dark ? '#0b1218' : '#F7F8FB';
      return {
        backgroundColor: wb,
        backgroundImage: [
          `radial-gradient(circle at 18% 22%, ${rgba(l, 0.3)} 0, transparent 42%)`,
          `radial-gradient(circle at 85% 35%, ${rgba(d, 0.23)} 0, transparent 38%)`,
          `radial-gradient(circle at 30% 80%, ${rgba(d, 0.21)} 0, transparent 40%)`,
          `radial-gradient(circle at 80% 88%, ${rgba(l, 0.24)} 0, transparent 36%)`,
        ].join(', '),
      };
    }
    default:
      return { background: 'var(--bg-base)' };
  }
}

// ─── Своё фото ─────────────────────────────────────────────────────────────

const BG_DIR = 'backgrounds';
export const DEFAULT_CUSTOM_DIM = 0.35;

/** Выбрать фото из галереи и сохранить копию во внутреннее хранилище.
 *  Возвращает path или null, если пользователь отменил выбор. */
export async function pickCustomBackground(): Promise<string | null> {
  try {
    const photo = await Camera.getPhoto({
      source: CameraSource.Photos,
      resultType: CameraResultType.Base64,
      quality: 80,
      width: 1440,
      height: 2560,
    });
    if (!photo.base64String) return null;
    const ext = (photo.format || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
    const path = `${BG_DIR}/${uid()}.${ext}`;
    await Filesystem.writeFile({ path, data: photo.base64String, directory: Directory.Data, recursive: true });
    return path;
  } catch {
    return null;
  }
}

export function deleteCustomBackground(bg: ListBackground | undefined | null) {
  if (bg?.type === 'custom') deleteMedia(bg.path);
}
