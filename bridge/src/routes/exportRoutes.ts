import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import express from "express";
import { z } from "zod";
import { requireAuth } from "../bridgeAuth.js";
import { EXPORT_DIR } from "../bridgeConfig.js";
import { appendUpdateLog } from "../bridgeState.js";
import { isStrictlyInsideRoot } from "../bridgeProjects.js";

const EXPORT_MAX_BYTES = 2 * 1024 * 1024;
const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\s*\.|$)/i;

const ExportSchema = z.object({
  projectId: z.string().min(1).max(200).optional(),
  filename: z.string().min(1).max(160),
  content: z.string().min(1).max(EXPORT_MAX_BYTES),
});

/** Strip directories, unsafe chars, trailing dots/spaces, Windows reserved names; force .md. */
function sanitizeExportName(raw: string): string {
  let base = path
    .basename(raw)
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 116)
    .replace(/^[.\s]+|[.\s]+$/g, "");
  if (!base || base === "." || base === "..") base = "conversation";
  if (WINDOWS_RESERVED_RE.test(base)) base = `export_${base}`;
  if (!base.toLowerCase().endsWith(".md")) base = `${base}.md`;
  return base;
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

export function registerExportRoutes(app: express.Application) {
  // Conversations exported from the phone land in the configured export folder on the PC.
  app.post(
    "/api/exports",
    requireAuthMiddleware,
    express.json({ limit: "3mb" }),
    (req, res) => {
      try {
        const parsed = ExportSchema.parse(req.body ?? {});
        const safeName = sanitizeExportName(parsed.filename);
        const exportsDir = path.resolve(EXPORT_DIR);
        fs.mkdirSync(exportsDir, { recursive: true });

        const candidates = [
          safeName,
          `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}_${safeName}`,
          `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}_${randomUUID().slice(0, 8)}_${safeName}`,
        ];
        let finalName: string | undefined;
        let target: string | undefined;
        for (const name of candidates) {
          const candidatePath = path.join(exportsDir, name);
          if (!isStrictlyInsideRoot(candidatePath, exportsDir)) {
            res.status(400).json({ error: "invalid export filename" });
            return;
          }
          try {
            fs.writeFileSync(candidatePath, parsed.content, { encoding: "utf-8", flag: "wx" });
            finalName = name;
            target = candidatePath;
            break;
          } catch (err) {
            if ((err as NodeJS.ErrnoException)?.code === "EEXIST") continue;
            throw err;
          }
        }
        if (!finalName || !target) {
          res.status(500).json({ error: "could not write export file" });
          return;
        }
        const displayPath = path.join(path.basename(exportsDir), finalName);
        appendUpdateLog("conversation_exported", {
          projectId: parsed.projectId ?? null,
          path: displayPath,
          bytes: Buffer.byteLength(parsed.content, "utf-8"),
          ip: req.ip,
        });
        res.status(201).json({ ok: true, path: displayPath, name: finalName });
      } catch (err) {
        const message =
          err instanceof z.ZodError
            ? "Invalid export payload"
            : err instanceof Error
              ? err.message
              : String(err);
        const status = message === "unauthorized" ? 401 : 400;
        res.status(status).json({ error: message });
      }
    },
  );
}
