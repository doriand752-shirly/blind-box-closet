export type SyncEntry = {
  figureId: string;
  owned_qty: number;
  wishlist: boolean;
  trade_qty: number;
  notes: string | null;
};

export type RemoteSnapshot = {
  figure_id: string;
  owned_qty: number;
  wishlist: boolean;
  trade_qty?: number;
  notes?: string | null;
};

type LocalLike = {
  figure_id: string;
  owned_qty: number;
  wishlist: boolean;
  trade_qty: number;
  notes: string | null;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toSyncEntries(map: Record<string, LocalLike>): SyncEntry[] {
  const byId = new Map<string, SyncEntry>();
  for (const entry of Object.values(map)) {
    const figureId = String(entry?.figure_id || "").trim();
    if (!UUID_RE.test(figureId)) continue;
    const owned_qty = Math.max(0, Number(entry.owned_qty) || 0);
    const wishlist = !!entry.wishlist;
    const trade_qty = Math.max(0, Number(entry.trade_qty) || 0);
    const notes = entry.notes ?? null;
    if (owned_qty <= 0 && !wishlist && trade_qty <= 0 && !notes) continue;
    byId.set(figureId.toLowerCase(), {
      figureId,
      owned_qty,
      wishlist,
      trade_qty,
      notes,
    });
  }
  return [...byId.values()];
}

/** Merge so a catch-up upload never clears a check the server already has. */
export function mergeForSync(
  local: SyncEntry,
  remote?: RemoteSnapshot | null,
): SyncEntry | null {
  const merged: SyncEntry = {
    figureId: local.figureId,
    owned_qty: Math.max(local.owned_qty, remote?.owned_qty || 0),
    wishlist: local.wishlist || !!remote?.wishlist,
    trade_qty: Math.max(local.trade_qty, remote?.trade_qty || 0),
    notes: local.notes ?? remote?.notes ?? null,
  };
  if (!remote) return merged;
  const same =
    merged.owned_qty === (remote.owned_qty || 0) &&
    merged.wishlist === !!remote.wishlist &&
    merged.trade_qty === (remote.trade_qty || 0) &&
    (merged.notes || null) === (remote.notes || null);
  return same ? null : merged;
}

export function isSkippableFigureError(message: string) {
  return /foreign key|invalid input syntax for type uuid|figureId required/i.test(
    message,
  );
}
