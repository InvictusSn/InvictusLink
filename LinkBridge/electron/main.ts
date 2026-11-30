import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  session,
  shell,
  Tray,
  type IpcMainInvokeEvent,
} from "electron";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import qrcode from "qrcode";
import {
  DEFAULT_PORT,
  getBridgeStatus,
  readBridgeTokenForMainProcess,
  readSanitizedBridgeLogs,
  startOrRestartBridge,
  stopBridge,
  type BridgeStatus,
  type SanitizedLogEntry,
} from "./bridgeManager.js";
import { ensureInstalledBridge } from "./bridgeInstall.js";
import {
  ALLOWED_ONBOARDING_URLS,
  activateLocalAi,
  configureWindowsFirewall,
  copyManualToken,
  createOneTimePairingQr,
  detectLocalAi,
  getApkDownloadQr,
  getPairedSessionCount,
  getSetupState,
  importEnvCursorApiKey,
  installTailscale,
  markSetupComplete,
  pickWorkspaceFolder,
  saveCursorApiKey,
  setAutoStart,
} from "./setupManager.js";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;
const DEV_ORIGIN = "http://127.0.0.1:5173";
const DIST_INDEX_URL = pathToFileURL(path.join(moduleDir, "../dist/index.html")).href;
const TASK_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;

export interface PendingApprovalItem {
  taskId: string;
  prompt: string;
  projectId: string;
  createdAt: number;
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let minimizeToTray = true;
const notifiedApprovalIds = new Set<string>();

function prefsFilePath(): string {
  const base =
    process.env.APPDATA ||
    (process.platform === "darwin"
      ? path.join(os.homedir(), "Library", "Application Support")
      : path.join(os.homedir(), ".config"));
  return path.join(base, "Invictus Link", "desktop-prefs.json");
}

function loadPrefs(): void {
  try {
    const raw = fs.readFileSync(prefsFilePath(), "utf8");
    const parsed = JSON.parse(raw) as { minimizeToTray?: boolean };
    if (typeof parsed.minimizeToTray === "boolean") {
      minimizeToTray = parsed.minimizeToTray;
    }
  } catch {
    minimizeToTray = true;
  }
}

function savePrefs(): void {
  try {
    const file = prefsFilePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ minimizeToTray }, null, 2), "utf8");
  } catch {
    // non-fatal
  }
}

function isAllowedAppUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (isDev) {
    return rawUrl === DEV_ORIGIN || rawUrl.startsWith(`${DEV_ORIGIN}/`);
  }
  const norm = (u: string) => (process.platform === "win32" ? u.toLowerCase() : u);
  const candidate = norm(rawUrl);
  const expected = norm(DIST_INDEX_URL);
  return candidate === expected || candidate.startsWith(`${expected}#`) || candidate.startsWith(`${expected}?`);
}

function assertAllowedIpcSender(event: IpcMainInvokeEvent): void {
  const frameUrl = event.senderFrame?.url ?? "";
  if (!isAllowedAppUrl(frameUrl)) {
    throw new Error("Blocked IPC call from unauthorized origin");
  }
}

function parseAllowedExternalBridgeUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== String(DEFAULT_PORT)) return null;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return parsed;
  if (net.isIPv4(host)) {
    if (host.startsWith("10.") || host.startsWith("192.168.")) return parsed;
    const m172 = /^172\.(\d+)\./.exec(host);
    if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return parsed;
    const m100 = /^100\.(\d+)\./.exec(host);
    if (m100 && Number(m100[1]) >= 64 && Number(m100[1]) <= 127) return parsed;
  }
  const nets = os.networkInterfaces();
  for (const infos of Object.values(nets)) {
    for (const info of infos ?? []) {
      if (info?.address?.toLowerCase() === host) return parsed;
    }
  }
  return null;
}

