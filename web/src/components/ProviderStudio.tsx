import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  ApiError,
  bridgeApi,
  type AiProviderInfo,
  type DiscoverStatus,
  type ProviderTestResult,
} from "../api/bridgeClient";

interface ProviderStudioProps {
  token: string;
  providers: AiProviderInfo[];
  routingMode: "manual" | "auto";
  lanDiscoverEnabled: boolean;
  onRefresh: () => Promise<void>;
}

interface ProviderCatalogItem {
  type: string;
  name: string;
  category: "cloud" | "local";
  needsKey: boolean;
  defaultModel: string;
  defaultBaseUrl?: string;
  placeholderKey?: string;
  description: string;
  capabilities: string[];
}

const PROVIDER_CATALOG: ProviderCatalogItem[] = [
  {
    type: "openai",
    name: "OpenAI",
    category: "cloud",
    needsKey: true,
    defaultModel: "gpt-4o",
    placeholderKey: "sk-…",
    description: "GPT-4o / o3 models for fast reasoning & vision.",
    capabilities: ["Chat", "Vision"],
  },
  {
    type: "anthropic",
    name: "Claude (Anthropic)",
    category: "cloud",
    needsKey: true,
    defaultModel: "claude-sonnet-4-20250514",
    placeholderKey: "Paste Anthropic API key",
    description: "Deep code analysis, writing, and long-context synthesis.",
    capabilities: ["Chat", "Vision"],
  },
  {
    type: "gemini",
    name: "Google Gemini",
    category: "cloud",
    needsKey: true,
    defaultModel: "gemini-2.5-flash",
    placeholderKey: "AIza…",
    description: "Fast multimodal reasoning and large context windows.",
    capabilities: ["Chat", "Vision"],
  },
  {
    type: "xai",
    name: "Grok (xAI)",
    category: "cloud",
    needsKey: true,
    defaultModel: "grok-3",
    placeholderKey: "xai-…",
    description: "Real-time reasoning with server-side Grok thread context.",
    capabilities: ["Chat"],
  },
  {
    type: "deepseek",
    name: "DeepSeek",
    category: "cloud",
    needsKey: true,
    defaultModel: "deepseek-chat",
    placeholderKey: "sk-…",
    description: "Cost-efficient reasoning and coding models.",
    capabilities: ["Chat"],
  },
  {
    type: "openrouter",
    name: "OpenRouter",
    category: "cloud",
    needsKey: true,
    defaultModel: "anthropic/claude-3.7-sonnet",
    placeholderKey: "sk-or-…",
    description: "Unified gateway to dozens of frontier models.",
    capabilities: ["Chat"],
  },
  {
    type: "ollama",
    name: "Ollama (Local)",
    category: "local",
    needsKey: false,
    defaultModel: "llama3.2",
    defaultBaseUrl: "http://127.0.0.1:11434",
    description: "Private zero-cost local inference on this PC or LAN.",
    capabilities: ["Chat", "Local $0"],
  },
  {
    type: "lmstudio",
    name: "LM Studio (Local)",
    category: "local",
    needsKey: false,
    defaultModel: "local-model",
    defaultBaseUrl: "http://127.0.0.1:1234",
    description: "OpenAI-compatible local server on this PC or LAN.",
    capabilities: ["Chat", "Local $0"],
  },
];

function providerCapabilities(p: AiProviderInfo): string[] {
  const caps: string[] = [];
  if (p.kind === "agent") {
    caps.push("Coding Agent", "PC Files");
  } else {
    caps.push("Chat");
  }
  if (["openai", "anthropic", "gemini", "xai"].includes(p.type)) {
    caps.push("Vision");
  }
  if (p.isLocal) {
    caps.push("Local $0");
  }
  return caps;
}

