/**
 * Helpers for feeding phone attachments / pasted links into chat providers
 * (especially xAI Grok vision + web research).
 */

import fs from "node:fs";
import path from "node:path";
import { isStrictlyInsideRoot } from "./bridgeProjects.js";

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const MAX_IMAGE_BYTES = 18 * 1024 * 1024; // stay under xAI's ~20 MiB limit
const MAX_TOTAL_IMAGE_BYTES = 30 * 1024 * 1024; // combined cap per prompt

export type ChatImageAttachment = {
  relativePath: string;
  mimeType: string;
  /** data:image/...;base64,... */
  dataUrl: string;
};

const URL_RE = /https?:\/\/[^\s<>"')\]]+/gi;

export function extractUrlsFromText(text: string): string[] {
  const found = text.match(URL_RE) ?? [];
  const cleaned = found.map((u) => u.replace(/[.,;:!?]+$/g, ""));
  return [...new Set(cleaned)];
}

function mimeForExt(ext: string): string | null {
  switch (ext) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    default:
      return null;
  }
}

/** Load image attachments strictly from the project's attachments/ folder as base64 data URLs. */
export function loadChatImageAttachments(
  projectCwd: string,
  relativePaths: string[],
): ChatImageAttachment[] {
  const out: ChatImageAttachment[] = [];
  let totalBytes = 0;
  let realAttachmentsRoot: string;
  try {
    const realProjectRoot = fs.realpathSync(projectCwd);
    const expectedAttach = path.join(realProjectRoot, "attachments");
    const attachmentsDir = path.resolve(projectCwd, "attachments");
    if (!fs.existsSync(attachmentsDir)) return out;
    realAttachmentsRoot = fs.realpathSync(attachmentsDir);
    const norm = (p: string) => (process.platform === "win32" ? p.toLowerCase() : p);
    if (norm(realAttachmentsRoot) !== norm(expectedAttach)) return out;
  } catch {
    return out;
  }

  for (const relativePath of relativePaths) {
    if (!relativePath || relativePath.includes("\0") || path.isAbsolute(relativePath)) continue;
    const ext = path.extname(relativePath).toLowerCase();
    const mime = mimeForExt(ext);
    if (!mime || !IMAGE_EXT.has(ext)) continue;

    const absolute = path.resolve(projectCwd, relativePath);
    if (!isStrictlyInsideRoot(absolute, realAttachmentsRoot)) continue;
    try {
      if (fs.lstatSync(absolute).isSymbolicLink()) continue;
      const realAbs = fs.realpathSync(absolute);
      if (!isStrictlyInsideRoot(realAbs, realAttachmentsRoot)) continue;
      const realExt = path.extname(realAbs).toLowerCase();
      if (!IMAGE_EXT.has(realExt)) continue;
      const stat = fs.statSync(realAbs);
      if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_IMAGE_BYTES) continue;
      if (totalBytes + stat.size > MAX_TOTAL_IMAGE_BYTES) continue;

      const bytes = fs.readFileSync(realAbs);
      totalBytes += bytes.length;
      out.push({
        relativePath,
        mimeType: mime,
        dataUrl: `data:${mime};base64,${bytes.toString("base64")}`,
      });
    } catch {
      continue;
    }
  }
  return out;
}

/** Text note stored in the Grok thread (no base64 bloat). */
export function buildAttachmentContextNote(
  relativePaths: string[],
  urls: string[],
  imagesSent: number,
): string {
  const lines: string[] = [];
  if (imagesSent > 0) {
    lines.push(
      `[The user attached ${imagesSent} image${imagesSent === 1 ? "" : "s"} that you can see in this message.]`,
    );
  }
  const nonImages = relativePaths.filter((p) => {
    const ext = path.extname(p).toLowerCase();
    return !IMAGE_EXT.has(ext);
  });
  if (nonImages.length > 0) {
    lines.push(
      `[Also attached (not images — mention if you can't open them): ${nonImages.join(", ")}]`,
    );
  }
  if (urls.length > 0) {
    lines.push(
      "[The user included link(s). Use web_search / browse them and give research, context, or your opinion:]",
      ...urls.map((u) => `- ${u}`),
    );
  }
  return lines.length ? `\n\n${lines.join("\n")}` : "";
}
