import { create } from 'zustand';
import { db } from '@/db/database';
import { uid } from '@/lib/uid';
import { PRESET_DEFAULTS, normalizeListConfig } from '@/types';
import { deleteMedia } from '@/lib/media-storage';
import { useSettingsStore } from '@/stores/settingsStore';
import { trackItemAdded } from '@/lib/review';
import type {
  Folder,
  List,
  ListItem,
  ListPreset,
  ListIcon,
  ListConfig,
  FolderColor,
  NoteFormat,
} from '@/types';

interface ListsState {
  folders: Folder[];
  lists: List[];
  items: ListItem[];
  initialized: boolean;

  loadAll: () => Promise<void>;

  // Папки
  createFolder: (
    name: string,
    iconName: string,
    parentFolderId: string | null,
    color?: FolderColor,
  ) => Promise<Folder>;
  updateFolder: (
    id: string,
    patch: Partial<Pick<Folder, 'name' | 'iconName' | 'color' | 'parentFolderId'>>,
  ) => Promise<void>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;

  // Списки
  createList: (input: {
    name: string;
    preset: ListPreset;
    icon: ListIcon;
    folderId: string | null;
    noteFormat?: NoteFormat;
    noteShowPreview?: boolean;
  }) => Promise<List>;
  updateList: (
    id: string,
    patch: Partial<Pick<List,
      | 'name'
      | 'icon'
      | 'folderId'
      | 'isFavorite'
      | 'config'
      | 'noteContent'
      | 'noteFormat'
      | 'noteShowPreview'
      | 'notePreview'
      | 'customColor'
      | 'background'
      | 'cardStyles'
    >>,
  ) => Promise<void>;
  deleteList: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;

