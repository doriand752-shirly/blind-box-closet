/**
 * Upload a screen recording as an App Store Review attachment.
 *
 *   node scripts/asc-upload-review-video.mjs "C:\path\to\Video.mov"
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createAsc, errorText } from "./lib/asc-client.mjs";

const VERSION_ID = "47bed424-c8f5-4f6f-af2b-fb50f15dad3d";
const src = process.argv[2];
if (!src || !fs.existsSync(src)) {
  console.error("Usage: node scripts/asc-upload-review-video.mjs <path-to.mov|mp4>");
  process.exit(1);
}

const buf = fs.readFileSync(src);
const ext = path.extname(src).toLowerCase() || ".mov";
const fileName = `blindboxcloset-review-demo${ext}`;
const checksum = crypto.createHash("md5").update(buf).digest("base64");
const asc = await createAsc();

const detail = await asc("GET", `/v1/appStoreVersions/${VERSION_ID}/appStoreReviewDetail`);
const reviewDetailId = detail.j.data?.id;
if (!reviewDetailId) {
  console.error("no review detail:", errorText(detail.j));
  process.exit(1);
}

const existing = await asc(
  "GET",
  `/v1/appStoreReviewDetails/${reviewDetailId}/appStoreReviewAttachments?limit=50`,
);
for (const att of existing.j.data || []) {
  const del = await asc("DELETE", `/v1/appStoreReviewAttachments/${att.id}`);
  console.log(
    "deleted old",
    att.attributes?.fileName,
    del.ok ? "ok" : errorText(del.j),
  );
}

const reserved = await asc("POST", "/v1/appStoreReviewAttachments", {
  data: {
    type: "appStoreReviewAttachments",
    attributes: { fileName, fileSize: buf.length },
    relationships: {
      appStoreReviewDetail: {
        data: { type: "appStoreReviewDetails", id: reviewDetailId },
      },
    },
  },
});
if (!reserved.ok) {
  console.error("reserve failed:", errorText(reserved.j));
  process.exit(1);
}

const id = reserved.j.data.id;
const ops = reserved.j.data.attributes.uploadOperations || [];
console.log("reserved", id, "parts", ops.length, "bytes", buf.length);

for (const op of ops) {
  const chunk = buf.subarray(op.offset, op.offset + op.length);
  const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
  const r = await fetch(op.url, { method: op.method, headers, body: chunk });
  if (!r.ok) {
    console.error(`upload chunk failed ${r.status}`, await r.text());
    process.exit(1);
  }
  console.log("uploaded part", op.offset, op.length, r.status);
}

const commit = await asc("PATCH", `/v1/appStoreReviewAttachments/${id}`, {
  data: {
    type: "appStoreReviewAttachments",
    id,
    attributes: { uploaded: true, sourceFileChecksum: checksum },
  },
});
if (!commit.ok) {
  console.error("commit failed:", errorText(commit.j));
  process.exit(1);
}

const notes = `=== APP REVIEW INFORMATION (Guideline 2.1) ===

NO ACCOUNT / NO Sign in with Apple in this build.
Blind Box Closet is fully local: the collection is stored only on the device.

Please watch the attached screen recording: ${fileName} (physical iPhone).

---
1) SCREEN RECORDING — typical user flow
- Launch Blind Box Closet
- Tap Start collecting (Commencer)
- Choose brands → continue
- Open Smiski → expand a series → tick a figure as owned
- Settings → Export / Import collection, or Clear local collection

There is no login, no Apple Sign In button, and no cloud account.
Account creation endpoints on the API return HTTP 410.

No paid content / IAP. No user-generated content feeds or messaging.

---
2) PURPOSE AND TARGET AUDIENCE
Collectors track blind-box figures (owned, duplicates to trade, wishlist) series by series.
Audience: hobbyist collectors. Ages 4+. Languages: FR / EN / ES.

---
3) SETUP
- No demo account. No credentials.
- Path: Start collecting → catalogue → checklist → Settings.
- Contact: doriandood.pro@gmail.com / +33600000000
- Attachment: ${fileName}

---
4) EXTERNAL SERVICES
- Read-only catalogue API: http://83.149.90.247:8787 (brand/series/figure metadata + images)
- No authentication, ads, analytics, payments, or AI services

---
5) REGIONAL DIFFERENCES
Same features worldwide. Language follows in-app choice (FR / EN / ES).

---
6) THIRD-PARTY MATERIAL
Independent collector utility. Brand names used only to identify catalogue items.
Not affiliated with Dreams Inc., Pop Mart, or other brand owners.

Contact: Dorian Dood — doriandood.pro@gmail.com`;

const patchNotes = await asc("PATCH", `/v1/appStoreReviewDetails/${reviewDetailId}`, {
  data: {
    type: "appStoreReviewDetails",
    id: reviewDetailId,
    attributes: {
      contactFirstName: "Dorian",
      contactLastName: "Dood",
      contactEmail: "doriandood.pro@gmail.com",
      contactPhone: "+33600000000",
      demoAccountRequired: false,
      notes,
    },
  },
});
if (!patchNotes.ok) {
  console.error("notes patch failed:", errorText(patchNotes.j));
  process.exit(1);
}

let state = commit.j.data?.attributes?.assetDeliveryState;
for (let i = 0; i < 30; i++) {
  const check = await asc("GET", `/v1/appStoreReviewAttachments/${id}`);
  state = check.j.data?.attributes?.assetDeliveryState;
  const delivery = state?.state || state;
  console.log(`[${i + 1}] delivery`, JSON.stringify(state));
  if (delivery === "COMPLETE" || delivery === "FAILED") break;
  await new Promise((r) => setTimeout(r, 3000));
}

console.log("OK attachment", fileName, id);
