import { useState, type FormEvent } from "react";
import { BookOpen, Brain, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  ApiError,
  bridgeApi,
  type AiProviderInfo,
  type LinkRule,
  type MemoryEntry,
  type ProjectInfo,
} from "../api/bridgeClient";

interface RulesMemoryViewProps {
  token: string;
  rules: LinkRule[];
  memories: MemoryEntry[];
  providers: AiProviderInfo[];
  projects: ProjectInfo[];
  onRefresh: () => Promise<void>;
}

export function RulesMemoryView({
  token,
  rules,
  memories,
  providers,
  projects,
  onRefresh,
}: RulesMemoryViewProps) {
  const [tab, setTab] = useState<"rules" | "memory">("rules");

  // Add Rule state
  const [scope, setScope] = useState<"global" | "provider" | "project">("global");
  const [targetId, setTargetId] = useState("");
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleText, setRuleText] = useState("");
  const [vaultNotesRaw, setVaultNotesRaw] = useState("");
  const [addingRule, setAddingRule] = useState(false);

  // Add Memory state
  const [memoryProviderKey, setMemoryProviderKey] = useState("global");
  const [memoryText, setMemoryText] = useState("");
  const [addingMemory, setAddingMemory] = useState(false);

  const handleAddRule = async (e: FormEvent) => {
    e.preventDefault();
    if (!ruleTitle.trim() || !ruleText.trim()) return;
    setAddingRule(true);
    try {
      const vaultNotes = vaultNotesRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await bridgeApi.addRule(token, {
        scope,
        ...(scope !== "global" && targetId ? { targetId } : {}),
        title: ruleTitle.trim(),
        text: ruleText.trim(),
        ...(vaultNotes.length > 0 ? { vaultNotes } : {}),
      });
      setRuleTitle("");
      setRuleText("");
      setVaultNotesRaw("");
      await onRefresh();
      toast.success("Standing instruction added");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to add instruction");
    } finally {
      setAddingRule(false);
    }
  };

  const handleToggleRule = async (rule: LinkRule) => {
    try {
      await bridgeApi.toggleRule(token, rule.id, !rule.enabled);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update instruction");
    }
  };

  const handleDeleteRule = async (id: string) => {
    try {
      await bridgeApi.deleteRule(token, id);
      await onRefresh();
      toast.success("Instruction removed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete instruction");
    }
  };

  const handleAddMemory = async (e: FormEvent) => {
    e.preventDefault();
    if (!memoryText.trim()) return;
    setAddingMemory(true);
    try {
      await bridgeApi.addMemory(token, memoryProviderKey, memoryText.trim());
      setMemoryText("");
      await onRefresh();
      toast.success("Memory saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save memory");
    } finally {
      setAddingMemory(false);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    try {
      await bridgeApi.deleteMemory(token, id);
      await onRefresh();
      toast.success("Memory entry deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete memory");
    }
  };

  const handleClearMemory = async () => {
    try {
      await bridgeApi.clearMemory(token, memoryProviderKey);
      await onRefresh();
      toast.success(`Cleared memories for ${memoryProviderKey}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to clear memory");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground m-0">
              Assistant Identity
            </h2>
            <p className="text-xs text-secondary-foreground mt-0.5 m-0">
              Shape how Invictus Link responds with standing instructions, Obsidian vault context, and durable memory.
            </p>
          </div>
          <div className="inline-flex gap-1 p-1 rounded-[var(--iv-radius-control)] bg-sidebar border border-[var(--iv-border-subtle)]">
            <button
              type="button"
              onClick={() => setTab("rules")}
              className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === "rules"
                  ? "bg-primary text-primary-foreground"
                  : "text-secondary-foreground hover:text-foreground"
              }`}
            >
              <BookOpen size={13} />
              Standing Instructions ({rules.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("memory")}
              className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === "memory"
                  ? "bg-primary text-primary-foreground"
                  : "text-secondary-foreground hover:text-foreground"
              }`}
            >
              <Brain size={13} />
              Durable Memory ({memories.length})
            </button>
          </div>
        </div>

        {tab === "rules" ? (
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleAddRule(e)}
              className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4 space-y-3"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
                Add Standing Instruction
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={ruleTitle}
                  onChange={(e) => setRuleTitle(e.target.value)}
                  placeholder="Title (e.g. Concise diffs)"
                  className="h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground"
                />
                <select
                  aria-label="Instruction scope"
                  value={scope}
                  onChange={(e) => {
                    const next = e.target.value as "global" | "provider" | "project";
                    setScope(next);
                    if (next === "provider") setTargetId(providers[0]?.id ?? "");
                    else if (next === "project") setTargetId(projects[0]?.id ?? "");
                    else setTargetId("");
                  }}
                  className="h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground"
                >
                  <option value="global">Scope: Global</option>
                  <option value="provider">Scope: Provider</option>
                  <option value="project">Scope: Session / Project</option>
                </select>
                {scope !== "global" ? (
                  <select
                    aria-label="Scope target"
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    className="h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground"
                  >
                    {(scope === "provider" ? providers : projects).map((item) => (
                      <option key={item.id} value={item.id}>
                        {"label" in item ? item.label : item.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={vaultNotesRaw}
                    onChange={(e) => setVaultNotesRaw(e.target.value)}
                    placeholder="Obsidian [[Vault Notes]] (comma-sep)"
                    className="h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground"
                  />
                )}
              </div>
              <textarea
                rows={2}
                value={ruleText}
                onChange={(e) => setRuleText(e.target.value)}
                placeholder="Instruction injected into matching prompts…"
                className="w-full p-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={addingRule || !ruleTitle.trim() || !ruleText.trim()}
                  className="h-9 px-3.5 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Plus size={13} />
                  {addingRule ? "Adding…" : "Add Instruction"}
                </button>
              </div>
            </form>

            {rules.length === 0 ? (
              <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-8 text-center text-xs text-secondary-foreground">
                No standing instructions yet. Add one above to guide every run consistently.
              </div>
            ) : (
              <div className="space-y-2.5">
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{r.title}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-elevated text-secondary-foreground capitalize">
                          {r.scope}
                          {r.targetId ? `: ${r.targetId}` : ""}
                        </span>
                      </div>
                      <p className="text-xs text-secondary-foreground m-0 whitespace-pre-wrap leading-relaxed">
                        {r.text}
                      </p>
                      {r.vaultNotes && r.vaultNotes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {r.vaultNotes.map((note) => (
                            <span
                              key={note}
                              className="text-[11px] font-mono px-2 py-0.5 rounded bg-elevated text-primary"
                            >
                              [[{note}]]
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleRule(r)}
                        className={`h-8 px-2.5 rounded-[var(--iv-radius-control)] text-xs font-semibold cursor-pointer ${
                          r.enabled
                            ? "bg-primary text-primary-foreground"
                            : "bg-elevated text-secondary-foreground border border-[var(--iv-border-subtle)]"
                        }`}
                      >
                        {r.enabled ? "On" : "Off"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRule(r.id)}
                        aria-label={`Delete rule ${r.title}`}
                        className="w-8 h-8 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] flex items-center justify-center text-secondary-foreground hover:text-danger cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <form
              onSubmit={(e) => void handleAddMemory(e)}
              className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
                  Add Durable Fact
                </p>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Memory bucket"
                    value={memoryProviderKey}
                    onChange={(e) => setMemoryProviderKey(e.target.value)}
                    className="h-8 px-2.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground"
                  >
                    <option value="global">Bucket: global</option>
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        Bucket: {p.label}
                      </option>
                    ))}
                  </select>
                  {memories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleClearMemory()}
                      className="h-8 px-2.5 rounded-[var(--iv-radius-control)] border text-xs font-semibold cursor-pointer"
                      style={{
                        background: "var(--iv-danger-soft)",
                        borderColor: "var(--iv-danger-soft-border)",
                        color: "var(--iv-status-danger)",
                      }}
                    >
                      Clear Bucket
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={2}
                value={memoryText}
                onChange={(e) => setMemoryText(e.target.value)}
                placeholder="e.g. Primary Android target is SDK 34; always keep R8 release APK under 4.2 MB."
                className="w-full p-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs text-foreground resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={addingMemory || !memoryText.trim()}
                  className="h-9 px-3.5 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Plus size={13} />
                  {addingMemory ? "Saving…" : "Save Memory"}
                </button>
              </div>
            </form>

            {memories.length === 0 ? (
              <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-8 text-center text-xs text-secondary-foreground">
                No durable memories recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono text-primary">{m.providerKey}</span>
                      <p className="text-xs text-foreground mt-1 m-0 leading-relaxed">{m.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMemory(m.id)}
                      aria-label="Delete memory entry"
                      className="w-8 h-8 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] flex items-center justify-center text-secondary-foreground hover:text-danger shrink-0 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
