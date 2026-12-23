import { api } from "./api";
import { localGetEntry, localGetMap } from "./localCollection";
import {
  isSkippableFigureError,
  mergeForSync,
  toSyncEntries,
  type SyncEntry,
} from "./syncEntries";
import { mergeLocalWishlistIntoLikes } from "./wishlistMerge";

let generation = 0;
let syncedToken: string | null = null;
let queue: Promise<unknown> = Promise.resolve();

export function markCollectionDirty() {
  generation += 1;
  syncedToken = null;
}

async function pushIndividually(token: string, entries: SyncEntry[]): Promise<boolean> {
  let remoteById = new Map<string, { owned_qty: number; wishlist: boolean; trade_qty?: number; notes?: string | null; figure_id: string }>();
  try {
    const col = await api.collection(token);
    remoteById = new Map(col.items.map((item) => [item.figure_id.toLowerCase(), item]));
  } catch {
    return false;
  }

  const pending: SyncEntry[] = [];
  for (const entry of entries) {
    const remote = remoteById.get(entry.figureId.toLowerCase());
    const merged = mergeForSync(entry, remote);
    if (merged) pending.push(merged);
  }

  let failed = false;
  let cursor = 0;
  async function worker() {
    while (cursor < pending.length) {
      const entry = pending[cursor++];
      try {
        const fresh = await localGetEntry(entry.figureId);
        if (
          !fresh ||
          (fresh.owned_qty <= 0 && !fresh.wishlist && fresh.trade_qty <= 0 && !fresh.notes)
        ) {
          continue;
        }
        await api.upsertCollection(token, {
          figureId: fresh.figure_id,
          owned_qty: Math.max(fresh.owned_qty, entry.owned_qty),
          wishlist: fresh.wishlist || entry.wishlist,
          trade_qty: Math.max(fresh.trade_qty, entry.trade_qty),
          notes: fresh.notes ?? entry.notes,
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        if (!isSkippableFigureError(message)) failed = true;
      }
    }
  }

  const workers = Math.min(6, pending.length);
  if (workers > 0) {
    await Promise.all(Array.from({ length: workers }, () => worker()));
  }
  return !failed;
}

async function runSync(token: string): Promise<boolean> {
  try {
    try {
      await mergeLocalWishlistIntoLikes({ token });
    } catch {
      // Likes screens retry the wishlist merge if this pass fails.
    }
    const entries = toSyncEntries(await localGetMap());
    if (!entries.length) return true;
    try {
      await api.syncCollection(token, entries);
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      // A missing or broken bulk route must not block the per-figure upload.
      if (/unauthorized/i.test(message)) return false;
      return pushIndividually(token, entries);
    }
  } catch {
    return false;
  }
}

/** Upload the on-device checklist so friends see the same checks. */
export function ensureCollectionSynced(token: string, force = false): Promise<boolean> {
  const task = queue.then(async () => {
    if (!force && syncedToken === token) return true;
    const gen = force ? ++generation : generation;
    if (force) syncedToken = null;
    const ok = await runSync(token);
    if (ok && generation === gen) syncedToken = token;
    return ok;
  });
  queue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}
