import { app, clipboard, dialog, shell, type BrowserWindow } from "electron";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import qrcode from "qrcode";
import {
  configEntriesHavePlaceholderPaths,
  ensureBridgeTokenInEnv,
  envValueLooksPlaceholder,
  parseEnvLines,
  pathLooksPlaceholder,
  serializeEnvLines,
  writeFileAtomicSecure,
} from "./bridgeInstall.js";
import {
  DEFAULT_PORT,
  getBridgeStatus,
  isTailscaleIpv4,
  readBridgeTokenForMainProcess,
  resolveBridgeDir,
  restartBridge,
  scanLocalNetworkAdapters,
  startBridge,
} from "./bridgeManager.js";

const execFileAsync = promisify(execFile);

export const ALLOWED_ONBOARDING_URLS = new Set<string>([
  "https://tailscale.com/download/windows",
  "https://cursor.com/dashboard",
  "https://github.com/InvictusSn/InvictusLink/releases/latest",
]);

const APK_RELEASES_URL = "https://github.com/InvictusSn/InvictusLink/releases/latest";
const TAILSCALE_PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.tailscale.ipn";

export interface NetworkStatus {
  tailscaleInstalled: boolean;
  tailscaleRunning: boolean;
  tailscaleIp: string | null;
  tailscaleDnsName: string | null;
  wireguardIp: string | null;
  lanIp: string | null;
  recommendedUrl: string | null;
  networkKind: "tailscale" | "wireguard" | "lan" | "none";
}

export interface DetectedLocalAi {
  type: "ollama" | "lmstudio";
  baseUrl: string;
  label: string;
  model: string;
}

export interface WorkspaceFolderItem {
  id: string;
  name: string;
  cwd: string;
}

export interface SetupState {
  needsWizard: boolean;
  setupCompleted: boolean;
  hasBridgeToken: boolean;
  hasCursorKey: boolean;
  cursorKeyMask: string | null;
  envCursorKeyAvailable: boolean;
  cursorAppDetected: boolean;
  localAiDetected: DetectedLocalAi[];
  workspaceFolders: WorkspaceFolderItem[];
  network: NetworkStatus;
  autoStartEnabled: boolean;
  port: number;
}

export interface PairingQrPayload {
  qrDataUrl: string;
  displayUrl: string;
  expiresAt: number;
  ttlSec: number;
}

export interface ApkDownloadQrs {
  apkQrDataUrl: string;
  apkUrl: string;
  tailscaleQrDataUrl: string;
  tailscaleUrl: string;
}

export interface InstallTailscaleResult {
  method: "winget" | "browser";
  started: boolean;
  message: string;
}

export interface FirewallResult {
  ok: boolean;
  message: string;
}

interface StoredSetupPreferences {
  setupCompleted?: boolean;
  autoStartEnabled?: boolean;
}

function setupPrefsPath(): string {
  const base =
    process.env.APPDATA ||
    (process.platform === "darwin"
      ? path.join(os.homedir(), "Library", "Application Support")
      : path.join(os.homedir(), ".config"));
  return path.join(base, "Invictus Link", "preferences.json");
}

function readSetupPrefs(): StoredSetupPreferences {
  try {
    const raw = fs.readFileSync(setupPrefsPath(), "utf8");
    const parsed = JSON.parse(raw) as StoredSetupPreferences;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSetupPrefs(patch: StoredSetupPreferences): StoredSetupPreferences {
  const merged: StoredSetupPreferences = { ...readSetupPrefs(), ...patch };
  try {
    const file = setupPrefsPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(merged, null, 2), "utf8");
  } catch {
    // non-fatal
  }
  return merged;
}

function windowsSystemExe(relPath: string): string {
  const root = process.env.SystemRoot || "C:\\Windows";
  return path.join(root, "System32", relPath);
}

async function resolveExecutable(candidates: string[], whereName: string): Promise<string | null> {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  if (process.platform === "win32") {
    try {
      const { stdout } = await execFileAsync(windowsSystemExe("where.exe"), [whereName], {
        windowsHide: true,
        timeout: 1500,
      });
      const first = stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l && path.isAbsolute(l) && fs.existsSync(l));
      if (first) return first;
    } catch {
      // not found on PATH
    }
  }
  return null;
}

