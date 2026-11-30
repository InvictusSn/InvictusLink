import { Activity, BookOpen, Brain, ShieldCheck, X } from "lucide-react";
import type {
  BridgeHealth,
  CostDashboard,
  DailyDigest,
  LinkRule,
  MemoryEntry,
} from "../api/bridgeClient";

interface BridgeInspectorProps {
  health: BridgeHealth | null;
  digest: DailyDigest | null;
  costs: CostDashboard | null;
  rules: LinkRule[];
  memories: MemoryEntry[];
  onClose: () => void;
}

function formatUptime(ms?: number): string {
  if (!ms || ms < 0) return "—";
  const mins = Math.floor(ms / 60000);
  const hours = Math.floor(mins / 60);
  if (hours > 0) return `${hours}h ${mins % 60}m`;
  return `${mins}m`;
}

export function BridgeInspector({
  health,
  digest,
  costs,
  rules,
  memories,
  onClose,
}: BridgeInspectorProps) {
  const enabledRules = rules.filter((r) => r.enabled);
  const vaultRefs = Array.from(
    new Set(enabledRules.flatMap((r) => r.vaultNotes ?? [])),
  );

  return (
    <aside
      aria-label="PC Bridge Inspector"
      className="w-[296px] shrink-0 border-l border-[var(--iv-border-subtle)] bg-sidebar flex flex-col overflow-y-auto"
    >
      <div className="h-14 px-4 border-b border-[var(--iv-border-subtle)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Activity size={14} className="text-primary" />
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            PC Bridge Inspector
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close bridge inspector"
          className="w-7 h-7 rounded-md flex items-center justify-center text-secondary-foreground hover:text-foreground hover:bg-elevated cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Telemetry Card */}
        <section className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Host Telemetry
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-success">
              <span className="w-2 h-2 rounded-full bg-success" />
              {health?.ok ? "Online" : "Reconnecting"}
            </span>
          </div>
          <dl className="space-y-1.5 text-xs m-0">
            <div className="flex justify-between gap-2">
              <dt className="text-secondary-foreground">Bridge</dt>
              <dd className="font-mono text-foreground m-0 tabular-nums">
                v{health?.bridgeVersion || "2.1.0"} · {formatUptime(health?.uptimeMs)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-secondary-foreground">Origin</dt>
              <dd className="font-mono text-foreground m-0 truncate">
                {window.location.host}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-secondary-foreground">Routing</dt>
              <dd className="font-medium text-foreground m-0 capitalize">
                {health?.routingMode || "manual"}
              </dd>
            </div>
            <div className="flex justify-between gap-2 pt-1 border-t border-[var(--iv-border-subtle)]">
              <dt className="text-secondary-foreground flex items-center gap-1">
                <ShieldCheck size={12} className="text-success" />
                API Keys
              </dt>
              <dd className="font-semibold text-success m-0">PC Local Only</dd>
            </div>
          </dl>
        </section>

        {/* Digest & Spend Mini-Card */}
        <section className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-3.5 space-y-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground block">
            Today&apos;s Digest &amp; Spend
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-elevated p-2.5">
              <p className="text-[10px] text-muted-foreground m-0">Runs</p>
              <p className="text-base font-bold font-mono tabular-nums text-foreground mt-0.5 m-0">
                {digest?.totalRuns ?? 0}
              </p>
            </div>
            <div className="rounded-lg bg-elevated p-2.5">
              <p className="text-[10px] text-muted-foreground m-0">Today USD</p>
              <p className="text-base font-bold font-mono tabular-nums text-foreground mt-0.5 m-0">
                ${(costs?.todayUsd ?? 0).toFixed(2)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-secondary-foreground m-0 tabular-nums">
            Month: ${(costs?.monthUsd ?? 0).toFixed(2)} · Local savings: $
            {(costs?.estimatedSavingsUsd ?? 0).toFixed(2)}
          </p>
        </section>

        {/* Active Context Card */}
        <section className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-3.5 space-y-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground block">
            Active Context
          </span>
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-secondary-foreground">
              <BookOpen size={13} className="text-primary" />
              Active Rules
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {enabledRules.length} / {rules.length}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-secondary-foreground">
              <Brain size={13} className="text-primary" />
              Durable Memories
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {memories.length}
            </span>
          </div>
          {vaultRefs.length > 0 && (
            <div className="pt-1.5 border-t border-[var(--iv-border-subtle)] flex flex-wrap gap-1">
              {vaultRefs.slice(0, 6).map((ref) => (
                <span
                  key={ref}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-elevated text-primary"
                >
                  [[{ref}]]
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
