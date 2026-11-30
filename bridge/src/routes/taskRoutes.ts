import type express from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  getBearerTokenFromReq,
  getUserKeyFromReq,
  requireAuth,
  safeTokenEquals,
} from "../bridgeAuth.js";
import { BRIDGE_TOKEN } from "../bridgeConfig.js";
import {
  appendUpdateLog,
  hasInFlightTask,
  now,
  pruneOldTasks,
  queue,
  sessionByToken,
  TaskCreateSchema,
  tasks,
  type TaskRecord,
} from "../bridgeState.js";
import { resolveProject } from "../bridgeProjects.js";
import { taskRequiresApproval, workerLoop } from "../bridgeTasks.js";
import { recoverTaskFromUpdateLog } from "../taskRecovery.js";
import { cancelTaskById } from "../taskCancellation.js";
import { promptImpliesBridgeRestart } from "../bridgeRestart.js";

let taskCreationInProgress = false;
let activeSseStreams = 0;
const MAX_SSE_STREAMS = 16;
const SSE_POLL_INTERVAL_MS = 250;
const SSE_HEARTBEAT_INTERVAL_MS = 15_000;
const SSE_MAX_DURATION_MS = 11 * 60 * 1000;

function serializeTaskPayload(task: TaskRecord) {
  const {
    taskId,
    createdAt,
    updatedAt,
    status,
    output,
    error,
    prompt,
    projectId,
    providerLabel,
    routingNote,
    usage,
  } = task;
  return {
    taskId,
    createdAt,
    updatedAt,
    status,
    projectId,
    prompt,
    output,
    error,
    providerLabel,
    routingNote,
    usage,
  };
}

