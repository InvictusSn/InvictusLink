import { spawn, execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { ensureInstalledBridge, isBridgePackage } from "./bridgeInstall.js";

const execFileAsync = promisify(execFile);

export const DEFAULT_PORT = 3003;

export type BridgeRunState = "stopped" | "running" | "starting" | "unhealthy";

export interface BridgeHealth {
  ok: boolean;
  bridgeVersion?: string;
  uptimeMs?: number;
}

export interface BridgeStatus {
  state: BridgeRunState;
  port: number;
  bridgeDir: string | null;
  bridgeBuilt: boolean;
  health: BridgeHealth | null;
  phoneUrl: string | null;
  localUrl: string;
  message: string;
  mobileLinkVersion: string | null;
}

function bridgeConfigPath(): string {
  const base =
    process.env.APPDATA ||
    (process.platform === "darwin"
      ? path.join(os.homedir(), "Library", "Application Support")
      : path.join(os.homedir(), ".config"));
  return path.join(base, "Invictus Link", "bridge-dir.txt");
}

function appsRootConfigPath(): string {
  const base =
    process.env.APPDATA ||
    (process.platform === "darwin"
      ? path.join(os.homedir(), "Library", "Application Support")
      : path.join(os.homedir(), ".config"));
  return path.join(base, "Invictus Link", "apps-root.txt");
}

function looksLikeInvictusAppsRoot(dir: string): boolean {
  return (
    fs.existsSync(path.join(dir, "android", "gradlew.bat")) &&
    fs.existsSync(path.join(dir, "scripts", "build-and-publish-apk.ps1"))
  );
}

function readCachedAppsRoot(): string | null {
  try {
    const cached = fs.readFileSync(appsRootConfigPath(), "utf8").trim();
    return cached || null;
  } catch {
    return null;
  }
}

function cacheAppsRoot(root: string): void {
  try {
    fs.mkdirSync(path.dirname(appsRootConfigPath()), { recursive: true });
    fs.writeFileSync(appsRootConfigPath(), root, "utf8");
  } catch {
    // non-fatal
  }
}

export function resolveInvictusAppsRoot(bridgeDir: string | null): string | null {
  const fromEnv = process.env.INVICTUS_APPS_ROOT?.trim();
  if (fromEnv) {
    const resolved = path.resolve(fromEnv);
    if (looksLikeInvictusAppsRoot(resolved)) return resolved;
  }

  if (bridgeDir) {
    let walk = path.resolve(bridgeDir);
    for (let i = 0; i < 8; i++) {
      if (looksLikeInvictusAppsRoot(walk)) return walk;
      const parent = path.dirname(walk);
      if (parent === walk) break;
      walk = parent;
    }
  }

  const cached = readCachedAppsRoot();
  if (cached && looksLikeInvictusAppsRoot(cached)) return path.resolve(cached);

  const home = os.homedir();
  for (const candidate of [
    path.join(home, "Projects", "InvictusLink"),
    path.join(home, "Desktop", "InvictusApps"),
  ]) {
    if (looksLikeInvictusAppsRoot(candidate)) return candidate;
  }

  return null;
}

function writeCachedBridgeDir(dir: string): void {
  try {
    const file = bridgeConfigPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, dir, "utf8");
  } catch {
    // non-fatal
  }
}

function collectBridgeCandidates(): string[] {
  const candidates: string[] = [];
  const add = (value: string) => {
    if (!value) return;
    candidates.push(path.resolve(value));
  };

  if (process.env.INVICTUS_BRIDGE_DIR?.trim()) {
    add(process.env.INVICTUS_BRIDGE_DIR.trim());
  }

  const execDir = path.dirname(process.execPath);
  add(path.join(execDir, "bridge"));
  add(path.join(execDir, "../bridge"));
  add(path.join(execDir, "../../bridge"));
  add(path.join(execDir, "../../../bridge"));

  add(path.join(process.cwd(), "bridge"));
  add(path.join(process.cwd(), "../bridge"));
  add(path.join(process.cwd(), "../../bridge"));

  let walk = execDir;
  for (let i = 0; i < 10; i++) {
    add(path.join(walk, "bridge"));
    const parent = path.dirname(walk);
    if (parent === walk) break;
    walk = parent;
  }

  return [...new Set(candidates)];
}

