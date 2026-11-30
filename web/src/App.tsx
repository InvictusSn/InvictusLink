import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Cpu,
  DollarSign,
  Download,
  LogOut,
  Menu,
  MessageSquare,
  PanelRight,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  ApiError,
  bridgeApi,
  clearChatHistory,
  loadChatHistory,
  loadSessionToken,
  saveChatHistory,
  saveSessionToken,
  type AiProviderInfo,
  type BridgeHealth,
  type ChatTurn,
  type CostDashboard,
  type DailyDigest,
  type LinkRule,
  type MemoryEntry,
  type OutboundDraft,
  type PendingApproval,
  type ProjectInfo,
} from "./api/bridgeClient";
import {
  applyTheme,
  loadPalette,
  loadThemeMode,
  type PaletteId,
  type ThemeMode,
} from "./theme";
import { IvLogo } from "./components/IvLogo";
import { AuthGate } from "./components/AuthGate";
import { ChatThread } from "./components/ChatThread";
import { PromptComposer } from "./components/PromptComposer";
import { ProviderStudio } from "./components/ProviderStudio";
import { ApprovalsView } from "./components/ApprovalsView";
import { RulesMemoryView } from "./components/RulesMemoryView";
import { SpendingView } from "./components/SpendingView";
import { BridgeInspector } from "./components/BridgeInspector";
import { SettingsAppearance } from "./components/SettingsAppearance";
import { CommandPalette } from "./components/CommandPalette";

type NavSection = "workspace" | "providers" | "approvals" | "identity" | "spending" | "settings";

interface LiveRunState {
  taskId: string;
  projectId: string;
  prompt: string;
  status: string;
  output: string;
  providerLabel?: string;
  routingNote?: string;
  startedAt: number;
  elapsedSec: number;
  attachments?: string[];
}

