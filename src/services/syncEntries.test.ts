import assert from "node:assert/strict";
import {
  isSkippableFigureError,
  mergeForSync,
  toSyncEntries,
} from "./syncEntries";

const valid = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

const entries = toSyncEntries({
  [valid]: {
    figure_id: valid,
    owned_qty: 1,
    wishlist: false,
    trade_qty: 0,
    notes: null,
  },
  stale: {
    figure_id: "not-a-uuid",
    owned_qty: 1,
    wishlist: false,
    trade_qty: 0,
    notes: null,
  },
  empty: {
    figure_id: other,
    owned_qty: 0,
    wishlist: false,
    trade_qty: 0,
    notes: null,
  },
  wish: {
    figure_id: "33333333-3333-4333-8333-333333333333",
    owned_qty: 0,
    wishlist: true,
    trade_qty: 0,
    notes: null,
  },
});

assert.equal(entries.length, 2);
assert.ok(entries.some((e) => e.figureId === valid && e.owned_qty === 1));
assert.ok(entries.some((e) => e.wishlist));

const kept = mergeForSync(
  {
    figureId: valid,
    owned_qty: 1,
    wishlist: false,
    trade_qty: 0,
    notes: null,
  },
  {
    figure_id: valid,
    owned_qty: 3,
    wishlist: true,
    trade_qty: 2,
    notes: "keep",
  },
);
assert.equal(kept, null);

const upload = mergeForSync(
  {
    figureId: valid,
    owned_qty: 4,
    wishlist: false,
    trade_qty: 0,
    notes: null,
  },
  {
    figure_id: valid,
    owned_qty: 1,
    wishlist: false,
    trade_qty: 0,
    notes: null,
  },
);
assert.equal(upload?.owned_qty, 4);

assert.equal(
  mergeForSync(
    {
      figureId: valid,
      owned_qty: 1,
      wishlist: false,
      trade_qty: 0,
      notes: null,
    },
    {
      figure_id: valid,
      owned_qty: 1,
      wishlist: false,
      trade_qty: 0,
      notes: null,
    },
  ),
  null,
);

assert.equal(
  isSkippableFigureError(
    'insert or update on table "user_figures" violates foreign key constraint',
  ),
  true,
);
assert.equal(isSkippableFigureError("Unauthorized"), false);
assert.equal(isSkippableFigureError("Not Found"), false);

console.log("syncEntries.test.ts ok");
