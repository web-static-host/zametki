import Dexie, { type Table } from 'dexie';
import type { Folder, List, ListItem, AutocompleteEntry } from '@/types';

class ListsDB extends Dexie {
  folders!: Table<Folder, string>;
  lists!: Table<List, string>;
  items!: Table<ListItem, string>;
  autocomplete!: Table<AutocompleteEntry, string>;

  constructor() {
    super('lists-app-db');

    // Версия 1 — начальная схема.
    // Индексы: id обязателен primary; остальное — для where-фильтров.
    this.version(1).stores({
      folders: 'id, parentFolderId, sortOrder',
      lists: 'id, preset, folderId, isFavorite, sortOrder',
      items: 'id, listId, isBought, sortOrder',
      autocomplete: 'id, preset, [preset+name], usageCount, lastUsedAt',
    });
  }
}

export const db = new ListsDB();

/**
 * Заглушка для первоначального наполнения БД.
 * Пока ничего не делаем — пусть юзер сам создаёт списки с пустого холста.
 * Если потом захочется демо-данных — добавим сюда.
 */
export async function ensureSeeded(): Promise<void> {
  // ничего
}