export function ProviderStudio({
  token,
  providers,
  routingMode,
  lanDiscoverEnabled,
  onRefresh,
}: ProviderStudioProps) {
  const [selectedId, setSelectedId] = useState<string>(
    () => providers.find((p) => p.isActive)?.id ?? providers[0]?.id ?? "",
  );
  const [testResults, setTestResults] = useState<Record<string, ProviderTestResult>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [routingBusy, setRoutingBusy] = useState(false);

  // Edit inspector state
  const selected = providers.find((p) => p.id === selectedId) ?? providers[0] ?? null;
  const [editLabel, setEditLabel] = useState("");
  const [editModel, setEditModel] = useState("");
  const [editBaseUrl, setEditBaseUrl] = useState("");
  const [editApiKey, setEditApiKey] = useState("");
  const [showEditKey, setShowEditKey] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Connect Provider Modal state
  const [showConnect, setShowConnect] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState<"all" | "cloud" | "local">("all");
  const [connectType, setConnectType] = useState<string>("openai");
  const [connectLabel, setConnectLabel] = useState("");
  const [connectModel, setConnectModel] = useState("gpt-4o");
  const [connectApiKey, setConnectApiKey] = useState("");
  const [connectBaseUrl, setConnectBaseUrl] = useState("");
  const [showConnectKey, setShowConnectKey] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [discoverStatus, setDiscoverStatus] = useState<DiscoverStatus | null>(null);

  useEffect(() => {
    if (selected) {
      setEditLabel(selected.label);
      setEditModel(selected.model || "");
      setEditBaseUrl(selected.baseUrl || "");
      setEditApiKey("");
      setShowEditKey(false);
    }
  }, [selected?.id, selected?.label, selected?.model, selected?.baseUrl]);

  useEffect(() => {
    if (!providers.some((p) => p.id === selectedId) && providers[0]) {
      setSelectedId(providers[0].id);
    }
  }, [providers, selectedId]);

  // Poll LAN discovery only while modal is open and scanning
  useEffect(() => {
    if (!showConnect) return;
    let active = true;
    const poll = async () => {
      try {
        const st = await bridgeApi.getDiscover(token);
        if (active) setDiscoverStatus(st);
      } catch {
        // ignore transient discovery poll errors
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
      void bridgeApi.stopDiscover(token).catch(() => {});
    };
  }, [showConnect, token]);

  const handleToggleRouting = async () => {
    const next = routingMode === "auto" ? "manual" : "auto";
    setRoutingBusy(true);
    try {
      await bridgeApi.setRoutingMode(token, next);
      await onRefresh();
      toast.success(next === "auto" ? "Smart Auto Routing enabled" : "Manual routing enabled");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update routing mode");
    } finally {
      setRoutingBusy(false);
    }
  };

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      const res = await bridgeApi.testProvider(token, id);
      setTestResults((prev) => ({ ...prev, [id]: res }));
      if (res.ok) {
        toast.success(`Connection OK (${res.latencyMs ?? 0}ms)`);
      } else {
        toast.error(res.detail || "Provider check failed");
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Connection test failed";
      setTestResults((prev) => ({ ...prev, [id]: { ok: false, detail: msg } }));
      toast.error(msg);
    } finally {
      setTestingId(null);
    }
  };

  const handleActivate = async (id: string) => {
    setActivatingId(id);
    try {
      await bridgeApi.activateProvider(token, id);
      if (routingMode === "auto") {
        await bridgeApi.setRoutingMode(token, "manual");
      }
      await onRefresh();
      toast.success("Active provider updated");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to activate provider");
    } finally {
      setActivatingId(null);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSavingEdit(true);
    try {
      const payload: { label?: string; model?: string; baseUrl?: string; apiKey?: string } = {};
      if (editLabel.trim() && editLabel.trim() !== selected.label) payload.label = editLabel.trim();
      if (editModel.trim() !== (selected.model || "")) payload.model = editModel.trim();
      if (selected.isLocal || selected.baseUrl || editBaseUrl.trim()) {
        if (editBaseUrl.trim() !== (selected.baseUrl || "")) {
          payload.baseUrl = editBaseUrl.trim();
        }
      }
      if (editApiKey.trim() && !selected.isBuiltIn) {
        payload.apiKey = editApiKey.trim();
      }
      if (Object.keys(payload).length === 0) {
        toast.info("No changes to save");
        return;
      }
      await bridgeApi.updateProvider(token, selected.id, payload);
      setEditApiKey("");
      await onRefresh();
      toast.success("Provider configuration saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save provider");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await bridgeApi.deleteProvider(token, id);
      await onRefresh();
      toast.success("Provider removed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to remove provider");
    } finally {
      setDeletingId(null);
    }
  };

  const selectCatalogItem = (item: ProviderCatalogItem) => {
    setConnectType(item.type);
    setConnectLabel(item.name);
    setConnectModel(item.defaultModel);
    setConnectBaseUrl(item.defaultBaseUrl ?? "");
    setConnectApiKey("");
    setShowConnectKey(false);
  };

  const handleStartScan = async () => {
    try {
      if (!lanDiscoverEnabled) {
        await bridgeApi.setLanDiscover(token, true);
        await onRefresh();
      }
      const st = await bridgeApi.startDiscover(token);
      setDiscoverStatus(st);
      toast.info("Scanning localhost and LAN for local AI servers…");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Discovery failed");
    }
  };

  const handleConnectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cat = PROVIDER_CATALOG.find((c) => c.type === connectType);
    if (cat?.needsKey && !connectApiKey.trim()) {
      toast.error("Please enter an API key.");
      return;
    }
    setConnecting(true);
    try {
      const res = await bridgeApi.addProvider(token, {
        type: connectType,
        label: connectLabel.trim() || cat?.name,
        model: connectModel.trim() || cat?.defaultModel,
        ...(connectApiKey.trim() ? { apiKey: connectApiKey.trim() } : {}),
        ...(connectBaseUrl.trim() ? { baseUrl: connectBaseUrl.trim() } : {}),
      });
      await onRefresh();
      setSelectedId(res.provider.id);
      setShowConnect(false);
      setConnectApiKey("");
      if (res.test?.ok) {
        toast.success(`Connected ${res.provider.label}`);
      } else {
        toast.warning(`Saved ${res.provider.label} (test note: ${res.test?.detail || "check settings"})`);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to connect provider");
    } finally {
      setConnecting(false);
    }
  };

  const filteredCatalog = PROVIDER_CATALOG.filter((item) =>
    catalogFilter === "all" ? true : item.category === catalogFilter,
  );
  const activeCatalog = PROVIDER_CATALOG.find((c) => c.type === connectType) ?? PROVIDER_CATALOG[0];

  const closeConnectModal = () => {
    setShowConnect(false);
    setConnectApiKey("");
    setShowConnectKey(false);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Header & Connect CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">AI Providers</h2>
            <p className="text-xs text-secondary-foreground mt-0.5">
              Connect cloud APIs or zero-cost local servers. Switch models anytime with Smart Auto Routing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              selectCatalogItem(PROVIDER_CATALOG[0]);
              setShowConnect(true);
            }}
            className="h-9 px-3.5 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
          >
            <Plus size={14} />
            Connect Provider
          </button>
        </div>

        {/* PC-only Trust Banner */}
        <div
          className="rounded-[var(--iv-radius-card)] p-3.5 border flex items-center gap-3 text-xs"
          style={{
            background: "var(--iv-success-soft)",
            borderColor: "var(--iv-success-soft-border)",
          }}
        >
          <ShieldCheck size={16} className="text-success shrink-0" />
          <p className="text-foreground m-0 leading-relaxed">
            <span className="font-semibold">PC-Local Credential Storage:</span> API keys are written
            strictly to <code className="iv-inline-code">bridge/config/providers.json</code> on this
            PC and are never echoed back in plaintext to browsers or phones.
          </p>
        </div>

        {/* Smart Auto Routing toggle */}
        <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-elevated border border-[var(--iv-border-subtle)] flex items-center justify-center shrink-0">
              <Sparkles size={16} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground m-0">Smart Auto Routing</p>
              <p className="text-xs text-secondary-foreground mt-0.5 m-0">
                Automatically picks your local Cursor agent for PC code edits, or the best chat/vision
                provider for Q&amp;A and image prompts.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={routingMode === "auto"}
            disabled={routingBusy}
            onClick={() => void handleToggleRouting()}
            className={`h-9 px-3.5 rounded-[var(--iv-radius-control)] text-xs font-semibold border cursor-pointer transition ${
              routingMode === "auto"
                ? "bg-primary text-primary-foreground border-transparent"
                : "bg-elevated text-foreground border-[var(--iv-border-strong)]"
            }`}
          >
            {routingMode === "auto" ? "Auto: ON" : "Auto: OFF (Manual)"}
          </button>
        </div>

        {/* Main 2-column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Provider list */}
          <div className="lg:col-span-7 space-y-3">
            {providers.length === 0 ? (
              <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-8 text-center">
                <Cpu size={24} className="mx-auto text-muted-foreground mb-2" />
                <p className="text-sm font-semibold text-foreground">No providers connected</p>
                <p className="text-xs text-secondary-foreground mt-1">
                  Add OpenAI, Claude, Gemini, Grok, or a local Ollama server to get started.
                </p>
              </div>
            ) : (
              providers.map((p) => {
                const isSelected = selected?.id === p.id;
                const tr = testResults[p.id];
                const caps = providerCapabilities(p);
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(p.id);
                      }
                    }}
                    className={`rounded-[var(--iv-radius-card)] bg-card border p-4 cursor-pointer transition ${
                      isSelected
                        ? "border-primary ring-1 ring-primary/40"
                        : "border-[var(--iv-border-subtle)] hover:border-[var(--iv-border-strong)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{p.label}</span>
                          {p.isActive && (
                            <span
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                              style={{
                                background: "var(--iv-accent-soft)",
                                color: "var(--iv-accent-primary)",
                              }}
                            >
                              Active
                            </span>
                          )}
                          {p.isBuiltIn && (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-elevated text-secondary-foreground">
                              Built-in
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-secondary-foreground mt-1 m-0 truncate">
                          {p.model || p.type}
                          {p.maskedKey ? ` · ${p.maskedKey}` : ""}
                          {p.baseUrl ? ` · ${p.baseUrl}` : ""}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={testingId === p.id}
                          onClick={() => void handleTest(p.id)}
                          className="h-8 px-2.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-foreground hover:border-[var(--iv-border-strong)] cursor-pointer disabled:opacity-50"
                        >
                          {testingId === p.id ? "Testing…" : "Test"}
                        </button>
                        {!p.isActive && (
                          <button
                            type="button"
                            disabled={activatingId === p.id}
                            onClick={() => void handleActivate(p.id)}
                            className="h-8 px-2.5 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {caps.map((cap) => (
                          <span
                            key={cap}
                            className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-elevated text-secondary-foreground border border-[var(--iv-border-subtle)]"
                          >
                            {cap}
                          </span>
                        ))}
                      </div>
                      {tr && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium tabular-nums ${
                            tr.ok ? "text-success" : "text-danger"
                          }`}
                        >
                          {tr.ok ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                          {tr.ok ? `Healthy · ${tr.latencyMs ?? 0}ms` : tr.detail}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right: Inspect & Configure Panel */}
          <div className="lg:col-span-5 rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-5">
            {selected ? (
              <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--iv-border-subtle)] pb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
                      Inspect &amp; Configure
                    </p>
                    <h3 className="text-base font-semibold text-foreground mt-0.5 m-0">
                      {selected.label}
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-elevated text-secondary-foreground">
                    {selected.type}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-provider-label"
                    className="block text-xs font-medium text-secondary-foreground"
                  >
                    Display Label
                  </label>
                  <input
                    id="edit-provider-label"
                    type="text"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-provider-model"
                    className="block text-xs font-medium text-secondary-foreground"
                  >
                    Model ID
                  </label>
                  <input
                    id="edit-provider-model"
                    type="text"
                    value={editModel}
                    onChange={(e) => setEditModel(e.target.value)}
                    placeholder="e.g. gpt-4o, claude-sonnet-4-20250514"
                    className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
                  />
                </div>

                {(selected.isLocal || selected.baseUrl !== undefined) && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-provider-baseurl"
                      className="block text-xs font-medium text-secondary-foreground"
                    >
                      Base URL {selected.isLocal ? "(localhost or LAN)" : "(optional)"}
                    </label>
                    <input
                      id="edit-provider-baseurl"
                      type="text"
                      value={editBaseUrl}
                      onChange={(e) => setEditBaseUrl(e.target.value)}
                      placeholder="http://127.0.0.1:11434"
                      className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
                    />
                  </div>
                )}

                {selected.isBuiltIn ? (
                  <p className="text-xs text-muted-foreground bg-elevated rounded-[var(--iv-radius-control)] p-3 border border-[var(--iv-border-subtle)] m-0">
                    The built-in Cursor Agent uses <code className="iv-inline-code">CURSOR_API_KEY</code>{" "}
                    from <code className="iv-inline-code">bridge/.env</code> and cannot be overwritten or
                    deleted from the UI.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-provider-apikey"
                      className="block text-xs font-medium text-secondary-foreground"
                    >
                      Rotate API Key (leave blank to keep current{" "}
                      {selected.maskedKey ? selected.maskedKey : "key"})
                    </label>
                    <div className="relative">
                      <input
                        id="edit-provider-apikey"
                        type={showEditKey ? "text" : "password"}
                        value={editApiKey}
                        onChange={(e) => setEditApiKey(e.target.value)}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Enter new key to rotate…"
                        className="w-full h-9 pl-3 pr-10 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditKey((v) => !v)}
                        aria-label={showEditKey ? "Hide API key" : "Show API key"}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-secondary-foreground hover:text-foreground cursor-pointer"
                      >
                        {showEditKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="h-9 px-4 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    {savingEdit ? "Saving…" : "Save Changes"}
                  </button>

                  {!selected.isBuiltIn && (
                    <button
                      type="button"
                      disabled={deletingId === selected.id}
                      onClick={() => void handleDelete(selected.id)}
                      className="h-9 px-3 rounded-[var(--iv-radius-control)] border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      style={{
                        background: "var(--iv-danger-soft)",
                        borderColor: "var(--iv-danger-soft-border)",
                        color: "var(--iv-status-danger)",
                      }}
                    >
                      <Trash2 size={13} />
                      {deletingId === selected.id ? "Removing…" : "Remove"}
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <p className="text-xs text-muted-foreground m-0">Select a provider to inspect.</p>
            )}
          </div>
        </div>
      </div>

      {/* Connect Provider Modal */}
      {showConnect && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-provider-title"
          onClick={closeConnectModal}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[var(--iv-radius-modal)] bg-card border border-[var(--iv-border-strong)] p-6 shadow-[var(--iv-shadow-card)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 id="connect-provider-title" className="text-base font-bold text-foreground m-0">
                  Connect AI Provider
                </h3>
                <p className="text-xs text-secondary-foreground mt-0.5 m-0">
                  Credentials are stored locally on your PC and verified immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={closeConnectModal}
                aria-label="Close connect provider modal"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary-foreground hover:text-foreground hover:bg-elevated cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Filter tabs + LAN discovery */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="inline-flex gap-1 p-1 rounded-[var(--iv-radius-control)] bg-sidebar border border-[var(--iv-border-subtle)]">
                {(["all", "cloud", "local"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setCatalogFilter(f)}
                    className={`h-7 px-3 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                      catalogFilter === f
                        ? "bg-primary text-primary-foreground"
                        : "text-secondary-foreground hover:text-foreground"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleStartScan()}
                className="h-8 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-foreground inline-flex items-center gap-1.5 hover:border-[var(--iv-border-strong)] cursor-pointer"
              >
                {discoverStatus?.scanning ? (
                  <Loader2 size={13} className="animate-spin text-primary" />
                ) : (
                  <Wifi size={13} className="text-primary" />
                )}
                {discoverStatus?.scanning ? "Scanning LAN…" : "Scan Local / LAN"}
              </button>
            </div>

            {/* Discovered local servers */}
            {discoverStatus && discoverStatus.results.length > 0 && (
              <div className="mb-4 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] p-3 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-success flex items-center gap-1.5 m-0">
                  <Radio size={12} />
                  Discovered Local Servers ({discoverStatus.results.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {discoverStatus.results.map((srv) => (
                    <button
                      key={`${srv.type}-${srv.baseUrl}`}
                      type="button"
                      onClick={() => {
                        setConnectType(srv.type);
                        setConnectLabel(srv.label);
                        setConnectBaseUrl(srv.baseUrl);
                        setConnectModel(srv.type === "ollama" ? "llama3.2" : "local-model");
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-card border border-[var(--iv-border-strong)] text-xs text-left hover:border-primary cursor-pointer"
                    >
                      <span className="font-semibold text-foreground block">{srv.label}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {srv.baseUrl}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Catalog Picker Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {filteredCatalog.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => selectCatalogItem(item)}
                  className={`p-2.5 rounded-[var(--iv-radius-control)] border text-left cursor-pointer transition ${
                    connectType === item.type
                      ? "bg-elevated border-primary"
                      : "bg-sidebar border-[var(--iv-border-subtle)] hover:border-[var(--iv-border-strong)]"
                  }`}
                >
                  <p className="text-xs font-semibold text-foreground m-0 truncate">{item.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 m-0">
                    {item.category === "local" ? "Local · $0" : "Cloud API"}
                  </p>
                </button>
              ))}
            </div>

            <form onSubmit={(e) => void handleConnectSubmit(e)} className="space-y-3">
              <p className="text-xs text-secondary-foreground m-0">{activeCatalog.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="connect-label"
                    className="block text-xs font-medium text-secondary-foreground"
                  >
                    Label
                  </label>
                  <input
                    id="connect-label"
                    type="text"
                    value={connectLabel}
                    onChange={(e) => setConnectLabel(e.target.value)}
                    placeholder={activeCatalog.name}
                    className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="connect-model"
                    className="block text-xs font-medium text-secondary-foreground"
                  >
                    Model
                  </label>
                  <input
                    id="connect-model"
                    type="text"
                    value={connectModel}
                    onChange={(e) => setConnectModel(e.target.value)}
                    placeholder={activeCatalog.defaultModel}
                    className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
                  />
                </div>
              </div>

              {activeCatalog.needsKey && (
                <div className="space-y-1">
                  <label
                    htmlFor="connect-apikey"
                    className="block text-xs font-medium text-secondary-foreground"
                  >
                    API Key
                  </label>
                  <div className="relative">
                    <input
                      id="connect-apikey"
                      type={showConnectKey ? "text" : "password"}
                      value={connectApiKey}
                      onChange={(e) => setConnectApiKey(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={activeCatalog.placeholderKey || "Paste API key…"}
                      className="w-full h-9 pl-3 pr-10 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConnectKey((v) => !v)}
                      aria-label={showConnectKey ? "Hide API key" : "Show API key"}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-secondary-foreground hover:text-foreground cursor-pointer"
                    >
                      {showConnectKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              )}

              {activeCatalog.category === "local" && (
                <div className="space-y-1">
                  <label
                    htmlFor="connect-baseurl"
                    className="block text-xs font-medium text-secondary-foreground"
                  >
                    Server Base URL
                  </label>
                  <input
                    id="connect-baseurl"
                    type="text"
                    value={connectBaseUrl}
                    onChange={(e) => setConnectBaseUrl(e.target.value)}
                    placeholder={activeCatalog.defaultBaseUrl}
                    className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--iv-border-subtle)]">
                <button
                  type="button"
                  onClick={closeConnectModal}
                  className="h-9 px-3.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-semibold text-foreground cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connecting}
                  className="h-9 px-4 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {connecting ? "Verifying & Saving…" : "Save & Verify"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
