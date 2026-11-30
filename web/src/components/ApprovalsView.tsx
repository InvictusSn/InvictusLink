import { AlertTriangle, CheckCircle2, FileText, RefreshCw, ShieldCheck } from "lucide-react";
import type { OutboundDraft, PendingApproval } from "../api/bridgeClient";

interface ApprovalsViewProps {
  pendingApprovals: PendingApproval[];
  drafts: OutboundDraft[];
  busyId: string | null;
  onRefresh: () => void;
  onApproveTask: (taskId: string) => void;
  onDenyTask: (taskId: string) => void;
  onApproveDraft: (draftId: string) => void;
  onRejectDraft: (draftId: string) => void;
}

function formatAge(ts: number): string {
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  return `${Math.floor(min / 60)}h ago`;
}

export function ApprovalsView({
  pendingApprovals,
  drafts,
  busyId,
  onRefresh,
  onApproveTask,
  onDenyTask,
  onApproveDraft,
  onRejectDraft,
}: ApprovalsViewProps) {
  const total = pendingApprovals.length + drafts.length;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground m-0">
              Approvals &amp; Outbound Drafts
            </h2>
            <p className="text-xs text-secondary-foreground mt-0.5 m-0">
              Risky PC commands and outbound actions stay paused until you explicitly approve or deny them.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-foreground inline-flex items-center gap-1.5 hover:border-[var(--iv-border-strong)] cursor-pointer"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>

        {total === 0 ? (
          <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-10 text-center">
            <ShieldCheck size={28} className="mx-auto text-success mb-3" />
            <p className="text-sm font-semibold text-foreground m-0">All clear — nothing waiting</p>
            <p className="text-xs text-secondary-foreground mt-1 m-0">
              Any destructive shell command or outbound draft will appear here immediately.
            </p>
          </div>
        ) : (
          <>
            {/* Pending Risky Tasks */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle size={15} className="text-warning" />
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
                  Pending PC Commands ({pendingApprovals.length})
                </h3>
              </div>

              {pendingApprovals.length === 0 ? (
                <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4 text-xs text-secondary-foreground flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-success" />
                  No risky commands awaiting approval.
                </div>
              ) : (
                pendingApprovals.map((item) => (
                  <div
                    key={item.taskId}
                    className="rounded-[var(--iv-radius-card)] p-4 border space-y-3"
                    style={{
                      background: "var(--iv-warning-soft)",
                      borderColor: "var(--iv-warning-soft-border)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-warning">
                        Session: {item.projectId}
                      </span>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {formatAge(item.createdAt)} · {item.taskId.slice(0, 8)}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-foreground bg-card/80 border border-[var(--iv-border-subtle)] rounded-[var(--iv-radius-control)] p-3 m-0 break-words">
                      {item.prompt}
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.taskId}
                        onClick={() => onDenyTask(item.taskId)}
                        className="h-9 px-4 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-semibold text-foreground hover:border-danger disabled:opacity-50 cursor-pointer"
                      >
                        Deny
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.taskId}
                        onClick={() => onApproveTask(item.taskId)}
                        className="h-9 px-4 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                      >
                        Approve on PC
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* Outbound Drafts */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <FileText size={15} className="text-primary" />
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
                  Outbound Drafts ({drafts.length})
                </h3>
              </div>

              {drafts.length === 0 ? (
                <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4 text-xs text-secondary-foreground flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-success" />
                  No pending outbound drafts.
                </div>
              ) : (
                drafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-elevated text-primary">
                          {draft.kind}
                        </span>
                        <span className="text-sm font-semibold text-foreground">{draft.title}</span>
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatAge(draft.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-secondary-foreground m-0 whitespace-pre-wrap leading-relaxed">
                      {draft.summary}
                    </p>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === draft.id}
                        onClick={() => onRejectDraft(draft.id)}
                        className="h-8 px-3.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-semibold text-foreground hover:border-danger disabled:opacity-50 cursor-pointer"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === draft.id}
                        onClick={() => onApproveDraft(draft.id)}
                        className="h-8 px-3.5 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                      >
                        Approve Draft
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