export function resolveBridgeDir(): string | null {
  const installed = ensureInstalledBridge();
  if (installed) {
    writeCachedBridgeDir(installed);
    return installed;
  }

  for (const dir of collectBridgeCandidates()) {
    if (isBridgePackage(dir)) {
      writeCachedBridgeDir(dir);
      return dir;
    }
  }
  return null;
}

function bridgeEntry(bridgeDir: string): string {
  return path.join(bridgeDir, "dist", "index.js");
}

export function isBridgeBuilt(bridgeDir: string | null): boolean {
  return Boolean(bridgeDir && fs.existsSync(bridgeEntry(bridgeDir)));
}

export function isTailscaleIpv4(address: string): boolean {
  const parts = address.split(".");
  if (parts.length !== 4) return false;
  const a = Number(parts[0]);
  const b = Number(parts[1]);
  const c = Number(parts[2]);
  const d = Number(parts[3]);
  return (
    Number.isInteger(a) &&
    Number.isInteger(b) &&
    Number.isInteger(c) &&
    Number.isInteger(d) &&
    a === 100 &&
    b >= 64 &&
    b <= 127 &&
    c >= 0 &&
    c <= 255 &&
    d >= 0 &&
    d <= 255
  );
}

const VIRTUAL_ADAPTER_RE =
  /(hyper-v|vethernet|wsl|docker|virtualbox|vmware|loopback|teredo|isatap|bluetooth)/i;

export interface LocalAdapterSummary {
  tailscaleIp: string | null;
  wireguardIp: string | null;
  lanIp: string | null;
}

export function scanLocalNetworkAdapters(): LocalAdapterSummary {
  const nets = os.networkInterfaces();
  let tailscaleIp: string | null = null;
  let wireguardIp: string | null = null;
  let primaryLanIp: string | null = null;
  let fallbackLanIp: string | null = null;

  for (const [ifaceName, entries] of Object.entries(nets)) {
    if (!entries) continue;
    const isWireguardName = /(wireguard|\bwg\d)/i.test(ifaceName);
    const isVirtual = VIRTUAL_ADAPTER_RE.test(ifaceName);

    for (const info of entries) {
      if (info.family !== "IPv4" || info.internal) continue;
      const addr = info.address;
      if (addr.startsWith("169.254.")) continue;

      if (!tailscaleIp && isTailscaleIpv4(addr)) {
        tailscaleIp = addr;
        continue;
      }
      if (!wireguardIp && (addr.startsWith("10.66.66.") || isWireguardName)) {
        wireguardIp = addr;
        continue;
      }
      if (!isVirtual && !primaryLanIp) {
        primaryLanIp = addr;
      } else if (!fallbackLanIp) {
        fallbackLanIp = addr;
      }
    }
  }

  return {
    tailscaleIp,
    wireguardIp,
    lanIp: primaryLanIp ?? fallbackLanIp,
  };
}

export function detectPhoneUrl(port: number): string | null {
  const { tailscaleIp, wireguardIp, lanIp } = scanLocalNetworkAdapters();
  const preferred = tailscaleIp ?? wireguardIp ?? lanIp;
  return preferred ? `http://${preferred}:${port}` : null;
}

async function fetchHealth(port: number): Promise<BridgeHealth | null> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return null;
    return (await response.json()) as BridgeHealth;
  } catch {
    return null;
  }
}

function windowsSystemExe(relPath: string): string {
  const root = process.env.SystemRoot || "C:\\Windows";
  return path.join(root, "System32", relPath);
}

