import assert from "node:assert/strict";
import { rowsWithAds } from "./adSlots";

const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const adAt = (n: number, every: number) =>
  rowsWithAds(ids(n), every, (id) => String(id))
    .filter((row) => row.kind === "ad")
    .map((row) => row.key);

assert.deepEqual(adAt(1, 4), ["ad-1"]);
assert.deepEqual(adAt(4, 4), ["ad-4"]);
assert.deepEqual(adAt(5, 4), ["ad-4", "ad-5"]);
assert.deepEqual(adAt(0, 5), []);
assert.deepEqual(adAt(3, 5), ["ad-3"]);
assert.deepEqual(adAt(5, 5), ["ad-5"]);
assert.deepEqual(adAt(6, 5), ["ad-5", "ad-6"]);
assert.deepEqual(adAt(10, 5), ["ad-5", "ad-10"]);
assert.deepEqual(adAt(12, 5), ["ad-5", "ad-10", "ad-12"]);
assert.deepEqual(adAt(10, 10), ["ad-10"]);
assert.deepEqual(adAt(11, 10), ["ad-10", "ad-11"]);
assert.deepEqual(adAt(20, 10), ["ad-10", "ad-20"]);
