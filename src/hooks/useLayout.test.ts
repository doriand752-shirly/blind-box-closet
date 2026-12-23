import assert from "node:assert/strict";
import { layoutFromSize } from "../utils/layout";

const phone = layoutFromSize(390, 844);
assert.equal(phone.compact, true);
assert.equal(phone.split, false);
assert.equal(phone.figureColumns, 3);
assert.equal(phone.brandColumns, 1);

const outer = layoutFromSize(466, 678);
assert.equal(outer.compact, true);
assert.equal(outer.figureColumns, 3);

const innerPortrait = layoutFromSize(669, 951);
assert.equal(innerPortrait.compact, false);
assert.equal(innerPortrait.split, false);
assert.equal(innerPortrait.figureColumns, 4);
assert.equal(innerPortrait.brandColumns, 2);

const innerLandscape = layoutFromSize(951, 669);
assert.equal(innerLandscape.split, true);
assert.equal(innerLandscape.figureColumns, 4);

console.log("useLayout.test.ts ok");
