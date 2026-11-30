import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

type CompletionCallback = (details: {
  transcriptId: string;
  status: string;
  summaryPreview: string;
}) => void;

async function walkTranscriptsAsync(
  root: string,
  onFile: (filePath: string) => Promise<void>,
): Promise<void> {
  try {
    await fsp.access(root);
  } catch {
    return;
  }
  const walk = async (dir: string): Promise<void> => {
    let entries: fs.Dirent[];
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (
        entry.isFile() &&
        entry.name.endsWith(".jsonl") &&
        full.includes("agent-transcripts")
      ) {
        try {
          await onFile(full);
        } catch {
          // Never let a single unreadable/vanished transcript crash the bridge.
        }
      }
    }
  };
  await walk(root);
}

function transcriptIdFromPath(filePath: string): string {
  const base = path.basename(filePath, ".jsonl");
  if (base && base !== "subagents") return base;
  const parent = path.basename(path.dirname(filePath));
  return parent || base || "unknown";
}

function extractUserPreview(line: string): string | null {
  if (!line.includes('"role":"user"') && !line.includes("<user_query>")) return null;
  const match = line.match(/<user_query>\s*([\s\S]*?)\s*<\/user_query>/);
  if (match?.[1]) return match[1].trim().slice(0, 180);
  const textMatch = line.match(/"text"\s*:\s*"([^"]{1,200})"/);
  return textMatch?.[1]?.replace(/\\n/g, " ")?.trim() ?? null;
}

export class CursorAgentWatcher {
  private offsets = new Map<string, number>();
  private lastUserPreview = new Map<string, string>();
  private pollTimer: NodeJS.Timeout | null = null;
  private emitted = new Set<string>();
  private scanning = false;

  start(onComplete: CompletionCallback) {
    this.stop();
    const root = path.join(os.homedir(), ".cursor", "projects");

    const initOffsets = async () => {
      await walkTranscriptsAsync(root, async (filePath) => {
        const stat = await fsp.stat(filePath);
        this.offsets.set(filePath, stat.size);
      });
    };
    void initOffsets().catch(() => {});

    const scanFile = async (filePath: string) => {
      const stat = await fsp.stat(filePath);
      const prev = this.offsets.get(filePath) ?? 0;
      if (stat.size < prev) this.offsets.set(filePath, 0);
      const start = this.offsets.get(filePath) ?? 0;
      if (stat.size <= start) return;

      const handle = await fsp.open(filePath, "r");
      try {
        // Cap single read chunk to 1 MB to keep memory bounded.
        const len = Math.min(stat.size - start, 1024 * 1024);
        const buf = Buffer.alloc(len);
        const { bytesRead } = await handle.read(buf, 0, len, start);
        this.offsets.set(filePath, start + bytesRead);
        const transcriptId = transcriptIdFromPath(filePath);
        for (const line of buf.subarray(0, bytesRead).toString("utf8").split("\n")) {
          if (!line.trim()) continue;
          const userPreview = extractUserPreview(line);
          if (userPreview) this.lastUserPreview.set(filePath, userPreview);

          if (!line.includes('"type":"turn_ended"') && !line.includes('"type": "turn_ended"')) {
            continue;
          }
          let status = "unknown";
          try {
            const parsed = JSON.parse(line) as { status?: string };
            status = parsed.status ?? "unknown";
          } catch {
            const statusMatch = line.match(/"status"\s*:\s*"([^"]+)"/);
            status = statusMatch?.[1] ?? "unknown";
          }
          const key = `${transcriptId}:${stat.mtimeMs}:${status}`;
          if (this.emitted.has(key)) continue;
          this.emitted.add(key);
          if (this.emitted.size > 500) {
            const first = this.emitted.values().next().value;
            if (first) this.emitted.delete(first);
          }
          onComplete({
            transcriptId,
            status,
            summaryPreview: this.lastUserPreview.get(filePath) ?? "Cursor agent finished on PC",
          });
        }
      } finally {
        await handle.close();
      }
    };

    const scanAll = () => {
      if (this.scanning) return;
      this.scanning = true;
      void walkTranscriptsAsync(root, scanFile)
        .catch(() => {})
        .finally(() => {
          this.scanning = false;
        });
    };
    this.pollTimer = setInterval(scanAll, 4000);
  }

  stop() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.scanning = false;
    this.offsets.clear();
    this.lastUserPreview.clear();
  }
}
