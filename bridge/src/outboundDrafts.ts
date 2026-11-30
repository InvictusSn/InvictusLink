/**
 * Draft-only outbound actions (calendar / email / MCP writes).
 * Phone must Approve before anything is sent or written.
 */

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export type DraftKind = "calendar" | "email" | "mcp" | "other";

export type OutboundDraft = {
  id: string;
  kind: DraftKind;
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  status: "pending" | "approved" | "rejected" | "executed" | "failed";
  createdAt: number;
  updatedAt: number;
  result?: string;
  error?: string;
};

type DraftStore = { drafts: OutboundDraft[] };

const DRAFTS_PATH =
  process.env.OUTBOUND_DRAFTS_PATH ??
  path.join(process.cwd(), "config", "outbound-drafts.json");

function loadStore(): DraftStore {
  try {
    const raw = fs.readFileSync(DRAFTS_PATH, "utf-8");
    const parsed = JSON.parse(raw) as DraftStore;
    if (!Array.isArray(parsed.drafts)) return { drafts: [] };
    return parsed;
  } catch {
    return { drafts: [] };
  }
}

function saveStore(store: DraftStore) {
  fs.mkdirSync(path.dirname(DRAFTS_PATH), { recursive: true });
  fs.writeFileSync(DRAFTS_PATH, JSON.stringify(store, null, 2), "utf-8");
}

export function listDrafts(status?: OutboundDraft["status"]): OutboundDraft[] {
  const drafts = loadStore().drafts;
  if (!status) return drafts;
  return drafts.filter((d) => d.status === status);
}

export function createDraft(input: {
  kind: DraftKind;
  title: string;
  summary: string;
  payload?: Record<string, unknown>;
}): OutboundDraft {
  const store = loadStore();
  const now = Date.now();
  const draft: OutboundDraft = {
    id: randomUUID(),
    kind: input.kind,
    title: input.title.trim() || "Untitled draft",
    summary: input.summary.trim(),
    payload: input.payload ?? {},
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  store.drafts = [draft, ...store.drafts].slice(0, 100);
  saveStore(store);
  return draft;
}

export function getDraft(id: string): OutboundDraft | undefined {
  return loadStore().drafts.find((d) => d.id === id);
}

export function rejectDraft(id: string): OutboundDraft {
  const store = loadStore();
  const idx = store.drafts.findIndex((d) => d.id === id);
  if (idx < 0) throw new Error("Draft not found");
  if (store.drafts[idx].status !== "pending") {
    throw new Error("Draft is not pending");
  }
  store.drafts[idx] = {
    ...store.drafts[idx],
    status: "rejected",
    updatedAt: Date.now(),
  };
  saveStore(store);
  return store.drafts[idx];
}

/**
 * Approve a draft. v1 records approval and marks executed with a dry-run note
 * unless a handler is registered later — never auto-sends without approval.
 */
export function approveDraft(id: string): OutboundDraft {
  const store = loadStore();
  const idx = store.drafts.findIndex((d) => d.id === id);
  if (idx < 0) throw new Error("Draft not found");
  const draft = store.drafts[idx];
  if (draft.status !== "pending") throw new Error("Draft is not pending");

  const now = Date.now();
  // v1: approve-to-send gate only — no live SMTP/calendar write yet.
  // Payload is retained for a future connector; result explains the dry-run.
  store.drafts[idx] = {
    ...draft,
    status: "executed",
    updatedAt: now,
    result:
      "Approved. Outbound connectors are draft-gated; live send/write will use this payload when configured.",
  };
  saveStore(store);
  return store.drafts[idx];
}
