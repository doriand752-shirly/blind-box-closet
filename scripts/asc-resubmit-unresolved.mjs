/**
 * After a rejection, reuse the UNRESOLVED_ISSUES reviewSubmission and resubmit.
 * Creating a new draft fails with ITEM_PART_OF_ANOTHER_SUBMISSION.
 */
import { APP_ID, createAsc, errorText } from "./lib/asc-client.mjs";

const VERSION_ID = "47bed424-c8f5-4f6f-af2b-fb50f15dad3d";
const BUILD_ID = process.argv[2] || "460e0c64-6d27-4970-a01a-caf81356f442";
const UNRESOLVED = "30dce761-9940-483d-bf19-45d26acf1965";

const notes = `=== APP REVIEW INFORMATION (Guideline 2.1) ===

NO ACCOUNT / NO Sign in with Apple in this build.
Blind Box Closet is fully local: the collection is stored only on the device.

Please watch the attached screen recording: blindboxcloset-review-demo.mov (physical iPhone).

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
- Attachment: blindboxcloset-review-demo.mov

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

const asc = await createAsc();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const detail = await asc("GET", `/v1/appStoreVersions/${VERSION_ID}/appStoreReviewDetail`);
const detailId = detail.j.data?.id;
if (!detailId) throw new Error("no review detail");
await asc("PATCH", `/v1/appStoreReviewDetails/${detailId}`, {
  data: {
    type: "appStoreReviewDetails",
    id: detailId,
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
console.log("✓ notes");

const attach = await asc("PATCH", `/v1/appStoreVersions/${VERSION_ID}`, {
  data: {
    type: "appStoreVersions",
    id: VERSION_ID,
    relationships: { build: { data: { type: "builds", id: BUILD_ID } } },
  },
});
if (!attach.ok) throw new Error(`attach: ${errorText(attach.j)}`);
console.log("✓ build", BUILD_ID);

const list = await asc("GET", `/v1/apps/${APP_ID}/reviewSubmissions?limit=20`);
for (const s of list.j.data || []) {
  if (s.attributes.state !== "READY_FOR_REVIEW") continue;
  const items = await asc("GET", `/v1/reviewSubmissions/${s.id}/items`);
  if ((items.j.data || []).length > 0) continue;
  const cancel = await asc("PATCH", `/v1/reviewSubmissions/${s.id}`, {
    data: { type: "reviewSubmissions", id: s.id, attributes: { canceled: true } },
  });
  console.log(
    "cancel draft",
    s.id,
    cancel.ok ? cancel.j.data?.attributes?.state : errorText(cancel.j),
  );
}

for (let i = 1; i <= 24; i++) {
  const submitted = await asc("PATCH", `/v1/reviewSubmissions/${UNRESOLVED}`, {
    data: {
      type: "reviewSubmissions",
      id: UNRESOLVED,
      attributes: { submitted: true },
    },
  });
  if (submitted.ok) {
    console.log(
      "SUBMITTED",
      submitted.j.data?.attributes?.state,
      submitted.j.data?.attributes?.submittedDate,
    );
    process.exit(0);
  }
  const raw = JSON.stringify(submitted.j);
  console.log(`[${i}]`, errorText(submitted.j));
  const assoc = submitted.j?.errors?.[0]?.meta?.associatedErrors;
  if (assoc) console.log(JSON.stringify(assoc, null, 2).slice(0, 2000));
  if (!/ASSET_IN_POST_PROCESSING|being processed|not ready/i.test(raw)) {
    console.error("Non-retryable");
    process.exit(1);
  }
  await sleep(20_000);
}

console.error("Timed out");
process.exit(2);