export function registerTaskRoutes(app: express.Application) {
  app.post("/tasks", async (req, res) => {
    let acquiredCreateLock = false;
    try {
      requireAuth(req);
      const parsed = TaskCreateSchema.parse(req.body);
      if (taskCreationInProgress || hasInFlightTask()) {
        res.status(429).json({
          error:
            "Bridge is busy with another prompt. Wait for it to finish, then send the next one.",
        });
        return;
      }
      taskCreationInProgress = true;
      acquiredCreateLock = true;

      const project = resolveProject(parsed.projectId);
      const taskId = randomUUID();

      const requiresApproval = promptImpliesBridgeRestart(parsed.prompt)
        ? false
        : await taskRequiresApproval(parsed.prompt);

      if (hasInFlightTask()) {
        res.status(429).json({
          error:
            "Bridge is busy with another prompt. Wait for it to finish, then send the next one.",
        });
        return;
      }

      tasks.set(taskId, {
        taskId,
        createdAt: now(),
        updatedAt: now(),
        status: requiresApproval ? "awaiting_approval" : "queued",
        prompt: parsed.prompt,
        projectId: project.id,
        // internal field to control prompt verbosity
        outputStyle: parsed.outputStyle ?? "short",
        requiresApproval,
        attachments: parsed.attachments,
        userKey: getUserKeyFromReq(req),
      } as TaskRecord);
      pruneOldTasks();

      if (requiresApproval) {
        appendUpdateLog("task_approval_required", {
          taskId,
          projectId: project.id,
          promptPreview: parsed.prompt.slice(0, 180),
          ip: req.ip,
        });
      } else {
        queue.push(taskId);
      }
      void workerLoop();
      appendUpdateLog("task_created", {
        taskId,
        projectId: project.id,
        promptPreview: parsed.prompt.slice(0, 180),
        outputStyle: parsed.outputStyle ?? "short",
        ip: req.ip,
      });

      res.status(202).json({
        taskId,
        status: requiresApproval ? "awaiting_approval" : "queued",
        requiresApproval,
      });
    } catch (err) {
      const message =
        err instanceof z.ZodError ? err.message : err instanceof Error ? err.message : String(err);
      if (message === "unauthorized") {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      res.status(400).json({ error: message });
    } finally {
      if (acquiredCreateLock) taskCreationInProgress = false;
    }
  });

  app.get("/tasks/:taskId", (req, res) => {
    try {
      requireAuth(req);
    } catch {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    const task = tasks.get(req.params.taskId) ?? recoverTaskFromUpdateLog(req.params.taskId);
    if (!task) {
      res.status(404).json({ error: "task not found" });
      return;
    }
    res.json(serializeTaskPayload(task));
  });

  /**
   * Server-Sent Events stream for live task progress (Phase 3).
   * Strictly header-authenticated via requireAuth (never accepts query-string tokens).
   */
  app.get("/tasks/:taskId/stream", (req, res) => {
    try {
      requireAuth(req);
    } catch {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    const taskId = req.params.taskId;
    const initial = tasks.get(taskId) ?? recoverTaskFromUpdateLog(taskId);
    if (!initial) {
      res.status(404).json({ error: "task not found" });
      return;
    }
    if (activeSseStreams >= MAX_SSE_STREAMS) {
      res.status(429).json({ error: "too many concurrent task streams" });
      return;
    }

    const bearer = getBearerTokenFromReq(req);
    const isBearerStillValid = () => {
      if (!bearer) return false;
      if (BRIDGE_TOKEN && safeTokenEquals(bearer, BRIDGE_TOKEN)) return true;
      const rec = sessionByToken.get(bearer);
      return Boolean(rec && rec.expiresAt > now());
    };

    activeSseStreams++;
    let closed = false;
    let pollTimer: NodeJS.Timeout | null = null;
    let heartbeatTimer: NodeJS.Timeout | null = null;
    let maxDurationTimer: NodeJS.Timeout | null = null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      activeSseStreams = Math.max(0, activeSseStreams - 1);
      if (pollTimer) clearInterval(pollTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (maxDurationTimer) clearTimeout(maxDurationTimer);
      if (!res.writableEnded) {
        try {
          res.end();
        } catch {
          // ignore close errors on already-destroyed socket
        }
      }
    };

    req.on("close", cleanup);
    res.on("close", cleanup);
    res.on("error", cleanup);

    const safeWrite = (chunk: string): boolean => {
      if (closed || res.writableEnded) return false;
      try {
        res.write(chunk);
        return true;
      } catch {
        cleanup();
        return false;
      }
    };

    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof res.flushHeaders === "function") {
      try {
        res.flushHeaders();
      } catch {
        cleanup();
        return;
      }
    }

    const sendSnapshot = (record: TaskRecord) =>
      safeWrite(`event: task\ndata: ${JSON.stringify(serializeTaskPayload(record))}\n\n`);

    const fingerprint = (record: TaskRecord) =>
      `${record.status}|${record.updatedAt}|${record.output?.length ?? 0}|${record.error ?? ""}`;

    let lastFp = fingerprint(initial);
    if (!sendSnapshot(initial)) return;
    if (initial.status === "completed" || initial.status === "error") {
      safeWrite(`event: done\ndata: {}\n\n`);
      cleanup();
      return;
    }

    pollTimer = setInterval(() => {
      if (!isBearerStillValid()) {
        cleanup();
        return;
      }
      const current = tasks.get(taskId) ?? recoverTaskFromUpdateLog(taskId);
      if (!current) {
        cleanup();
        return;
      }
      const fp = fingerprint(current);
      if (fp !== lastFp) {
        lastFp = fp;
        if (!sendSnapshot(current)) return;
      }
      if (current.status === "completed" || current.status === "error") {
        safeWrite(`event: done\ndata: {}\n\n`);
        cleanup();
      }
    }, SSE_POLL_INTERVAL_MS);

    heartbeatTimer = setInterval(() => {
      if (!isBearerStillValid()) {
        cleanup();
        return;
      }
      safeWrite(`: ping\n\n`);
    }, SSE_HEARTBEAT_INTERVAL_MS);

    maxDurationTimer = setTimeout(() => {
      cleanup();
    }, SSE_MAX_DURATION_MS);
  });

  app.post("/tasks/:taskId/cancel", async (req, res) => {
    try {
      requireAuth(req);
      const cancelled = await cancelTaskById(req.params.taskId);
      if (!cancelled) {
        const task = tasks.get(req.params.taskId) ?? recoverTaskFromUpdateLog(req.params.taskId);
        if (!task) {
          res.status(404).json({ error: "task not found" });
          return;
        }
        res.status(409).json({ error: "task is not running", status: task.status });
        return;
      }
      const task = tasks.get(req.params.taskId);
      res.status(200).json({
        ok: true,
        taskId: req.params.taskId,
        status: task?.status ?? "error",
        error: task?.error ?? "Stopped by user.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const status = message === "unauthorized" ? 401 : 400;
      res.status(status).json({ error: message });
    }
  });
}