async function detectTailscaleCliStatus(): Promise<{
  installed: boolean;
  running: boolean;
  ip: string | null;
  dnsName: string | null;
}> {
  if (process.platform !== "win32") {
    return { installed: false, running: false, ip: null, dnsName: null };
  }
  const pf = process.env.ProgramFiles || "C:\\Program Files";
  const pfx86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
  const exe = await resolveExecutable(
    [
      path.join(pf, "Tailscale", "tailscale.exe"),
      path.join(pfx86, "Tailscale", "tailscale.exe"),
    ],
    "tailscale.exe",
  );
  if (!exe) {
    return { installed: false, running: false, ip: null, dnsName: null };
  }
  try {
    const { stdout } = await execFileAsync(exe, ["status", "--json"], {
      windowsHide: true,
      timeout: 2000,
    });
    const parsed = JSON.parse(stdout) as {
      BackendState?: string;
      TailscaleIPs?: unknown[];
      Self?: { DNSName?: string; TailscaleIPs?: unknown[] };
    };
    const running = parsed.BackendState === "Running";
    const ipCandidates = [
      ...(Array.isArray(parsed.TailscaleIPs) ? parsed.TailscaleIPs : []),
      ...(Array.isArray(parsed.Self?.TailscaleIPs) ? parsed.Self.TailscaleIPs : []),
    ].filter((v): v is string => typeof v === "string");
    const ip = ipCandidates.find((addr) => isTailscaleIpv4(addr)) ?? null;
    const rawDns = typeof parsed.Self?.DNSName === "string" ? parsed.Self.DNSName.trim() : "";
    const dnsName = rawDns ? rawDns.replace(/\.+$/, "") : null;
    return { installed: true, running, ip, dnsName };
  } catch {
    return { installed: true, running: false, ip: null, dnsName: null };
  }
}

export async function getNetworkStatus(port = DEFAULT_PORT): Promise<NetworkStatus> {
  const [tsCli, adapters] = await Promise.all([
    detectTailscaleCliStatus(),
    Promise.resolve(scanLocalNetworkAdapters()),
  ]);

  const tailscaleIp = tsCli.ip ?? adapters.tailscaleIp;
  const tailscaleInstalled = tsCli.installed || Boolean(adapters.tailscaleIp);
  const tailscaleRunning = tsCli.running || Boolean(adapters.tailscaleIp);
  const wireguardIp = adapters.wireguardIp;
  const lanIp = adapters.lanIp;

  let recommendedUrl: string | null = null;
  let networkKind: NetworkStatus["networkKind"] = "none";
  if (tailscaleIp) {
    recommendedUrl = `http://${tailscaleIp}:${port}`;
    networkKind = "tailscale";
  } else if (wireguardIp) {
    recommendedUrl = `http://${wireguardIp}:${port}`;
    networkKind = "wireguard";
  } else if (lanIp) {
    recommendedUrl = `http://${lanIp}:${port}`;
    networkKind = "lan";
  }

  return {
    tailscaleInstalled,
    tailscaleRunning,
    tailscaleIp,
    tailscaleDnsName: tsCli.dnsName,
    wireguardIp,
    lanIp,
    recommendedUrl,
    networkKind,
  };
}

function readInstalledEnvMap(bridgeDir: string): Map<string, string> {
  const envPath = path.join(bridgeDir, ".env");
  try {
    return parseEnvLines(fs.readFileSync(envPath, "utf8"));
  } catch {
    return new Map();
  }
}

function maskSecretTail(raw: string): string {
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  if (trimmed.length <= 4) return "••••";
  return `••••${trimmed.slice(-4)}`;
}

function isCursorAppInstalled(): boolean {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  const programFiles = process.env.ProgramFiles || "C:\\Program Files";
  const candidates = [
    path.join(localAppData, "Programs", "cursor", "Cursor.exe"),
    path.join(programFiles, "cursor", "Cursor.exe"),
    path.join(programFiles, "Cursor", "Cursor.exe"),
  ];
  return candidates.some((p) => fs.existsSync(p));
}

