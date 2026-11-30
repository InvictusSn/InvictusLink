import { contextBridge, ipcRenderer } from "electron";
import type {
  ApkDownloadQrs,
  BridgeStatus,
  DetectedLocalAi,
  PairingQrPayload,
  PendingApprovalItem,
  SanitizedLogEntry,
  SetupState,
  WorkspaceFolderItem,
} from "./preload.js";

const bridgeApi = {
  getStatus: (): Promise<BridgeStatus> => ipcRenderer.invoke("bridge:status"),
  startOrRestart: (): Promise<BridgeStatus> => ipcRenderer.invoke("bridge:start-or-restart"),
  stop: (): Promise<BridgeStatus> => ipcRenderer.invoke("bridge:stop"),
  openUrl: (url: string): Promise<void> => ipcRenderer.invoke("bridge:open-url", url),
  copyText: (text: string): Promise<boolean> => ipcRenderer.invoke("bridge:copy-text", text),
  getQrDataUrl: (url: string): Promise<string> => ipcRenderer.invoke("bridge:qr-svg", url),
  setBackgroundColor: (hex: string): Promise<void> => ipcRenderer.invoke("bridge:set-bg-color", hex),
  getApprovals: (): Promise<PendingApprovalItem[]> => ipcRenderer.invoke("bridge:get-approvals"),
  approveTask: (taskId: string): Promise<boolean> => ipcRenderer.invoke("bridge:approve-task", taskId),
  denyTask: (taskId: string): Promise<boolean> => ipcRenderer.invoke("bridge:deny-task", taskId),
  getLogsTail: (limit?: number): Promise<SanitizedLogEntry[]> =>
    ipcRenderer.invoke("bridge:logs-tail", limit),
  getMinimizeToTray: (): Promise<boolean> => ipcRenderer.invoke("bridge:get-minimize-to-tray"),
  setMinimizeToTray: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke("bridge:set-minimize-to-tray", enabled),
  onOpenQrModal: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on("bridge:open-qr-modal", handler);
    return () => ipcRenderer.removeListener("bridge:open-qr-modal", handler);
  },
  onOpenSetupWizard: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on("bridge:open-setup-wizard", handler);
    return () => ipcRenderer.removeListener("bridge:open-setup-wizard", handler);
  },
  getSetupState: (): Promise<SetupState> => ipcRenderer.invoke("setup:get-state"),
  installTailscale: (): Promise<{ method: "winget" | "browser"; started: boolean; message: string }> =>
    ipcRenderer.invoke("setup:install-tailscale"),
  pickWorkspaceFolder: (): Promise<{
    ok: boolean;
    canceled?: boolean;
    folder?: WorkspaceFolderItem;
    error?: string;
  }> => ipcRenderer.invoke("setup:pick-workspace-folder"),
  saveCursorApiKey: (
    rawKey: string,
  ): Promise<{ ok: boolean; maskedTail?: string; error?: string }> =>
    ipcRenderer.invoke("setup:save-cursor-key", rawKey),
  importEnvCursorApiKey: (): Promise<{ ok: boolean; maskedTail?: string; error?: string }> =>
    ipcRenderer.invoke("setup:import-env-cursor-key"),
  detectLocalAi: (): Promise<DetectedLocalAi[]> => ipcRenderer.invoke("setup:detect-local-ai"),
  activateLocalAi: (
    type: "ollama" | "lmstudio",
  ): Promise<{ ok: boolean; label?: string; error?: string }> =>
    ipcRenderer.invoke("setup:activate-local-ai", type),
  configureWindowsFirewall: (): Promise<{ ok: boolean; message: string }> =>
    ipcRenderer.invoke("setup:configure-firewall"),
  createOneTimePairingQr: (overrideOrigin?: string): Promise<PairingQrPayload> =>
    ipcRenderer.invoke("setup:create-pairing-qr", overrideOrigin),
  getApkDownloadQr: (): Promise<ApkDownloadQrs> => ipcRenderer.invoke("setup:get-apk-qr"),
  getPairedSessionCount: (): Promise<{ count: number }> =>
    ipcRenderer.invoke("setup:get-paired-session-count"),
  setAutoStart: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke("setup:set-auto-start", enabled),
  copyManualToken: (): Promise<{ ok: boolean; clearsInSec: number }> =>
    ipcRenderer.invoke("setup:copy-manual-token"),
  markSetupComplete: (): Promise<boolean> => ipcRenderer.invoke("setup:complete"),
};

contextBridge.exposeInMainWorld("bridgeApi", bridgeApi);
