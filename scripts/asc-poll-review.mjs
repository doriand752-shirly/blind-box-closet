/**
 * Poll until 1.1.4 leaves Waiting for Review, then report READY_FOR_SALE / issues.
 */
import { APP_ID, createAsc, errorText } from "./lib/asc-client.mjs";

const VERSION_ID = "47bed424-c8f5-4f6f-af2b-fb50f15dad3d";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const deadline = Date.now() + (process.argv.includes("--once") ? 0 : 12 * 60 * 60 * 1000);
const interval = process.argv.includes("--once") ? 0 : 5 * 60 * 1000;

do {
  // JWT from createAsc expires after ~20 min — refresh each poll cycle.
  const asc = await createAsc();
  const v = await asc("GET", `/v1/appStoreVersions/${VERSION_ID}`);
  if (!v.ok) throw new Error(errorText(v.j));
  const a = v.j.data.attributes;
  const subs = await asc("GET", `/v1/apps/${APP_ID}/reviewSubmissions?limit=5`);
  const sub = (subs.j.data || []).find((s) => s.attributes.submittedDate);
  console.log(
    new Date().toISOString(),
    a.appStoreState,
    a.appVersionState,
    "release",
    a.releaseType,
    "submission",
    sub?.attributes?.state || "-",
  );
  if (
    [
      "READY_FOR_SALE",
      "PENDING_DEVELOPER_RELEASE",
      "PENDING_APPLE_RELEASE",
      "REJECTED",
      "METADATA_REJECTED",
      "INVALID_BINARY",
      "DEVELOPER_REJECTED",
    ].includes(a.appStoreState)
  ) {
    console.log("DONE", JSON.stringify(a, null, 2));
    if (a.appStoreState === "PENDING_DEVELOPER_RELEASE") {
      console.log("Action needed: manually release in ASC (releaseType was MANUAL)");
    }
    process.exit(a.appStoreState === "READY_FOR_SALE" || a.appStoreState === "PENDING_APPLE_RELEASE" ? 0 : 2);
  }
  if (!interval) break;
  await sleep(interval);
} while (Date.now() < deadline);

process.exit(0);
