import fs from "node:fs";
import path from "node:path";
import { LINK_SESSIONS_PATH, PROJECTS_PATH } from "./bridgeConfig.js";
import {
  projectById,
  projects,
  type LinkSession,
  type ProjectConfig,
} from "./bridgeState.js";

export function getWorkspaceRoot(): string {
  const fromEnv = process.env.WORKSPACE_ROOT?.trim();
  if (fromEnv) return path.resolve(fromEnv);

  const raw = fs.readFileSync(PROJECTS_PATH, "utf-8");
  const parsed = JSON.parse(raw) as
    | { workspaceRoot?: string; projects?: ProjectConfig[] }
    | ProjectConfig[];
  if (!Array.isArray(parsed) && parsed.workspaceRoot) {
    return path.resolve(parsed.workspaceRoot);
  }
  const list = Array.isArray(parsed) ? parsed : parsed.projects ?? [];
  if (list[0]?.cwd) return path.resolve(list[0].cwd);
  throw new Error("No workspace root configured in projects.json");
}

export function saveLinkSessions(sessions: LinkSession[]) {
  fs.mkdirSync(path.dirname(LINK_SESSIONS_PATH), { recursive: true });
  fs.writeFileSync(LINK_SESSIONS_PATH, JSON.stringify(sessions, null, 2));
}

export function migrateLegacyLinkSessions(): LinkSession[] {
  const raw = fs.readFileSync(PROJECTS_PATH, "utf-8");
  const parsed = JSON.parse(raw) as
    | { projects?: ProjectConfig[] }
    | ProjectConfig[];
  const list = Array.isArray(parsed) ? parsed : parsed.projects ?? [];
  const workspaceRoot = getWorkspaceRoot();
  const sessions: LinkSession[] = list.map((p) => ({
    id: p.id,
    name: p.name,
    createdAt: Date.now(),
    cwd: path.resolve(p.cwd),
  }));
  if (sessions.length === 0) {
    fs.mkdirSync(workspaceRoot, { recursive: true });
    sessions.push({
      id: "default",
      name: "Session 1",
      createdAt: Date.now(),
      cwd: workspaceRoot,
    });
  }
  saveLinkSessions(sessions);
  return sessions;
}

export function loadLinkSessions(): LinkSession[] {
  if (!fs.existsSync(LINK_SESSIONS_PATH)) {
    return migrateLegacyLinkSessions();
  }
  const parsed = JSON.parse(
    fs.readFileSync(LINK_SESSIONS_PATH, "utf-8"),
  ) as LinkSession[] | { sessions?: LinkSession[] };
  const list = Array.isArray(parsed) ? parsed : parsed.sessions ?? [];
  if (list.length === 0) return migrateLegacyLinkSessions();
  return list;
}

export function resolveSessionCwd(session: LinkSession, workspaceRoot: string): string {
  if (session.cwd) return path.resolve(session.cwd);
  return path.join(workspaceRoot, session.id);
}

/**
 * Fail-closed ancestor-walking canonicalizer.
 * Rejects dangling symlinks (lstat succeeds where realpath fails) and resolves
 * the deepest existing ancestor via realpathSync before re-attaching tail segments.
 */
function resolveCanonicalFailClosed(targetPath: string): string | null {
  const resolved = path.resolve(targetPath);
  const tailSegments: string[] = [];
  let cursor = resolved;

  while (true) {
    try {
      const lstat = fs.lstatSync(cursor);
      if (lstat.isSymbolicLink()) {
        // Resolve live symlink target; dangling/broken symlinks must fail closed immediately.
        try {
          const real = fs.realpathSync(cursor);
          return tailSegments.length > 0 ? path.join(real, ...tailSegments) : real;
        } catch {
          return null;
        }
      }
      try {
        const real = fs.realpathSync(cursor);
        return tailSegments.length > 0 ? path.join(real, ...tailSegments) : real;
      } catch {
        return null;
      }
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== "ENOENT") {
        // Permission error, ELOOP, dangling symlink target, etc. -> fail closed.
        return null;
      }
      const parent = path.dirname(cursor);
      if (parent === cursor) {
        // Reached filesystem root (e.g., non-existent drive letter like D:\ in tests);
        // keep lexical path so cross-drive relative() still rejects it.
        return resolved;
      }
      tailSegments.unshift(path.basename(cursor));
      cursor = parent;
    }
  }
}

function normalizeForPlatformCompare(p: string): string {
  return process.platform === "win32" ? p.toLowerCase() : p;
}

function relativeInsideRoot(child: string, root: string): string | null {
  if (!child || !root || child.includes("\0") || root.includes("\0")) return null;
  const resolvedRoot = resolveCanonicalFailClosed(root);
  const resolvedChild = resolveCanonicalFailClosed(child);
  if (!resolvedRoot || !resolvedChild) return null;
  const relative = path.relative(
    normalizeForPlatformCompare(resolvedRoot),
    normalizeForPlatformCompare(resolvedChild),
  );
  if (
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    return null;
  }
  return relative;
}

export function isPathInsideRoot(child: string, root: string): boolean {
  return relativeInsideRoot(child, root) !== null;
}

export function isStrictlyInsideRoot(child: string, root: string): boolean {
  const rel = relativeInsideRoot(child, root);
  return rel !== null && rel.length > 0;
}

export function reloadProjectRegistry() {
  const workspaceRoot = getWorkspaceRoot();
  const sessions = loadLinkSessions();
  projects.length = 0;
  projectById.clear();
  for (const session of sessions) {
    const cwd = resolveSessionCwd(session, workspaceRoot);
    const project: ProjectConfig = {
      id: session.id,
      name: session.name,
      cwd,
    };
    projects.push(project);
    projectById.set(session.id, project);
  }
}

export function resolveProject(projectId?: string): ProjectConfig {
  if (!projectId) {
    const first = projects[0];
    if (!first) throw new Error("No projects configured");
    return first;
  }
  const p = projectById.get(projectId);
  if (!p) throw new Error(`Unknown projectId: ${projectId}`);
  return p;
}

reloadProjectRegistry();
