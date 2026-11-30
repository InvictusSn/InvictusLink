import type express from "express";
import { z } from "zod";
import {
  checkAuthRateLimit,
  clearLoginFailures,
  consumePairingTicket,
  createPairingTicket,
  createSessionToken,
  getBearerTokenFromReq,
  isLoopbackRequest,
  normalizeClientIp,
  recordLoginFailure,
  requireSessionAuth,
  revokeSessionToken,
  safeTokenEquals,
  tokenFingerprint,
} from "../bridgeAuth.js";
import { BRIDGE_TOKEN } from "../bridgeConfig.js";
import { appendUpdateLog, LoginSchema, sessionByToken } from "../bridgeState.js";

const PairTicketSchema = z.object({
  ticket: z.string().min(16).max(128),
});

export function registerAuthRoutes(app: express.Application) {
  app.post("/auth/login", (req, res) => {
    try {
      if (!BRIDGE_TOKEN) {
        res.status(400).json({ error: "Bridge token auth not configured" });
        return;
      }
      const ip = normalizeClientIp(req);
      const rate = checkAuthRateLimit(req);
      if (rate.limited) {
        appendUpdateLog("auth_login_rate_limited", {
          ip,
          retryAfterSec: rate.retryAfterSec,
        });
        res.setHeader("Retry-After", String(rate.retryAfterSec));
        res.status(429).json({
          error: "Too many failed login attempts. Try again later.",
          retryAfterSec: rate.retryAfterSec,
        });
        return;
      }
      const parsed = LoginSchema.parse(req.body ?? {});
      if (!safeTokenEquals(parsed.bridgeToken, BRIDGE_TOKEN)) {
        recordLoginFailure(req);
        appendUpdateLog("auth_login_failed", {
          reason: "token_mismatch",
          ip,
        });
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      clearLoginFailures(req);
      const session = createSessionToken();
      appendUpdateLog("auth_login_success", {
        sessionFingerprint: tokenFingerprint(session.token),
        expiresAt: session.expiresAt,
        ip,
      });
      res.status(200).json({
        sessionToken: session.token,
        expiresAt: session.expiresAt,
        permanent: true,
      });
    } catch (err) {
      const message =
        err instanceof z.ZodError ? err.message : err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: message });
    }
  });

  app.post("/auth/pairing-ticket", (req, res) => {
    try {
      if (!BRIDGE_TOKEN) {
        res.status(400).json({ error: "Bridge token auth not configured" });
        return;
      }
      if (!isLoopbackRequest(req)) {
        appendUpdateLog("auth_pairing_ticket_rejected_non_loopback", {
          ip: normalizeClientIp(req),
        });
        res.status(403).json({ error: "loopback_only" });
        return;
      }
      const bearer = getBearerTokenFromReq(req);
      if (!safeTokenEquals(bearer, BRIDGE_TOKEN)) {
        recordLoginFailure(req);
        appendUpdateLog("auth_pairing_ticket_denied", {
          reason: "token_mismatch",
          ip: normalizeClientIp(req),
        });
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      const created = createPairingTicket();
      appendUpdateLog("auth_pairing_ticket_created", {
        ticketFingerprint: tokenFingerprint(created.ticket),
        expiresAt: created.expiresAt,
        ttlSec: created.ttlSec,
      });
      res.status(200).json({
        ticket: created.ticket,
        expiresAt: created.expiresAt,
        ttlSec: created.ttlSec,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: message });
    }
  });

  app.post("/auth/pair-ticket", (req, res) => {
    try {
      if (!BRIDGE_TOKEN) {
        res.status(400).json({ error: "Bridge token auth not configured" });
        return;
      }
      const ip = normalizeClientIp(req);
      const rate = checkAuthRateLimit(req);
      if (rate.limited) {
        appendUpdateLog("auth_pair_ticket_rate_limited", {
          ip,
          retryAfterSec: rate.retryAfterSec,
        });
        res.setHeader("Retry-After", String(rate.retryAfterSec));
        res.status(429).json({
          error: "Too many failed pairing attempts. Try again later.",
          retryAfterSec: rate.retryAfterSec,
        });
        return;
      }
      const parsed = PairTicketSchema.parse(req.body ?? {});
      if (!consumePairingTicket(parsed.ticket)) {
        recordLoginFailure(req);
        appendUpdateLog("auth_pair_ticket_failed", {
          reason: "invalid_or_expired_ticket",
          ip,
        });
        res.status(401).json({ error: "invalid_or_expired_ticket" });
        return;
      }
      clearLoginFailures(req);
      const session = createSessionToken();
      appendUpdateLog("auth_pair_ticket_success", {
        sessionFingerprint: tokenFingerprint(session.token),
        expiresAt: session.expiresAt,
        ip,
      });
      res.status(200).json({
        sessionToken: session.token,
        expiresAt: session.expiresAt,
        permanent: true,
      });
    } catch (err) {
      const message =
        err instanceof z.ZodError ? err.message : err instanceof Error ? err.message : String(err);
      res.status(400).json({ error: message });
    }
  });

  app.post("/auth/logout", (req, res) => {
    try {
      const existing = requireSessionAuth(req);
      revokeSessionToken(existing.token);
      appendUpdateLog("auth_logout", {
        sessionFingerprint: tokenFingerprint(existing.token),
        ip: normalizeClientIp(req),
      });
      res.status(200).json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(400).json({ error: message });
    }
  });

  app.post("/auth/rotate-session", (req, res) => {
    try {
      const existing = requireSessionAuth(req);
      sessionByToken.delete(existing.token);
      const next = createSessionToken();
      appendUpdateLog("auth_session_rotated", {
        oldSessionFingerprint: tokenFingerprint(existing.token),
        newSessionFingerprint: tokenFingerprint(next.token),
        ip: normalizeClientIp(req),
      });
      res.status(200).json({
        sessionToken: next.token,
        expiresAt: next.expiresAt,
        permanent: true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(400).json({ error: message });
    }
  });
}
