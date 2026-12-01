import { useId } from 'react';
import {
  ShoppingCart, ShoppingBag, Store, Wheat, Milk, Carrot, Coffee, Pizza,
  Wine, Sparkles, Brush, Wrench, Hammer, Car, Home, Sofa, Gift,
  PartyPopper, Tent, Umbrella, Baby, Dog, BookOpen, Laptop, Camera,
  Shirt, Gem, Heart, FileText,
  // Новые иконки для заметок (часть из них доступна и для обычных списков
  // — это сделано специально, чтобы в выборе иконки был расширенный набор)
  NotebookPen, ScrollText, SquarePen, Notebook, PencilLine, Bookmark,
  Folder, Trees, Star, Plane, Briefcase,
  HelpCircle,
} from 'lucide-react';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

/**
 * Капсула с диагональной разделительной линией (как у Lucide Pill).
 * Нижне-левая половина закрашена сплошным цветом — верхне-правая остаётся контурной.
 * Линия деления рисуется поверх заливки, чтобы граница была чёткой.
 */
function PillHalf({ size = 24, color = 'currentColor', strokeWidth = 2 }: IconProps) {
  const id = useId();
  const clipId = `pillhalf-${id.replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <defs>
        <clipPath id={clipId}>
          <polygon points="0,0 24,24 0,24" />
        </clipPath>
      </defs>
      <path
        d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"
        fill={color}
        clipPath={`url(#${clipId})`}
      />
      <path
        d="m8.5 8.5 7 7"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Аптечный крест — классический медицинский крест с прямыми краями.
 */
function PharmacyCross({ size = 24, color = 'currentColor', strokeWidth = 2 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M9 3 H15 V9 H21 V15 H15 V21 H9 V15 H3 V9 H9 Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Иконки списков
export const LIST_ICONS: Array<{ name: string; label: string }> = [
  { name: 'ShoppingCart', label: 'Корзина' },
  { name: 'ShoppingBag', label: 'Пакет' },
  { name: 'Store', label: 'Магазин' },
  { name: 'Wheat', label: 'Хлеб' },
  { name: 'Milk', label: 'Молочное' },
  { name: 'Carrot', label: 'Овощи' },
  { name: 'Coffee', label: 'Кофе' },
  { name: 'Pizza', label: 'Еда' },
  { name: 'Wine', label: 'Алкоголь' },
  { name: 'Pill', label: 'Таблетки' },
  { name: 'Pharmacy', label: 'Аптека' },
  { name: 'Sparkles', label: 'Косметика' },
  { name: 'Brush', label: 'Хозтовары' },
  { name: 'Wrench', label: 'Инструменты' },
  { name: 'Hammer', label: 'Ремонт' },
  { name: 'Car', label: 'Авто' },
  { name: 'Home', label: 'Дом' },
  { name: 'Sofa', label: 'Мебель' },
  { name: 'Gift', label: 'Подарки' },
  { name: 'PartyPopper', label: 'Праздник' },
  { name: 'Tent', label: 'Поход' },
  { name: 'Umbrella', label: 'Отпуск' },
  { name: 'Baby', label: 'Детское' },
  { name: 'Dog', label: 'Питомцы' },
  { name: 'BookOpen', label: 'Книги' },
  { name: 'Laptop', label: 'Техника' },
  { name: 'Camera', label: 'Фото' },
  { name: 'Shirt', label: 'Одежда' },
  { name: 'Gem', label: 'Ювелирка' },
  { name: 'Heart', label: 'Любимое' },
  { name: 'FileText', label: 'Документ' },
  // Иконки для заметок (доступны и для обычных списков тоже)
  { name: 'PencilLine', label: 'Карандаш' },
  { name: 'NotebookPen', label: 'Блокнот' },
  { name: 'Notebook', label: 'Тетрадь' },
  { name: 'SquarePen', label: 'Запись' },
  { name: 'ScrollText', label: 'Свиток' },
  { name: 'Bookmark', label: 'Избранное' },
];

// Иконки папок: специфичные + все из LIST_ICONS
const FOLDER_SPECIFIC: Array<{ name: string; label: string }> = [
  { name: 'Folder', label: 'Папка' },
  { name: 'Briefcase', label: 'Работа' },
  { name: 'Star', label: 'Избранное' },
  { name: 'Plane', label: 'Путешествия' },
  { name: 'Trees', label: 'Природа' },
];

export const FOLDER_ICONS: Array<{ name: string; label: string }> = [
  ...FOLDER_SPECIFIC,
  ...LIST_ICONS.filter(
    (li) => !FOLDER_SPECIFIC.some((fs) => fs.name === li.name),
  ),
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ICON_MAP: Record<string, any> = {
  ShoppingCart, ShoppingBag, Store, Wheat, Milk, Carrot, Coffee, Pizza,
  Wine,
  Pill: PillHalf,
  Pharmacy: PharmacyCross,
  Sparkles, Brush, Wrench, Hammer, Car, Home, Sofa, Gift,
  PartyPopper, Tent, Umbrella, Baby, Dog, BookOpen, Laptop, Camera,
  Shirt, Gem, Heart, FileText,
  // Новые иконки для заметок
  NotebookPen, ScrollText, SquarePen, Notebook, PencilLine, Bookmark,
  Folder, Trees, Star, Plane, Briefcase,
  HelpCircle,
};

export const DEFAULT_LIST_ICON = 'ShoppingCart';
export const DEFAULT_FOLDER_ICON = 'Folder';
