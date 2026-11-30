/**
 * Image generation — cloud (OpenAI images) or local OpenAI-compat endpoints.
 * Saves under session attachments / generated/ and returns a serveable path.
 */

import dns from "node:dns/promises";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type express from "express";
import { z } from "zod";
import { requireAuth } from "../bridgeAuth.js";
import { resolveProject } from "../bridgeProjects.js";
import {
  getActiveProvider,
  isPrivateOrLocalAddress,
  listProviderRecords,
  validateProviderBaseUrl,
  type ProviderRecord,
} from "../providers.js";
import { appendUpdateLog } from "../bridgeState.js";

const IMAGE_GEN_TIMEOUT_MS = 90_000;
const IMAGE_DOWNLOAD_TIMEOUT_MS = 30_000;
const IMAGE_DOWNLOAD_MAX_BYTES = 20 * 1024 * 1024;

const GenSchema = z.object({
  prompt: z.string().min(1).max(4000),
  projectId: z.string().optional(),
  /** Prefer a provider id; otherwise active / first image-capable. */
  providerId: z.string().optional(),
  size: z.enum(["1024x1024", "1024x1792", "1792x1024"]).optional(),
});

function pickImageProvider(providerId?: string): ProviderRecord | undefined {
  const all = listProviderRecords();
  if (providerId) return all.find((p) => p.id === providerId);
  const active = getActiveProvider();
  if (active && ["openai", "xai", "custom", "ollama", "lmstudio"].includes(active.type)) {
    return active;
  }
  return all.find((p) => p.type === "openai") ?? all.find((p) => p.type === "xai");
}

function resolveImageBase(rec: ProviderRecord): string {
  // Never allow custom baseUrl override on fixed cloud provider types.
  if (rec.type === "openai") return "https://api.openai.com/v1";
  if (rec.type === "xai") return "https://api.x.ai/v1";
  const raw =
    rec.baseUrl?.trim() ||
    (rec.type === "ollama"
      ? "http://127.0.0.1:11434"
      : rec.type === "lmstudio"
        ? "http://127.0.0.1:1234"
        : "");
  if (!raw) throw new Error("Image provider has no base URL configured");
  const validated = validateProviderBaseUrl(raw, rec.type);
  return validated.endsWith("/v1") ? validated : `${validated}/v1`;
}

function resolveImageModel(rec: ProviderRecord): string {
  // Do not send chat model IDs (e.g. gpt-4o-mini / grok-4.5) to /images/generations.
  if (rec.type === "xai") return "grok-2-image";
  if (rec.type === "openai") return "dall-e-3";
  return rec.model?.trim() || "dall-e-3";
}

function hasValidImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  return false;
}

async function downloadGeneratedImageSafely(urlStr: string, provider: ProviderRecord): Promise<Buffer> {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error("Invalid generated image URL");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Image URL must not contain embedded credentials");
  }
  const isCloud = provider.type === "openai" || provider.type === "xai";
  if (isCloud) {
    if (parsed.protocol !== "https:") {
      throw new Error("Cloud image URL must use https://");
    }
    if (isPrivateOrLocalAddress(parsed.hostname)) {
      throw new Error("Blocked private/local image URL from cloud provider");
    }
    const resolved = await dns.lookup(parsed.hostname, { all: true }).catch(() => {
      throw new Error("Could not resolve image host");
    });
    if (resolved.length === 0 || resolved.some((entry) => isPrivateOrLocalAddress(entry.address))) {
      throw new Error("Blocked cloud image URL resolving to private/local IP");
    }
  } else {
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Unsupported image URL protocol");
    }
    // Non-cloud providers may only fetch images from their own validated baseUrl origin.
    const expectedOrigin = new URL(resolveImageBase(provider)).origin;
    if (parsed.origin !== expectedOrigin) {
      throw new Error("Generated image URL must match the provider's configured origin");
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMAGE_DOWNLOAD_TIMEOUT_MS);
  try {
    const imgRes = await fetch(parsed.toString(), {
      redirect: "error",
      signal: controller.signal,
    });
    if (!imgRes.ok || !imgRes.body) {
      throw new Error(`Could not download generated image (${imgRes.status})`);
    }
    const contentLength = Number(imgRes.headers.get("content-length") ?? 0);
    if (contentLength > IMAGE_DOWNLOAD_MAX_BYTES) {
      throw new Error("Generated image exceeds maximum allowed size (20 MB)");
    }
    const reader = imgRes.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > IMAGE_DOWNLOAD_MAX_BYTES) {
          throw new Error("Generated image exceeds maximum allowed size (20 MB)");
        }
        chunks.push(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
    }
    const buf = Buffer.concat(chunks, total);
    if (!hasValidImageMagicBytes(buf)) {
      throw new Error("Downloaded file is not a valid PNG, JPEG, or WebP image");
    }
    return buf;
  } finally {
    clearTimeout(timer);
  }
}

