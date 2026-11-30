import fs from "node:fs";
import path from "node:path";
import type express from "express";
import { randomUUID } from "node:crypto";
import { requireAuth } from "../bridgeAuth.js";
import {
  appendUpdateLog,
  CreateLinkSessionSchema,
  RenameLinkSessionSchema,
} from "../bridgeState.js";
import {
  getWorkspaceRoot,
  isPathInsideRoot,
  isStrictlyInsideRoot,
  loadLinkSessions,
  reloadProjectRegistry,
  resolveSessionCwd,
  saveLinkSessions,
} from "../bridgeProjects.js";
import { resetGrokThread } from "../grokThreads.js";
import { resetChatThreadsForProject } from "../chatThreads.js";

export function registerSessionRoutes(app: express.Application) {
  app.post("/api/sessions", (req, res) => {
    try {
      requireAuth(req);
      const parsed = CreateLinkSessionSchema.parse(req.body ?? {});
      const workspaceRoot = getWorkspaceRoot();
      const sessions = loadLinkSessions();
      const id = randomUUID().slice(0, 8);
      const cwd = path.join(workspaceRoot, id);
      fs.mkdirSync(cwd, { recursive: true });
      const name =
        parsed.name?.trim() || `Session ${sessions.length + 1}`;
      sessions.push({ id, name, createdAt: Date.now(), managed: true });
      saveLinkSessions(sessions);
      reloadProjectRegistry();
      appendUpdateLog("link_session_created", { id, name });
      // Do not leak absolute PC filesystem paths in the HTTP response.
      res.status(201).json({ id, name });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const status = message === "unauthorized" ? 401 : 400;
      res.status(status).json({ error: message });
    }
  });

  app.delete("/api/sessions/:id", (req, res) => {
    try {
      requireAuth(req);
      const sessionId = (req.params.id ?? "").trim();
      if (!sessionId) {
        res.status(400).json({ error: "session id required" });
        return;
      }
      const workspaceRoot = getWorkspaceRoot();
      const sessions = loadLinkSessions();
      const index = sessions.findIndex((s) => s.id === sessionId);
      if (index < 0) {
        res.status(404).json({ error: "session not found" });
        return;
      }
      const session = sessions[index]!;
      const cwd = resolveSessionCwd(session, workspaceRoot);
      if (!isPathInsideRoot(cwd, workspaceRoot)) {
        res.status(400).json({ error: "invalid session path" });
        return;
      }
      // Only delete folders explicitly created by POST /api/sessions (never wipe unmanaged repos, symlinks, or .git dirs).
      const hasGitDir = fs.existsSync(path.join(cwd, ".git"));
      const isSymlink = fs.existsSync(cwd) && fs.lstatSync(cwd).isSymbolicLink();
      if (session.managed === true && isStrictlyInsideRoot(cwd, workspaceRoot) && !hasGitDir && !isSymlink) {
        fs.rmSync(cwd, { recursive: true, force: true });
      }
      sessions.splice(index, 1);
      saveLinkSessions(sessions);
      resetGrokThread(sessionId);
      resetChatThreadsForProject(sessionId);
      reloadProjectRegistry();
      appendUpdateLog("link_session_deleted", { id: sessionId });
      res.status(200).json({ ok: true, id: sessionId });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const status = message === "unauthorized" ? 401 : 400;
      res.status(status).json({ error: message });
    }
  });

  app.patch("/api/sessions/:id", (req, res) => {
    try {
      requireAuth(req);
      const sessionId = (req.params.id ?? "").trim();
      if (!sessionId) {
        res.status(400).json({ error: "session id required" });
        return;
      }
      const parsed = RenameLinkSessionSchema.parse(req.body ?? {});
      const name = parsed.name.trim();
      const sessions = loadLinkSessions();
      const index = sessions.findIndex((s) => s.id === sessionId);
      if (index < 0) {
        res.status(404).json({ error: "session not found" });
        return;
      }
      sessions[index] = { ...sessions[index]!, name };
      saveLinkSessions(sessions);
      reloadProjectRegistry();
      appendUpdateLog("link_session_renamed", { id: sessionId, name });
      res.status(200).json({ id: sessionId, name });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const status = message === "unauthorized" ? 401 : 400;
      res.status(status).json({ error: message });
    }
  });
}