async function portListenerPid(port: number): Promise<number | null> {
  if (process.platform !== "win32") return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  try {
    const psExe = windowsSystemExe(path.join("WindowsPowerShell", "v1.0", "powershell.exe"));
    const { stdout } = await execFileAsync(
      psExe,
      [
        "-NoProfile",
        "-WindowStyle",
        "Hidden",
        "-Command",
        `(Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess`,
      ],
      { windowsHide: true },
    );
    const pid = Number.parseInt(stdout.trim(), 10);
    return Number.isFinite(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

export async function killBridgeOnPort(port: number): Promise<void> {
  const pid = await portListenerPid(port);
  if (!pid) return;
  if (process.platform === "win32") {
    await execFileAsync(windowsSystemExe("taskkill.exe"), ["/PID", String(pid), "/F"], {
      windowsHide: true,
    });
  } else {
    process.kill(pid, "SIGTERM");
  }
  await sleep(800);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function readMobileLinkVersion(bridgeDir: string | null): string | null {
  if (bridgeDir) {
    const manifest = path.join(bridgeDir, "public", "download", "latest.json");
    if (fs.existsSync(manifest)) {
      try {
        const json = JSON.parse(fs.readFileSync(manifest, "utf8")) as {
          versionName?: string;
        };
        const fromFile = json.versionName?.trim();
        if (fromFile) return fromFile;
      } catch {
        // fall through to HTTP
      }
    }
  }
  return null;
}

async function fetchMobileLinkVersionFromBridge(port: number): Promise<string | null> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/download/latest.json`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as { versionName?: string };
    return json.versionName?.trim() || null;
  } catch {
    return null;
  }
}

async function resolveMobileLinkVersion(
  bridgeDir: string | null,
  port: number,
): Promise<string | null> {
  return (
    readMobileLinkVersion(bridgeDir) ??
    (await fetchMobileLinkVersionFromBridge(port))
  );
}

function withMobileVersion(
  status: Omit<BridgeStatus, "mobileLinkVersion">,
  bridgeDir: string | null,
  mobileLinkVersion: string | null,
): BridgeStatus {
  return {
    ...status,
    mobileLinkVersion,
  };
}

export async function getBridgeStatus(port = DEFAULT_PORT): Promise<BridgeStatus> {
  const bridgeDir = resolveBridgeDir();
  const bridgeBuilt = isBridgeBuilt(bridgeDir);
  const localUrl = `http://127.0.0.1:${port}`;
  const phoneUrl = detectPhoneUrl(port);
  const health = await fetchHealth(port);
  const mobileLinkVersion = await resolveMobileLinkVersion(bridgeDir, port);

  if (health?.ok) {
    return withMobileVersion(
      {
        state: "running",
        port,
        bridgeDir,
        bridgeBuilt,
        health,
        phoneUrl,
        localUrl,
        message: "Your phone can connect through the bridge.",
      },
      bridgeDir,
      mobileLinkVersion,
    );
  }

  const pid = await portListenerPid(port);
  if (pid) {
    return withMobileVersion(
      {
        state: "unhealthy",
        port,
        bridgeDir,
        bridgeBuilt,
        health: null,
        phoneUrl,
        localUrl,
        message: "Something is using the bridge port, but it is not responding.",
      },
      bridgeDir,
      mobileLinkVersion,
    );
  }

  if (!bridgeDir) {
    return withMobileVersion(
      {
        state: "stopped",
        port,
        bridgeDir: null,
        bridgeBuilt: false,
        health: null,
        phoneUrl,
        localUrl,
        message: "Could not install the bridge on this PC. Reinstall Invictus Link.",
      },
      bridgeDir,
      mobileLinkVersion,
    );
  }

  if (!bridgeBuilt) {
    return withMobileVersion(
      {
        state: "stopped",
        port,
        bridgeDir,
        bridgeBuilt: false,
        health: null,
        phoneUrl,
        localUrl,
        message: "The bridge needs to be built once before it can start.",
      },
      bridgeDir,
      mobileLinkVersion,
    );
  }

  return withMobileVersion(
    {
      state: "stopped",
      port,
      bridgeDir,
      bridgeBuilt: true,
      health: null,
      phoneUrl,
      localUrl,
      message: "Start the bridge to use Invictus Link on your phone.",
    },
    bridgeDir,
    mobileLinkVersion,
  );
}

async function resolveNodeExecutable(): Promise<{ cmd: string; extraEnv: Record<string, string> }> {
  if (process.platform === "win32") {
    const fixedCandidates = [
      process.env.ProgramFiles ? path.join(process.env.ProgramFiles, "nodejs", "node.exe") : "",
      process.env["ProgramFiles(x86)"]
        ? path.join(process.env["ProgramFiles(x86)"], "nodejs", "node.exe")
        : "",
      process.env.LOCALAPPDATA
        ? path.join(process.env.LOCALAPPDATA, "Programs", "nodejs", "node.exe")
        : "",
    ].filter(Boolean);
    for (const candidate of fixedCandidates) {
      if (fs.existsSync(candidate)) {
        return { cmd: candidate, extraEnv: {} };
      }
    }
    try {
      const { stdout } = await execFileAsync(windowsSystemExe("where.exe"), ["node.exe"], {
        windowsHide: true,
      });
      const first = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line && path.isAbsolute(line) && fs.existsSync(line));
      if (first) return { cmd: first, extraEnv: {} };
    } catch {
      // fall through to Electron's embedded Node runtime
    }
    return { cmd: process.execPath, extraEnv: { ELECTRON_RUN_AS_NODE: "1" } };
  }
  return { cmd: "node", extraEnv: {} };
}

export async function startBridge(port = DEFAULT_PORT): Promise<BridgeStatus> {
  const bridgeDir = resolveBridgeDir();
  if (!bridgeDir) {
    throw new Error("Bridge folder not found.");
  }
  if (!isBridgeBuilt(bridgeDir)) {
    throw new Error("Bridge is not built yet. Run npm run build in the bridge folder.");
  }

  const existing = await fetchHealth(port);
  if (existing?.ok) {
    return getBridgeStatus(port);
  }

  const listener = await portListenerPid(port);
  if (listener) {
    await killBridgeOnPort(port);
  }

  const entry = bridgeEntry(bridgeDir);
  const logDir = path.join(bridgeDir, "logs");
  fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, "bridge-desktop-launch.log");
  const logFd = fs.openSync(logFile, "a");

  const appsRoot = resolveInvictusAppsRoot(bridgeDir);
  if (appsRoot) cacheAppsRoot(appsRoot);

  const { cmd: nodeCmd, extraEnv } = await resolveNodeExecutable();
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn(nodeCmd, [entry], {
      cwd: bridgeDir,
      detached: true,
      stdio: ["ignore", logFd, logFd],
      windowsHide: true,
      env: {
        ...process.env,
        ...extraEnv,
        PORT: String(port),
        ...(appsRoot ? { INVICTUS_APPS_ROOT: appsRoot } : {}),
      },
    });
  } finally {
    fs.closeSync(logFd);
  }

  let spawnError: Error | null = null;
  child.on("error", (err) => {
    spawnError = new Error(`Could not start Node.js: ${err.message}`);
  });

  child.unref();

  for (let i = 0; i < 24; i++) {
    if (spawnError) throw spawnError;
    await sleep(500);
    if (spawnError) throw spawnError;
    const health = await fetchHealth(port);
    if (health?.ok) {
      return getBridgeStatus(port);
    }
  }

  throw new Error("Bridge started, but did not become ready in time.");
}

