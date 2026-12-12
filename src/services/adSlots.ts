export type AdSlotRow<T> =
  | { kind: "item"; item: T; key: string }
  | { kind: "ad"; key: string };

/** One ad at the end, or after every `every` items once the list is longer than that. */
export function rowsWithAds<T>(
  items: readonly T[],
  every: number,
  itemKey: (item: T, index: number) => string,
): AdSlotRow<T>[] {
  const rows: AdSlotRow<T>[] = [];
  items.forEach((item, index) => {
    rows.push({ kind: "item", item, key: itemKey(item, index) });
    const at = index + 1;
    const end = at === items.length;
    const grouped = every > 0 && items.length > every && at % every === 0;
    const trailing = end && (items.length <= every || at % every !== 0);
    if (grouped || trailing) rows.push({ kind: "ad", key: `ad-${at}` });
  });
  return rows;
}
