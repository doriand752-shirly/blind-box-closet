export function chunkItems<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  const cols = Math.max(1, size);
  for (let i = 0; i < items.length; i += cols) {
    rows.push(items.slice(i, i + cols));
  }
  return rows;
}

export function padRow<T>(row: T[], columns: number): (T | null)[] {
  const next: (T | null)[] = [...row];
  while (next.length < columns) next.push(null);
  return next;
}
