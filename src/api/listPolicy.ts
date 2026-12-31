// React Query reloads every retained page on each interval.
export function listInterval(active: boolean, pages: number, interval: number) {
  return active && pages <= 1 ? interval : false;
}

// React converts keys to strings. Preserve the first position and the latest data.
export function uniqueItems<T>(items: Iterable<T>, key: (row: T) => string | number): T[] {
  const rows = new Map<string, T>();
  for (const row of items) rows.set(String(key(row)), row);
  return Array.from(rows.values());
}

export function uniqueRows<T>(pages: { data: T[] }[] | undefined, key: (row: T) => string | number): T[] {
  return uniqueItems(pages?.flatMap(page => page.data) ?? [], key);
}
