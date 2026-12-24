import {
  createHash,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import type { FastifyRequest } from "fastify";
import { query } from "./db";

const SCRYPT_N = 1 << 17;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const DEV_JWT_SECRET = "dev-blind-box-closet-secret-change-me";

export type AuthUser = {
  id: string;
  apple_sub: string;
  email: string | null;
  display_name: string | null;
  username: string | null;
  is_admin: boolean;
  is_power_user: boolean;
  activity_visibility: "everyone" | "friends";
};

type AuthUserRow = AuthUser & { password_hash?: string | null };

function emailAppleSub(email: string) {
  return `email:${email}`;
}

type ParsedHash = {
  n: number;
  r: number;
  p: number;
  salt: Buffer;
  expected: Buffer;
  legacy: boolean;
};

function scryptOptions(n: number, r: number, p: number): ScryptOptions {
  return { N: n, r, p, maxmem: SCRYPT_MAXMEM };
}

function scrypt(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCb(password, salt, keylen, options, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

function parseStoredHash(stored: string): ParsedHash | null {
  const parts = stored.split("$");
  if (parts[0] !== "scrypt") return null;
  if (parts.length === 3 && parts[1] && parts[2]) {
    return {
      n: 16384,
      r: 8,
      p: 1,
      salt: Buffer.from(parts[1], "base64"),
      expected: Buffer.from(parts[2], "base64"),
      legacy: true,
    };
  }
  if (parts.length === 6 && parts[1] && parts[2] && parts[3] && parts[4] && parts[5]) {
    const n = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return null;
    if (n < 16384 || r < 1 || p < 1) return null;
    return {
      n,
      r,
      p,
      salt: Buffer.from(parts[4], "base64"),
      expected: Buffer.from(parts[5], "base64"),
      legacy: n !== SCRYPT_N || r !== SCRYPT_R || p !== SCRYPT_P,
    };
  }
  return null;
}

export function assertPasswordPolicy(password: string) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN) {
    throw Object.assign(new Error("Password must be at least 8 characters"), {
      statusCode: 400,
    });
  }
  if (password.length > PASSWORD_MAX) {
    throw Object.assign(new Error("Password must be at most 128 characters"), {
      statusCode: 400,
    });
  }
}

export function passwordWithinVerifyLimits(password: string) {
  return typeof password === "string" && password.length > 0 && password.length <= PASSWORD_MAX;
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const derived = await scrypt(
    password,
    salt,
    SCRYPT_KEYLEN,
    scryptOptions(SCRYPT_N, SCRYPT_R, SCRYPT_P),
  );
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const parsed = parseStoredHash(stored);
  if (!parsed || parsed.expected.length === 0) return false;
  const actual = await scrypt(
    password,
    parsed.salt,
    parsed.expected.length,
    scryptOptions(parsed.n, parsed.r, parsed.p),
  );
  if (actual.length !== parsed.expected.length) return false;
  return timingSafeEqual(actual, parsed.expected);
}

export function passwordHashNeedsUpgrade(stored: string) {
  return parseStoredHash(stored)?.legacy !== false;
}

let dummyHashPromise: Promise<string> | null = null;
function getDummyPasswordHash() {
  if (!dummyHashPromise) dummyHashPromise = hashPassword("dummy-password-not-used");
  return dummyHashPromise;
}

export function normalizeEmail(raw: string) {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function normalizeUsername(raw: string) {
  return raw.trim().toLowerCase();
}

export function isValidUsername(username: string) {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

const APPLE_ISSUER = "https://appleid.apple.com";
const appleJwks = createRemoteJWKSet(
  new URL("https://appleid.apple.com/auth/keys"),
);

export function assertAuthConfig() {
  getJwtSecret();
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET || "";
  const production = process.env.NODE_ENV === "production";
  if (!secret || secret === DEV_JWT_SECRET || secret.length < 32) {
    if (production) {
      throw new Error("JWT_SECRET must be a random string of at least 32 characters");
    }
    return new TextEncoder().encode(DEV_JWT_SECRET);
  }
  return new TextEncoder().encode(secret);
}

export async function verifyAppleIdentityToken(
  identityToken: string,
  rawNonce?: string | null,
) {
  const audience =
    process.env.APPLE_CLIENT_ID || "com.blindboxcloset.app";
  const { payload } = await jwtVerify(identityToken, appleJwks, {
    issuer: APPLE_ISSUER,
    audience,
  });
  if (!payload.sub) throw new Error("Missing Apple subject");
  if (rawNonce) {
    const expected = createHash("sha256").update(rawNonce).digest("hex");
    if (payload.nonce !== expected) {
      throw new Error("Apple nonce mismatch");
    }
  }
  return {
    sub: payload.sub,
    email: typeof payload.email === "string" ? payload.email : null,
  };
}

export async function signAppToken(user: AuthUser) {
  return new SignJWT({
    sub: user.id,
    apple_sub: user.apple_sub,
    username: user.username,
    is_admin: user.is_admin,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function verifyAppToken(token: string) {
  const { payload } = await jwtVerify(token, getJwtSecret());
  if (!payload.sub || typeof payload.sub !== "string") {
    throw new Error("Invalid token");
  }
  return {
    id: payload.sub,
    apple_sub: String(payload.apple_sub || ""),
    is_admin: Boolean(payload.is_admin),
  };
}

const ADMIN_EMAILS = (
  process.env.ADMIN_EMAILS || "doriandood.pro@gmail.com"
)
  .split(",")
  .map((e: string) => e.trim().toLowerCase())
  .filter(Boolean);

const ADMIN_APPLE_SUBS = (process.env.ADMIN_APPLE_SUBS || "")
  .split(",")
  .map((e: string) => e.trim())
  .filter(Boolean);

export const USER_SELECT =
  "id, apple_sub, email, display_name, username, is_admin, is_power_user, activity_visibility";

export async function upsertAppleUser(input: {
  appleSub: string;
  email: string | null;
  displayName?: string | null;
}) {
  const email = input.email?.toLowerCase() || null;
  const shouldAdmin =
    (email ? ADMIN_EMAILS.includes(email) : false) ||
    ADMIN_APPLE_SUBS.includes(input.appleSub);

  const existing = await query<AuthUser>(
    `SELECT ${USER_SELECT} FROM users WHERE apple_sub = $1`,
    [input.appleSub],
  );

  if (existing.rows[0]) {
    const row = existing.rows[0];
    const isAdmin = row.is_admin || shouldAdmin;
    const updated = await query<AuthUser>(
      `UPDATE users
       SET email = COALESCE($2, email),
           display_name = COALESCE($3, display_name),
           is_admin = $4,
           updated_at = now()
       WHERE id = $1
       RETURNING ${USER_SELECT}`,
      [row.id, email, input.displayName || null, isAdmin],
    );
    return updated.rows[0];
  }

  const inserted = await query<AuthUser>(
    `INSERT INTO users (apple_sub, email, display_name, is_admin)
     VALUES ($1, $2, $3, $4)
     RETURNING ${USER_SELECT}`,
    [input.appleSub, email, input.displayName || null, shouldAdmin],
  );
  return inserted.rows[0];
}

export async function registerEmailUser(input: {
  email: string;
  password: string;
  username: string;
  displayName?: string | null;
}) {
  const email = normalizeEmail(input.email);
  const username = normalizeUsername(input.username);
  if (!isValidEmail(email)) {
    throw Object.assign(new Error("Invalid email"), { statusCode: 400 });
  }
  if (!isValidUsername(username)) {
    throw Object.assign(
      new Error("Username must be 3–20 chars: a-z, 0-9, underscore"),
      { statusCode: 400 },
    );
  }
  assertPasswordPolicy(input.password);

  const appleSub = emailAppleSub(email);
  const existing = await query<AuthUserRow>(
    `SELECT ${USER_SELECT}, password_hash
     FROM users
     WHERE apple_sub = $1 OR lower(email) = $2 OR lower(username) = $3`,
    [appleSub, email, username],
  );
  if (existing.rows[0]) {
    throw Object.assign(new Error("Account already exists"), { statusCode: 409 });
  }

  const passwordHash = await hashPassword(input.password);
  const shouldAdmin = ADMIN_EMAILS.includes(email);
  const displayName =
    input.displayName?.trim() || username || email.split("@")[0] || "Collector";

  const inserted = await query<AuthUser>(
    `INSERT INTO users (apple_sub, email, display_name, username, password_hash, is_admin)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${USER_SELECT}`,
    [appleSub, email, displayName, username, passwordHash, shouldAdmin],
  );
  return inserted.rows[0];
}

export async function loginEmailUser(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email) || !passwordWithinVerifyLimits(input.password)) {
    throw Object.assign(new Error("Invalid email or password"), {
      statusCode: 401,
    });
  }

  const appleSub = emailAppleSub(email);
  const found = await query<AuthUserRow>(
    `SELECT ${USER_SELECT}, password_hash
     FROM users
     WHERE (apple_sub = $1 OR lower(email) = $2)
       AND password_hash IS NOT NULL
     LIMIT 1`,
    [appleSub, email],
  );
  const row = found.rows[0];
  const storedHash = row?.password_hash || (await getDummyPasswordHash());
  const ok = await verifyPassword(input.password, storedHash);
  if (!row?.password_hash || !ok) {
    throw Object.assign(new Error("Invalid email or password"), {
      statusCode: 401,
    });
  }

  if (row.password_hash && passwordHashNeedsUpgrade(row.password_hash)) {
    const upgraded = await hashPassword(input.password);
    await query(`UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1`, [
      row.id,
      upgraded,
    ]);
  }

  const shouldAdmin =
    (row.email ? ADMIN_EMAILS.includes(row.email.toLowerCase()) : false) ||
    ADMIN_APPLE_SUBS.includes(row.apple_sub);
  if (shouldAdmin && !row.is_admin) {
    const updated = await query<AuthUser>(
      `UPDATE users SET is_admin = true, updated_at = now()
       WHERE id = $1
       RETURNING ${USER_SELECT}`,
      [row.id],
    );
    const next = updated.rows[0];
    if (!next) {
      throw Object.assign(new Error("Invalid email or password"), { statusCode: 401 });
    }
    return {
      id: next.id,
      apple_sub: next.apple_sub,
      email: next.email,
      display_name: next.display_name,
      username: next.username,
      is_admin: Boolean(next.is_admin),
      is_power_user: Boolean(next.is_power_user),
      activity_visibility: next.activity_visibility === "everyone" ? "everyone" : "friends",
    };
  }

  return {
    id: row.id,
    apple_sub: row.apple_sub,
    email: row.email,
    display_name: row.display_name,
    username: row.username,
    is_admin: row.is_admin,
    is_power_user: Boolean(row.is_power_user),
    activity_visibility: row.activity_visibility === "everyone" ? "everyone" : "friends",
  };
}

export async function optionalUser(request: FastifyRequest): Promise<AuthUser | null> {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  try {
    return await requireUser(request);
  } catch {
    return null;
  }
}

export async function requireUser(request: FastifyRequest): Promise<AuthUser> {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw Object.assign(new Error("Unauthorized"), { statusCode: 401 });
  }
  const token = header.slice(7);
  const decoded = await verifyAppToken(token);
  const result = await query<AuthUser>(
    `SELECT ${USER_SELECT} FROM users WHERE id = $1`,
    [decoded.id],
  );
  if (!result.rows[0]) {
    throw Object.assign(new Error("Unauthorized"), { statusCode: 401 });
  }
  return result.rows[0];
}

export async function requireAdmin(request: FastifyRequest): Promise<AuthUser> {
  const user = await requireUser(request);
  if (!user.is_admin) {
    throw Object.assign(new Error("Forbidden"), { statusCode: 403 });
  }
  return user;
}
