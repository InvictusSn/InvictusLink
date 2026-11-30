import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Cpu,
  DollarSign,
  Download,
  FolderOpen,
  LogOut,
  MessageSquare,
  Moon,
  Palette,
  PanelRight,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import type { AiProviderInfo, ProjectInfo } from "../api/bridgeClient";
import { PALETTE_OPTIONS, type PaletteId, type ThemeMode } from "../theme";

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  shortcut?: string;
  icon: typeof Search;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectInfo[];
  providers: AiProviderInfo[];
  mode: ThemeMode;
  onNavigate: (section: "workspace" | "providers" | "approvals" | "identity" | "spending" | "settings") => void;
  onSelectProject: (id: string) => void;
  onCreateSession: () => void;
  onSelectProviderOrAuto: (id: string) => void;
  onToggleInspector: () => void;
  onExportThread: () => void;
  onPaletteChange: (p: PaletteId) => void;
  onModeChange: (m: ThemeMode) => void;
  onSignOut: () => void;
}

export function CommandPalette({
  open,
  onClose,
  projects,
  providers,
  mode,
  onNavigate,
  onSelectProject,
  onCreateSession,
  onSelectProviderOrAuto,
  onToggleInspector,
  onExportThread,
  onPaletteChange,
  onModeChange,
  onSignOut,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const allCommands = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: "nav-workspace",
        group: "Navigate",
        label: "Workspace",
        subtitle: "Multi-turn chat & agent output",
        shortcut: "Ctrl+1",
        icon: MessageSquare,
        action: () => onNavigate("workspace"),
      },
      {
        id: "nav-providers",
        group: "Navigate",
        label: "AI Providers & Keys",
        subtitle: "Connect, test, and configure models",
        shortcut: "Ctrl+2",
        icon: Cpu,
        action: () => onNavigate("providers"),
      },
      {
        id: "nav-approvals",
        group: "Navigate",
        label: "Approvals & Drafts",
        subtitle: "Review held PC commands and outbound drafts",
        shortcut: "Ctrl+3",
        icon: AlertTriangle,
        action: () => onNavigate("approvals"),
      },
      {
        id: "nav-identity",
        group: "Navigate",
        label: "Rules & Memory",
        subtitle: "Standing instructions and durable memory",
        shortcut: "Ctrl+4",
        icon: BookOpen,
        action: () => onNavigate("identity"),
      },
      {
        id: "nav-spending",
        group: "Navigate",
        label: "Spending & Digest",
        subtitle: "Daily runs, costs, and budget limits",
        shortcut: "Ctrl+5",
        icon: DollarSign,
        action: () => onNavigate("spending"),
      },
      {
        id: "nav-settings",
        group: "Navigate",
        label: "Appearance & Settings",
        subtitle: "Palettes, Dark/Light mode, and pairing",
        shortcut: "Ctrl+6",
        icon: Settings,
        action: () => onNavigate("settings"),
      },
      {
        id: "act-new-session",
        group: "Actions",
        label: "New PC Session",
        subtitle: "Create an isolated workspace session on your PC",
        icon: Plus,
        action: onCreateSession,
      },
      {
        id: "act-inspector",
        group: "Actions",
        label: "Toggle PC Bridge Inspector",
        shortcut: "Ctrl+\\",
        icon: PanelRight,
        action: onToggleInspector,
      },
      {
        id: "act-export",
        group: "Actions",
        label: "Export Conversation (.md)",
        icon: Download,
        action: onExportThread,
      },
      {
        id: "act-toggle-mode",
        group: "Appearance",
        label: mode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
        shortcut: "Ctrl+Shift+T",
        icon: mode === "dark" ? Sun : Moon,
        action: () => onModeChange(mode === "dark" ? "light" : "dark"),
      },
      ...PALETTE_OPTIONS.map((p) => ({
        id: `palette-${p.id}`,
        group: "Appearance",
        label: `Palette: ${p.name}`,
        subtitle: p.description,
        icon: Palette,
        action: () => onPaletteChange(p.id),
      })),
      {
        id: "prov-auto",
        group: "Switch Provider",
        label: "Smart Auto Routing",
        subtitle: "Automatically pick Cursor agent or best chat/vision model",
        icon: Sparkles,
        action: () => onSelectProviderOrAuto("__auto__"),
      },
      ...providers.map((p) => ({
        id: `prov-${p.id}`,
        group: "Switch Provider",
        label: p.label,
        subtitle: p.model || p.type,
        icon: Cpu,
        action: () => onSelectProviderOrAuto(p.id),
      })),
      ...projects.map((proj) => ({
        id: `proj-${proj.id}`,
        group: "Switch PC Session",
        label: proj.name,
        subtitle: proj.id,
        icon: FolderOpen,
        action: () => onSelectProject(proj.id),
      })),
      {
        id: "act-signout",
        group: "Session",
        label: "Sign Out",
        subtitle: "Revoke this browser session and clear local cache",
        icon: LogOut,
        action: onSignOut,
      },
    ];
    return items;
  }, [
    mode,
    projects,
    providers,
    onCreateSession,
    onExportThread,
    onModeChange,
    onNavigate,
    onPaletteChange,
    onSelectProject,
    onSelectProviderOrAuto,
    onSignOut,
    onToggleInspector,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allCommands;
    return allCommands.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false),
    );
  }, [allCommands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const runSelected = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.action();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[var(--iv-radius-modal)] bg-card border border-[var(--iv-border-strong)] shadow-[var(--iv-shadow-card)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--iv-border-subtle)]">
          <Search size={16} className="text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0,
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                runSelected(filtered[activeIndex]);
              }
            }}
            placeholder="Type a command, session, provider, or palette…"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-elevated text-muted-foreground border border-[var(--iv-border-subtle)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[54vh] overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground m-0">
              No matching commands for &ldquo;{query}&rdquo;
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runSelected(item)}
                  className={`w-full px-3 py-2 rounded-[var(--iv-radius-control)] flex items-center justify-between gap-3 text-left cursor-pointer transition ${
                    isActive ? "bg-elevated text-foreground" : "text-secondary-foreground hover:bg-elevated/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon size={15} className={isActive ? "text-primary shrink-0" : "text-muted-foreground shrink-0"} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground m-0 truncate">{item.label}</p>
                      {item.subtitle && (
                        <p className="text-[11px] text-muted-foreground m-0 truncate">{item.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-muted-foreground">{item.group}</span>
                    {item.shortcut && (
                      <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sidebar text-secondary-foreground border border-[var(--iv-border-subtle)]">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
