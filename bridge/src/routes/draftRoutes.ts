import type express from "express";
import { z } from "zod";
import { requireAuth } from "../bridgeAuth.js";
import { appendUpdateLog } from "../bridgeState.js";
import {
  approveDraft,
  createDraft,
  listDrafts,
  rejectDraft,
} from "../outboundDrafts.js";
import {
  MCP_BUNDLES,
  loadMcpConfig,
  saveMcpConfig,
} from "../mcpCatalog.js";

const KNOWN_BUNDLE_IDS = new Set(MCP_BUNDLES.map((b) => b.id));

const McpConfigPatchSchema = z.object({
  customUrl: z
    .string()
    .max(300)
    .refine(
      (v) => {
        if (!v.trim()) return true;
        try {
          const u = new URL(v.trim());
          return (u.protocol === "http:" || u.protocol === "https:") && !u.username && !u.password;
        } catch {
          return false;
        }
      },
      { message: "customUrl must be a valid http:// or https:// URL without credentials" },
    )
    .optional(),
  customLabel: z.string().max(80).optional(),
  enabledBundleIds: z
    .array(z.string().refine((id) => KNOWN_BUNDLE_IDS.has(id), { message: "unknown bundle id" }))
    .max(20)
    .optional(),
});

const DraftCreateSchema = z.object({
  kind: z.enum(["calendar", "email", "mcp", "other"]),
  title: z.string().min(1).max(200),
  summary: z.string().min(1).max(4000),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export function registerDraftRoutes(app: express.Application) {
  app.get("/api/mcp/bundles", (req, res) => {
    try {
      requireAuth(req);
      res.json({ bundles: MCP_BUNDLES, config: loadMcpConfig() });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/mcp/config", (req, res) => {
    try {
      requireAuth(req);
      const parsed = McpConfigPatchSchema.parse(req.body ?? {});
      const current = loadMcpConfig();
      const saved = saveMcpConfig({
        customUrl: parsed.customUrl !== undefined ? parsed.customUrl : current.customUrl,
        customLabel: parsed.customLabel !== undefined ? parsed.customLabel : current.customLabel,
        enabledBundleIds:
          parsed.enabledBundleIds !== undefined
            ? parsed.enabledBundleIds
            : current.enabledBundleIds,
      });
      appendUpdateLog("mcp_config_saved", { ip: req.ip });
      res.json(saved);
    } catch (err) {
      const message =
        err instanceof z.ZodError ? err.message : err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(400).json({ error: message });
    }
  });

  app.get("/api/drafts", (req, res) => {
    try {
      requireAuth(req);
      const status =
        typeof req.query.status === "string"
          ? (req.query.status as "pending" | "approved" | "rejected" | "executed" | "failed")
          : undefined;
      res.json({ drafts: listDrafts(status) });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/drafts", (req, res) => {
    try {
      requireAuth(req);
      const parsed = DraftCreateSchema.parse(req.body);
      const draft = createDraft(parsed);
      appendUpdateLog("draft_created", {
        id: draft.id,
        kind: draft.kind,
        ip: req.ip,
      });
      res.status(201).json(draft);
    } catch (err) {
      const message =
        err instanceof z.ZodError ? err.message : err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(400).json({ error: message });
    }
  });

  app.post("/api/drafts/:id/approve", (req, res) => {
    try {
      requireAuth(req);
      const draft = approveDraft(req.params.id);
      appendUpdateLog("draft_approved", { id: draft.id, kind: draft.kind, ip: req.ip });
      res.json(draft);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(message.includes("not found") ? 404 : 400).json({ error: message });
    }
  });

  app.post("/api/drafts/:id/reject", (req, res) => {
    try {
      requireAuth(req);
      const draft = rejectDraft(req.params.id);
      appendUpdateLog("draft_rejected", { id: draft.id, kind: draft.kind, ip: req.ip });
      res.json(draft);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(message.includes("not found") ? 404 : 400).json({ error: message });
    }
  });
}
