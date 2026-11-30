/**
 * Per-session multi-turn conversation history for non-xAI chat providers
 * (OpenAI, Claude, Gemini, Ollama, LM Studio, Custom).
 *
 * Keyed by `<projectId>::<providerId>` so switching providers or sessions
 * keeps each conversation cleanly separated, with bounded compaction.
 */

import fs from "node:fs";
import path from "node:path";

export type ChatTurnMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatThreadRecord = {
  updatedAt: number;
  summary?: string;
  messages: ChatTurnMessage[];
};

type ChatThreadStore = Record<string, ChatThreadRecord>;

const CHAT_THREADS_PATH =
  process.env.CHAT_THREADS_PATH ??
  path.join(process.cwd(), "config", "chat-threads.json");

const MAX_THREAD_TOKENS = 12_000;
const CHARS_PER_TOKEN = 4;
const KEEP_RECENT_MESSAGES = 6;
const DIGEST_PER_MESSAGE_CHARS = 220;
const DIGEST_TOTAL_CHARS = 2_400;

function threadKey(projectId: string, providerId: string): string {
  return `${projectId}::${providerId}`;
}

function loadStore(): ChatThreadStore {
  try {
    const raw = fs.readFileSync(CHAT_THREADS_PATH, "utf-8");
    const parsed = JSON.parse(raw) as ChatThreadStore;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveStore(store: ChatThreadStore) {
  fs.mkdirSync(path.dirname(CHAT_THREADS_PATH), { recursive: true });
  const tmpPath = `${CHAT_THREADS_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf-8");
  fs.renameSync(tmpPath, CHAT_THREADS_PATH);
}

function estimateTokens(messages: ChatTurnMessage[], summary?: string): number {
  let chars = summary?.length ?? 0;
  for (const m of messages) chars += m.content.length + 8;
  return Math.ceil(chars / CHARS_PER_TOKEN);
}

function compactRecord(rec: ChatThreadRecord): ChatThreadRecord {
  const recent = rec.messages.slice(-KEEP_RECENT_MESSAGES);
  const older = rec.messages.slice(0, -KEEP_RECENT_MESSAGES);
  const lines: string[] = [];
  if (rec.summary) lines.push(rec.summary);
  let chars = lines.reduce((acc, l) => acc + l.length, 0);
  for (const m of older) {
    const prefix = m.role === "user" ? "User" : "Assistant";
    const snippet = m.content.replace(/\s+/g, " ").slice(0, DIGEST_PER_MESSAGE_CHARS);
    const line = `- ${prefix}: ${snippet}${m.content.length > DIGEST_PER_MESSAGE_CHARS ? "…" : ""}`;
    if (chars + line.length > DIGEST_TOTAL_CHARS) break;
    lines.push(line);
    chars += line.length;
  }
  return {
    updatedAt: Date.now(),
    summary: lines.join("\n").slice(0, DIGEST_TOTAL_CHARS) || undefined,
    messages: recent,
  };
}

export function buildChatThreadMessages(
  projectId: string,
  providerId: string,
  systemPrompt: string,
  userContent: string,
): Array<{ role: "system" | "user" | "assistant"; content: string }> {
  const store = loadStore();
  let rec = store[threadKey(projectId, providerId)];
  if (rec && estimateTokens(rec.messages, rec.summary) > MAX_THREAD_TOKENS) {
    rec = compactRecord(rec);
    store[threadKey(projectId, providerId)] = rec;
    saveStore(store);
  }

  const fullSystem = rec?.summary
    ? `${systemPrompt}\n\n[Earlier conversation summary]\n${rec.summary}`
    : systemPrompt;

  const history = rec?.messages ?? [];
  return [
    { role: "system", content: fullSystem },
    ...history,
    { role: "user", content: userContent },
  ];
}

export function appendChatTurn(
  projectId: string,
  providerId: string,
  userContent: string,
  assistantContent: string,
): void {
  const store = loadStore();
  const key = threadKey(projectId, providerId);
  let rec: ChatThreadRecord = store[key] ?? { updatedAt: Date.now(), messages: [] };
  rec = {
    ...rec,
    updatedAt: Date.now(),
    messages: [
      ...rec.messages,
      { role: "user", content: userContent },
      { role: "assistant", content: assistantContent },
    ],
  };
  if (estimateTokens(rec.messages, rec.summary) > MAX_THREAD_TOKENS) {
    rec = compactRecord(rec);
  }
  store[key] = rec;
  saveStore(store);
}

export function resetChatThreadsForProject(projectId: string): void {
  const store = loadStore();
  const prefix = `${projectId}::`;
  let changed = false;
  for (const key of Object.keys(store)) {
    if (key.startsWith(prefix)) {
      delete store[key];
      changed = true;
    }
  }
  if (changed) saveStore(store);
}
