export function uid(prefix = ''): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function numericId(): number {
  return Math.floor(Math.random() * 9_000_000) + 1_000_000;
}
