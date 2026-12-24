/**
 * Wait until screenshots finish processing, then submit version 1.1.4 for review.
 */
import { APP_ID, createAsc, errorText } from "./lib/asc-client.mjs";

const VERSION_ID = "47bed424-c8f5-4f6f-af2b-fb50f15dad3d";
const asc = await createAsc();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tryAddAndSubmit() {
  // Prefer an existing READY_FOR_REVIEW submission without items
  const list = await asc("GET", `/v1/apps/${APP_ID}/reviewSubmissions?limit=20`);
  let submissionId =
    (list.j.data || []).find((s) => s.attributes.state === "READY_FOR_REVIEW")?.id || null;

  if (!submissionId) {
    const created = await asc("POST", "/v1/reviewSubmissions", {
      data: {
        type: "reviewSubmissions",
        attributes: { platform: "IOS" },
        relationships: { app: { data: { type: "apps", id: APP_ID } } },
      },
    });
    if (!created.ok) throw new Error(`create: ${errorText(created.j)}`);
    submissionId = created.j.data.id;
  }

  const items = await asc("GET", `/v1/reviewSubmissions/${submissionId}/items`);
  const hasVersion = (items.j.data || []).some(
    (i) => i.relationships?.appStoreVersion?.data?.id === VERSION_ID,
  );
  if (!hasVersion) {
    const item = await asc("POST", "/v1/reviewSubmissionItems", {
      data: {
        type: "reviewSubmissionItems",
        relationships: {
          reviewSubmission: { data: { type: "reviewSubmissions", id: submissionId } },
          appStoreVersion: { data: { type: "appStoreVersions", id: VERSION_ID } },
        },
      },
    });
    if (!item.ok) {
      return { ok: false, phase: "add", err: item.j };
    }
  }

  const submitted = await asc("PATCH", `/v1/reviewSubmissions/${submissionId}`, {
    data: {
      type: "reviewSubmissions",
      id: submissionId,
      attributes: { submitted: true },
    },
  });
  if (!submitted.ok) return { ok: false, phase: "submit", err: submitted.j };
  return { ok: true, submissionId, state: submitted.j.data?.attributes?.state };
}

function summarize(err) {
  const assoc = err?.errors?.[0]?.meta?.associatedErrors || {};
  const details = [];
  for (const [k, arr] of Object.entries(assoc)) {
    for (const e of arr || []) details.push(`${e.code}: ${e.detail || e.title}`);
  }
  if (!details.length) details.push(errorText(err));
  return details.join(" | ");
}

const deadline = Date.now() + 25 * 60 * 1000;
let attempt = 0;
while (Date.now() < deadline) {
  attempt += 1;
  const res = await tryAddAndSubmit();
  if (res.ok) {
    console.log("SUBMITTED", res.submissionId, res.state);
    process.exit(0);
  }
  const msg = summarize(res.err);
  console.log(`[${attempt}] ${res.phase}: ${msg}`);
  if (!/ASSET_IN_POST_PROCESSING|being processed/i.test(msg)) {
    console.error("Non-retryable error — abort");
    console.error(JSON.stringify(res.err, null, 2));
    process.exit(1);
  }
  await sleep(30_000);
}

console.error("Timed out waiting for screenshot processing");
process.exit(2);
