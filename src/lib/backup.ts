import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { db } from '@/db/database';
import { APP_VERSION } from '@/lib/app-version';
import { useListsStore } from '@/stores/listsStore';
import { useSettingsStore } from '@/stores/settingsStore';
import type { AutocompleteEntry, BackupFile, Folder, List, ListItem, Settings } from '@/types';

const BACKUP_DIR = 'Списки.Заметки';

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

function makeBackupName(date = new Date()): string {
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
  const time = [pad(date.getHours()), pad(date.getMinutes())].join('-');
  return `spiski-zametki-backup-${stamp}-${time}.json`;
}

function cleanSettings(settings: ReturnType<typeof useSettingsStore.getState>): Settings {
  const {
    update: _update,
    reset: _reset,
    ...data
  } = settings;
  return data;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function ensureArray<T>(value: unknown, name: string): T[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid backup: ${name} is missing`);
  }
  return value as T[];
}

function parseBackup(json: string): BackupFile {
  const parsed = JSON.parse(json) as unknown;
  if (!isObject(parsed) || parsed.version !== 1 || !isObject(parsed.data)) {
    throw new Error('Invalid backup format');
  }

  const data = parsed.data;
  return {
    version: 1,
    exportedAt: Number(parsed.exportedAt) || Date.now(),
    appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : '',
    data: {
      folders: ensureArray<Folder>(data.folders, 'folders'),
      lists: ensureArray<List>(data.lists, 'lists'),
      items: ensureArray<ListItem>(data.items, 'items'),
      autocomplete: Array.isArray(data.autocomplete) ? data.autocomplete as AutocompleteEntry[] : [],
      settings: isObject(data.settings) ? data.settings as unknown as Settings : cleanSettings(useSettingsStore.getState()),
      media: Array.isArray(data.media)
        ? data.media.filter((m) => isObject(m) && typeof m.path === 'string' && typeof m.data === 'string') as BackupFile['data']['media']
        : [],
    },
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function collectMedia(paths: string[]) {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  const media: Array<{ path: string; data: string }> = [];

  for (const mediaPath of uniquePaths) {
    try {
      const file = await Filesystem.readFile({
        path: mediaPath,
        directory: Directory.Data,
      });
      const data = typeof file.data === 'string' ? file.data : await blobToBase64(file.data);
      media.push({ path: mediaPath, data });
    } catch {
      // File can already be absent; the list data is still useful.
    }
  }

  return media;
}

async function makeBackup(): Promise<{ fileName: string; json: string; backup: BackupFile }> {
  const listsState = useListsStore.getState();
  const autocomplete = await db.autocomplete.toArray();
  const media = await collectMedia([
    ...listsState.items.flatMap((item) => [item.photoPath, item.mediaPath].filter(Boolean) as string[]),
    // Свои фото-фоны списков
    ...listsState.lists.flatMap((list) => (list.background?.type === 'custom' ? [list.background.path] : [])),
  ]);
  const backup: BackupFile = {
    version: 1,
    exportedAt: Date.now(),
    appVersion: APP_VERSION,
    data: {
      folders: listsState.folders,
      lists: listsState.lists,
      items: listsState.items,
      autocomplete,
      settings: cleanSettings(useSettingsStore.getState()),
      media,
    },
  };

  return {
    fileName: makeBackupName(),
    json: JSON.stringify(backup, null, 2),
    backup,
  };
}

function downloadInBrowser(fileName: string, json: string): void {
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

async function writeBackupFile(fileName: string, json: string, directory: Directory) {
  const path = directory === Directory.Documents ? `${BACKUP_DIR}/${fileName}` : `backups/${fileName}`;
  await Filesystem.writeFile({
    path,
    data: json,
    directory,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  const uri = await Filesystem.getUri({ path, directory });
  return { fileName, path, uri: uri.uri };
}

export async function saveBackupLocally() {
  const { fileName, json } = await makeBackup();

  if (!Capacitor.isNativePlatform()) {
    downloadInBrowser(fileName, json);
    return { fileName, path: fileName, uri: fileName };
  }

  try {
    return await writeBackupFile(fileName, json, Directory.Documents);
  } catch {
    return writeBackupFile(fileName, json, Directory.Data);
  }
}

export async function shareBackupFile(): Promise<void> {
  const { fileName, json } = await makeBackup();

  if (!Capacitor.isNativePlatform()) {
    downloadInBrowser(fileName, json);
    return;
  }

  const saved = await writeBackupFile(fileName, json, Directory.Cache);
  await Share.share({
    title: 'Резервная копия Списки.Заметки',
    text: 'Резервная копия данных приложения Списки.Заметки',
    files: [saved.uri],
    dialogTitle: 'Отправить резервную копию',
  });
}

export async function restoreBackupFromFile(file: File): Promise<BackupFile> {
  const json = await file.text();
  const backup = parseBackup(json);

  await db.transaction('rw', db.folders, db.lists, db.items, db.autocomplete, async () => {
    await Promise.all([
      db.folders.clear(),
      db.lists.clear(),
      db.items.clear(),
      db.autocomplete.clear(),
    ]);

    await Promise.all([
      backup.data.folders.length ? db.folders.bulkPut(backup.data.folders) : Promise.resolve(),
      backup.data.lists.length ? db.lists.bulkPut(backup.data.lists) : Promise.resolve(),
      backup.data.items.length ? db.items.bulkPut(backup.data.items) : Promise.resolve(),
      backup.data.autocomplete.length ? db.autocomplete.bulkPut(backup.data.autocomplete) : Promise.resolve(),
    ]);
  });

  for (const media of backup.data.media) {
    try {
      await Filesystem.writeFile({
        path: media.path,
        data: media.data,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // Media restore should not block list data restore.
    }
  }

  useSettingsStore.getState().update(backup.data.settings);
  await useListsStore.getState().loadAll();

  return backup;
}
