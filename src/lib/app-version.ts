import { version } from '../../package.json';

/** Версия приложения — единый источник: поле version в package.json. */
export const APP_VERSION: string = version;

/** Сравнение версий вида 1.0.4: >0 если a новее b, <0 если старее, 0 если равны. */
export function compareVersions(a: string, b: string): number {
  const aa = a.split('.').map((x) => Number(x) || 0);
  const bb = b.split('.').map((x) => Number(x) || 0);
  for (let i = 0; i < Math.max(aa.length, bb.length); i += 1) {
    if ((aa[i] ?? 0) > (bb[i] ?? 0)) return 1;
    if ((aa[i] ?? 0) < (bb[i] ?? 0)) return -1;
  }
  return 0;
}