function resolveWindowIcon(): string | undefined {
  const candidates = [
    path.join(moduleDir, "../build/icon.png"),
    path.join(app.getAppPath(), "build/icon.png"),
    path.join(process.resourcesPath, "build/icon.png"),
  ];
  for (const iconPath of candidates) {
    if (fs.existsSync(iconPath)) return iconPath;
  }
  return undefined;
}

/**
 * Main-process-only authenticated request to the local PC bridge.
 * BRIDGE_TOKEN never leaves the Electron main process.
 */
async function bridgeAdminFetch<T>(
  apiPath: string,
  method: "GET" | "POST" = "GET",
  body?: unknown,
): Promise<T> {
  const token = readBridgeTokenForMainProcess();
  if (!token) {
    throw new Error("Bridge token not found in local bridge .env");
  }
  const res = await fetch(`http://127.0.0.1:${DEFAULT_PORT}${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(errText || `Bridge request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

async function refreshTrayMenu(status?: BridgeStatus): Promise<void> {
  if (!tray) return;
  const st = status ?? (await getBridgeStatus(DEFAULT_PORT).catch(() => null));
  const running = st?.state === "running";
  const statusText = running
    ? `Invictus Link — Running (:${st?.port ?? DEFAULT_PORT})`
    : `Invictus Link — ${st?.state === "unhealthy" ? "Needs attention" : "Stopped"}`;

  tray.setToolTip(statusText);
  const menu = Menu.buildFromTemplate([
    { label: statusText, enabled: false },
    { type: "separator" },
    {
      label: "Open Invictus Link",
      click: () => showMainWindow(),
    },
    {
      label: "Open Web Workspace",
      enabled: running,
      click: () => {
        const parsed = parseAllowedExternalBridgeUrl(`http://127.0.0.1:${st?.port ?? DEFAULT_PORT}`);
        if (parsed) {
          void shell.openExternal(parsed.toString());
        }
      },
    },
    {
      label: "Pair Phone QR",
      click: () => {
        showMainWindow();
        mainWindow?.webContents.send("bridge:open-qr-modal");
      },
    },
    {
      label: "Run Setup Wizard…",
      click: () => {
        showMainWindow();
        mainWindow?.webContents.send("bridge:open-setup-wizard");
      },
    },
    { type: "separator" },
    {
      label: running ? "Restart Bridge" : "Start Bridge",
      click: () => {
        void startOrRestartBridge(DEFAULT_PORT)
          .then((next) => refreshTrayMenu(next))
          .catch(() => {});
      },
    },
    {
      label: "Stop Bridge",
      enabled: running || st?.state === "unhealthy",
      click: () => {
        void stopBridge(DEFAULT_PORT)
          .then((next) => refreshTrayMenu(next))
          .catch(() => {});
      },
    },
    { type: "separator" },
    {
      label: "Quit Invictus Link",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function setupSystemTray(): void {
  if (tray) return;
  const iconPath = resolveWindowIcon();
  const icon = iconPath
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("Invictus Link");
  tray.on("click", () => showMainWindow());
  tray.on("double-click", () => showMainWindow());
  void refreshTrayMenu();
}

function notifyNewApprovals(items: PendingApprovalItem[]): void {
  const activeIds = new Set(items.map((i) => i.taskId));
  for (const old of notifiedApprovalIds) {
    if (!activeIds.has(old)) notifiedApprovalIds.delete(old);
  }
  if (!Notification.isSupported()) return;
  for (const item of items) {
    if (notifiedApprovalIds.has(item.taskId)) continue;
    notifiedApprovalIds.add(item.taskId);
    const preview = item.prompt.length > 90 ? `${item.prompt.slice(0, 90)}…` : item.prompt;
    const n = new Notification({
      title: "Invictus Link — Approval Required",
      body: preview,
    });
    n.on("click", () => showMainWindow());
    n.show();
  }
}

function createWindow() {
  const windowIcon = resolveWindowIcon();

  mainWindow = new BrowserWindow({
    width: 920,
    height: 700,
    minWidth: 400,
    minHeight: 620,
    resizable: true,
    show: false,
    backgroundColor: "#0B0F17",
    title: "Invictus Link",
    icon: windowIcon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(moduleDir, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow?.show());

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    if (!isAllowedAppUrl(targetUrl)) event.preventDefault();
  });
  mainWindow.webContents.on("will-redirect", (event, targetUrl) => {
    if (!isAllowedAppUrl(targetUrl)) event.preventDefault();
  });

  mainWindow.on("close", (event) => {
    if (!isQuitting && minimizeToTray && tray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  if (isDev) {
    void mainWindow.loadURL(DEV_ORIGIN);
  } else {
    void mainWindow.loadFile(path.join(moduleDir, "../dist/index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.handle("bridge:status", async (event): Promise<BridgeStatus> => {
  assertAllowedIpcSender(event);
  const st = await getBridgeStatus(DEFAULT_PORT);
  void refreshTrayMenu(st);
  return st;
});

ipcMain.handle("bridge:start-or-restart", async (event): Promise<BridgeStatus> => {
  assertAllowedIpcSender(event);
  const st = await startOrRestartBridge(DEFAULT_PORT);
  void refreshTrayMenu(st);
  return st;
});

ipcMain.handle("bridge:stop", async (event): Promise<BridgeStatus> => {
  assertAllowedIpcSender(event);
  const st = await stopBridge(DEFAULT_PORT);
  void refreshTrayMenu(st);
  return st;
});

ipcMain.handle("bridge:open-url", async (event, url: string) => {
  assertAllowedIpcSender(event);
  if (typeof url === "string") {
    if (ALLOWED_ONBOARDING_URLS.has(url)) {
      await shell.openExternal(url);
      return;
    }
    const parsed = parseAllowedExternalBridgeUrl(url);
    if (parsed) {
      await shell.openExternal(parsed.toString());
    }
  }
});

ipcMain.handle("bridge:copy-text", async (event, text: string): Promise<boolean> => {
  assertAllowedIpcSender(event);
  if (typeof text !== "string" || text.length === 0 || text.length > 2048) {
    return false;
  }
  clipboard.writeText(text);
  return true;
});

ipcMain.handle("bridge:qr-svg", async (event, url: string): Promise<string> => {
  assertAllowedIpcSender(event);
  const parsed = typeof url === "string" && url.length > 0 && url.length <= 2048
    ? parseAllowedExternalBridgeUrl(url)
    : null;
  if (!parsed) {
    throw new Error("Invalid bridge URL for QR pairing");
  }
  if (parsed.search || parsed.hash) {
    throw new Error("QR pairing URL must not include query parameters or fragments");
  }
  // Generates QR for the canonical local/VPN origin only — never embeds BRIDGE_TOKEN or credentials.
  const svg = await qrcode.toString(parsed.origin, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    width: 240,
  });
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf-8").toString("base64")}`;
});

ipcMain.handle("bridge:set-bg-color", async (event, hex: string): Promise<void> => {
  assertAllowedIpcSender(event);
  if (typeof hex === "string" && /^#[0-9a-f]{6}$/i.test(hex)) {
    mainWindow?.setBackgroundColor(hex);
  }
});

ipcMain.handle("bridge:get-approvals", async (event): Promise<PendingApprovalItem[]> => {
  assertAllowedIpcSender(event);
  try {
    const res = await bridgeAdminFetch<{ items?: PendingApprovalItem[] }>("/admin/pending-approvals");
    const items = Array.isArray(res.items) ? res.items : [];
    notifyNewApprovals(items);
    return items;
  } catch {
    return [];
  }
});

ipcMain.handle("bridge:approve-task", async (event, taskId: string): Promise<boolean> => {
  assertAllowedIpcSender(event);
  if (typeof taskId !== "string" || !TASK_ID_RE.test(taskId)) {
    throw new Error("Invalid task ID");
  }
  await bridgeAdminFetch(`/admin/pending-approvals/${encodeURIComponent(taskId)}/approve`, "POST", {});
  return true;
});

ipcMain.handle("bridge:deny-task", async (event, taskId: string): Promise<boolean> => {
  assertAllowedIpcSender(event);
  if (typeof taskId !== "string" || !TASK_ID_RE.test(taskId)) {
    throw new Error("Invalid task ID");
  }
  await bridgeAdminFetch(`/admin/pending-approvals/${encodeURIComponent(taskId)}/deny`, "POST", {});
  return true;
});

ipcMain.handle("bridge:logs-tail", async (event, limit?: number): Promise<SanitizedLogEntry[]> => {
  assertAllowedIpcSender(event);
  const safeLimit = typeof limit === "number" && Number.isFinite(limit) ? Math.min(Math.max(limit, 1), 150) : 80;
  return readSanitizedBridgeLogs(safeLimit);
});

ipcMain.handle("bridge:get-minimize-to-tray", async (event): Promise<boolean> => {
  assertAllowedIpcSender(event);
  return minimizeToTray;
});

ipcMain.handle("bridge:set-minimize-to-tray", async (event, enabled: boolean): Promise<boolean> => {
  assertAllowedIpcSender(event);
  minimizeToTray = Boolean(enabled);
  savePrefs();
  return minimizeToTray;
});

// =========================================================================
// v3.0 First-Run Setup Wizard & 1-Scan Pairing IPCs (all sender-validated)
// =========================================================================
ipcMain.handle("setup:get-state", async (event) => {
  assertAllowedIpcSender(event);
  return getSetupState(DEFAULT_PORT);
});

ipcMain.handle("setup:install-tailscale", async (event) => {
  assertAllowedIpcSender(event);
  return installTailscale();
});

ipcMain.handle("setup:pick-workspace-folder", async (event) => {
  assertAllowedIpcSender(event);
  return pickWorkspaceFolder(mainWindow);
});

ipcMain.handle("setup:save-cursor-key", async (event, rawKey: string) => {
  assertAllowedIpcSender(event);
  return saveCursorApiKey(rawKey);
});

ipcMain.handle("setup:import-env-cursor-key", async (event) => {
  assertAllowedIpcSender(event);
  return importEnvCursorApiKey();
});

ipcMain.handle("setup:detect-local-ai", async (event) => {
  assertAllowedIpcSender(event);
  return detectLocalAi();
});

ipcMain.handle("setup:activate-local-ai", async (event, type: "ollama" | "lmstudio") => {
  assertAllowedIpcSender(event);
  return activateLocalAi(type);
});

ipcMain.handle("setup:configure-firewall", async (event) => {
  assertAllowedIpcSender(event);
  return configureWindowsFirewall(DEFAULT_PORT);
});

ipcMain.handle("setup:create-pairing-qr", async (event, overrideOrigin?: string) => {
  assertAllowedIpcSender(event);
  return createOneTimePairingQr(overrideOrigin);
});

ipcMain.handle("setup:get-apk-qr", async (event) => {
  assertAllowedIpcSender(event);
  return getApkDownloadQr();
});

ipcMain.handle("setup:get-paired-session-count", async (event) => {
  assertAllowedIpcSender(event);
  return getPairedSessionCount();
});

ipcMain.handle("setup:set-auto-start", async (event, enabled: boolean) => {
  assertAllowedIpcSender(event);
  return setAutoStart(Boolean(enabled));
});

ipcMain.handle("setup:copy-manual-token", async (event) => {
  assertAllowedIpcSender(event);
  return copyManualToken();
});

ipcMain.handle("setup:complete", async (event) => {
  assertAllowedIpcSender(event);
  return markSetupComplete();
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.whenReady().then(() => {
  loadPrefs();
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });
  ensureInstalledBridge();
  setupSystemTray();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else showMainWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && (!minimizeToTray || isQuitting)) {
    app.quit();
  }
});
