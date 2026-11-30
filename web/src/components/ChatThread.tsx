import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertTriangle, Check, Copy, RotateCcw, Square } from "lucide-react";
import type { ChatTurn, PendingApproval } from "../api/bridgeClient";
import { WEB_BRAND_ASSETS } from "../brandAssets";

interface LiveRunState {
  taskId: string;
  prompt: string;
  status: string;
  output: string;
  providerLabel?: string;
  routingNote?: string;
  elapsedSec: number;
}

interface ChatThreadProps {
  sessionName: string;
  turns: ChatTurn[];
  liveRun: LiveRunState | null;
  pendingApprovals: PendingApproval[];
  busyApprovalId: string | null;
  onApproveTask: (taskId: string) => void;
  onDenyTask: (taskId: string) => void;
  onStopRun: () => void;
  onResendPrompt: (prompt: string) => void;
}

function safeUrlTransform(url: string, key?: string): string {
  if (key === "src") return "";
  const trimmed = url.trim();
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
  return "";
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const raw = String(children ?? "").replace(/\n$/, "");
  const isBlock = Boolean(className) || raw.includes("\n");
  if (!isBlock) {
    return <code className="iv-inline-code">{children}</code>;
  }
  const lang = (className ?? "").replace(/^language-/, "") || "code";

  const handleCopy = () => {
    void navigator.clipboard.writeText(raw).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="my-3 rounded-[var(--iv-radius-control)] border border-[var(--iv-border-subtle)] bg-canvas overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-sidebar border-b border-[var(--iv-border-subtle)]">
        <span className="text-[11px] font-mono text-muted-foreground">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary hover:underline cursor-pointer"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed text-foreground m-0">
        <code>{raw}</code>
      </pre>
    </div>
  );
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ChatThread({
  sessionName,
  turns,
  liveRun,
  pendingApprovals,
  busyApprovalId,
  onApproveTask,
  onDenyTask,
  onStopRun,
  onResendPrompt,
}: ChatThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, liveRun?.taskId]);

  const copyTurn = (id: string, text: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedTurnId(id);
      window.setTimeout(() => setCopiedTurnId(null), 1600);
    });
  };

  const firstApproval = pendingApprovals[0];

  return (
    <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
      {firstApproval && (
        <div
          className="rounded-[var(--iv-radius-card)] p-3.5 border flex flex-wrap items-center justify-between gap-3"
          style={{
            background: "var(--iv-warning-soft)",
            borderColor: "var(--iv-warning-soft-border)",
          }}
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <AlertTriangle size={17} className="text-warning shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-warning">
                Approval required
                {pendingApprovals.length > 1 ? ` (${pendingApprovals.length} pending)` : ""}: Risky
                command held
              </p>
              <p className="text-xs font-mono text-foreground mt-1 break-words">
                {firstApproval.prompt}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyApprovalId === firstApproval.taskId}
              onClick={() => onDenyTask(firstApproval.taskId)}
              className="h-9 px-3.5 rounded-[var(--iv-radius-control)] border border-[var(--iv-border-strong)] bg-elevated text-xs font-semibold text-foreground hover:border-danger disabled:opacity-50 cursor-pointer"
            >
              Deny
            </button>
            <button
              type="button"
              disabled={busyApprovalId === firstApproval.taskId}
              onClick={() => onApproveTask(firstApproval.taskId)}
              className="h-9 px-3.5 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              Approve on PC
            </button>
          </div>
        </div>
      )}

      {turns.length === 0 && !liveRun ? (
        <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center px-6 py-12">
          <div className="w-48 h-28 rounded-[var(--iv-radius-card)] border border-[var(--iv-border-subtle)] overflow-hidden mb-5 shadow-[var(--iv-shadow-subtle)]">
            <img
              src={WEB_BRAND_ASSETS.emptyWorkspace.dark.src}
              alt=""
              aria-hidden="true"
              className="iv-dark-only w-full h-full object-cover"
            />
            <img
              src={WEB_BRAND_ASSETS.emptyWorkspace.light.src}
              alt=""
              aria-hidden="true"
              className="iv-light-only w-full h-full object-cover"
            />
          </div>
          <h2 className="text-base font-semibold text-foreground">Ready in {sessionName}</h2>
          <p className="text-sm text-secondary-foreground max-w-md mt-1.5 leading-relaxed">
            Ask your Cursor coding agent to inspect or edit files on this PC, or switch to OpenAI,
            Claude, Grok, Gemini, or local Ollama models with full multi-turn context.
          </p>
        </div>
      ) : (
        <div className="space-y-5 max-w-4xl mx-auto">
          {turns.map((turn) => (
            <div key={turn.id} className="space-y-3">
              {/* User bubble */}
              <div className="flex justify-end">
                <div className="max-w-[82%] rounded-[var(--iv-radius-card)] bg-elevated border border-[var(--iv-border-subtle)] px-4 py-3">
                  <div className="flex items-center justify-between gap-4 text-[11px] text-muted-foreground mb-1">
                    <span>You · {formatTime(turn.createdAt)}</span>
                    {turn.attachments && turn.attachments.length > 0 && (
                      <span className="font-mono text-secondary-foreground">
                        {turn.attachments.length} attachment{turn.attachments.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed m-0">
                    {turn.prompt}
                  </p>
                </div>
              </div>

              {/* Assistant turn card */}
              <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[var(--iv-border-subtle)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {turn.providerLabel || "Assistant"}
                    </span>
                    <span
                      className="text-[11px] font-medium px-2 py-0.5 rounded-full tabular-nums"
                      style={{
                        background: turn.ok ? "var(--iv-success-soft)" : "var(--iv-danger-soft)",
                        color: turn.ok ? "var(--iv-status-success)" : "var(--iv-status-danger)",
                      }}
                    >
                      {turn.ok ? "Completed" : "Error"}
                      {turn.elapsedSec !== undefined ? ` · ${turn.elapsedSec}s` : ""}
                    </span>
                    {turn.routingNote && (
                      <span className="text-[11px] text-muted-foreground">
                        via {turn.routingNote}
                      </span>
                    )}
                  </div>
                  {turn.usage && (
                    <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                      in {turn.usage.promptTokens.toLocaleString()} · out{" "}
                      {turn.usage.completionTokens.toLocaleString()}
                      {turn.usage.costUsd > 0 ? ` · $${turn.usage.costUsd.toFixed(4)}` : ""}
                    </span>
                  )}
                </div>

                {turn.response ? (
                  <div className="iv-prose">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      urlTransform={safeUrlTransform}
                      components={{
                        code: CodeBlock,
                        a: ({ href, children }) =>
                          href ? (
                            <a href={href} target="_blank" rel="noopener noreferrer">
                              {children}
                            </a>
                          ) : (
                            <span>{children}</span>
                          ),
                      }}
                    >
                      {turn.response}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-sm text-danger m-0">{turn.error || "Task failed"}</p>
                )}

                <div className="mt-3 pt-2.5 border-t border-[var(--iv-border-subtle)] flex items-center gap-4 text-xs text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => copyTurn(turn.id, turn.response || turn.error || "")}
                    className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                  >
                    {copiedTurnId === turn.id ? <Check size={12} /> : <Copy size={12} />}
                    {copiedTurnId === turn.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onResendPrompt(turn.prompt)}
                    className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    Resend
                  </button>
                </div>
              </div>
            </div>
          ))}

          {liveRun && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <div className="max-w-[82%] rounded-[var(--iv-radius-card)] bg-elevated border border-[var(--iv-border-subtle)] px-4 py-3">
                  <div className="text-[11px] text-muted-foreground mb-1">You · Just now</div>
                  <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed m-0">
                    {liveRun.prompt}
                  </p>
                </div>
              </div>

              <div className="rounded-[var(--iv-radius-card)] bg-card border border-primary/50 overflow-hidden">
                <div className="h-0.5 w-full bg-primary animate-pulse" />
                <div className="p-4">
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      <span className="font-semibold text-primary">
                        {liveRun.providerLabel || "Working"} · live{" "}
                        <span className="font-mono tabular-nums">
                          {formatElapsed(liveRun.elapsedSec)}
                        </span>
                      </span>
                      {liveRun.routingNote && (
                        <span className="text-muted-foreground">({liveRun.routingNote})</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onStopRun}
                      className="h-8 px-3 rounded-[var(--iv-radius-control)] border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{
                        background: "var(--iv-danger-soft)",
                        borderColor: "var(--iv-danger-soft-border)",
                        color: "var(--iv-status-danger)",
                      }}
                    >
                      <Square size={11} />
                      Stop
                    </button>
                  </div>
                  {liveRun.output ? (
                    <div className="iv-prose whitespace-pre-wrap">{liveRun.output}</div>
                  ) : (
                    <p className="text-sm text-secondary-foreground m-0">
                      {liveRun.status === "awaiting_approval"
                        ? "Held for approval — use the banner above to Approve or Deny."
                        : "Waiting for response from PC bridge…"}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}