async function generateViaOpenAiImages(
  rec: ProviderRecord,
  prompt: string,
  size: string,
): Promise<{ b64?: string; url?: string }> {
  const base = resolveImageBase(rec);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMAGE_GEN_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${base}/images/generations`, {
      method: "POST",
      redirect: "error",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(rec.apiKey ? { Authorization: `Bearer ${rec.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: resolveImageModel(rec),
        prompt,
        n: 1,
        size,
        response_format: "b64_json",
      }),
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Image generation failed (${res.status})${text ? `: ${text.slice(0, 300)}` : ""}`);
  }
  const json = (await res.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
  };
  const first = json.data?.[0];
  if (!first?.b64_json && !first?.url) throw new Error("No image data returned");
  return { b64: first.b64_json, url: first.url };
}

const ALLOWED_IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function isFileStrictlyInsideDir(candidate: string, rootDir: string): boolean {
  const rel = path.relative(path.resolve(rootDir), path.resolve(candidate));
  return (
    rel.length > 0 &&
    rel !== ".." &&
    !rel.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(rel)
  );
}

export function registerImageRoutes(app: express.Application) {
  app.post("/api/images/generate", async (req, res) => {
    try {
      requireAuth(req);
      const parsed = GenSchema.parse(req.body);
      const provider = pickImageProvider(parsed.providerId);
      if (!provider) {
        res.status(400).json({ error: "No image-capable provider configured" });
        return;
      }
      const project = resolveProject(parsed.projectId);
      const norm = (p: string) => (process.platform === "win32" ? p.toLowerCase() : p);
      const realProjectRoot = fs.realpathSync(project.cwd);
      const attachDir = path.join(realProjectRoot, "attachments");
      fs.mkdirSync(attachDir, { recursive: true });
      if (norm(fs.realpathSync(attachDir)) !== norm(attachDir)) {
        res.status(400).json({ error: "invalid image output directory" });
        return;
      }
      const outDir = path.join(attachDir, "generated");
      fs.mkdirSync(outDir, { recursive: true });
      const realOutDir = fs.realpathSync(outDir);
      if (norm(realOutDir) !== norm(outDir)) {
        res.status(400).json({ error: "invalid image output directory" });
        return;
      }
      const id = randomUUID();
      const fileName = `gen-${id}.png`;
      const filePath = path.join(realOutDir, fileName);

      const result = await generateViaOpenAiImages(
        provider,
        parsed.prompt,
        parsed.size ?? "1024x1024",
      );
      if (result.b64) {
        const buf = Buffer.from(result.b64, "base64");
        if (buf.length > IMAGE_DOWNLOAD_MAX_BYTES || !hasValidImageMagicBytes(buf)) {
          throw new Error("Invalid generated image payload");
        }
        fs.writeFileSync(filePath, buf, { flag: "wx" });
      } else if (result.url) {
        const buf = await downloadGeneratedImageSafely(result.url, provider);
        fs.writeFileSync(filePath, buf, { flag: "wx" });
      }

      const relativePath = path.join("attachments", "generated", fileName).replace(/\\/g, "/");
      appendUpdateLog("image_generated", {
        providerId: provider.id,
        projectId: project.id,
        path: relativePath,
        ip: req.ip,
      });
      res.status(201).json({
        ok: true,
        path: relativePath,
        /** Phone can load via authenticated attachment download if exposed, or base64. */
        fileName,
        providerLabel: provider.label,
        prompt: parsed.prompt,
      });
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

  /** Serve a generated image under a project's attachments/generated/ folder (auth required). */
  app.get("/api/images/file", (req, res) => {
    try {
      requireAuth(req);
      const projectId = typeof req.query.projectId === "string" ? req.query.projectId.trim() : "";
      const rel = typeof req.query.path === "string" ? req.query.path.trim() : "";
      if (!projectId || !rel || rel.includes("\0") || rel.includes("..")) {
        res.status(400).json({ error: "projectId and path required" });
        return;
      }
      const project = resolveProject(projectId);
      const generatedRoot = path.resolve(project.cwd, "attachments", "generated");
      const abs = path.resolve(project.cwd, rel);
      if (!isFileStrictlyInsideDir(abs, generatedRoot)) {
        res.status(400).json({ error: "Invalid image path" });
        return;
      }
      const ext = path.extname(abs).toLowerCase();
      if (!ALLOWED_IMAGE_EXT.has(ext)) {
        res.status(400).json({ error: "Unsupported image file type" });
        return;
      }
      if (!fs.existsSync(abs)) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      if (fs.lstatSync(abs).isSymbolicLink()) {
        res.status(400).json({ error: "Invalid image path" });
        return;
      }
      const realProjectRoot = fs.realpathSync(project.cwd);
      const expectedGenRoot = path.join(realProjectRoot, "attachments", "generated");
      const realRoot = fs.realpathSync(generatedRoot);
      const norm = (p: string) => (process.platform === "win32" ? p.toLowerCase() : p);
      if (norm(realRoot) !== norm(expectedGenRoot)) {
        res.status(400).json({ error: "Invalid image path" });
        return;
      }
      const realAbs = fs.realpathSync(abs);
      if (
        !isFileStrictlyInsideDir(realAbs, realRoot) ||
        !ALLOWED_IMAGE_EXT.has(path.extname(realAbs).toLowerCase()) ||
        !fs.statSync(realAbs).isFile()
      ) {
        res.status(400).json({ error: "Invalid image path" });
        return;
      }
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, max-age=300");
      res.sendFile(realAbs);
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
