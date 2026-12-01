/**
 * Локальные предпочтения для чат-заметок. Не store, а простые getter/setter
 * над localStorage — для редко изменяемых значений достаточно.
 *
 * Сейчас тут только imageFormatPref — что делать при отправке фото:
 *   - 'ask'     — каждый раз спрашивать формат (по умолчанию)
 *   - 'full'    — отправлять в полном размере
 *   - 'compact' — отправлять как компактный квадратик 120×120
 *
 * Изменяется через чекбокс «запомнить выбор» в Sheet выбора формата,
 * либо через настройки списка-заметки.
 */

export type ImageFormatPref = 'ask' | 'full' | 'compact';

const KEY = 'note-image-format-pref';

export function getImageFormatPref(): ImageFormatPref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'full' || v === 'compact') return v;
    return 'ask';
  } catch {
    return 'ask';
  }
}

export function setImageFormatPref(v: ImageFormatPref): void {
  try {
    if (v === 'ask') {
      localStorage.removeItem(KEY);
    } else {
      localStorage.setItem(KEY, v);
    }
  } catch {
    /* localStorage недоступен — игнорируем, в этой сессии значение
       будет 'ask' по умолчанию */
  }
}
