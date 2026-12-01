/**
 * Парсит ввод пользователя на название и количество.
 * Количество = последнее число (опц. с дробью и единицей) в строке.
 *
 * Примеры:
 *   "хлеб 2"           → { name: "хлеб", quantity: "2" }
 *   "молоко 1.5 л"     → { name: "молоко", quantity: "1.5 л" }
 *   "молоко 1,5л"      → { name: "молоко", quantity: "1,5л" }
 *   "сыр 200г"         → { name: "сыр", quantity: "200г" }
 *   "хлеб батон 2 шт"  → { name: "хлеб батон", quantity: "2 шт" }
 *   "огурцы"           → { name: "огурцы" }
 *   "2 банки"          → { name: "2 банки" }  // число в начале — не qty
 */
export function parseItemInput(input: string): { name: string; quantity?: string } {
  const trimmed = input.trim();
  if (!trimmed) return { name: '' };

  // Регулярка ловит: всё до последнего пробела + (число с опц. дробью и опц. единицей)
  const match = trimmed.match(/^(.+?)\s+(\d+(?:[.,]\d+)?\s*[а-яёa-z]*)\s*$/iu);

  if (match) {
    const name = match[1].trim();
    const quantity = match[2].trim();
    if (name) return { name, quantity };
  }

  return { name: trimmed };
}
