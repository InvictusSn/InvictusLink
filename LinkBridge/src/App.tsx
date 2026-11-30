import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  QrCode,
  RotateCw,
  Square,
  Wand2,
} from "lucide-react";
import type {
  BridgeStatus,
  PendingApprovalItem,
  SanitizedLogEntry,
  SetupState,
} from "../electron/preload";
import { Starfield } from "./Starfield";
import { useWindowExpanded } from "./useWindowExpanded";
import { IvLogo } from "./components/IvLogo";
import { QrPairingModal } from "./components/QrPairingModal";
import { SetupWizard } from "./components/SetupWizard";
import { ApprovalsAlert } from "./components/ApprovalsAlert";
import { LogTailPanel } from "./components/LogTailPanel";
import { SecurityStrip } from "./components/SecurityStrip";
import {
  applyThemeToDocument,
  loadSavedPalette,
  loadSavedThemeMode,
  ThemePicker,
  type PaletteId,
  type ThemeMode,
} from "./components/ThemePicker";

function formatUptime(ms?: number): string {
  if (!ms || ms < 0) return "—";
  const totalSec = Math.floor(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${totalSec}s`;
}

function statusLabel(state: BridgeStatus["state"]): string {
  switch (state) {
    case "running":
      return "Running";
    case "starting":
      return "Starting…";
    case "unhealthy":
      return "Needs attention";
    default:
      return "Stopped";
  }
}

export default function App() {
  const [status, setStatus] = useState<BridgeStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [setupState, setSetupState] = useState<SetupState | null>(null);
  const [palette, setPalette] = useState<PaletteId>(() => loadSavedPalette());
  const [mode, setMode] = useState<ThemeMode>(() => loadSavedThemeMode());
  const [approvals, setApprovals] = useState<PendingApprovalItem[]>([]);
  const [busyApprovalId, setBusyApprovalId] = useState<string | null>(null);
  const [logs, setLogs] = useState<SanitizedLogEntry[]>([]);
  const [minimizeToTray, setMinimizeToTray] = useState(true);
  const { expanded, fullscreen } = useWindowExpanded();

  useEffect(() => {
    applyThemeToDocument(palette, mode);
  }, [palette, mode]);

  const refresh = useCallback(async () => {
    try {
      const next = await window.bridgeApi.getStatus();
      setStatus(next);
      if (next.state === "running") {
        const [pending, tail] = await Promise.all([
          window.bridgeApi.getApprovals().catch(() => []),
          window.bridgeApi.getLogsTail(80).catch(() => []),
        ]);
        setApprovals(pending);
        setLogs(tail);
      } else {
        setApprovals([]);
        const tail = await window.bridgeApi.getLogsTail(80).catch(() => []);
        setLogs(tail);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read bridge status.");
    }
  }, []);

  useEffect(() => {
    void window.bridgeApi
      .getMinimizeToTray()
      .then((val) => setMinimizeToTray(val))
      .catch(() => {});
    void window.bridgeApi
      .getSetupState()
      .then((state) => {
        setSetupState(state);
        if (state.needsWizard) {
          setShowSetupWizard(true);
        }
      })
      .catch(() => {});
    const unsubscribeQr = window.bridgeApi.onOpenQrModal(() => {
      setShowQrModal(true);
    });
    const unsubscribeWizard = window.bridgeApi.onOpenSetupWizard(() => {
      setShowSetupWizard(true);
    });
    return () => {
      unsubscribeQr();
      unsubscribeWizard();
    };
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!busy) void refresh();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [busy, refresh]);

  const onStartOrRestart = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await window.bridgeApi.startOrRestart();
      setStatus(next);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the bridge.");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const onStopBridge = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await window.bridgeApi.stop();
      setStatus(next);
      setApprovals([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not stop the bridge.");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const onCopyPhoneUrl = async () => {
    if (!phoneUrl) return;
    const ok = await window.bridgeApi.copyText(phoneUrl);
    if (ok) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    }
  };

  const onApproveTask = async (taskId: string) => {
    setBusyApprovalId(taskId);
    setError(null);
    try {
      await window.bridgeApi.approveTask(taskId);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve command.");
    } finally {
      setBusyApprovalId(null);
    }
  };

  const onDenyTask = async (taskId: string) => {
    setBusyApprovalId(taskId);
    setError(null);
    try {
      await window.bridgeApi.denyTask(taskId);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not deny command.");
    } finally {
      setBusyApprovalId(null);
    }
  };

  const onToggleMinimizeToTray = async () => {
    const next = !minimizeToTray;
    setMinimizeToTray(next);
    await window.bridgeApi.setMinimizeToTray(next).catch(() => {});
  };

  const displayState = busy ? "starting" : (status?.state ?? "stopped");
  const isRunning = displayState === "running";
  const localUrl = status?.localUrl ?? "http://127.0.0.1:3003";
  const phoneUrl = status?.phoneUrl ?? status?.localUrl ?? null;
  const canStop =
    !busy &&
    (status?.state === "running" || status?.state === "unhealthy" || status?.state === "starting");

  const helper = useMemo(() => {
    if (!status) return "Checking your bridge…";
    if (busy) return "Hang tight — updating the bridge.";
    return status.message;
  }, [busy, status]);

  const controlCard = (
    <section className="card">
      <div className="status-row">
        <div className={`status-dot ${displayState}`} />
        <div className="status-copy">
          <p className="status-label">{statusLabel(displayState)}</p>
          <p className="status-message">{helper}</p>
        </div>
      </div>

      <ApprovalsAlert
        items={approvals}
        busyTaskId={busyApprovalId}
        onApprove={(id) => void onApproveTask(id)}
        onDeny={(id) => void onDenyTask(id)}
      />

      <div className="action-row">
        {isRunning ? (
          <button
            type="button"
            className="primary-button"
            onClick={() => void window.bridgeApi.openUrl(localUrl)}
            title="Open the Invictus Link Web Workspace in your default browser"
          >
            <Globe size={15} aria-hidden="true" />
            <span>Open Web Workspace</span>
            <ExternalLink size={13} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="primary-button"
            onClick={() => void onStartOrRestart()}
            disabled={busy || (status != null && !status.bridgeBuilt && status.bridgeDir != null)}
          >
            <RotateCw size={15} aria-hidden="true" />
            <span>{busy ? "Working…" : "Start bridge"}</span>
          </button>
        )}

        <div className="secondary-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setShowQrModal(true)}
            disabled={!phoneUrl}
            title="Show QR code to pair your phone"
          >
            <QrCode size={15} aria-hidden="true" />
            <span>Pair Phone QR</span>
          </button>
          {isRunning ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => void onStartOrRestart()}
              disabled={busy}
              title="Restart the local bridge server"
            >
              <RotateCw size={14} aria-hidden="true" />
              <span>Restart</span>
            </button>
          ) : (
            <button
              type="button"
              className="danger-button"
              onClick={() => void onStopBridge()}
              disabled={!canStop}
              title="Stop the bridge process without starting it again"
            >
              <Square size={13} aria-hidden="true" />
              <span>Stop bridge</span>
            </button>
          )}
        </div>

        {isRunning && (
          <button
            type="button"
            className="danger-button danger-button--full"
            onClick={() => void onStopBridge()}
            disabled={!canStop}
            title="Stop the bridge process without starting it again"
          >
            <Square size={13} aria-hidden="true" />
            <span>Stop bridge</span>
          </button>
        )}
      </div>

      {status && !status.bridgeBuilt && status.bridgeDir && (
        <div className="error-banner">
          Build the bridge once from the bridge folder: <code>npm run build</code>
        </div>
      )}

      {error && <div className="error-banner">{error}</div>}

      <div className="info-block">
        <div className="info-row">
          <span className="info-label">Phone URL</span>
          {phoneUrl ? (
            <div className="url-row">
              <button
                type="button"
                className="url-field"
                onClick={() => void window.bridgeApi.openUrl(`${phoneUrl}/health`)}
                title="Open bridge health check in browser"
              >
                <span className="url-text">{phoneUrl}</span>
                <ExternalLink size={13} className="url-open-icon" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => void onCopyPhoneUrl()}
                aria-label={copiedUrl ? "Copied phone URL" : "Copy phone URL"}
                title={copiedUrl ? "Copied" : "Copy phone URL"}
              >
                {copiedUrl ? (
                  <Check size={15} className="copy-check" aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </button>
            </div>
          ) : (
            <span className="info-value muted">Available after the bridge starts</span>
          )}
        </div>

        <div className="metrics-grid">
          <div className="info-row">
            <span className="info-label">Mobile app</span>
            <span className="info-value tabular">
              {status?.mobileLinkVersion ? `v${status.mobileLinkVersion}` : "—"}
            </span>
          </div>

          <div className="info-row">
            <span className="info-label">Bridge</span>
            <span className="info-value tabular">
              {status?.state === "running" && status.health?.bridgeVersion
                ? `v${status.health.bridgeVersion}`
                : "—"}
            </span>
          </div>

          <div className="info-row">
            <span className="info-label">Uptime</span>
            <span className="info-value tabular">
              {status?.state === "running" ? formatUptime(status.health?.uptimeMs) : "—"}
            </span>
          </div>
        </div>
      </div>

      <div className="appearance-block">
        <div className="tray-toggle-row">
          <span className="info-label">Close to System Tray</span>
          <button
            type="button"
            role="switch"
            aria-checked={minimizeToTray}
            onClick={() => void onToggleMinimizeToTray()}
            className={`tray-toggle-btn ${minimizeToTray ? "tray-toggle-btn--on" : ""}`}
          >
            {minimizeToTray ? "On" : "Off"}
          </button>
        </div>

        <span className="info-label">Appearance</span>
        <ThemePicker
          palette={palette}
          mode={mode}
          onPaletteChange={setPalette}
          onModeChange={setMode}
        />
      </div>
    </section>
  );

  const starfieldActive = fullscreen && palette === "meridian" && mode === "dark";

  return (
    <div className={`app ${expanded ? "app--hub" : ""} ${starfieldActive ? "app--fullscreen" : ""}`}>
      <Starfield active={starfieldActive} />

      {!expanded && (
        <div className="watermark" aria-hidden="true">
          <IvLogo size={200} />
        </div>
      )}

      {expanded ? (
        <main className="hub-shell">
          <header className="hub-header">
            <div className="brand-lockup">
              <IvLogo size={32} />
              <div className="brand-copy">
                <p className="eyebrow">Desktop Command Hub</p>
                <h1 className="title">Invictus Link</h1>
              </div>
            </div>
            <button
              type="button"
              className="secondary-button wizard-trigger-btn"
              onClick={() => setShowSetupWizard(true)}
              title="Run the guided 4-step Setup Wizard"
            >
              <Wand2 size={14} aria-hidden="true" />
              <span>Setup Wizard</span>
            </button>
          </header>

          <div className="hub-grid">
            <div className="hub-left">{controlCard}</div>
            <div className="hub-right">
              <LogTailPanel logs={logs} onRefresh={() => void refresh()} />
              <SecurityStrip />
            </div>
          </div>
        </main>
      ) : (
        <main className="shell">
          <header className="header">
            <div className="header-top-row">
              <div className="brand-lockup">
                <IvLogo size={32} />
                <div className="brand-copy">
                  <p className="eyebrow">Bridge manager</p>
                  <h1 className="title">Invictus Link</h1>
                </div>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowSetupWizard(true)}
                aria-label="Open Setup Wizard"
                title="Setup Wizard"
              >
                <Wand2 size={15} aria-hidden="true" />
              </button>
            </div>
            <p className="subtitle">Keep your phone connected to the agent and AI models on this PC.</p>
          </header>

          {controlCard}

          <footer className="footer-note">
            <p className="footer-hint">Your universe, your way.</p>
          </footer>
        </main>
      )}

      {showQrModal && phoneUrl && (
        <QrPairingModal url={phoneUrl} onClose={() => setShowQrModal(false)} />
      )}

      {showSetupWizard && (
        <SetupWizard
          initialState={setupState}
          onClose={() => {
            setShowSetupWizard(false);
            void refresh();
          }}
          onRefreshBridge={refresh}
        />
      )}
    </div>
  );
}
