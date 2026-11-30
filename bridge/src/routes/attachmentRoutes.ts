import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import express from "express";
import { requireAuth } from "../bridgeAuth.js";
import { appendUpdateLog } from "../bridgeState.js";
import { PROJECT_ROOT } from "../bridgeConfig.js";
import { isStrictlyInsideRoot, resolveProject } from "../bridgeProjects.js";

const ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;
const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\s*\.|$)/i;

/** Strip directories, unsafe chars, trailing dots/spaces, and Windows reserved device names. */
function sanitizeAttachmentName(raw: string): string {
  let base = path
    .basename(raw)
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 120)
    .replace(/^[.\s]+|[.\s]+$/g, "");
  if (!base || base === "." || base === "..") base = "attachment";
  if (WINDOWS_RESERVED_RE.test(base)) base = `file_${base}`;
  return base;
}

function ensureRealSubdir(parentDir: string, childName: string): string {
  const realParent = fs.realpathSync(parentDir);
  const targetDir = path.join(realParent, childName);
  fs.mkdirSync(targetDir, { recursive: true });
  const realTarget = fs.realpathSync(targetDir);
  const norm = (p: string) => (process.platform === "win32" ? p.toLowerCase() : p);
  if (norm(realTarget) !== norm(targetDir)) {
    throw new Error(`unsafe ${childName} directory`);
  }
  return realTarget;
}

function requireAuthMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  try {
    requireAuth(req);
    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(message === "unauthorized" ? 401 : 400).json({ error: message });
  }
}

function writeFileExclusiveUnique(dir: string, preferredName: string, data: Buffer): string {
  const candidates = [
    preferredName,
    `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}_${preferredName}`,
    `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}_${randomUUID().slice(0, 8)}_${preferredName}`,
  ];
  for (const name of candidates) {
    const target = path.join(dir, name);
    if (!isStrictlyInsideRoot(target, dir)) {
      throw new Error("invalid attachment name");
    }
    try {
      fs.writeFileSync(target, data, { flag: "wx" });
      return name;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === "EEXIST") continue;
      throw err;
    }
  }
  throw new Error("could not allocate unique attachment filename");
}

export function registerAttachmentRoutes(app: express.Application) {
  // Files attached from the phone are saved into the project's attachments/
  // folder so the Cursor agent can read them like any other workspace file.
  app.post(
    "/api/attachments",
    requireAuthMiddleware,
    express.raw({ type: "*/*", limit: "26mb" }),
    (req, res) => {
      try {
        const projectId = (req.query.projectId ?? "").toString().trim() || undefined;
        const rawName = (req.query.name ?? "").toString().trim();
        if (!rawName || rawName.length > 300) {
          res.status(400).json({ error: "name query parameter required" });
          return;
        }
        const body = req.body as Buffer;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: "empty attachment body" });
          return;
        }
        if (body.length > ATTACHMENT_MAX_BYTES) {
          res.status(413).json({ error: "attachment too large (max 25 MB)" });
          return;
        }

        const project = resolveProject(projectId);
        const safeName = sanitizeAttachmentName(rawName);
        const attachmentsDir = ensureRealSubdir(project.cwd, "attachments");

        const finalName = writeFileExclusiveUnique(attachmentsDir, safeName, body);
        const relativePath = `attachments/${finalName}`;
        appendUpdateLog("attachment_uploaded", {
          projectId: project.id,
          path: relativePath,
          bytes: body.length,
          ip: req.ip,
        });
        res.status(201).json({ ok: true, path: relativePath, name: finalName, bytes: body.length });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const status = message === "unauthorized" ? 401 : 400;
        res.status(status).json({ error: message });
      }
    },
  );

  // Crash reports uploaded from the phone are saved next to the bridge so they
  // can be reviewed on the PC (crash-logs/ folder in the project root).
  app.post(
    "/api/crashlog",
    requireAuthMiddleware,
    express.text({ type: "*/*", limit: "1mb" }),
    (req, res) => {
      try {
        const body = typeof req.body === "string" ? req.body : "";
        if (!body.trim()) {
          res.status(400).json({ error: "empty crash log body" });
          return;
        }
        const crashDir = ensureRealSubdir(PROJECT_ROOT, "crash-logs");
        const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        const fileName = writeFileExclusiveUnique(
          crashDir,
          `link-crash-${stamp}.txt`,
          Buffer.from(body, "utf-8"),
        );
        appendUpdateLog("crash_log_received", {
          file: `crash-logs/${fileName}`,
          bytes: body.length,
          ip: req.ip,
        });
        res.status(201).json({ ok: true, file: fileName });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const status = message === "unauthorized" ? 401 : 400;
        res.status(status).json({ error: message });
      }
    },
  );
}
