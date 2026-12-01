/**
 * Форматирует число как сумму в рублях.
 * 1234.5 → "1 234,50 ₽"
 * Целые числа выводятся без копеек: 1234 → "1 234 ₽"
 */
export function formatPrice(value: number): string {
  if (Number.isInteger(value)) {
    return `${formatThousands(value)} ₽`;
  }
  const rounded = Math.round(value * 100) / 100;
  const integerPart = Math.floor(rounded);
  const fractionalPart = Math.round((rounded - integerPart) * 100);
  const fractionStr = fractionalPart.toString().padStart(2, '0');
  return `${formatThousands(integerPart)},${fractionStr} ₽`;
}

function formatThousands(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Парсит строку цены в число. Принимает запятую и точку как разделитель.
 * "1 234,50" → 1234.5
 * "1234.5" → 1234.5
 * "" / некорректное → undefined
 */
export function parsePrice(input: string): number | undefined {
  const cleaned = input.replace(/\s/g, '').replace(',', '.');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  if (Number.isNaN(n) || n < 0) return undefined;
  return n;
}
