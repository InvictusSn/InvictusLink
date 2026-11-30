/**
 * Per-assistant durable memory — remembered facts (not instructions).
 * Keyed by provider type (+ optional session/project). Injected as a short
 * block each chat turn. Separate from Rules (Rules = standing instructions).
 */

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export type MemoryEntry = {
  id: string;
  /** Provider type (e.g. xai, openai) or provider id. */
  providerKey: string;
  /** Optional Link session/project scope. Empty = all sessions for that provider. */
  projectId?: string;
  text: string;
  createdAt: number;
  updatedAt: number;
};

type MemoryStore = { entries: MemoryEntry[] };

const MEMORY_PATH =
  process.env.ASSISTANT_MEMORY_PATH ??
  path.join(process.cwd(), "config", "assistant-memory.json");

const MAX_ENTRIES_PER_KEY = 40;
const MAX_INJECT_CHARS = 1500;

function loadStore(): MemoryStore {
  try {
    const raw = fs.readFileSync(MEMORY_PATH, "utf-8");
    const parsed = JSON.parse(raw) as MemoryStore;
    if (!Array.isArray(parsed.entries)) return { entries: [] };
    return parsed;
  } catch {
    return { entries: [] };
  }
}

function saveStore(store: MemoryStore) {
  fs.mkdirSync(path.dirname(MEMORY_PATH), { recursive: true });
  fs.writeFileSync(MEMORY_PATH, JSON.stringify(store, null, 2), "utf-8");
}

function matchesKey(entry: MemoryEntry, providerKey: string, projectId?: string): boolean {
  if (entry.providerKey !== providerKey) return false;
  if (!entry.projectId) return true;
  return !!projectId && entry.projectId === projectId;
}

export function listMemory(providerKey?: string, projectId?: string): MemoryEntry[] {
  const all = loadStore().entries;
  if (!providerKey) return all;
  return all.filter((e) => matchesKey(e, providerKey, projectId));
}

export function addMemory(input: {
  providerKey: string;
  projectId?: string;
  text: string;
}): MemoryEntry {
  const text = input.text.trim();
  if (!text) throw new Error("Memory text is required");
  if (!input.providerKey.trim()) throw new Error("providerKey is required");
  const store = loadStore();
  const now = Date.now();
  const rec: MemoryEntry = {
    id: randomUUID(),
    providerKey: input.providerKey.trim(),
    projectId: input.projectId?.trim() || undefined,
    text,
    createdAt: now,
    updatedAt: now,
  };
  const others = store.entries.filter(
    (e) => !(e.providerKey === rec.providerKey && (e.projectId ?? "") === (rec.projectId ?? "")),
  );
  const same = store.entries.filter(
    (e) => e.providerKey === rec.providerKey && (e.projectId ?? "") === (rec.projectId ?? ""),
  );
  const trimmed = [...same, rec].slice(-MAX_ENTRIES_PER_KEY);
  store.entries = [...others, ...trimmed];
  saveStore(store);
  return rec;
}

export function updateMemory(id: string, text: string): MemoryEntry {
  const store = loadStore();
  const idx = store.entries.findIndex((e) => e.id === id);
  if (idx < 0) throw new Error("Memory entry not found");
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Memory text is required");
  store.entries[idx] = {
    ...store.entries[idx],
    text: trimmed,
    updatedAt: Date.now(),
  };
  saveStore(store);
  return store.entries[idx];
}

export function deleteMemory(id: string): boolean {
  const store = loadStore();
  const before = store.entries.length;
  store.entries = store.entries.filter((e) => e.id !== id);
  if (store.entries.length === before) return false;
  saveStore(store);
  return true;
}

export function clearMemory(providerKey: string, projectId?: string): number {
  const store = loadStore();
  const before = store.entries.length;
  store.entries = store.entries.filter((e) => {
    if (e.providerKey !== providerKey) return true;
    if (projectId) return e.projectId !== projectId;
    return false;
  });
  const removed = before - store.entries.length;
  if (removed > 0) saveStore(store);
  return removed;
}

/** Short block for prompt injection. */
export function buildMemoryContext(providerKey: string, projectId?: string): string {
  const entries = listMemory(providerKey, projectId);
  if (entries.length === 0) return "";
  const lines = ["[Remembered facts about this user / assistant — use when relevant]"];
  let used = lines[0].length;
  for (const entry of entries) {
    const line = `- ${entry.text}`;
    if (used + line.length + 1 > MAX_INJECT_CHARS) break;
    lines.push(line);
    used += line.length + 1;
  }
  return lines.join("\n");
}
