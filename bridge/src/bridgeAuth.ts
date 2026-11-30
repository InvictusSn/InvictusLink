import fs from "node:fs";
import type express from "express";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import {
  BRIDGE_TOKEN,
  PERMANENT_SESSION_EXPIRES_AT,
  SESSIONS_PATH,
} from "./bridgeConfig.js";
import {
  now,
  sessionByToken,
  type SessionRecord,
} from "./bridgeState.js";

export function loadSessionsFromDisk() {
  try {
    const raw = fs.readFileSync(SESSIONS_PATH, "utf-8");
    const parsed = JSON.parse(raw) as { sessions?: SessionRecord[] };
    for (const s of parsed.sessions ?? []) {
      if (!s?.token) continue;
      if (!Number.isFinite(s.expiresAt)) continue;
      if (s.expiresAt <= now()) continue;
      sessionByToken.set(s.token, s);
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      // Ignore parse/read errors and continue with empty session map.
    }
  }
}

export function saveSessionsToDisk() {
  const sessions = [...sessionByToken.values()];
  const payload = JSON.stringify({ sessions }, null, 2);
  const tmpPath = `${SESSIONS_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, payload, { encoding: "utf-8", mode: 0o600 });
  fs.renameSync(tmpPath, SESSIONS_PATH);
}

export function pruneExpiredSessions() {
  const t = now();
  let changed = false;
  for (const [token, s] of sessionByToken.entries()) {
    if (s.expiresAt <= t) {
      sessionByToken.delete(token);
      changed = true;
    }
  }
  if (changed) saveSessionsToDisk();
}

export function createSessionToken(): SessionRecord {
  pruneExpiredSessions();
  const createdAt = now();
  const expiresAt = PERMANENT_SESSION_EXPIRES_AT;
  const token = `sess_${randomUUID().replace(/-/g, "")}`;
  const rec: SessionRecord = { token, createdAt, expiresAt };
  sessionByToken.set(token, rec);
  saveSessionsToDisk();
  return rec;
}

/** Constant-time token comparison that also hides token length differences. */
export function safeTokenEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

export function revokeSessionToken(token: string): boolean {
  const deleted = sessionByToken.delete(token);
  if (deleted) saveSessionsToDisk();
  return deleted;
}

/** Non-reversible fingerprint for audit logs (never log raw token prefixes). */
export function tokenFingerprint(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex").slice(0, 12);
}

export function getBearerTokenFromReq(req: express.Request): string {
  const auth =
    (req.headers["authorization"] ?? "").toString().trim() ||
    (req.headers["x-bridge-token"] ?? "").toString().trim();
  if (!auth) return "";
  return auth.replace(/^bearer\s+/i, "").trim();
}

const AUTH_MAX_FAILURES = 15;
const LOGIN_MAX_FAILURES = 5;
const AUTH_WINDOW_MS = 5 * 60_000;
const authFailuresByIp = new Map<string, { count: number; resetAt: number }>();
const loginFailuresByIp = new Map<string, { count: number; resetAt: number }>();

const PUBLIC_PATHS = new Set<string>([
  "/",
  "/index.html",
  "/app.js",
  "/health",
  "/qr",
  "/auth/login",
  "/auth/pair-ticket",
  "/download/latest.json",
  "/download/invictuslink.apk",
  "/download/pulse-latest.json",
  "/download/CompanionApp.apk",
]);

export const PAIRING_TICKET_TTL_MS = 120_000;
export const MAX_ACTIVE_PAIRING_TICKETS = 3;

interface PairingTicketRecord {
  createdAt: number;
  expiresAt: number;
}

/** In-memory only (never persisted to disk): SHA-256 hex digest -> ticket metadata. */
const pairingTickets = new Map<string, PairingTicketRecord>();

function pruneExpiredPairingTickets(nowMs = Date.now()): void {
  for (const [digest, rec] of pairingTickets.entries()) {
    if (rec.expiresAt <= nowMs) {
      pairingTickets.delete(digest);
    }
  }
}

export function isLoopbackRequest(req: express.Request): boolean {
  if (
    req.headers["x-forwarded-for"] !== undefined ||
    req.headers["forwarded"] !== undefined ||
    req.headers["x-real-ip"] !== undefined
  ) {
    return false;
  }
  const ip = normalizeClientIp(req);
  return ip === "127.0.0.1" || ip === "::1";
}

export function createPairingTicket(ttlMs = PAIRING_TICKET_TTL_MS): {
  ticket: string;
  expiresAt: number;
  ttlSec: number;
} {
  const createdAt = Date.now();
  pruneExpiredPairingTickets(createdAt);

  while (pairingTickets.size >= MAX_ACTIVE_PAIRING_TICKETS) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of pairingTickets.entries()) {
      if (v.createdAt < oldestTime) {
        oldestTime = v.createdAt;
        oldestKey = k;
      }
    }
    if (!oldestKey) break;
    pairingTickets.delete(oldestKey);
  }

  const safeTtlMs = Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : PAIRING_TICKET_TTL_MS;
  const ticket = randomBytes(24).toString("base64url");
  const digestHex = createHash("sha256").update(ticket, "utf8").digest("hex");
  const expiresAt = createdAt + safeTtlMs;
  pairingTickets.set(digestHex, { createdAt, expiresAt });

  return {
    ticket,
    expiresAt,
    ttlSec: Math.max(1, Math.round(safeTtlMs / 1000)),
  };
}

export function consumePairingTicket(candidate: string): boolean {
  const nowMs = Date.now();
  pruneExpiredPairingTickets(nowMs);
  if (!candidate || typeof candidate !== "string") return false;

  const candidateDigest = createHash("sha256").update(candidate, "utf8").digest();
  let matchedKey: string | null = null;

  for (const [digestHex, rec] of pairingTickets.entries()) {
    const storedDigest = Buffer.from(digestHex, "hex");
    if (
      storedDigest.length === candidateDigest.length &&
      timingSafeEqual(candidateDigest, storedDigest) &&
      rec.expiresAt > nowMs
    ) {
      matchedKey = digestHex;
    }
  }

  if (!matchedKey) return false;
  pairingTickets.delete(matchedKey);
  return true;
}

export function normalizeClientIp(req: express.Request): string {
  const raw = (req.ip || req.socket.remoteAddress || "unknown").trim().toLowerCase();
  const stripped = raw.startsWith("::ffff:") ? raw.slice("::ffff:".length) : raw;
  return stripped === "::1" ? "127.0.0.1" : stripped;
}

function checkBucket(
  map: Map<string, { count: number; resetAt: number }>,
  ip: string,
  maxFailures: number,
): { limited: boolean; retryAfterSec: number } {
  const entry = map.get(ip);
  if (!entry) return { limited: false, retryAfterSec: 0 };
  const nowMs = Date.now();
  if (nowMs >= entry.resetAt) {
    map.delete(ip);
    return { limited: false, retryAfterSec: 0 };
  }
  if (entry.count >= maxFailures) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - nowMs) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

function bumpBucket(
  map: Map<string, { count: number; resetAt: number }>,
  ip: string,
): void {
  const nowMs = Date.now();
  if (map.size > 100) {
    for (const [k, v] of map) {
      if (nowMs >= v.resetAt) map.delete(k);
    }
  }
  const existing = map.get(ip);
  if (!existing || nowMs >= existing.resetAt) {
    map.set(ip, { count: 1, resetAt: nowMs + AUTH_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

/** Shared rate-limit check: being locked out on login OR general auth blocks both. */
export function checkAuthRateLimit(req: express.Request): { limited: boolean; retryAfterSec: number } {
  const ip = normalizeClientIp(req);
  const loginRate = checkBucket(loginFailuresByIp, ip, LOGIN_MAX_FAILURES);
  const authRate = checkBucket(authFailuresByIp, ip, AUTH_MAX_FAILURES);
  if (loginRate.limited || authRate.limited) {
    return {
      limited: true,
      retryAfterSec: Math.max(loginRate.retryAfterSec, authRate.retryAfterSec),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

export function recordLoginFailure(req: express.Request): void {
  const ip = normalizeClientIp(req);
  bumpBucket(loginFailuresByIp, ip);
  bumpBucket(authFailuresByIp, ip);
}

export function clearLoginFailures(req: express.Request): void {
  loginFailuresByIp.delete(normalizeClientIp(req));
}

function recordAuthFailure(req: express.Request): void {
  bumpBucket(authFailuresByIp, normalizeClientIp(req));
}

/** Express middleware that blocks IPs currently locked out from repeated failed auth attempts. */
export function authRateLimitMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const normalizedPath = req.path.toLowerCase().replace(/\/+$/, "") || "/";
  if (!PUBLIC_PATHS.has(normalizedPath)) {
    const rate = checkAuthRateLimit(req);
    if (rate.limited) {
      res.setHeader("Retry-After", String(rate.retryAfterSec));
      res.status(429).json({
        error: "Too many unauthorized requests. Try again later.",
        retryAfterSec: rate.retryAfterSec,
      });
      return;
    }
  }
  next();
}

export function requireAuth(req: express.Request): string {
  if (!BRIDGE_TOKEN) {
    // Fail closed: an unset BRIDGE_TOKEN must never mean "everyone is welcome".
    throw new Error("unauthorized");
  }
  if (checkAuthRateLimit(req).limited) {
    throw new Error("unauthorized");
  }

  pruneExpiredSessions();
  const bearer = getBearerTokenFromReq(req);
  const ok =
    safeTokenEquals(bearer, BRIDGE_TOKEN) ||
    sessionByToken.has(bearer);
  if (!ok) {
    recordAuthFailure(req);
    throw new Error("unauthorized");
  }
  return "";
}

export function requireSessionAuth(req: express.Request): SessionRecord {
  if (!BRIDGE_TOKEN) {
    throw new Error("unauthorized");
  }
  if (checkAuthRateLimit(req).limited) {
    throw new Error("unauthorized");
  }
  pruneExpiredSessions();
  const bearer = getBearerTokenFromReq(req);
  if (!bearer) {
    recordAuthFailure(req);
    throw new Error("unauthorized");
  }
  const session = sessionByToken.get(bearer);
  if (!session) {
    recordAuthFailure(req);
    throw new Error("unauthorized");
  }
  return session;
}

/**
 * Anonymous per-device identity for spend attribution. Each paired phone has
 * its own session token; hashing it (never storing the raw token) lets the
 * cost dashboard split "your spending" from other devices sharing this bridge
 * or the same provider key. Bridge-token callers group under "admin".
 */
export function getUserKeyFromReq(req: express.Request): string {
  const bearer = getBearerTokenFromReq(req);
  if (!bearer) return "unknown";
  if (safeTokenEquals(bearer, BRIDGE_TOKEN)) return "admin";
  return createHash("sha256").update(bearer).digest("hex").slice(0, 12);
}