  // Айтемы
  /** Добавляет элемент в список. `extra` позволяет сразу указать медиа-поля
   *  (messageType, mediaPath, mediaMime и т.д.) при отправке фото/файла/голосового. */
  addItem: (listId: string, name: string, extra?: Partial<ListItem>) => Promise<ListItem>;
  updateItem: (id: string, patch: Partial<Omit<ListItem, 'id' | 'listId' | 'createdAt'>>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  toggleBought: (id: string) => Promise<void>;
  /** Переместить пункт в «Корзину» (isTrashed=true). Для пресета «Сборы». */
  trashItem: (id: string) => Promise<void>;
  /** Вернуть пункт из «Корзины» обратно. */
  restoreItem: (id: string) => Promise<void>;
  /** Очистить «Корзину» списка — удалить все isTrashed пункты безвозвратно. */
  clearTrash: (listId: string) => Promise<void>;
  duplicateItemTo: (itemId: string, targetListId: string) => Promise<void>;

  // Очистка
  clearPurchased: (listId: string) => Promise<void>;
  clearAll: (listId: string) => Promise<void>;

  // Селекторы
  getList: (id: string) => List | undefined;
  getItemsOf: (listId: string) => ListItem[];
  getListsInFolder: (folderId: string | null) => List[];
  getSubfolders: (parentFolderId: string | null) => Folder[];
  getFavorites: () => List[];

  search: (query: string) => {
    lists: List[];
    items: Array<{ item: ListItem; list: List }>;
  };
}

const now = () => Date.now();

/** Удаляет медиа-файлы для всех переданных items (errors ignored). */
async function deleteMediaFor(items: ListItem[]): Promise<void> {
  for (const item of items) {
    if (item.mediaPath) {
      await deleteMedia(item.mediaPath);
    }
  }
}

const getInitialCache = () => {
  try {
    const raw = localStorage.getItem('lists-cache');
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
};

const cache = getInitialCache();
const cachedLists = cache?.lists?.map((list: List) => ({
  ...list,
  config: normalizeListConfig(list.preset, list.config),
})) ?? [];

export const useListsStore = create<ListsState>((set, get) => ({
  folders: cache?.folders || [],
  lists: cachedLists,
  items: cache?.items || [],
  initialized: !!cache,

  loadAll: async () => {
    const [foldersRaw, lists, items] = await Promise.all([
      db.folders.toArray(),
      db.lists.toArray(),
      db.items.toArray(),
    ]);
    const folders = foldersRaw.map((f) => ({
      ...f,
      color: (f.color ?? 'slate') as FolderColor,
    }));
    const normalizedLists = lists.map((list) => ({
      ...list,
      config: normalizeListConfig(list.preset, list.config),
    }));
    set({ folders, lists: normalizedLists, items, initialized: true });
  },

  createFolder: async (name, iconName, parentFolderId, color = 'slate') => {
    const folder: Folder = {
      id: uid(),
      name: name.trim(),
      iconName,
      color,
      parentFolderId,
      sortOrder: get().folders.length,
      createdAt: now(),
      updatedAt: now(),
    };
    await db.folders.put(folder);
    set((s) => ({ folders: [...s.folders, folder] }));
    return folder;
  },

  updateFolder: async (id, patch) => {
    const ts = now();
    const updated = { ...patch, updatedAt: ts };
    await db.folders.update(id, updated);
    set((s) => ({
      folders: s.folders.map((f) => (f.id === id ? { ...f, ...updated } : f)),
    }));
  },

  renameFolder: async (id, name) => {
    await get().updateFolder(id, { name: name.trim() });
  },

  deleteFolder: async (id) => {
    await db.transaction('rw', db.folders, db.lists, async () => {
      await db.lists.where('folderId').equals(id).modify({ folderId: null });
      await db.folders.delete(id);
    });
    await get().loadAll();
  },

  createList: async ({ name, preset, icon, folderId, noteFormat, noteShowPreview }) => {
    const isNote = preset === 'note';
    const list: List = {
      id: uid(),
      name: name.trim(),
      icon,
      preset,
      folderId,
      isFavorite: false,
      sortOrder: get().lists.length,
      config: normalizeListConfig(preset, PRESET_DEFAULTS[preset]),
      noteContent: isNote ? '' : undefined,
      noteFormat: isNote ? (noteFormat ?? 'canvas') : undefined,
      noteShowPreview: isNote ? (noteShowPreview ?? false) : undefined,
      notePreview: undefined,
      createdAt: now(),
      updatedAt: now(),
    };
    await db.lists.put(list);
    set((s) => ({ lists: [...s.lists, list] }));
    useSettingsStore.getState().update({
      createdListsCount: (useSettingsStore.getState().createdListsCount ?? 0) + 1,
    });
    return list;
  },

  updateList: async (id, patch) => {
    const updated = { ...patch, updatedAt: now() };
    await db.lists.update(id, updated);
    set((s) => ({
      lists: s.lists.map((l) => (l.id === id ? { ...l, ...updated } : l)),
    }));
  },

  deleteList: async (id) => {
    // Сначала удаляем медиа-файлы — потом записи из БД
    const items = get().items.filter((i) => i.listId === id);
    await deleteMediaFor(items);
    const bg = get().lists.find((l) => l.id === id)?.background;
    if (bg?.type === 'custom') await deleteMedia(bg.path);

    await db.transaction('rw', db.lists, db.items, async () => {
      await db.items.where('listId').equals(id).delete();
      await db.lists.delete(id);
    });
    set((s) => ({
      lists: s.lists.filter((l) => l.id !== id),
      items: s.items.filter((i) => i.listId !== id),
    }));
  },

  toggleFavorite: async (id) => {
    const list = get().lists.find((l) => l.id === id);
    if (!list) return;
    await get().updateList(id, { isFavorite: !list.isFavorite });
  },

  addItem: async (listId, name, extra) => {
    const existing = get().getItemsOf(listId);
    const item: ListItem = {
      id: uid(),
      listId,
      name: name.trim(),
      isBought: false,
      sortOrder: existing.length,
      createdAt: now(),
      updatedAt: now(),
      ...extra,
    };
    await db.items.put(item);
    set((s) => ({ items: [...s.items, item] }));
    trackItemAdded();
    return item;
  },

  updateItem: async (id, patch) => {
    const updated = { ...patch, updatedAt: now() };
    await db.items.update(id, updated);
    set((s) => ({
      items: s.items.map((i) => (i.id === id ? { ...i, ...updated } : i)),
    }));
  },

  deleteItem: async (id) => {
    // Удаляем медиа-файл перед удалением записи
    const item = get().items.find((i) => i.id === id);
    if (item?.mediaPath) {
      await deleteMedia(item.mediaPath);
    }
    await db.items.delete(id);
    set((s) => ({ items: s.items.filter((i) => i.id !== id) }));
  },

  toggleBought: async (id) => {
    const item = get().items.find((i) => i.id === id);
    if (!item) return;
    const newState = !item.isBought;
    await get().updateItem(id, {
      isBought: newState,
      purchasedAt: newState ? now() : undefined,
    });
  },

  trashItem: async (id) => {
    await get().updateItem(id, {
      isTrashed: true,
      trashedAt: now(),
      isBought: false,
      purchasedAt: undefined,
    });
  },

  restoreItem: async (id) => {
    // Возврат из корзины: снять флаг корзины И снять зачёркивание,
    // чтобы пункт вернулся активным, а не зачёркнутым.
    await get().updateItem(id, {
      isTrashed: false,
      trashedAt: undefined,
      isBought: false,
      purchasedAt: undefined,
    });
  },

  clearTrash: async (listId) => {
    const trashed = get().items.filter((i) => i.listId === listId && i.isTrashed);
    await deleteMediaFor(trashed);
    const ids = trashed.map((i) => i.id);
    await db.items.bulkDelete(ids);
    set((s) => ({ items: s.items.filter((i) => !ids.includes(i.id)) }));
  },

  duplicateItemTo: async (itemId, targetListId) => {
    const source = get().items.find((i) => i.id === itemId);
    if (!source) return;
    const existing = get().getItemsOf(targetListId);
    const copy: ListItem = {
      ...source,
      id: uid(),
      listId: targetListId,
      isBought: false,
      purchasedAt: undefined,
      sortOrder: existing.length,
      createdAt: now(),
      updatedAt: now(),
    };
    await db.items.put(copy);
    set((s) => ({ items: [...s.items, copy] }));
  },

  clearPurchased: async (listId) => {
    const list = get().getList(listId);
    if (!list) return;
    const purchased = get().items.filter((i) => i.listId === listId && i.isBought);

    // Удаляем медиа перед удалением из БД
    await deleteMediaFor(purchased);
    const ids = purchased.map((i) => i.id);
    await db.items.bulkDelete(ids);
    await get().loadAll();
  },

  clearAll: async (listId) => {
    const items = get().items.filter((i) => i.listId === listId);
    await deleteMediaFor(items);
    const ids = items.map((i) => i.id);
    await db.items.bulkDelete(ids);
    set((s) => ({ items: s.items.filter((i) => i.listId !== listId) }));
  },

  getList: (id) => get().lists.find((l) => l.id === id),

  getItemsOf: (listId) =>
    get().items
      .filter((i) => i.listId === listId)
      .sort((a, b) => a.sortOrder - b.sortOrder),

  getListsInFolder: (folderId) =>
    get().lists
      .filter((l) => l.folderId === folderId)
      .sort((a, b) => a.sortOrder - b.sortOrder),

  getSubfolders: (parentFolderId) =>
    get().folders
      .filter((f) => f.parentFolderId === parentFolderId)
      .sort((a, b) => a.sortOrder - b.sortOrder),

  getFavorites: () =>
    get().lists
      .filter((l) => l.isFavorite)
      .sort((a, b) => a.sortOrder - b.sortOrder),

  search: (query) => {
    const q = query.trim().toLowerCase();
    if (!q) return { lists: [], items: [] };

    const lists = get().lists.filter((l) => l.name.toLowerCase().includes(q));
    const itemMatches = get().items
      .filter((i) => i.name.toLowerCase().includes(q))
      .map((item) => {
        const list = get().lists.find((l) => l.id === item.listId);
        return list ? { item, list } : null;
      })
      .filter((x): x is { item: ListItem; list: List } => x !== null);

    return { lists, items: itemMatches };
  },
}));

export function getDefaultConfig(preset: ListPreset): ListConfig {
  return normalizeListConfig(preset, PRESET_DEFAULTS[preset]);
}

let saveTimeout: ReturnType<typeof setTimeout> | null = null;
useListsStore.subscribe((state) => {
  if (!state.initialized) return;
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    try {
      localStorage.setItem(
        'lists-cache',
        JSON.stringify({
          folders: state.folders,
          lists: state.lists,
          items: state.items,
        })
      );
    } catch (e) {
      // Ignore quota errors
    }
  }, 500);
});
