import { AlertTriangle } from "lucide-react";
import type { PendingApprovalItem } from "../../electron/preload";

interface ApprovalsAlertProps {
  items: PendingApprovalItem[];
  busyTaskId: string | null;
  onApprove: (taskId: string) => void;
  onDeny: (taskId: string) => void;
}

export function ApprovalsAlert({ items, busyTaskId, onApprove, onDeny }: ApprovalsAlertProps) {
  if (items.length === 0) return null;
  const first = items[0];

  return (
    <section className="approvals-alert" aria-live="polite">
      <div className="approvals-alert__head">
        <AlertTriangle size={15} className="approvals-alert__icon" aria-hidden="true" />
        <span className="approvals-alert__title">
          Approval Required{items.length > 1 ? ` (${items.length} pending)` : ""}
        </span>
      </div>
      <p className="approvals-alert__prompt">{first.prompt}</p>
      <div className="approvals-alert__actions">
        <button
          type="button"
          className="danger-button approvals-alert__btn"
          disabled={busyTaskId === first.taskId}
          onClick={() => onDeny(first.taskId)}
        >
          Deny
        </button>
        <button
          type="button"
          className="primary-button approvals-alert__btn"
          disabled={busyTaskId === first.taskId}
          onClick={() => onApprove(first.taskId)}
        >
          Approve on PC
        </button>
      </div>
    </section>
  );
}