function readWorkspaceFolders(bridgeDir: string): {
  folders: WorkspaceFolderItem[];
  hasPlaceholder: boolean;
} {
  const projectsPath = path.join(bridgeDir, "config", "projects.json");
  try {
    if (!fs.existsSync(projectsPath)) return { folders: [], hasPlaceholder: true };
    const parsed = JSON.parse(fs.readFileSync(projectsPath, "utf8")) as unknown;
    const rawList = Array.isArray(parsed)
      ? parsed
      : ((parsed as { projects?: unknown[] })?.projects ?? []);
    const hasPlaceholder = configEntriesHavePlaceholderPaths(parsed) || rawList.length === 0;
    const folders: WorkspaceFolderItem[] = [];
    for (const item of rawList) {
      if (!item || typeof item !== "object") continue;
      const rec = item as { id?: unknown; name?: unknown; cwd?: unknown };
      if (typeof rec.cwd !== "string" || pathLooksPlaceholder(rec.cwd)) continue;
      const id = typeof rec.id === "string" && rec.id.trim() ? rec.id.trim() : path.basename(rec.cwd);
      const name = typeof rec.name === "string" && rec.name.trim() ? rec.name.trim() : id;
      folders.push({ id, name, cwd: rec.cwd });
    }
    return { folders, hasPlaceholder: hasPlaceholder || folders.length === 0 };
  } catch {
    return { folders: [], hasPlaceholder: true };
  }
}

function hasConfiguredCustomProvider(bridgeDir: string): boolean {
  const providersPath = path.join(bridgeDir, "config", "providers.json");
  try {
    if (!fs.existsSync(providersPath)) return false;
    const parsed = JSON.parse(fs.readFileSync(providersPath, "utf8")) as {
      providers?: unknown[];
    };
    return Array.isArray(parsed.providers) && parsed.providers.length > 0;
  } catch {
    return false;
  }
}

