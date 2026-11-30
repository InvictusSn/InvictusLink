export interface ProjectInfo {
  id: string;
  name: string;
}

export interface BridgeHealth {
  ok: boolean;
  bridgeVersion?: string;
  uptimeMs?: number;
  projects: ProjectInfo[];
  activeProvider?: {
    id?: string;
    label: string;
    type: string;
    model?: string;
  } | null;
  routingMode: "manual" | "auto";
}

export interface AiProviderInfo {
  id: string;
  type: string;
  label: string;
  model: string;
  maskedKey: string;
  baseUrl?: string;
  isActive: boolean;
  kind: "agent" | "chat";
  isLocal: boolean;
  isBuiltIn: boolean;
}

export interface ProvidersListResponse {
  routingMode: "manual" | "auto";
  lanDiscoverEnabled: boolean;
  providers: AiProviderInfo[];
}

export interface ProviderTestResult {
  ok: boolean;
  detail: string;
  latencyMs?: number;
}

export interface DiscoveredLocalServer {
  type: string;
  baseUrl: string;
  label: string;
  local: boolean;
}

export interface DiscoverStatus {
  lanDiscoverEnabled: boolean;
  scanning: boolean;
  results: DiscoveredLocalServer[];
  error?: string;
}

export interface PendingApproval {
  taskId: string;
  prompt: string;
  projectId: string;
  createdAt: number;
}

export interface OutboundDraft {
  id: string;
  kind: string;
  title: string;
  summary: string;
  status: string;
  createdAt: number;
  result?: string;
}

export interface LinkRule {
  id: string;
  scope: "global" | "provider" | "project";
  targetId?: string;
  title: string;
  text: string;
  enabled: boolean;
  vaultNotes?: string[];
  createdAt: number;
}

export interface MemoryEntry {
  id: string;
  providerKey: string;
  projectId?: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}

export interface DailyDigest {
  date: string;
  totalRuns: number;
  successCount: number;
  failureCount: number;
  successRate: number;
  timeSavedMinutes: number;
}

export interface CostDashboard {
  todayUsd: number;
  monthUsd: number;
  monthLabel: string;
  bridgeMonthUsd?: number;
  bridgeTodayUsd?: number;
  localRuns: number;
  estimatedSavingsUsd: number;
  cacheSavingsUsd?: number;
  monthlyLimitUsd: number | null;
  dailyLimitUsd: number | null;
  alert?: { level: string; message: string } | null;
  byProvider: Array<{
    label: string;
    isLocal: boolean;
    runs: number;
    promptTokens: number;
    completionTokens: number;
    costUsd: number;
    costTracking?: string;
  }>;
}

export interface TokenUsage {
  promptTokens: number;
  cachedTokens: number;
  completionTokens: number;
  costUsd: number;
}

export interface TaskDetail {
  taskId: string;
  status: "queued" | "awaiting_approval" | "running" | "completed" | "error";
  output?: string;
  error?: string;
  providerLabel?: string;
  routingNote?: string;
  usage?: TokenUsage;
  createdAt?: number;
  updatedAt?: number;
}

export interface ChatTurn {
  id: string;
  taskId?: string;
  projectId: string;
  prompt: string;
  response: string;
  ok: boolean;
  error?: string;
  providerLabel?: string;
  routingNote?: string;
  usage?: TokenUsage;
  attachments?: string[];
  elapsedSec?: number;
  createdAt: number;
}

export class ApiError extends Error {
  status: number;
  retryAfterSec?: number;
  constructor(message: string, status: number, retryAfterSec?: number) {
    super(message);
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

const SESSION_KEY = "invictus.webSessionToken";
const HISTORY_KEY = "invictus.webChatHistory.v1";

export function loadSessionToken(): string | null {
  try {
    // Purge any legacy token from persistent localStorage; keep browser sessions strictly session-scoped.
    window.localStorage.removeItem(SESSION_KEY);
    return window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveSessionToken(token: string | null): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    if (!token) {
      window.sessionStorage.removeItem(SESSION_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_KEY, token);
    }
  } catch {
    // ignore storage failures
  }
}

export function clearChatHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore storage failures
  }
}

export function loadChatHistory(): Record<string, ChatTurn[]> {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ChatTurn[]>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveChatHistory(history: Record<string, ChatTurn[]>): void {
  try {
    const trimmed: Record<string, ChatTurn[]> = {};
    for (const [k, turns] of Object.entries(history)) {
      trimmed[k] = turns.slice(-50);
    }
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

async function apiJson<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) headers["Authorization"] = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(path, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const retryHeader = Number(res.headers.get("retry-after") ?? 0);
    const retryBody = typeof data.retryAfterSec === "number" ? data.retryAfterSec : 0;
    const retryAfterSec = retryHeader || retryBody || undefined;
    const msg = typeof data.error === "string" && data.error ? data.error : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, retryAfterSec);
  }
  return data as T;
}