export function App() {
  const [palette, setPalette] = useState<PaletteId>(() => loadPalette());
  const [mode, setMode] = useState<ThemeMode>(() => loadThemeMode());
  const [token, setToken] = useState<string | null>(() => loadSessionToken());
  const [section, setSection] = useState<NavSection>("workspace");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Bridge data
  const [health, setHealth] = useState<BridgeHealth | null>(null);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>("");
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [routingMode, setRoutingMode] = useState<"manual" | "auto">("manual");
  const [lanDiscoverEnabled, setLanDiscoverEnabled] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [drafts, setDrafts] = useState<OutboundDraft[]>([]);
  const [rules, setRules] = useState<LinkRule[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [digest, setDigest] = useState<DailyDigest | null>(null);
  const [costs, setCosts] = useState<CostDashboard | null>(null);

  // Chat state
  const [historyByProject, setHistoryByProject] = useState<Record<string, ChatTurn[]>>(() =>
    loadChatHistory(),
  );
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [liveRun, setLiveRun] = useState<LiveRunState | null>(null);
  const [busyApprovalId, setBusyApprovalId] = useState<string | null>(null);

  // Session create/rename inline state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const pollTaskRef = useRef<number | null>(null);

  useEffect(() => {
    applyTheme(palette, mode);
  }, [palette, mode]);

  useEffect(() => {
    if (token) {
      saveChatHistory(historyByProject);
    }
  }, [historyByProject, token]);

  // Keyboard shortcuts: Ctrl+K Command Palette, Ctrl+\ Inspector, Ctrl+1..6 Nav, Ctrl+Shift+T Mode
  useEffect(() => {
    const navOrder: NavSection[] = ["workspace", "providers", "approvals", "identity", "spending", "settings"];
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        setMode((prev) => (prev === "dark" ? "light" : "dark"));
        return;
      }
      if (!token) return;
      if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "\\") {
        e.preventDefault();
        setInspectorOpen((v) => !v);
      } else if (!e.shiftKey && !e.altKey && e.key >= "1" && e.key <= "6") {
        const target = navOrder[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          setSection(target);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [token]);

  const clearClientSessionState = useCallback(() => {
    saveSessionToken(null);
    clearChatHistory();
    setToken(null);
    setLiveRun(null);
    setHistoryByProject({});
    setPrompt("");
    setAttachments([]);
    setHealth(null);
    setProjects([]);
    setActiveProjectId("");
    setProviders([]);
    setPendingApprovals([]);
    setDrafts([]);
    setRules([]);
    setMemories([]);
    setDigest(null);
    setCosts(null);
    setPaletteOpen(false);
    setSidebarOpen(false);
  }, []);

  const handleAuthFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        clearClientSessionState();
        toast.error("Session expired — please sign in again.");
        return true;
      }
      return false;
    },
    [clearClientSessionState],
  );

  const refreshHealthAndApprovals = useCallback(async () => {
    if (!token) return;
    try {
      const [h, appr, dr] = await Promise.all([
        bridgeApi.health(),
        bridgeApi.listPendingApprovals(token),
        bridgeApi.listDrafts(token, "pending"),
      ]);
      setHealth(h);
      setProjects(h.projects ?? []);
      setRoutingMode(h.routingMode ?? "manual");
      setActiveProjectId((curr) =>
        curr && h.projects.some((p) => p.id === curr) ? curr : (h.projects[0]?.id ?? ""),
      );
      setPendingApprovals(appr.items ?? []);
      setDrafts(dr.drafts ?? []);
    } catch (err) {
      handleAuthFailure(err);
    }
  }, [token, handleAuthFailure]);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    try {
      const [h, prov, appr, dr, rl, mem, dg, cst] = await Promise.all([
        bridgeApi.health(),
        bridgeApi.listProviders(token),
        bridgeApi.listPendingApprovals(token),
        bridgeApi.listDrafts(token, "pending"),
        bridgeApi.listRules(token),
        bridgeApi.listMemory(token),
        bridgeApi.dailyDigest(token),
        bridgeApi.costs(token),
      ]);
      setHealth(h);
      setProjects(h.projects ?? []);
      setActiveProjectId((curr) =>
        curr && h.projects.some((p) => p.id === curr) ? curr : (h.projects[0]?.id ?? ""),
      );
      setProviders(prov.providers ?? []);
      setRoutingMode(prov.routingMode ?? "manual");
      setLanDiscoverEnabled(Boolean(prov.lanDiscoverEnabled));
      setPendingApprovals(appr.items ?? []);
      setDrafts(dr.drafts ?? []);
      setRules(rl.rules ?? []);
      setMemories(mem.entries ?? []);
      setDigest(dg);
      setCosts(cst);
    } catch (err) {
      handleAuthFailure(err);
    }
  }, [token, handleAuthFailure]);

  // Initial load & 8s polling (paused when tab is hidden)
  useEffect(() => {
    if (!token) return;
    void refreshAll();
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void refreshHealthAndApprovals();
      }
    }, 8000);
    const onVis = () => {
      if (!document.hidden) void refreshHealthAndApprovals();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [token, refreshAll, refreshHealthAndApprovals]);

  // Live run elapsed ticker + SSE task stream with automatic polling fallback
  useEffect(() => {
    if (!liveRun || !token) return;
    let cancelled = false;
    let finished = false;
    const abortCtrl = new AbortController();

    const tick = window.setInterval(() => {
      setLiveRun((prev) =>
        prev ? { ...prev, elapsedSec: Math.max(0, Math.floor((Date.now() - prev.startedAt) / 1000)) } : null,
      );
    }, 1000);

    const applyDetail = (detail: Awaited<ReturnType<typeof bridgeApi.getTask>>) => {
      if (cancelled || finished) return;
      if (detail.status === "completed" || detail.status === "error") {
        finished = true;
        const elapsedSec = Math.max(1, Math.round((Date.now() - liveRun.startedAt) / 1000));
        const completedTurn: ChatTurn = {
          id: liveRun.taskId,
          taskId: liveRun.taskId,
          projectId: liveRun.projectId,
          prompt: liveRun.prompt,
          response: detail.output || "",
          ok: detail.status === "completed",
          error: detail.error,
          providerLabel: detail.providerLabel || liveRun.providerLabel,
          routingNote: detail.routingNote || liveRun.routingNote,
          usage: detail.usage,
          attachments: liveRun.attachments,
          elapsedSec,
          createdAt: liveRun.startedAt,
        };
        setHistoryByProject((prev) => ({
          ...prev,
          [liveRun.projectId]: [...(prev[liveRun.projectId] ?? []), completedTurn],
        }));
        setLiveRun(null);
        void refreshAll();
        return;
      }
      setLiveRun((prev) =>
        prev && prev.taskId === detail.taskId
          ? {
              ...prev,
              status: detail.status,
              output: detail.output || prev.output,
              providerLabel: detail.providerLabel || prev.providerLabel,
              routingNote: detail.routingNote || prev.routingNote,
            }
          : prev,
      );
    };

    const startPollingFallback = () => {
      if (cancelled || finished || pollTaskRef.current !== null) return;
      const pollOnce = async () => {
        try {
          const detail = await bridgeApi.getTask(token, liveRun.taskId);
          applyDetail(detail);
        } catch (err) {
          if (handleAuthFailure(err)) return;
          if (err instanceof ApiError && err.status === 404) {
            finished = true;
            if (pollTaskRef.current !== null) {
              window.clearInterval(pollTaskRef.current);
              pollTaskRef.current = null;
            }
            setLiveRun(null);
            toast.error("Task no longer exists on the PC bridge.");
          }
        }
      };
      void pollOnce();
      pollTaskRef.current = window.setInterval(() => void pollOnce(), 1100);
    };

    void bridgeApi
      .streamTask(token, liveRun.taskId, applyDetail, abortCtrl.signal)
      .then(() => {
        if (!cancelled && !finished) startPollingFallback();
      })
      .catch((err) => {
        if (cancelled || finished) return;
        if (!handleAuthFailure(err)) startPollingFallback();
      });

    return () => {
      cancelled = true;
      abortCtrl.abort();
      window.clearInterval(tick);
      if (pollTaskRef.current !== null) {
        window.clearInterval(pollTaskRef.current);
        pollTaskRef.current = null;
      }
    };
  }, [liveRun?.taskId, token, refreshAll, handleAuthFailure]);

  const handleAuthenticated = (sessionToken: string) => {
    saveSessionToken(sessionToken);
    setToken(sessionToken);
    toast.success("Signed in to Invictus Link");
  };

  const handleSignOut = async () => {
    const current = token;
    clearClientSessionState();
    if (current) {
      await bridgeApi.logout(current).catch(() => {});
    }
    toast.info("Signed out");
  };

  const handleSend = async (overridePrompt?: string) => {
    if (!token || liveRun) return;
    const text = (overridePrompt ?? prompt).trim();
    if (!text) return;
    const projId = activeProjectId || projects[0]?.id || "default";
    const currentAttachments = overridePrompt ? [] : [...attachments];
    if (!overridePrompt) {
      setPrompt("");
      setAttachments([]);
    }
    try {
      const res = await bridgeApi.createTask(token, text, projId, currentAttachments);
      setLiveRun({
        taskId: res.taskId,
        projectId: projId,
        prompt: text,
        status: res.status,
        output: "",
        startedAt: Date.now(),
        elapsedSec: 0,
        attachments: currentAttachments,
      });
      if (res.requiresApproval) {
        toast.warning("Risky command held for approval");
        void refreshHealthAndApprovals();
      }
    } catch (err) {
      if (!handleAuthFailure(err)) {
        toast.error(err instanceof ApiError ? err.message : "Failed to send prompt");
      }
    }
  };

  const handleStopRun = async () => {
    if (!token || !liveRun) return;
    try {
      await bridgeApi.cancelTask(token, liveRun.taskId);
      toast.info("Cancellation requested");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not cancel task");
    }
  };

  const handleAttachFiles = async (files: FileList) => {
    if (!token) return;
    setUploading(true);
    try {
      const added: string[] = [];
      for (const f of Array.from(files)) {
        const relPath = await bridgeApi.uploadAttachment(token, f, activeProjectId || undefined);
        added.push(relPath);
      }
      setAttachments((prev) => [...prev, ...added]);
      toast.success(`Attached ${added.length} file${added.length > 1 ? "s" : ""}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Attachment upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSelectProviderOrAuto = async (value: string) => {
    if (!token) return;
    try {
      if (value === "__auto__") {
        await bridgeApi.setRoutingMode(token, "auto");
        toast.success("Smart Auto Routing enabled");
      } else {
        await bridgeApi.activateProvider(token, value);
        if (routingMode === "auto") {
          await bridgeApi.setRoutingMode(token, "manual");
        }
        const picked = providers.find((p) => p.id === value);
        toast.success(`Switched to ${picked?.label || "provider"}`);
      }
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to switch provider");
    }
  };

  const handleApproveTask = async (taskId: string) => {
    if (!token) return;
    setBusyApprovalId(taskId);
    try {
      await bridgeApi.approveTask(token, taskId);
      toast.success("Approved — running on PC");
      await refreshHealthAndApprovals();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Approval failed");
    } finally {
      setBusyApprovalId(null);
    }
  };

  const handleDenyTask = async (taskId: string) => {
    if (!token) return;
    setBusyApprovalId(taskId);
    try {
      await bridgeApi.denyTask(token, taskId);
      toast.info("Command denied");
      await refreshHealthAndApprovals();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Deny failed");
    } finally {
      setBusyApprovalId(null);
    }
  };

  const handleApproveDraft = async (draftId: string) => {
    if (!token) return;
    setBusyApprovalId(draftId);
    try {
      await bridgeApi.approveDraft(token, draftId);
      toast.success("Draft approved");
      await refreshHealthAndApprovals();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Draft approval failed");
    } finally {
      setBusyApprovalId(null);
    }
  };

  const handleRejectDraft = async (draftId: string) => {
    if (!token) return;
    setBusyApprovalId(draftId);
    try {
      await bridgeApi.rejectDraft(token, draftId);
      toast.info("Draft rejected");
      await refreshHealthAndApprovals();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Draft rejection failed");
    } finally {
      setBusyApprovalId(null);
    }
  };

  const handleCreateSession = async () => {
    if (!token) return;
    try {
      const created = await bridgeApi.createSession(token);
      await refreshHealthAndApprovals();
      setActiveProjectId(created.id);
      setSection("workspace");
      toast.success(`Created session "${created.name}"`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create session");
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!token || !renameDraft.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      await bridgeApi.renameSession(token, id, renameDraft.trim());
      setRenamingId(null);
      await refreshHealthAndApprovals();
      toast.success("Session renamed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to rename session");
    }
  };

  const handleDeleteSession = async (id: string) => {
    if (!token) return;
    try {
      await bridgeApi.deleteSession(token, id);
      await refreshHealthAndApprovals();
      toast.success("Session deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete session");
    }
  };

  const handleExportThread = async () => {
    if (!token) return;
    const turns = historyByProject[activeProjectId] ?? [];
    if (turns.length === 0) {
      toast.info("Nothing to export in this session yet.");
      return;
    }
    const activeSession = projects.find((p) => p.id === activeProjectId);
    const md = [
      `# Invictus Link — ${activeSession?.name || activeProjectId}`,
      "",
      ...turns.flatMap((t) => [
        `## You (${new Date(t.createdAt).toLocaleString()})`,
        t.prompt,
        "",
        `## ${t.providerLabel || "Assistant"}`,
        t.response || t.error || "",
        "",
        "---",
        "",
      ]),
    ].join("\n");
    const filename = `invictus-${(activeSession?.name || "session").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}.md`;
    try {
      await bridgeApi.exportMarkdown(token, filename, md, activeProjectId || undefined);
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported to PC workspace & downloaded .md");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Export failed");
    }
  };

  const handleClearThread = async () => {
    if (!token || !activeProjectId) return;
    setHistoryByProject((prev) => ({ ...prev, [activeProjectId]: [] }));
    await bridgeApi.resetThread(token, activeProjectId).catch(() => {});
    toast.info("Thread cleared");
  };

  if (!token) {
    return (
      <AuthGate
        palette={palette}
        mode={mode}
        onPaletteChange={setPalette}
        onModeChange={setMode}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const activeSession = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const activeProvider = providers.find((p) => p.isActive);
  const totalApprovals = pendingApprovals.length + drafts.length;
  const activeTurns = historyByProject[activeProjectId] ?? [];

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: typeof MessageSquare;
    badge?: number;
  }> = [
    { id: "workspace", label: "Workspace", icon: MessageSquare },
    { id: "providers", label: "AI Providers", icon: Cpu },
    { id: "approvals", label: "Approvals", icon: AlertTriangle, badge: totalApprovals },
    { id: "identity", label: "Rules & Memory", icon: BookOpen },
    { id: "spending", label: "Spending & Digest", icon: DollarSign },
    { id: "settings", label: "Appearance", icon: Settings },
  ];

  const sidebarContent = (
    <div className="w-[248px] h-full flex flex-col bg-sidebar border-r border-[var(--iv-border-subtle)] shrink-0">
      {/* Brand Header */}
      <div className="h-14 px-4 border-b border-[var(--iv-border-subtle)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <IvLogo size={26} />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-foreground m-0 truncate">
              Invictus Link
            </p>
            <p className="text-[10px] font-mono text-muted-foreground m-0">
              v{health?.bridgeVersion || "2.1.0"} · :{window.location.port || "3003"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
          className="md:hidden w-7 h-7 rounded-md flex items-center justify-center text-secondary-foreground hover:text-foreground cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      {/* Primary Nav */}
      <div className="px-2.5 pt-2.5">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="w-full h-8 px-2.5 rounded-[var(--iv-radius-control)] bg-card border border-[var(--iv-border-subtle)] hover:border-[var(--iv-border-strong)] flex items-center justify-between text-xs text-muted-foreground cursor-pointer transition"
        >
          <span>Quick command…</span>
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-elevated text-secondary-foreground">
            Ctrl+K
          </kbd>
        </button>
      </div>
      <nav aria-label="Workspace navigation" className="p-2.5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full h-9 px-3 rounded-[var(--iv-radius-control)] flex items-center justify-between text-xs font-medium cursor-pointer transition ${
                active
                  ? "bg-elevated text-foreground font-semibold"
                  : "text-secondary-foreground hover:text-foreground hover:bg-elevated/50"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon size={15} className={active ? "text-primary" : "text-muted-foreground"} />
                {item.label}
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums"
                  style={{
                    background: "var(--iv-warning-soft)",
                    color: "var(--iv-status-warning)",
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* PC Sessions List */}
      <div className="flex-1 overflow-y-auto px-2.5 pt-3 border-t border-[var(--iv-border-subtle)]">
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            PC Sessions
          </span>
          <button
            type="button"
            onClick={() => void handleCreateSession()}
            aria-label="Create new session"
            title="New session"
            className="w-6 h-6 rounded-md flex items-center justify-center text-secondary-foreground hover:text-foreground hover:bg-elevated cursor-pointer"
          >
            <Plus size={13} />
          </button>
        </div>

        <div className="space-y-0.5">
          {projects.map((proj) => {
            const isCurrent = proj.id === activeProjectId && section === "workspace";
            const isRenaming = renamingId === proj.id;
            return (
              <div
                key={proj.id}
                className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-[var(--iv-radius-control)] text-xs ${
                  isCurrent
                    ? "bg-elevated text-foreground font-semibold"
                    : "text-secondary-foreground hover:text-foreground hover:bg-elevated/50"
                }`}
              >
                {isRenaming ? (
                  <input
                    type="text"
                    value={renameDraft}
                    autoFocus
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => void handleSaveRename(proj.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleSaveRename(proj.id);
                      if (e.key === "Escape") setRenamingId(null);
                    }}
                    className="w-full h-6 px-1.5 rounded bg-card border border-primary text-xs text-foreground"
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProjectId(proj.id);
                        setSection("workspace");
                        setSidebarOpen(false);
                      }}
                      className="flex-1 text-left truncate cursor-pointer bg-transparent border-0 text-inherit p-0"
                    >
                      {proj.name}
                    </button>
                    {proj.id !== "default" && (
                      <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(proj.id);
                            setRenameDraft(proj.name);
                          }}
                          aria-label={`Rename ${proj.name}`}
                          className="w-5 h-5 flex items-center justify-center rounded hover:bg-card text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSession(proj.id)}
                          aria-label={`Delete ${proj.name}`}
                          className="w-5 h-5 flex items-center justify-center rounded hover:bg-card text-muted-foreground hover:text-danger cursor-pointer"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Bridge Health & Sign Out */}
      <div className="p-3 border-t border-[var(--iv-border-subtle)] space-y-2 shrink-0">
        <div className="rounded-[var(--iv-radius-control)] bg-card border border-[var(--iv-border-subtle)] px-3 py-2 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-2 text-foreground font-medium">
            <span
              className={`w-2 h-2 rounded-full ${health?.ok ? "bg-success" : "bg-warning"}`}
            />
            {health?.ok ? "PC Bridge Online" : "Connecting…"}
          </span>
          <span className="text-[10px] font-mono text-muted-foreground">Local</span>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full h-8 px-3 rounded-[var(--iv-radius-control)] text-xs font-medium text-secondary-foreground hover:text-foreground hover:bg-elevated flex items-center gap-2 cursor-pointer"
        >
          <LogOut size={13} />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-canvas text-foreground">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex h-full">{sidebarContent}</div>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-black/50 flex"
          onClick={() => setSidebarOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()}>{sidebarContent}</div>
        </div>
      )}

      {/* Center Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Top Context Header */}
        <header className="h-14 px-4 border-b border-[var(--iv-border-subtle)] bg-canvas flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden w-8 h-8 rounded-md flex items-center justify-center text-secondary-foreground hover:text-foreground hover:bg-elevated cursor-pointer"
            >
              <Menu size={16} />
            </button>
            <h1 className="text-sm font-semibold text-foreground m-0 truncate">
              {section === "workspace"
                ? activeSession?.name || "Workspace"
                : navItems.find((n) => n.id === section)?.label}
            </h1>
            {section === "workspace" && (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full truncate max-w-[260px]"
                style={{
                  background: "var(--iv-accent-soft)",
                  color: "var(--iv-accent-primary)",
                }}
              >
                {routingMode === "auto"
                  ? "Smart Auto Routing"
                  : `${activeProvider?.label || "Cursor"} · ${activeProvider?.model || "agent"}`}
              </span>
            )}
            {section === "workspace" && activeProvider?.kind === "agent" && routingMode !== "auto" && (
              <span className="hidden lg:inline-flex text-[11px] font-medium px-2 py-0.5 rounded-full bg-elevated text-secondary-foreground border border-[var(--iv-border-subtle)]">
                PC Files &amp; Shell
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {section === "workspace" && (
              <>
                <button
                  type="button"
                  onClick={() => void handleExportThread()}
                  className="h-8 px-2.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-secondary-foreground hover:text-foreground inline-flex items-center gap-1.5 cursor-pointer"
                  title="Export conversation to Markdown"
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">Export .md</span>
                </button>
                {activeTurns.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearThread()}
                    className="h-8 px-2.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-secondary-foreground hover:text-danger cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={() => setInspectorOpen((v) => !v)}
              aria-pressed={inspectorOpen}
              title="Toggle PC Bridge Inspector (Ctrl+\)"
              className={`h-8 w-8 rounded-[var(--iv-radius-control)] border flex items-center justify-center cursor-pointer ${
                inspectorOpen
                  ? "bg-elevated border-primary/50 text-primary"
                  : "bg-sidebar border-[var(--iv-border-subtle)] text-secondary-foreground hover:text-foreground"
              }`}
            >
              <PanelRight size={15} />
            </button>
          </div>
        </header>

        {/* Active Center View */}
        {section === "workspace" && (
          <>
            <ChatThread
              sessionName={activeSession?.name || "Workspace"}
              turns={activeTurns}
              liveRun={liveRun && liveRun.projectId === activeProjectId ? liveRun : null}
              pendingApprovals={pendingApprovals}
              busyApprovalId={busyApprovalId}
              onApproveTask={(id) => void handleApproveTask(id)}
              onDenyTask={(id) => void handleDenyTask(id)}
              onStopRun={() => void handleStopRun()}
              onResendPrompt={(p) => void handleSend(p)}
            />
            <PromptComposer
              prompt={prompt}
              onPromptChange={setPrompt}
              sending={Boolean(liveRun)}
              uploading={uploading}
              attachments={attachments}
              onAttachFiles={(files) => void handleAttachFiles(files)}
              onRemoveAttachment={(path) =>
                setAttachments((prev) => prev.filter((item) => item !== path))
              }
              providers={providers}
              routingMode={routingMode}
              onSelectProviderOrAuto={(val) => void handleSelectProviderOrAuto(val)}
              onSend={() => void handleSend()}
            />
          </>
        )}

        {section === "providers" && (
          <ProviderStudio
            token={token}
            providers={providers}
            routingMode={routingMode}
            lanDiscoverEnabled={lanDiscoverEnabled}
            onRefresh={refreshAll}
          />
        )}

        {section === "approvals" && (
          <ApprovalsView
            pendingApprovals={pendingApprovals}
            drafts={drafts}
            busyId={busyApprovalId}
            onRefresh={() => void refreshHealthAndApprovals()}
            onApproveTask={(id) => void handleApproveTask(id)}
            onDenyTask={(id) => void handleDenyTask(id)}
            onApproveDraft={(id) => void handleApproveDraft(id)}
            onRejectDraft={(id) => void handleRejectDraft(id)}
          />
        )}

        {section === "identity" && (
          <RulesMemoryView
            token={token}
            rules={rules}
            memories={memories}
            providers={providers}
            projects={projects}
            onRefresh={refreshAll}
          />
        )}

        {section === "spending" && (
          <SpendingView
            token={token}
            digest={digest}
            costs={costs}
            onRefresh={refreshAll}
          />
        )}

        {section === "settings" && (
          <SettingsAppearance
            palette={palette}
            mode={mode}
            bridgeVersion={health?.bridgeVersion || "2.1.0"}
            onPaletteChange={setPalette}
            onModeChange={setMode}
            onSignOut={() => void handleSignOut()}
          />
        )}
      </div>

      {/* Right Collapsible Bridge Inspector */}
      {inspectorOpen && (
        <div className="hidden xl:flex h-full">
          <BridgeInspector
            health={health}
            digest={digest}
            costs={costs}
            rules={rules}
            memories={memories}
            onClose={() => setInspectorOpen(false)}
          />
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        projects={projects}
        providers={providers}
        mode={mode}
        onNavigate={(next) => setSection(next)}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setSection("workspace");
        }}
        onCreateSession={() => void handleCreateSession()}
        onSelectProviderOrAuto={(val) => void handleSelectProviderOrAuto(val)}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onExportThread={() => void handleExportThread()}
        onPaletteChange={setPalette}
        onModeChange={setMode}
        onSignOut={() => void handleSignOut()}
      />
    </div>
  );
}
