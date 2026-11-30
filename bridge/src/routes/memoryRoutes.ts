import type express from "express";
import { z } from "zod";
import { requireAuth } from "../bridgeAuth.js";
import {
  addMemory,
  clearMemory,
  deleteMemory,
  listMemory,
  updateMemory,
} from "../assistantMemory.js";
import { appendUpdateLog } from "../bridgeState.js";

const AddSchema = z.object({
  providerKey: z.string().min(1),
  projectId: z.string().optional(),
  text: z.string().min(1).max(2000),
});

const PatchSchema = z.object({
  text: z.string().min(1).max(2000),
});

export function registerMemoryRoutes(app: express.Application) {
  app.get("/api/memory", (req, res) => {
    try {
      requireAuth(req);
      const providerKey =
        typeof req.query.providerKey === "string" ? req.query.providerKey : undefined;
      const projectId =
        typeof req.query.projectId === "string" ? req.query.projectId : undefined;
      res.json({ entries: listMemory(providerKey, projectId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/memory", (req, res) => {
    try {
      requireAuth(req);
      const parsed = AddSchema.parse(req.body);
      const entry = addMemory(parsed);
      appendUpdateLog("memory_added", {
        id: entry.id,
        providerKey: entry.providerKey,
        ip: req.ip,
      });
      res.status(201).json(entry);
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

  app.patch("/api/memory/:id", (req, res) => {
    try {
      requireAuth(req);
      const parsed = PatchSchema.parse(req.body);
      const entry = updateMemory(req.params.id, parsed.text);
      res.json(entry);
    } catch (err) {
      const message =
        err instanceof z.ZodError ? err.message : err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(message.includes("not found") ? 404 : 400).json({ error: message });
    }
  });

  app.delete("/api/memory/:id", (req, res) => {
    try {
      requireAuth(req);
      const ok = deleteMemory(req.params.id);
      if (!ok) {
        res.status(404).json({ error: "Memory entry not found" });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/memory/clear", (req, res) => {
    try {
      requireAuth(req);
      const providerKey =
        typeof req.body?.providerKey === "string" ? req.body.providerKey.trim() : "";
      if (!providerKey) {
        res.status(400).json({ error: "providerKey is required" });
        return;
      }
      const projectId =
        typeof req.body?.projectId === "string" ? req.body.projectId.trim() : undefined;
      const removed = clearMemory(providerKey, projectId || undefined);
      res.json({ ok: true, removed });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(500).json({ error: message });
    }
  });
}
