/**
 * Set App Privacy nutrition label via App Store Connect private iris API
 * using the Apple web session cookies cached by Expo (`~/.app-store/auth`).
 *
 * Declares only what Blind Box Closet actually collects when the user signs
 * in with Apple (guest mode keeps data on-device):
 *   - EMAIL / NAME / USER_ID / CUSTOMER_SUPPORT  → APP_FUNCTIONALITY, linked
 *   - OTHER_USER_CONTENT (collection)            → APP_FUNCTIONALITY, linked
 * No tracking.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const APP_ID = "6832878229";
const IRIS = "https://appstoreconnect.apple.com/iris/v1";
const AUTH_ROOT = path.join(os.homedir(), ".app-store", "auth");

const USAGES = [
  { category: "EMAIL_ADDRESS", purpose: "APP_FUNCTIONALITY", dataProtection: "DATA_LINKED_TO_YOU" },
  { category: "NAME", purpose: "APP_FUNCTIONALITY", dataProtection: "DATA_LINKED_TO_YOU" },
  { category: "USER_ID", purpose: "APP_FUNCTIONALITY", dataProtection: "DATA_LINKED_TO_YOU" },
  { category: "CUSTOMER_SUPPORT", purpose: "APP_FUNCTIONALITY", dataProtection: "DATA_LINKED_TO_YOU" },
  { category: "OTHER_USER_CONTENT", purpose: "APP_FUNCTIONALITY", dataProtection: "DATA_LINKED_TO_YOU" },
];

function loadCookieHeader() {
  const dirs = fs
    .readdirSync(AUTH_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.includes("@"))
    .map((d) => d.name);
  // Prefer the session that already has an App Store Connect cookie.
  const ordered = [
    ...dirs.filter((d) => {
      const jar = JSON.parse(fs.readFileSync(path.join(AUTH_ROOT, d, "cookie"), "utf8"));
      return (jar.cookies || []).some((c) => /appstoreconnect/i.test(String(c.domain || "")));
    }),
    ...dirs,
  ];
  const seen = new Set();
  for (const appleId of ordered) {
    if (seen.has(appleId)) continue;
    seen.add(appleId);
    const cookiePath = path.join(AUTH_ROOT, appleId, "cookie");
    if (!fs.existsSync(cookiePath)) continue;
    const jar = JSON.parse(fs.readFileSync(cookiePath, "utf8"));
    const cookies = jar.cookies || [];
    const parts = [];
    for (const c of cookies) {
      if (c.expires && Number.isFinite(Number(c.expires)) && Number(c.expires) * 1000 < Date.now()) {
        continue;
      }
      parts.push(`${c.key}=${c.value}`);
    }
    if (parts.length) {
      console.log("Using Apple session for", appleId, `(${parts.length} cookies)`);
      return { appleId, cookie: parts.join("; ") };
    }
  }
  throw new Error("No usable Apple web session cookies found under ~/.app-store/auth");
}

async function iris(cookie, method, apiPath, body) {
  const url = apiPath.startsWith("http") ? apiPath : IRIS + apiPath;
  const r = await fetch(url, {
    method,
    headers: {
      Cookie: cookie,
      Accept: "application/vnd.api+json, application/json",
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      "X-CSRF-ITC": "[asc-ui]",
      Origin: "https://appstoreconnect.apple.com",
      Referer: "https://appstoreconnect.apple.com/",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let j = {};
  try {
    j = text ? JSON.parse(text) : {};
  } catch {
    j = { raw: text.slice(0, 500) };
  }
  return { status: r.status, ok: r.ok, j };
}

function err(j) {
  return (
    (j.errors || []).map((e) => `${e.code}: ${e.detail || e.title}`).join("\n") ||
    JSON.stringify(j).slice(0, 800)
  );
}

const { cookie } = loadCookieHeader();

// Session probe
const me = await iris(cookie, "GET", "/users/itc");
console.log("session", me.status, me.ok ? "ok" : err(me.j));
if (!me.ok) {
  // Try session endpoint used by ASC
  const sess = await iris(cookie, "GET", "/session");
  console.log("session2", sess.status, sess.ok ? "ok" : err(sess.j));
  if (!sess.ok) process.exit(1);
}

const existing = await iris(
  cookie,
  "GET",
  `/apps/${APP_ID}/dataUsages?include=category,purpose,dataProtection&limit=500`,
);
console.log("existing usages", existing.status, existing.ok ? (existing.j.data || []).length : err(existing.j));
if (!existing.ok) process.exit(1);

// Delete all existing usages so we replace cleanly
for (const u of existing.j.data || []) {
  const del = await iris(cookie, "DELETE", `/appDataUsages/${u.id}`);
  console.log("delete", u.id, del.status);
}

for (const u of USAGES) {
  const body = {
    data: {
      type: "appDataUsages",
      relationships: {
        app: { data: { type: "apps", id: APP_ID } },
        category: { data: { type: "appDataUsageCategories", id: u.category } },
        purpose: { data: { type: "appDataUsagePurposes", id: u.purpose } },
        dataProtection: { data: { type: "appDataUsageDataProtections", id: u.dataProtection } },
      },
    },
  };
  const created = await iris(cookie, "POST", "/appDataUsages", body);
  console.log(
    "create",
    u.category,
    created.status,
    created.ok ? created.j.data?.id : err(created.j),
  );
}

const pubState = await iris(cookie, "GET", `/apps/${APP_ID}/dataUsagePublishState`);
console.log("publishState", pubState.status, JSON.stringify(pubState.j.data?.attributes || pubState.j));
if (pubState.ok && pubState.j.data?.id) {
  const pub = await iris(cookie, "PATCH", `/appDataUsagesPublishState/${pubState.j.data.id}`, {
    data: {
      type: "appDataUsagesPublishState",
      id: pubState.j.data.id,
      attributes: { published: true },
    },
  });
  console.log("published", pub.status, pub.ok ? pub.j.data?.attributes : err(pub.j));
}

const verify = await iris(
  cookie,
  "GET",
  `/apps/${APP_ID}/dataUsages?include=category,purpose,dataProtection&limit=500`,
);
console.log(
  "final",
  (verify.j.data || []).map((u) => ({
    id: u.id,
    cat: u.relationships?.category?.data?.id,
    purpose: u.relationships?.purpose?.data?.id,
    prot: u.relationships?.dataProtection?.data?.id,
  })),
);
