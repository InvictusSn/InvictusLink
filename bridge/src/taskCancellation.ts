import { appendUpdateLog, now, queue, tasks } from "./bridgeState.js";

export type TaskCancelHandle = {
  cancel: () => Promise<void>;
};

const activeCancels = new Map<string, Set<TaskCancelHandle>>();

export function registerTaskCancel(taskId: string, handle: TaskCancelHandle): () => void {
  let set = activeCancels.get(taskId);
  if (!set) {
    set = new Set();
    activeCancels.set(taskId, set);
  }
  set.add(handle);
  return () => unregisterTaskCancel(taskId, handle);
}

export function unregisterTaskCancel(taskId: string, handle?: TaskCancelHandle) {
  if (!handle) {
    activeCancels.delete(taskId);
    return;
  }
  const set = activeCancels.get(taskId);
  if (!set) return;
  set.delete(handle);
  if (set.size === 0) activeCancels.delete(taskId);
}

export async function cancelTaskById(taskId: string): Promise<boolean> {
  const task = tasks.get(taskId);
  if (!task) return false;
  if (task.status === "completed" || task.status === "error") return false;

  if (task.status === "queued" || task.status === "awaiting_approval") {
    const previousStatus = task.status;
    const index = queue.indexOf(taskId);
    if (index >= 0) queue.splice(index, 1);
    task.cancelled = true;
    task.status = "error";
    task.error = "Stopped by user.";
    task.updatedAt = now();
    appendUpdateLog("task_cancelled", {
      taskId,
      projectId: task.projectId,
      previousStatus,
    });
    return true;
  }

  if (task.status === "running") {
    // Mark cancelled synchronously BEFORE awaiting cancel handles so chat/agent catch blocks
    // immediately recognize user cancellation and cannot overwrite terminal state.
    task.cancelled = true;
    task.status = "error";
    task.error = "Stopped by user.";
    task.updatedAt = now();
    appendUpdateLog("task_cancelled", {
      taskId,
      projectId: task.projectId,
      previousStatus: "running",
    });

    const handles = [...(activeCancels.get(taskId) ?? [])];
    await Promise.allSettled(
      handles.map(async (handle) => {
        try {
          await handle.cancel();
        } catch {
          // Best-effort — task is already marked stopped for the phone.
        }
      }),
    );
    return true;
  }

  return false;
}