export const bridgeApi = {
  health: () => apiJson<BridgeHealth>("/health"),

  login: (bridgeToken: string) =>
    apiJson<{ sessionToken: string; expiresAt: number }>("/auth/login", {
      method: "POST",
      body: { bridgeToken },
    }),

  logout: (token: string) =>
    apiJson<{ ok: boolean }>("/auth/logout", {
      method: "POST",
      token,
      body: {},
    }),

  createTask: (token: string, prompt: string, projectId?: string, attachments?: string[]) =>
    apiJson<{ taskId: string; status: string; requiresApproval: boolean }>("/tasks", {
      method: "POST",
      token,
      body: {
        prompt,
        ...(projectId ? { projectId } : {}),
        ...(attachments && attachments.length > 0 ? { attachments } : {}),
        outputStyle: "detailed",
      },
    }),

  getTask: (token: string, taskId: string) =>
    apiJson<TaskDetail>(`/tasks/${encodeURIComponent(taskId)}`, { token }),

  /**
   * Streams task updates over SSE using header-authenticated fetch (never puts token in URL).
   * Resolves when the stream closes cleanly; throws on auth/network failure so caller can fall back to polling.
   */
  streamTask: async (
    token: string,
    taskId: string,
    onUpdate: (detail: TaskDetail) => void,
    signal: AbortSignal,
  ): Promise<void> => {
    const res = await fetch(`/tasks/${encodeURIComponent(taskId)}/stream`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "text/event-stream",
      },
      signal,
    });
    if (!res.ok || !res.body) {
      throw new ApiError(`Stream failed (${res.status})`, res.status);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const MAX_SSE_BUFFER_BYTES = 8 * 1024 * 1024;
    let buffer = "";
    let completed = false;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          completed = true;
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        if (buffer.length > MAX_SSE_BUFFER_BYTES) {
          throw new ApiError("Task stream frame exceeded size limit", 413);
        }
        let splitIdx = buffer.indexOf("\n\n");
        while (splitIdx !== -1) {
          const frame = buffer.slice(0, splitIdx);
          buffer = buffer.slice(splitIdx + 2);
          splitIdx = buffer.indexOf("\n\n");

          let eventName = "message";
          const dataLines: string[] = [];
          for (const rawLine of frame.split(/\r?\n/)) {
            if (rawLine.startsWith("event:")) {
              eventName = rawLine.slice(6).trim();
            } else if (rawLine.startsWith("data:")) {
              dataLines.push(rawLine.slice(5).trim());
            }
          }
          if (eventName === "task" && dataLines.length > 0) {
            try {
              const parsed = JSON.parse(dataLines.join("\n")) as TaskDetail;
              onUpdate(parsed);
            } catch {
              // ignore malformed SSE chunk
            }
          }
          if (eventName === "done") return;
        }
      }
    } finally {
      if (!completed) {
        void reader.cancel().catch(() => {});
      }
      reader.releaseLock();
    }
  },

  cancelTask: (token: string, taskId: string) =>
    apiJson<{ ok: boolean }>(`/tasks/${encodeURIComponent(taskId)}/cancel`, {
      method: "POST",
      token,
      body: {},
    }),

  createSession: (token: string, name?: string) =>
    apiJson<ProjectInfo>("/api/sessions", {
      method: "POST",
      token,
      body: name ? { name } : {},
    }),

  renameSession: (token: string, id: string, name: string) =>
    apiJson<ProjectInfo>(`/api/sessions/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body: { name },
    }),

  deleteSession: (token: string, id: string) =>
    apiJson<{ ok: boolean }>(`/api/sessions/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),

  resetThread: (token: string, projectId: string) =>
    apiJson<{ ok: boolean }>(`/api/grok-threads/${encodeURIComponent(projectId)}/reset`, {
      method: "POST",
      token,
      body: {},
    }),

  listProviders: (token: string) => apiJson<ProvidersListResponse>("/api/providers", { token }),

  addProvider: (
    token: string,
    payload: { type: string; label?: string; apiKey?: string; baseUrl?: string; model?: string },
  ) =>
    apiJson<{ provider: AiProviderInfo; test: ProviderTestResult }>("/api/providers", {
      method: "POST",
      token,
      body: payload,
    }),

  updateProvider: (
    token: string,
    id: string,
    payload: { label?: string; apiKey?: string; baseUrl?: string; model?: string },
  ) =>
    apiJson<{ ok: boolean; provider: AiProviderInfo }>(`/api/providers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body: payload,
    }),

  deleteProvider: (token: string, id: string) =>
    apiJson<{ ok: boolean }>(`/api/providers/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),

  activateProvider: (token: string, id: string) =>
    apiJson<{ ok: boolean; provider: AiProviderInfo }>(
      `/api/providers/${encodeURIComponent(id)}/activate`,
      { method: "POST", token, body: {} },
    ),

  testProvider: async (token: string, id: string): Promise<ProviderTestResult> => {
    const t0 = performance.now();
    const res = await apiJson<ProviderTestResult>(
      `/api/providers/${encodeURIComponent(id)}/test`,
      { method: "POST", token, body: {} },
    );
    return { ...res, latencyMs: Math.round(performance.now() - t0) };
  },

  setRoutingMode: (token: string, mode: "manual" | "auto") =>
    apiJson<{ ok: boolean; routingMode: "manual" | "auto" }>("/api/providers/routing-mode", {
      method: "POST",
      token,
      body: { mode },
    }),

  setLanDiscover: (token: string, enabled: boolean) =>
    apiJson<{ ok: boolean; lanDiscoverEnabled: boolean }>("/api/providers/lan-discover", {
      method: "POST",
      token,
      body: { enabled },
    }),

  startDiscover: (token: string) =>
    apiJson<DiscoverStatus>("/api/providers/discover/start", { method: "POST", token, body: {} }),

  stopDiscover: (token: string) =>
    apiJson<DiscoverStatus>("/api/providers/discover/stop", { method: "POST", token, body: {} }),

  getDiscover: (token: string) => apiJson<DiscoverStatus>("/api/providers/discover", { token }),

  listPendingApprovals: (token: string) =>
    apiJson<{ count: number; items: PendingApproval[] }>("/admin/pending-approvals", { token }),

  approveTask: (token: string, taskId: string) =>
    apiJson<{ ok: boolean }>(`/admin/pending-approvals/${encodeURIComponent(taskId)}/approve`, {
      method: "POST",
      token,
      body: {},
    }),

  denyTask: (token: string, taskId: string) =>
    apiJson<{ ok: boolean }>(`/admin/pending-approvals/${encodeURIComponent(taskId)}/deny`, {
      method: "POST",
      token,
      body: {},
    }),

  listDrafts: (token: string, status = "pending") =>
    apiJson<{ drafts: OutboundDraft[] }>(`/api/drafts?status=${encodeURIComponent(status)}`, {
      token,
    }),

  approveDraft: (token: string, id: string) =>
    apiJson<OutboundDraft>(`/api/drafts/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      token,
      body: {},
    }),

  rejectDraft: (token: string, id: string) =>
    apiJson<OutboundDraft>(`/api/drafts/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      token,
      body: {},
    }),

  listRules: (token: string) => apiJson<{ rules: LinkRule[] }>("/api/rules", { token }),

  addRule: (
    token: string,
    payload: { scope: "global" | "provider" | "project"; targetId?: string; title: string; text: string; vaultNotes?: string[] },
  ) => apiJson<{ rule: LinkRule }>("/api/rules", { method: "POST", token, body: payload }),

  toggleRule: (token: string, id: string, enabled: boolean) =>
    apiJson<{ rule: LinkRule }>(`/api/rules/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body: { enabled },
    }),

  deleteRule: (token: string, id: string) =>
    apiJson<{ ok: boolean }>(`/api/rules/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),

  listMemory: (token: string, providerKey?: string) => {
    const qs = providerKey ? `?providerKey=${encodeURIComponent(providerKey)}` : "";
    return apiJson<{ entries: MemoryEntry[] }>(`/api/memory${qs}`, { token });
  },

  addMemory: (token: string, providerKey: string, text: string) =>
    apiJson<MemoryEntry>("/api/memory", {
      method: "POST",
      token,
      body: { providerKey, text },
    }),

  deleteMemory: (token: string, id: string) =>
    apiJson<{ ok: boolean }>(`/api/memory/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),

  clearMemory: (token: string, providerKey: string) =>
    apiJson<{ ok: boolean }>("/api/memory/clear", {
      method: "POST",
      token,
      body: { providerKey },
    }),

  dailyDigest: (token: string) => apiJson<DailyDigest>("/admin/daily-digest", { token }),

  costs: (token: string) => apiJson<CostDashboard>("/admin/costs", { token }),

  setCostLimits: (token: string, monthlyLimitUsd: number | null, dailyLimitUsd: number | null) =>
    apiJson<{ ok: boolean }>("/admin/costs/limits", {
      method: "POST",
      token,
      body: { monthlyLimitUsd, dailyLimitUsd },
    }),

  uploadAttachment: async (token: string, file: File, projectId?: string): Promise<string> => {
    const qs = new URLSearchParams({ name: file.name });
    if (projectId) qs.set("projectId", projectId);
    const res = await fetch(`/api/attachments?${qs.toString()}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/octet-stream",
      },
      body: await file.arrayBuffer(),
    });
    const data = (await res.json().catch(() => ({}))) as { path?: string; error?: string };
    if (!res.ok || !data.path) {
      throw new ApiError(data.error || `Upload failed (${res.status})`, res.status);
    }
    return data.path;
  },

  exportMarkdown: (token: string, filename: string, content: string, projectId?: string) =>
    apiJson<{ ok: boolean; path: string; name: string }>("/api/exports", {
      method: "POST",
      token,
      body: { filename, content, ...(projectId ? { projectId } : {}) },
    }),
};