export async function detectLocalAi(): Promise<DetectedLocalAi[]> {
  const detected: DetectedLocalAi[] = [];

  await Promise.all([
    (async () => {
      try {
        const res = await fetch("http://127.0.0.1:11434/api/tags", {
          signal: AbortSignal.timeout(900),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { models?: Array<{ name?: string }> };
        const firstModel =
          Array.isArray(json.models) && typeof json.models[0]?.name === "string"
            ? json.models[0].name
            : "llama3.2";
        detected.push({
          type: "ollama",
          baseUrl: "http://127.0.0.1:11434/v1",
          label: "Ollama (Local)",
          model: firstModel,
        });
      } catch {
        // Ollama not running
      }
    })(),
    (async () => {
      try {
        const res = await fetch("http://127.0.0.1:1234/v1/models", {
          signal: AbortSignal.timeout(900),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { data?: Array<{ id?: string }> };
        const firstModel =
          Array.isArray(json.data) && typeof json.data[0]?.id === "string"
            ? json.data[0].id
            : "local-model";
        detected.push({
          type: "lmstudio",
          baseUrl: "http://127.0.0.1:1234/v1",
          label: "LM Studio (Local)",
          model: firstModel,
        });
      } catch {
        // LM Studio not running
      }
    })(),
  ]);

  return detected;
}

export async function getSetupState(port = DEFAULT_PORT): Promise<SetupState> {
  const bridgeDir = resolveBridgeDir();
  if (bridgeDir) {
    ensureBridgeTokenInEnv(bridgeDir);
  }
  const envMap = bridgeDir ? readInstalledEnvMap(bridgeDir) : new Map<string, string>();
  const rawToken = (envMap.get("BRIDGE_TOKEN") ?? "").replace(/^["']|["']$/g, "");
  const hasBridgeToken = Boolean(rawToken && !envValueLooksPlaceholder(rawToken));

  const rawCursorKey = (envMap.get("CURSOR_API_KEY") ?? "").replace(/^["']|["']$/g, "");
  const hasCursorKey = Boolean(rawCursorKey && !envValueLooksPlaceholder(rawCursorKey));
  const cursorKeyMask = hasCursorKey ? maskSecretTail(rawCursorKey) : null;

  const processCursorKey = (process.env.CURSOR_API_KEY ?? "").trim();
  const envCursorKeyAvailable =
    !hasCursorKey && Boolean(processCursorKey && !envValueLooksPlaceholder(processCursorKey));

  const { folders: workspaceFolders, hasPlaceholder: hasPlaceholderWorkspace } = bridgeDir
    ? readWorkspaceFolders(bridgeDir)
    : { folders: [], hasPlaceholder: true };

  const hasProvider = hasCursorKey || (bridgeDir ? hasConfiguredCustomProvider(bridgeDir) : false);
  const prefs = readSetupPrefs();
  const setupCompleted = Boolean(prefs.setupCompleted);
  const needsWizard = !setupCompleted && (hasPlaceholderWorkspace || !hasProvider);

  const [network, localAiDetected] = await Promise.all([
    getNetworkStatus(port),
    detectLocalAi(),
  ]);

  let autoStartEnabled = Boolean(prefs.autoStartEnabled);
  if (app.isPackaged) {
    try {
      autoStartEnabled = Boolean(app.getLoginItemSettings().openAtLogin);
    } catch {
      // fall back to stored pref
    }
  }

  return {
    needsWizard,
    setupCompleted,
    hasBridgeToken,
    hasCursorKey,
    cursorKeyMask,
    envCursorKeyAvailable,
    cursorAppDetected: isCursorAppInstalled(),
    localAiDetected,
    workspaceFolders,
    network,
    autoStartEnabled,
    port,
  };
}

export async function installTailscale(): Promise<InstallTailscaleResult> {
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    const wingetExe = await resolveExecutable(
      [path.join(localAppData, "Microsoft", "WindowsApps", "winget.exe")],
      "winget.exe",
    );
    if (wingetExe) {
      try {
        await execFileAsync(
          wingetExe,
          [
            "install",
            "--id",
            "Tailscale.Tailscale",
            "-e",
            "--source",
            "winget",
            "--accept-source-agreements",
            "--accept-package-agreements",
          ],
          { windowsHide: false, timeout: 180_000 },
        );
        return {
          method: "winget",
          started: true,
          message: "Tailscale installed! Sign in from the Tailscale icon in your Windows taskbar.",
        };
      } catch {
        // Fall through to browser download if winget was canceled or unavailable
      }
    }
  }

  await shell.openExternal("https://tailscale.com/download/windows");
  return {
    method: "browser",
    started: true,
    message: "Opened Tailscale download page in your browser.",
  };
}

function isDisallowedWorkspacePath(dirPath: string): boolean {
  const resolved = path.resolve(dirPath);
  const normalized = resolved.replace(/[\\/]+$/, "").toLowerCase();
  if (!normalized) return true;

  // Reject filesystem roots like C: or /
  const parsedRoot = path.parse(resolved).root.replace(/[\\/]+$/, "").toLowerCase();
  if (normalized === parsedRoot) return true;

  if (process.platform === "win32") {
    const sysRoot = (process.env.SystemRoot || "C:\\Windows").replace(/[\\/]+$/, "").toLowerCase();
    const pf = (process.env.ProgramFiles || "C:\\Program Files").replace(/[\\/]+$/, "").toLowerCase();
    const pfx86 = (process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)")
      .replace(/[\\/]+$/, "")
      .toLowerCase();
    const progData = (process.env.ProgramData || "C:\\ProgramData").replace(/[\\/]+$/, "").toLowerCase();
    for (const blocked of [sysRoot, pf, pfx86, progData]) {
      if (normalized === blocked || normalized.startsWith(`${blocked}\\`)) {
        return true;
      }
    }
  }
  return false;
}

function slugifyFolderId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || "workspace";
}

export async function pickWorkspaceFolder(
  parentWindow: BrowserWindow | null,
): Promise<{ ok: boolean; canceled?: boolean; folder?: WorkspaceFolderItem; error?: string }> {
  const bridgeDir = resolveBridgeDir();
  if (!bridgeDir) {
    return { ok: false, error: "Bridge installation not found." };
  }

  const res = parentWindow
    ? await dialog.showOpenDialog(parentWindow, {
        title: "Choose your projects folder",
        properties: ["openDirectory"],
      })
    : await dialog.showOpenDialog({
        title: "Choose your projects folder",
        properties: ["openDirectory"],
      });

  if (res.canceled || res.filePaths.length === 0) {
    return { ok: false, canceled: true };
  }

  const chosen = path.resolve(res.filePaths[0]);
  if (isDisallowedWorkspacePath(chosen)) {
    return {
      ok: false,
      error: "Please pick a specific projects folder rather than a system root directory.",
    };
  }

  const projectsPath = path.join(bridgeDir, "config", "projects.json");
  const workspacePath = path.join(bridgeDir, "config", "workspace.json");
  const { folders: existing } = readWorkspaceFolders(bridgeDir);

  const folderName = path.basename(chosen) || "Projects";
  const baseId = slugifyFolderId(folderName);
  const existingMatch = existing.find(
    (f) => path.resolve(f.cwd).toLowerCase() === chosen.toLowerCase(),
  );
  let folder: WorkspaceFolderItem;
  let updatedList: WorkspaceFolderItem[];

  if (existingMatch) {
    folder = existingMatch;
    updatedList = existing;
  } else {
    let candidateId = baseId;
    let suffix = 2;
    while (existing.some((f) => f.id === candidateId)) {
      candidateId = `${baseId}-${suffix++}`;
    }
    folder = { id: candidateId, name: folderName, cwd: chosen };
    updatedList = [...existing, folder];
  }

  writeFileAtomicSecure(projectsPath, JSON.stringify(updatedList, null, 2) + "\n");
  writeFileAtomicSecure(workspacePath, JSON.stringify({ workspaceRoot: chosen }, null, 2) + "\n");

  const status = await getBridgeStatus(DEFAULT_PORT);
  if (status.state === "running") {
    await restartBridge(DEFAULT_PORT).catch(() => {});
  }

  return { ok: true, folder };
}

export async function saveCursorApiKey(
  rawKey: string,
): Promise<{ ok: boolean; maskedTail?: string; error?: string }> {
  if (typeof rawKey !== "string") {
    return { ok: false, error: "Invalid API key." };
  }
  const trimmed = rawKey.trim();
  if (!trimmed || trimmed.length > 256 || /[\r\n\0]/.test(trimmed)) {
    return { ok: false, error: "API key must be 1–256 characters with no line breaks." };
  }

  const bridgeDir = resolveBridgeDir();
  if (!bridgeDir) {
    return { ok: false, error: "Bridge installation not found." };
  }

  ensureBridgeTokenInEnv(bridgeDir);
  const envPath = path.join(bridgeDir, ".env");
  const original = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const values = parseEnvLines(original);
  values.set("CURSOR_API_KEY", trimmed);
  writeFileAtomicSecure(envPath, serializeEnvLines(original, values));

  const status = await getBridgeStatus(DEFAULT_PORT);
  if (status.state === "running") {
    await restartBridge(DEFAULT_PORT).catch(() => {});
  }

  return { ok: true, maskedTail: maskSecretTail(trimmed) };
}

export async function importEnvCursorApiKey(): Promise<{
  ok: boolean;
  maskedTail?: string;
  error?: string;
}> {
  const fromEnv = (process.env.CURSOR_API_KEY ?? "").trim();
  if (!fromEnv || envValueLooksPlaceholder(fromEnv)) {
    return { ok: false, error: "No CURSOR_API_KEY found in Windows environment." };
  }
  return saveCursorApiKey(fromEnv);
}

export async function activateLocalAi(
  type: "ollama" | "lmstudio",
): Promise<{ ok: boolean; label?: string; error?: string }> {
  if (type !== "ollama" && type !== "lmstudio") {
    return { ok: false, error: "Unsupported local AI type." };
  }
  const detected = await detectLocalAi();
  const target = detected.find((d) => d.type === type);
  if (!target) {
    return {
      ok: false,
      error:
        type === "ollama"
          ? "Ollama was not detected on http://127.0.0.1:11434."
          : "LM Studio was not detected on http://127.0.0.1:1234.",
    };
  }

  const st = await getBridgeStatus(DEFAULT_PORT);
  if (st.state !== "running") {
    await startBridge(DEFAULT_PORT);
  }
  const token = readBridgeTokenForMainProcess();
  if (!token) {
    return { ok: false, error: "Bridge token unavailable." };
  }

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  // Check if already registered
  const listRes = await fetch(`http://127.0.0.1:${DEFAULT_PORT}/api/providers`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(4000),
  });
  let providerId: string | null = null;
  if (listRes.ok) {
    const listJson = (await listRes.json()) as {
      providers?: Array<{ id?: string; type?: string; baseUrl?: string }>;
    };
    const existing = (listJson.providers ?? []).find(
      (p) => p.type === target.type && p.baseUrl === target.baseUrl,
    );
    if (existing?.id) providerId = existing.id;
  }

  if (!providerId) {
    const createRes = await fetch(`http://127.0.0.1:${DEFAULT_PORT}/api/providers`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        type: target.type,
        label: target.label,
        baseUrl: target.baseUrl,
        model: target.model,
        apiKey: "",
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => "");
      return { ok: false, error: errText || `Could not register ${target.label}.` };
    }
    const created = (await createRes.json()) as { provider?: { id?: string } };
    providerId = created.provider?.id ?? null;
  }

  if (!providerId) {
    return { ok: false, error: "Provider registration did not return an ID." };
  }

  const actRes = await fetch(
    `http://127.0.0.1:${DEFAULT_PORT}/api/providers/${encodeURIComponent(providerId)}/activate`,
    {
      method: "POST",
      headers: authHeaders,
      body: "{}",
      signal: AbortSignal.timeout(4000),
    },
  );
  if (!actRes.ok) {
    return { ok: false, error: `Could not activate ${target.label}.` };
  }

  return { ok: true, label: target.label };
}

export async function configureWindowsFirewall(port = DEFAULT_PORT): Promise<FirewallResult> {
  if (process.platform !== "win32") {
    return { ok: false, message: "Windows Firewall configuration is only available on Windows." };
  }
  const safePort = Number.isInteger(port) && port >= 1 && port <= 65535 ? port : DEFAULT_PORT;
  const psExe = windowsSystemExe(path.join("WindowsPowerShell", "v1.0", "powershell.exe"));

  // Strictly literal Private-profile rule (NEVER Public); safePort is validated integer.
  const elevatedScript =
    `$ruleName = 'Invictus Link Bridge (Private/Tailscale)'; ` +
    `$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue; ` +
    `if ($existing) { Remove-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue }; ` +
    `New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort ${safePort} -Profile Private | Out-Null`;

  const encoded = Buffer.from(elevatedScript, "utf16le").toString("base64");
  try {
    await execFileAsync(
      psExe,
      [
        "-NoProfile",
        "-WindowStyle",
        "Hidden",
        "-Command",
        `Start-Process -FilePath '${psExe}' -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'`,
      ],
      { windowsHide: true, timeout: 60_000 },
    );
    return {
      ok: true,
      message: `Inbound TCP port ${safePort} allowed on Private/Tailscale networks.`,
    };
  } catch {
    return {
      ok: false,
      message: "Firewall update was canceled or requires administrator approval.",
    };
  }
}

function normalizeValidatedOrigin(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.search || parsed.hash) return null;
    if (!parsed.hostname) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export async function createOneTimePairingQr(overrideOrigin?: string): Promise<PairingQrPayload> {
  const status = await getBridgeStatus(DEFAULT_PORT);
  if (status.state !== "running") {
    await startBridge(DEFAULT_PORT);
  }

  const token = readBridgeTokenForMainProcess();
  if (!token) {
    throw new Error("Bridge token not found in local bridge .env");
  }

  let origin: string | null = null;
  if (typeof overrideOrigin === "string" && overrideOrigin.trim()) {
    origin = normalizeValidatedOrigin(overrideOrigin);
    if (!origin) {
      throw new Error("Invalid bridge URL override. Use http://<ip>:3003");
    }
  } else {
    const netStatus = await getNetworkStatus(DEFAULT_PORT);
    origin = netStatus.recommendedUrl ?? `http://127.0.0.1:${DEFAULT_PORT}`;
  }

  const ticketRes = await fetch(`http://127.0.0.1:${DEFAULT_PORT}/auth/pairing-ticket`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(4000),
  });
  if (!ticketRes.ok) {
    const errText = await ticketRes.text().catch(() => "");
    throw new Error(errText || `Could not issue pairing ticket (${ticketRes.status})`);
  }
  const issued = (await ticketRes.json()) as {
    ticket: string;
    expiresAt: number;
    ttlSec: number;
  };
  if (!issued.ticket) {
    throw new Error("Bridge returned an empty pairing ticket.");
  }

  const payload = `invictuslink://pair?url=${encodeURIComponent(origin)}&ticket=${encodeURIComponent(issued.ticket)}`;
  const svg = await qrcode.toString(payload, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 240,
  });

  return {
    qrDataUrl: `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`,
    displayUrl: origin,
    expiresAt: issued.expiresAt,
    ttlSec: issued.ttlSec ?? 120,
  };
}

export async function getApkDownloadQr(): Promise<ApkDownloadQrs> {
  const [apkSvg, tsSvg] = await Promise.all([
    qrcode.toString(APK_RELEASES_URL, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      width: 180,
    }),
    qrcode.toString(TAILSCALE_PLAY_STORE_URL, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      width: 180,
    }),
  ]);
  return {
    apkQrDataUrl: `data:image/svg+xml;base64,${Buffer.from(apkSvg, "utf8").toString("base64")}`,
    apkUrl: APK_RELEASES_URL,
    tailscaleQrDataUrl: `data:image/svg+xml;base64,${Buffer.from(tsSvg, "utf8").toString("base64")}`,
    tailscaleUrl: TAILSCALE_PLAY_STORE_URL,
  };
}

