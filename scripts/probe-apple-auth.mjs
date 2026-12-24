/**
 * Probe server Apple auth config without needing a real Apple token.
 */
import fs from "node:fs";

const API = process.env.API_URL || "http://83.149.90.247:8787";

const health = await fetch(`${API}/health`).then((r) => r.json());
console.log("health", health);

// Invalid token → should be 401 Invalid Apple identity token (proves route works)
const bad = await fetch(`${API}/auth/apple`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ identityToken: "not-a-jwt", email: null, fullName: null }),
});
console.log("bad token", bad.status, await bad.json());

// Dev token — only works if APPLE_AUTH_OPTIONAL=1
const dev = await fetch(`${API}/auth/apple`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    identityToken: "dev:probe-check",
    email: "probe@example.com",
    fullName: "Probe",
  }),
});
console.log("dev token", dev.status, await dev.json());

// Decode what audience a real Apple token would need (from app.json)
const app = JSON.parse(fs.readFileSync(new URL("../app.json", import.meta.url), "utf8"));
console.log("expected audience (bundleId)", app.expo.ios.bundleIdentifier);
console.log("usesAppleSignIn", app.expo.ios.usesAppleSignIn);
console.log("plugin", app.expo.plugins.includes("expo-apple-authentication"));
