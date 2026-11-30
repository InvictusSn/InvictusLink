import { useState } from "react";
import { RefreshCw, Terminal } from "lucide-react";
import type { SanitizedLogEntry } from "../../electron/preload";

type LogFilter = "all" | "auth" | "tasks" | "errors";

interface LogTailPanelProps {
  logs: SanitizedLogEntry[];
  onRefresh: () => void;
}

function formatLogTime(raw: string): string {
  if (!raw) return "--:--";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(11, 19) || "--:--";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function LogTailPanel({ logs, onRefresh }: LogTailPanelProps) {
  const [filter, setFilter] = useState<LogFilter>("all");

  const filtered = filter === "all" ? logs : logs.filter((entry) => entry.category === filter);

  return (
    <section className="card hub-logs-card">
      <div className="hub-logs-header">
        <div className="hub-logs-title-group">
          <Terminal size={15} className="hub-logs-icon" aria-hidden="true" />
          <h2 className="hub-logs-title">Live Bridge Activity &amp; Logs</h2>
        </div>
        <div className="hub-logs-controls">
          <div className="log-filter-pills" role="tablist" aria-label="Filter bridge logs">
            {(["all", "auth", "tasks", "errors"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                onClick={() => setFilter(tab)}
                className={`log-pill ${filter === tab ? "log-pill--active" : ""}`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="icon-button icon-button--sm"
            onClick={onRefresh}
            aria-label="Refresh bridge logs"
            title="Refresh logs"
          >
            <RefreshCw size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="hub-logs-list">
        {filtered.length === 0 ? (
          <div className="hub-logs-empty">
            No {filter === "all" ? "" : `${filter} `}events recorded in <code>update-log.jsonl</code> yet.
          </div>
        ) : (
          filtered.map((entry, idx) => (
            <div key={`${entry.timestamp}-${entry.event}-${idx}`} className="log-row">
              <span className="log-time tabular">{formatLogTime(entry.timestamp)}</span>
              <span className={`log-badge log-badge--${entry.category}`}>{entry.category}</span>
              <span className="log-event">{entry.event}</span>
              <span className="log-summary">{entry.summary}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