export async function getPairedSessionCount(): Promise<{ count: number }> {
  const token = readBridgeTokenForMainProcess();
  if (!token) return { count: 0 };
  try {
    const res = await fetch(`http://127.0.0.1:${DEFAULT_PORT}/admin/sessions/count`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return { count: 0 };
    const json = (await res.json()) as { count?: number };
    return { count: typeof json.count === "number" ? json.count : 0 };
  } catch {
    return { count: 0 };
  }
}

export function setAutoStart(enabled: boolean): boolean {
  const next = Boolean(enabled);
  if (app.isPackaged) {
    try {
      app.setLoginItemSettings({ openAtLogin: next });
    } catch {
      // non-fatal
    }
  }
  writeSetupPrefs({ autoStartEnabled: next });
  return next;
}

let clearTokenClipboardTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Copies BRIDGE_TOKEN directly to clipboard inside Electron main process.
 * The raw token NEVER crosses IPC to the renderer, and auto-clears after 30s.
 */
export function copyManualToken(): { ok: boolean; clearsInSec: number } {
  const token = readBridgeTokenForMainProcess();
  if (!token) return { ok: false, clearsInSec: 0 };
  clipboard.writeText(token);
  if (clearTokenClipboardTimer) {
    clearTimeout(clearTokenClipboardTimer);
  }
  clearTokenClipboardTimer = setTimeout(() => {
    try {
      if (clipboard.readText() === token) {
        clipboard.clear();
      }
    } catch {
      // ignore
    }
  }, 30_000);
  return { ok: true, clearsInSec: 30 };
}

export function markSetupComplete(): boolean {
  writeSetupPrefs({ setupCompleted: true });
  return true;
}
