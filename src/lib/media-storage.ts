import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';

/**
 * Утилиты работы с медиа-файлами заметок.
 *
 * Хранение: все файлы лежат в Directory.Data (приватная область приложения,
 * не требует разрешений) по пути:
 *   notes/{listId}/{itemId}.{ext}
 *
 * Эта структура автоматически удаляется при удалении listId или item — listsStore
 * вызывает deleteMedia в соответствующих местах.
 *
 * Для отображения в <img> / <audio> / <video> используется Capacitor.convertFileSrc(),
 * который возвращает специальный URI вида capacitor://localhost/_capacitor_file_/...,
 * понятный WebView.
 */

const MEDIA_ROOT = 'notes';

/**
 * Преобразует Blob в base64-строку (без префикса data:...).
 * Использует FileReader чтобы работать с большими файлами без OOM
 * (нативный btoa с массивом > 1 МБ может уронить процесс).
 */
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

/**
 * Сохранить Blob в filesystem. Возвращает path (относительно Directory.Data).
 */
export async function saveBlobAsFile(
  listId: string,
  itemId: string,
  blob: Blob,
  ext: string,
): Promise<string> {
  const base64 = await blobToBase64(blob);
  const path = `${MEDIA_ROOT}/${listId}/${itemId}.${normalizeExt(ext)}`;
  await Filesystem.writeFile({
    path,
    data: base64,
    directory: Directory.Data,
    recursive: true,
  });
  return path;
}

/**
 * Сохранить уже base64-данные. Используется для записи голосовых
 * (плагин voice-recorder возвращает уже base64) и фото из Camera
 * (resultType: Base64).
 */
export async function saveBase64AsFile(
  listId: string,
  itemId: string,
  base64: string,
  ext: string,
): Promise<string> {
  const path = `${MEDIA_ROOT}/${listId}/${itemId}.${normalizeExt(ext)}`;
  await Filesystem.writeFile({
    path,
    data: base64,
    directory: Directory.Data,
    recursive: true,
  });
  return path;
}

/**
 * Возвращает веб-доступный URI для отображения в WebView.
 * Используется в <img src={uri} />, <audio src={uri} />, и т.д.
 */
export async function getMediaUri(path: string): Promise<string> {
  const result = await Filesystem.getUri({ path, directory: Directory.Data });
  return Capacitor.convertFileSrc(result.uri);
}

/**
 * Возвращает нативный file://-URI. Используется для передачи в FileOpener
 * (системные приложения для открытия не понимают capacitor:// URI).
 */
export async function getNativeUri(path: string): Promise<string> {
  const result = await Filesystem.getUri({ path, directory: Directory.Data });
  return result.uri;
}

/**
 * Удалить файл. Ошибки игнорируются — файл мог уже быть удалён.
 */
export async function deleteMedia(path: string): Promise<void> {
  try {
    await Filesystem.deleteFile({ path, directory: Directory.Data });
  } catch {
    /* ignore — файл уже отсутствует или путь невалидный */
  }
}

/**
 * Форматирует размер файла в читаемый вид. Используется в file-bubble.
 */
export function readableSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} ГБ`;
}

/**
 * Форматирует длительность аудио в "0:42" или "1:25:30".
 */
export function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60) % 60;
  const hr = Math.floor(totalSec / 3600);
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hr > 0) return `${hr}:${pad(min)}:${pad(sec)}`;
  return `${min}:${pad(sec)}`;
}

/**
 * Определяет расширение из MIME-типа. Используется когда у файла нет имени
 * с расширением (например, при записи голосового или превью камеры).
 */
export function extFromMime(mime: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'audio/mp4': 'm4a',
    'audio/aac': 'm4a',
    'audio/mpeg': 'mp3',
    'audio/webm': 'webm',
    'audio/ogg': 'ogg',
    'video/mp4': 'mp4',
    'application/pdf': 'pdf',
    'application/zip': 'zip',
    'text/plain': 'txt',
  };
  return map[mime] ?? 'bin';
}

/**
 * Чистит расширение от точки и опасных символов.
 */
function normalizeExt(ext: string): string {
  return ext.replace(/^\./, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'bin';
}
