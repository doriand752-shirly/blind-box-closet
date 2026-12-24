import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const AUTH = path.join(os.homedir(), ".app-store", "auth", "dorian172@outlook.com", "cookie");
const jarData = JSON.parse(fs.readFileSync(AUTH, "utf8"));

// Prefer undici + manual cookie jar if axios not installed
const cookieMap = new Map();
for (const c of jarData.cookies || []) {
  cookieMap.set(c.key, c);
}

function headerFor(url) {
  const u = new URL(url);
  const parts = [];
  for (const c of cookieMap.values()) {
    const domain = String(c.domain || "").replace(/^\./, "");
    if (!u.hostname.endsWith(domain) && domain !== u.hostname) continue;
    parts.push(`${c.key}=${c.value}`);
  }
  return parts.join("; ");
}

function storeSetCookies(url, headers) {
  const set = headers.getSetCookie?.() || [];
  for (const raw of set) {
    const [nv, ...attrs] = raw.split(";");
    const [key, ...rest] = nv.split("=");
    const value = rest.join("=");
    let domain = new URL(url).hostname;
    for (const a of attrs) {
      const [k, v] = a.trim().split("=");
      if (k.toLowerCase() === "domain" && v) domain = v.replace(/^\./, "");
    }
    cookieMap.set(key.trim(), { key: key.trim(), value, domain });
  }
}

async function get(url) {
  const r = await fetch(url, {
    redirect: "manual",
    headers: {
      Cookie: headerFor(url),
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/json",
    },
  });
  storeSetCookies(url, r.headers);
  const loc = r.headers.get("location");
  console.log(r.status, url, loc || "");
  return { r, loc };
}

let url = "https://appstoreconnect.apple.com/login";
for (let i = 0; i < 8; i++) {
  const { r, loc } = await get(url);
  if (loc) {
    url = new URL(loc, url).toString();
    continue;
  }
  break;
}

await get("https://appstoreconnect.apple.com/apps/6832878229/distribution/privacy");
const iris = await fetch("https://appstoreconnect.apple.com/iris/v1/users/itc", {
  headers: {
    Cookie: [...cookieMap.values()].map((c) => `${c.key}=${c.value}`).join("; "),
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
    "X-CSRF-ITC": "[asc-ui]",
    Origin: "https://appstoreconnect.apple.com",
    Referer: "https://appstoreconnect.apple.com/",
  },
});
console.log("iris", iris.status, (await iris.text()).slice(0, 300));
console.log(
  "cookies now",
  [...cookieMap.values()].map((c) => `${c.key}@${c.domain}`),
);