export interface SanitizedLogEntry {
  timestamp: string;
  event: string;
  summary: string;
  category: "auth" | "tasks" | "errors" | "system";
}

/**
 * Main-process-only helper that reads BRIDGE_TOKEN from the installed bridge .env.
 * NEVER send this value across IPC to the renderer.
 */
export function readBridgeTokenForMainProcess(): string | null {
  const bridgeDir = resolveBridgeDir();
  if (!bridgeDir) return null;
  const envPath = path.join(bridgeDir, ".env");
  try {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      if (trimmed.startsWith("BRIDGE_TOKEN=")) {
        const val = trimmed
          .slice("BRIDGE_TOKEN=".length)
          .trim()
          .replace(/^['"]|['"]$/g, "");
        return val || null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

const SENSITIVE_KEY_RE =
  /(token|secret|apikey|api_key|password|authorization|cookie|credential|passphrase|private.?key|bearer|auth)/i;
const SENSITIVE_VALUE_RE =
  /\b(Bearer\s+\S+|sk-[A-Za-z0-9_-]{8,}|xai-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{12,}|sess_[a-f0-9]{12,})\b/gi;

function redactSensitiveText(input: string): string {
  return input.replace(SENSITIVE_VALUE_RE, "[REDACTED]");
}

function classifyLogCategory(eventName: string, obj: Record<string, unknown>): SanitizedLogEntry["category"] {
  const lower = eventName.toLowerCase();
  if (lower.includes("error") || lower.includes("fail") || lower.includes("crash") || obj.ok === false) {
    return "errors";
  }
  if (lower.includes("auth") || lower.includes("login") || lower.includes("logout") || lower.includes("session") || lower.includes("lockout")) {
    return "auth";
  }
  if (lower.includes("task") || lower.includes("approval") || lower.includes("draft") || lower.includes("prompt") || lower.includes("run")) {
    return "tasks";
  }
  return "system";
}

function summarizeLogObject(obj: Record<string, unknown>, eventName: string): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k === "ts" || k === "timestamp" || k === "time" || k === "event" || k === "type") continue;
    if (SENSITIVE_KEY_RE.test(k)) continue;
    if (v === null || v === undefined) continue;
    let rendered: string;
    if (typeof v === "string") {
      const safe = redactSensitiveText(v);
      rendered = safe.length > 90 ? `${safe.slice(0, 90)}…` : safe;
    } else if (typeof v === "number" || typeof v === "boolean") {
      rendered = String(v);
    } else {
      continue;
    }
    parts.push(`${k}=${rendered}`);
    if (parts.length >= 4) break;
  }
  return parts.length > 0 ? parts.join(" · ") : eventName;
}

/**
 * Tails only update-log.jsonl from the bridge directory and defensively strips sensitive keys.
 * Never reads .env or config/providers.json.
 */
export function readSanitizedBridgeLogs(limit = 80): SanitizedLogEntry[] {
  const bridgeDir = resolveBridgeDir();
  if (!bridgeDir) return [];
  const logFile = path.join(bridgeDir, "update-log.jsonl");
  try {
    if (!fs.existsSync(logFile)) return [];
    const stat = fs.statSync(logFile);
    const maxBytes = 64 * 1024;
    const start = Math.max(0, stat.size - maxBytes);
    const fd = fs.openSync(logFile, "r");
    let text = "";
    try {
      const buf = Buffer.alloc(stat.size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      text = buf.toString("utf8");
    } finally {
      fs.closeSync(fd);
    }
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(-Math.min(Math.max(limit, 1), 150));

    const entries: SanitizedLogEntry[] = [];
    for (const line of lines) {
      try {
        const parsed = JSON.parse(line) as Record<string, unknown>;
        const rawTs = parsed.ts ?? parsed.timestamp ?? parsed.time;
        const timestamp =
          typeof rawTs === "string"
            ? rawTs
            : typeof rawTs === "number"
              ? new Date(rawTs).toISOString()
              : "";
        const event = String(parsed.event ?? parsed.type ?? "bridge.event");
        entries.push({
          timestamp,
          event,
          summary: summarizeLogObject(parsed, event),
          category: classifyLogCategory(event, parsed),
        });
      } catch {
        // skip partial/non-JSON lines
      }
    }
    return entries.reverse();
  } catch {
    return [];
  }
}

export async function restartBridge(port = DEFAULT_PORT): Promise<BridgeStatus> {
  await killBridgeOnPort(port);
  return startBridge(port);
}

/** Kill whatever is listening on the bridge port; do not start it again. */
export async function stopBridge(port = DEFAULT_PORT): Promise<BridgeStatus> {
  await killBridgeOnPort(port);
  return getBridgeStatus(port);
}

export async function startOrRestartBridge(port = DEFAULT_PORT): Promise<BridgeStatus> {
  const status = await getBridgeStatus(port);
  if (status.state === "running") {
    return restartBridge(port);
  }
  return startBridge(port);
}
