import { useRef, type KeyboardEvent } from "react";
import { Paperclip, Send, Sparkles, X } from "lucide-react";
import type { AiProviderInfo } from "../api/bridgeClient";

interface PromptComposerProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  sending: boolean;
  uploading: boolean;
  attachments: string[];
  onAttachFiles: (files: FileList) => void;
  onRemoveAttachment: (path: string) => void;
  providers: AiProviderInfo[];
  routingMode: "manual" | "auto";
  onSelectProviderOrAuto: (value: string) => void;
  onSend: () => void;
}

const QUICK_TEMPLATES = [
  { label: "Review diff", text: "Review the recent changes in this workspace and flag any bugs or security issues." },
  { label: "Run tests", text: "Run the test suite and summarize any failures with exact fixes." },
  { label: "Explain file", text: "Explain the architecture and key data flows in this project." },
];

export function PromptComposer({
  prompt,
  onPromptChange,
  sending,
  uploading,
  attachments,
  onAttachFiles,
  onRemoveAttachment,
  providers,
  routingMode,
  onSelectProviderOrAuto,
  onSend,
}: PromptComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeProvider = providers.find((p) => p.isActive);
  const selectValue = routingMode === "auto" ? "__auto__" : (activeProvider?.id ?? "");

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!sending && prompt.trim()) onSend();
    }
  };

  return (
    <div className="px-5 pb-4 pt-2 border-t border-[var(--iv-border-subtle)] bg-canvas">
      <div className="max-w-4xl mx-auto">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {attachments.map((att) => (
              <span
                key={att}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
              >
                <span className="truncate max-w-[200px]">{att.split("/").pop()}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att)}
                  aria-label={`Remove ${att}`}
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-strong)] focus-within:border-primary transition p-3">
          <textarea
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Message your PC agent or AI models… (Ctrl+Enter to send)"
            disabled={sending}
            className="w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 mt-1 border-t border-[var(--iv-border-subtle)]">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onAttachFiles(e.target.files);
                    e.target.value = "";
                  }
                }}
              />
              <button
                type="button"
                disabled={sending || uploading}
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-2.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-secondary-foreground hover:text-foreground hover:border-[var(--iv-border-strong)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Upload files or images into session attachments/"
              >
                <Paperclip size={14} />
                <span>{uploading ? "Uploading…" : "Attach"}</span>
              </button>

              <div className="hidden sm:flex items-center gap-1.5">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    disabled={sending}
                    onClick={() => onPromptChange(tpl.text)}
                    className="h-8 px-2.5 rounded-full bg-sidebar border border-[var(--iv-border-subtle)] text-[11px] font-medium text-secondary-foreground hover:text-foreground hover:border-[var(--iv-border-strong)] cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex items-center">
                <Sparkles
                  size={13}
                  className="absolute left-2.5 text-primary pointer-events-none"
                />
                <select
                  aria-label="Active AI provider or Auto routing"
                  value={selectValue}
                  onChange={(e) => onSelectProviderOrAuto(e.target.value)}
                  className="h-9 pl-7 pr-6 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-foreground cursor-pointer"
                >
                  <option value="__auto__">Smart Auto Routing</option>
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} · {p.model || p.type}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={sending || !prompt.trim()}
                onClick={onSend}
                className="h-9 px-4 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              >
                <Send size={13} />
                <span>Send</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
