import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  KeyRound,
  RefreshCw,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
  X,
} from "lucide-react";
import type {
  ApkDownloadQrs,
  DetectedLocalAi,
  PairingQrPayload,
  SetupState,
} from "../../electron/preload";
import { IvLogo } from "./IvLogo";

interface SetupWizardProps {
  initialState: SetupState | null;
  onClose: (completed?: boolean) => void;
  onRefreshBridge: () => Promise<void>;
}

function formatCountdown(expiresAt: number, nowMs: number): string {
  const remainingSec = Math.max(0, Math.ceil((expiresAt - nowMs) / 1000));
  const m = Math.floor(remainingSec / 60);
  const s = remainingSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function SetupWizard({ initialState, onClose, onRefreshBridge }: SetupWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [setupState, setSetupState] = useState<SetupState | null>(initialState);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Step 1 state
  const [installingTs, setInstallingTs] = useState(false);
  const [configuringFw, setConfiguringFw] = useState(false);
  const [showAdvancedVpn, setShowAdvancedVpn] = useState(false);
  const [customOrigin, setCustomOrigin] = useState("");

  // Step 2 state
  const [pickingFolder, setPickingFolder] = useState(false);
  const [cursorKeyInput, setCursorKeyInput] = useState("");
  const [showCursorKey, setShowCursorKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [localAis, setLocalAis] = useState<DetectedLocalAi[]>(initialState?.localAiDetected ?? []);
  const [detectingAi, setDetectingAi] = useState(false);
  const [activatingAi, setActivatingAi] = useState<string | null>(null);
  const [localAiActivatedLabel, setLocalAiActivatedLabel] = useState<string | null>(null);

  // Step 3 state
  const [pairingQr, setPairingQr] = useState<PairingQrPayload | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [apkQrs, setApkQrs] = useState<ApkDownloadQrs | null>(null);
  const [downloadQrMode, setDownloadQrMode] = useState<"apk" | "tailscale">("apk");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [phonePaired, setPhonePaired] = useState(false);
  const initialSessionCountRef = useRef<number | null>(null);
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedTokenNote, setCopiedTokenNote] = useState<string | null>(null);

  // Step 4 state
  const [autoStart, setAutoStart] = useState<boolean>(initialState?.autoStartEnabled ?? false);

  const refreshSetupState = useCallback(async () => {
    try {
      const next = await window.bridgeApi.getSetupState();
      setSetupState(next);
      setLocalAis(next.localAiDetected);
      setAutoStart(next.autoStartEnabled);
      return next;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read setup state.");
      return null;
    }
  }, []);

  useEffect(() => {
    if (!initialState) {
      void refreshSetupState();
    }
  }, [initialState, refreshSetupState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Step 1: auto-poll network state every 2.5s
  useEffect(() => {
    if (step !== 1) return;
    const id = window.setInterval(() => {
      void refreshSetupState();
    }, 2500);
    return () => window.clearInterval(id);
  }, [step, refreshSetupState]);

  const generatePairingQr = useCallback(async () => {
    setLoadingQr(true);
    setError(null);
    try {
      const override = customOrigin.trim() || undefined;
      const qr = await window.bridgeApi.createOneTimePairingQr(override);
      setPairingQr(qr);
      setNowMs(Date.now());
      await onRefreshBridge();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate pairing QR.");
    } finally {
      setLoadingQr(false);
    }
  }, [customOrigin, onRefreshBridge]);

  // Step 3: ensure bridge running, load download QRs, issue 1-scan QR, and poll session count
  useEffect(() => {
    if (step !== 3) return;
    let alive = true;
    setPhonePaired(false);
    initialSessionCountRef.current = null;

    void window.bridgeApi
      .getApkDownloadQr()
      .then((qrs) => {
        if (alive) setApkQrs(qrs);
      })
      .catch(() => {});

    void (async () => {
      await generatePairingQr();
      const countRes = await window.bridgeApi.getPairedSessionCount().catch(() => ({ count: 0 }));
      if (alive) initialSessionCountRef.current = countRes.count;
    })();

    const tick = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    const poll = window.setInterval(() => {
      void window.bridgeApi
        .getPairedSessionCount()
        .then((res) => {
          if (!alive) return;
          if (initialSessionCountRef.current === null) {
            initialSessionCountRef.current = res.count;
          } else if (res.count > initialSessionCountRef.current) {
            setPhonePaired(true);
          }
        })
        .catch(() => {});
    }, 2000);

    return () => {
      alive = false;
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, [step, generatePairingQr]);

  const handleInstallTailscale = async () => {
    setInstallingTs(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await window.bridgeApi.installTailscale();
      setStatusNote(res.message);
      await refreshSetupState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not launch Tailscale installer.");
    } finally {
      setInstallingTs(false);
    }
  };

  const handleConfigureFirewall = async () => {
    setConfiguringFw(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await window.bridgeApi.configureWindowsFirewall();
      if (res.ok) setStatusNote(res.message);
      else setError(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not configure Windows Firewall.");
    } finally {
      setConfiguringFw(false);
    }
  };

  const handlePickFolder = async () => {
    setPickingFolder(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await window.bridgeApi.pickWorkspaceFolder();
      if (res.canceled) return;
      if (res.ok && res.folder) {
        setStatusNote(`Added workspace folder: ${res.folder.cwd}`);
        await refreshSetupState();
        await onRefreshBridge();
      } else if (res.error) {
        setError(res.error);
      }
    } finally {
      setPickingFolder(false);
    }
  };

  const handleSaveCursorKey = async () => {
    if (!cursorKeyInput.trim()) return;
    setSavingKey(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await window.bridgeApi.saveCursorApiKey(cursorKeyInput);
      if (res.ok) {
        setCursorKeyInput("");
        setStatusNote(`Cursor API key saved (${res.maskedTail ?? "••••"}).`);
        await refreshSetupState();
        await onRefreshBridge();
      } else {
        setError(res.error ?? "Could not save Cursor API key.");
      }
    } finally {
      setSavingKey(false);
    }
  };

  const handleImportEnvKey = async () => {
    setSavingKey(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await window.bridgeApi.importEnvCursorApiKey();
      if (res.ok) {
        setStatusNote(`Imported CURSOR_API_KEY from Windows environment (${res.maskedTail ?? "••••"}).`);
        await refreshSetupState();
        await onRefreshBridge();
      } else {
        setError(res.error ?? "Could not import environment key.");
      }
    } finally {
      setSavingKey(false);
    }
  };

  const handleDetectLocalAi = async () => {
    setDetectingAi(true);
    setError(null);
    try {
      const found = await window.bridgeApi.detectLocalAi();
      setLocalAis(found);
      if (found.length === 0) {
        setStatusNote("No local Ollama (11434) or LM Studio (1234) server detected right now.");
      }
    } finally {
      setDetectingAi(false);
    }
  };

  const handleActivateLocalAi = async (type: "ollama" | "lmstudio") => {
    setActivatingAi(type);
    setError(null);
    setStatusNote(null);
    try {
      const res = await window.bridgeApi.activateLocalAi(type);
      if (res.ok) {
        setLocalAiActivatedLabel(res.label ?? type);
        setStatusNote(`${res.label ?? type} activated for Invictus Link.`);
        await refreshSetupState();
        await onRefreshBridge();
      } else {
        setError(res.error ?? "Could not activate local AI.");
      }
    } finally {
      setActivatingAi(null);
    }
  };

  const handleCopyManualUrl = async () => {
    const target = pairingQr?.displayUrl ?? setupState?.network.recommendedUrl;
    if (!target) return;
    const ok = await window.bridgeApi.copyText(target);
    if (ok) {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    }
  };

  const handleCopyManualToken = async () => {
    const res = await window.bridgeApi.copyManualToken();
    if (res.ok) {
      setCopiedTokenNote(`Copied to clipboard (auto-clears in ${res.clearsInSec}s)`);
      window.setTimeout(() => setCopiedTokenNote(null), 5000);
    } else {
      setError("Could not read Bridge Token.");
    }
  };

  const handleToggleAutoStart = async (next: boolean) => {
    setAutoStart(next);
    await window.bridgeApi.setAutoStart(next).catch(() => {});
  };

  const finishWizard = async (openWorkspace: boolean) => {
    await window.bridgeApi.markSetupComplete().catch(() => {});
    if (openWorkspace) {
      const port = setupState?.port ?? 3003;
      await window.bridgeApi.openUrl(`http://127.0.0.1:${port}`).catch(() => {});
    }
    onClose(true);
  };

  const net = setupState?.network;
  const qrExpired = pairingQr != null && nowMs >= pairingQr.expiresAt;
  const stepLabels: Array<{ num: 1 | 2 | 3 | 4; label: string }> = [
    { num: 1, label: "Network" },
    { num: 2, label: "Workspace & AI" },
    { num: 3, label: "Pair Phone" },
    { num: 4, label: "Ready" },
  ];

  return (
    <div
      className="modal-backdrop wizard-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizard-title"
    >
      <div className="modal-card wizard-card">
        <div className="modal-header">
          <div className="modal-title-group">
            <IvLogo size={26} />
            <div>
              <h2 id="wizard-title" className="modal-title">
                Invictus Link Setup
              </h2>
              <p className="wizard-eyebrow">Guided first-run setup · ~2 minutes</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => onClose(false)}
            aria-label="Close setup wizard"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <nav className="wizard-stepper" aria-label="Setup steps">
          {stepLabels.map((item) => {
            const active = step === item.num;
            const done = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                className={`wizard-step ${active ? "wizard-step--active" : ""} ${done ? "wizard-step--done" : ""}`}
                onClick={() => {
                  setError(null);
                  setStatusNote(null);
                  setStep(item.num);
                }}
              >
                <span className="wizard-step-badge">{done ? <Check size={12} /> : item.num}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {error && <div className="error-banner">{error}</div>}
        {statusNote && <div className="wizard-info-banner">{statusNote}</div>}

        <div className="wizard-body">
          {step === 1 && (
            <div className="wizard-section">
              {net?.tailscaleRunning && net.tailscaleIp ? (
                <div className="wizard-hero wizard-hero--success">
                  <CheckCircle2 size={22} className="wizard-icon-success" aria-hidden="true" />
                  <div className="wizard-hero-copy">
                    <p className="wizard-hero-title">Tailscale Connected — {net.tailscaleIp}</p>
                    <p className="wizard-hero-sub">
                      {net.tailscaleDnsName
                        ? `${net.tailscaleDnsName} · Private encrypted tunnel ready for your phone.`
                        : "Private encrypted tunnel ready for your phone."}
                    </p>
                  </div>
                </div>
              ) : net?.tailscaleInstalled ? (
                <div className="wizard-hero wizard-hero--warn">
                  <Wifi size={22} className="wizard-icon-warn" aria-hidden="true" />
                  <div className="wizard-hero-copy">
                    <p className="wizard-hero-title">Tailscale installed — sign in to connect</p>
                    <p className="wizard-hero-sub">
                      Sign in using the Tailscale icon in your Windows taskbar — we&apos;ll detect it
                      automatically.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="wizard-hero">
                  <Shield size={22} className="wizard-icon-accent" aria-hidden="true" />
                  <div className="wizard-hero-copy">
                    <p className="wizard-hero-title">Private Tunnel via Tailscale (Recommended)</p>
                    <p className="wizard-hero-sub">
                      Tailscale is free for personal use, requires zero router port-forwarding, and keeps
                      your PC completely private off the public internet.
                    </p>
                    <div className="wizard-inline-actions">
                      <button
                        type="button"
                        className="primary-button wizard-btn-inline"
                        onClick={() => void handleInstallTailscale()}
                        disabled={installingTs}
                      >
                        <Download size={15} aria-hidden="true" />
                        <span>{installingTs ? "Installing Tailscale…" : "Install Tailscale (1-Click)"}</span>
                      </button>
                      <button
                        type="button"
                        className="secondary-button wizard-btn-inline"
                        onClick={() =>
                          void window.bridgeApi.openUrl("https://tailscale.com/download/windows")
                        }
                      >
                        <span>Download Page</span>
                        <ExternalLink size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="wizard-subcard">
                <button
                  type="button"
                  className="wizard-collapse-toggle"
                  onClick={() => setShowAdvancedVpn((v) => !v)}
                  aria-expanded={showAdvancedVpn}
                >
                  <span>Advanced: Using WireGuard / Self-Hosted Pi Hub?</span>
                  {showAdvancedVpn ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </button>
                {showAdvancedVpn && (
                  <div className="wizard-collapse-body">
                    {net?.wireguardIp ? (
                      <p className="wizard-hint-good">
                        Detected WireGuard adapter: <code>http://{net.wireguardIp}:{setupState?.port ?? 3003}</code>
                      </p>
                    ) : (
                      <p className="wizard-hint">
                        No <code>10.66.66.*</code> WireGuard interface detected. You can enter a custom
                        VPN or LAN bridge URL below.
                      </p>
                    )}
                    <label className="wizard-field-label" htmlFor="custom-origin-input">
                      Optional Bridge URL override
                    </label>
                    <input
                      id="custom-origin-input"
                      type="text"
                      className="wizard-input"
                      placeholder={net?.recommendedUrl ?? "http://100.64.0.1:3003"}
                      value={customOrigin}
                      onChange={(e) => setCustomOrigin(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="wizard-row-between">
                <button
                  type="button"
                  className="secondary-button wizard-btn-inline"
                  onClick={() => void handleConfigureFirewall()}
                  disabled={configuringFw}
                >
                  <ShieldCheck size={14} aria-hidden="true" />
                  <span>
                    {configuringFw
                      ? "Configuring Firewall…"
                      : "Configure Windows Firewall (Private/Tailscale)"}
                  </span>
                </button>
                <span className="wizard-muted-note">
                  {net?.recommendedUrl ? `Detected: ${net.recommendedUrl}` : "Checking adapters…"}
                </span>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="wizard-section">
              <div className="wizard-subcard">
                <div className="wizard-subcard-head">
                  <div className="wizard-subcard-title-row">
                    <FolderOpen size={17} className="wizard-icon-accent" aria-hidden="true" />
                    <h3>Code Workspace</h3>
                  </div>
                  {setupState && setupState.workspaceFolders.length > 0 && (
                    <span className="wizard-badge-ok">
                      <Check size={12} /> Ready
                    </span>
                  )}
                </div>
                {setupState && setupState.workspaceFolders.length > 0 ? (
                  <ul className="wizard-folder-list">
                    {setupState.workspaceFolders.map((f) => (
                      <li key={f.id}>
                        <strong>{f.name}</strong> — <code>{f.cwd}</code>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="wizard-hint">
                    Choose the folder where your projects live so Invictus Link can run tasks safely
                    inside it.
                  </p>
                )}
                <button
                  type="button"
                  className="primary-button wizard-btn-inline"
                  onClick={() => void handlePickFolder()}
                  disabled={pickingFolder}
                >
                  <FolderOpen size={15} aria-hidden="true" />
                  <span>
                    {pickingFolder
                      ? "Opening folder picker…"
                      : setupState && setupState.workspaceFolders.length > 0
                        ? "Add Another Projects Folder"
                        : "Choose Your Projects Folder"}
                  </span>
                </button>
              </div>

              <div className="wizard-subcard">
                <div className="wizard-subcard-head">
                  <div className="wizard-subcard-title-row">
                    <KeyRound size={17} className="wizard-icon-accent" aria-hidden="true" />
                    <h3>AI Provider (Cursor or Free Local AI)</h3>
                  </div>
                  {setupState?.cursorAppDetected && (
                    <span className="wizard-badge-ok">
                      <Check size={12} /> Cursor Detected
                    </span>
                  )}
                </div>

                {setupState?.hasCursorKey ? (
                  <p className="wizard-hint-good">
                    ✓ Cursor API Key Saved ({setupState.cursorKeyMask ?? "••••"})
                  </p>
                ) : (
                  <p className="wizard-hint">
                    Paste your Cursor API key so your phone can drive Cursor Agent on this PC.
                  </p>
                )}

                {setupState?.envCursorKeyAvailable && !setupState.hasCursorKey && (
                  <button
                    type="button"
                    className="secondary-button wizard-btn-inline"
                    onClick={() => void handleImportEnvKey()}
                    disabled={savingKey}
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    <span>Import CURSOR_API_KEY from Windows Environment</span>
                  </button>
                )}

                <div className="wizard-key-row">
                  <div className="wizard-password-wrap">
                    <input
                      type={showCursorKey ? "text" : "password"}
                      className="wizard-input"
                      placeholder={
                        setupState?.hasCursorKey
                          ? "Enter a new Cursor API key to rotate…"
                          : "Paste CURSOR_API_KEY…"
                      }
                      value={cursorKeyInput}
                      onChange={(e) => setCursorKeyInput(e.target.value)}
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="wizard-eye-btn"
                      onClick={() => setShowCursorKey((v) => !v)}
                      aria-label={showCursorKey ? "Hide API key" : "Show API key"}
                    >
                      {showCursorKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <button
                    type="button"
                    className="primary-button wizard-btn-inline"
                    onClick={() => void handleSaveCursorKey()}
                    disabled={savingKey || !cursorKeyInput.trim()}
                  >
                    {savingKey ? "Saving…" : "Save Key"}
                  </button>
                </div>

                <div className="wizard-row-between">
                  <button
                    type="button"
                    className="wizard-link-btn"
                    onClick={() => void window.bridgeApi.openUrl("https://cursor.com/dashboard")}
                  >
                    <span>Get Key from Cursor Dashboard</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="secondary-button wizard-btn-inline"
                    onClick={() => void handleDetectLocalAi()}
                    disabled={detectingAi}
                  >
                    <Cpu size={14} aria-hidden="true" />
                    <span>{detectingAi ? "Scanning…" : "Detect Ollama / LM Studio ($0)"}</span>
                  </button>
                </div>

                {localAis.length > 0 && (
                  <div className="wizard-local-ai-row">
                    {localAis.map((ai) => (
                      <button
                        key={ai.type}
                        type="button"
                        className="secondary-button wizard-btn-inline"
                        onClick={() => void handleActivateLocalAi(ai.type)}
                        disabled={activatingAi === ai.type}
                      >
                        <Cpu size={14} aria-hidden="true" />
                        <span>
                          {activatingAi === ai.type
                            ? `Activating ${ai.label}…`
                            : localAiActivatedLabel === ai.label
                              ? `✓ Using ${ai.label}`
                              : `Use ${ai.label} (${ai.model})`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <p className="wizard-security-foot">
                  Your private Bridge Token was auto-generated and saved locally (0600). API keys
                  never leave this PC.
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="wizard-section">
              <div className="wizard-pair-grid">
                <div className="wizard-subcard">
                  <div className="wizard-subcard-title-row">
                    <Smartphone size={16} className="wizard-icon-accent" aria-hidden="true" />
                    <h3>First Time on Android?</h3>
                  </div>
                  <div className="qr-mode-tabs">
                    <button
                      type="button"
                      className={`log-pill ${downloadQrMode === "apk" ? "log-pill--active" : ""}`}
                      onClick={() => setDownloadQrMode("apk")}
                    >
                      InvictusLink.apk
                    </button>
                    <button
                      type="button"
                      className={`log-pill ${downloadQrMode === "tailscale" ? "log-pill--active" : ""}`}
                      onClick={() => setDownloadQrMode("tailscale")}
                    >
                      Tailscale App
                    </button>
                  </div>
                  <div className="qr-stage qr-stage--compact">
                    {apkQrs ? (
                      <img
                        src={downloadQrMode === "apk" ? apkQrs.apkQrDataUrl : apkQrs.tailscaleQrDataUrl}
                        alt={
                          downloadQrMode === "apk"
                            ? "Download InvictusLink APK QR"
                            : "Get Tailscale on Google Play QR"
                        }
                        className="qr-image qr-image--sm"
                      />
                    ) : (
                      <div className="qr-skeleton qr-skeleton--sm" />
                    )}
                  </div>
                  <p className="wizard-hint">
                    {downloadQrMode === "apk"
                      ? "Scan with your phone camera to download the latest InvictusLink.apk from GitHub Releases."
                      : "Install Tailscale on Android and sign into the same account as your PC."}
                  </p>
                </div>

                <div className="wizard-subcard">
                  <div className="wizard-subcard-head">
                    <div className="wizard-subcard-title-row">
                      <ShieldCheck size={16} className="wizard-icon-success" aria-hidden="true" />
                      <h3>Scan to Pair Instantly</h3>
                    </div>
                    {pairingQr && !phonePaired && (
                      <span className={`qr-countdown ${qrExpired ? "qr-countdown--expired" : ""}`}>
                        {qrExpired ? "Expired" : `Expires in ${formatCountdown(pairingQr.expiresAt, nowMs)}`}
                      </span>
                    )}
                  </div>

                  {phonePaired ? (
                    <div className="wizard-hero wizard-hero--success">
                      <CheckCircle2 size={24} className="wizard-icon-success" aria-hidden="true" />
                      <div className="wizard-hero-copy">
                        <p className="wizard-hero-title">Phone Paired &amp; Ready!</p>
                        <p className="wizard-hero-sub">
                          Your phone received a secure session token — continue to finish setup.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="qr-stage">
                        {pairingQr && !loadingQr ? (
                          <img
                            src={pairingQr.qrDataUrl}
                            alt="One-time Invictus Link pairing QR"
                            className={`qr-image ${qrExpired ? "qr-image--expired" : ""}`}
                          />
                        ) : (
                          <div className="qr-skeleton" aria-label="Generating one-time pairing QR" />
                        )}
                      </div>
                      <div className="wizard-row-between">
                        <code className="wizard-url-pill">
                          {pairingQr?.displayUrl ?? net?.recommendedUrl ?? "Starting bridge…"}
                        </code>
                        <button
                          type="button"
                          className="secondary-button wizard-btn-inline"
                          onClick={() => void generatePairingQr()}
                          disabled={loadingQr}
                        >
                          <RefreshCw size={13} aria-hidden="true" />
                          <span>Regenerate QR</span>
                        </button>
                      </div>
                      <p className="wizard-hint">
                        Single-use 120s ticket — open Invictus Link → <strong>Link</strong> →{" "}
                        <strong>Scan Pairing QR</strong>.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="wizard-subcard">
                <button
                  type="button"
                  className="wizard-collapse-toggle"
                  onClick={() => setShowManualFallback((v) => !v)}
                  aria-expanded={showManualFallback}
                >
                  <span>Manual Pairing Fallback (Copy URL &amp; Token)</span>
                  {showManualFallback ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </button>
                {showManualFallback && (
                  <div className="wizard-collapse-body">
                    <div className="wizard-inline-actions">
                      <button
                        type="button"
                        className="secondary-button wizard-btn-inline"
                        onClick={() => void handleCopyManualUrl()}
                      >
                        {copiedUrl ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedUrl ? "URL Copied" : "Copy Bridge URL"}</span>
                      </button>
                      <button
                        type="button"
                        className="secondary-button wizard-btn-inline"
                        onClick={() => void handleCopyManualToken()}
                      >
                        <KeyRound size={14} />
                        <span>Copy Pairing Token</span>
                      </button>
                    </div>
                    {copiedTokenNote && <p className="wizard-hint-good">{copiedTokenNote}</p>}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="wizard-section">
              <div className="wizard-hero wizard-hero--success">
                <Sparkles size={24} className="wizard-icon-success" aria-hidden="true" />
                <div className="wizard-hero-copy">
                  <p className="wizard-hero-title">You&apos;re Live!</p>
                  <p className="wizard-hero-sub">
                    Invictus Link is configured, private, and ready across desktop, browser, and Android.
                  </p>
                </div>
              </div>

              <div className="wizard-subcard">
                <ul className="wizard-checklist">
                  <li>
                    <CheckCircle2 size={16} className="wizard-icon-success" />
                    <span>
                      {net?.tailscaleRunning
                        ? `Tailscale Private Tunnel (${net.tailscaleIp})`
                        : net?.wireguardIp
                          ? `WireGuard Tunnel (${net.wireguardIp})`
                          : "Local Bridge Network Ready"}
                    </span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} className="wizard-icon-success" />
                    <span>
                      Workspace Ready (
                      {setupState?.workspaceFolders.length
                        ? `${setupState.workspaceFolders.length} folder${setupState.workspaceFolders.length === 1 ? "" : "s"}`
                        : "configure anytime in projects.json"}
                      )
                    </span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} className="wizard-icon-success" />
                    <span>Bridge Running on :{setupState?.port ?? 3003}</span>
                  </li>
                  <li>
                    <CheckCircle2
                      size={16}
                      className={phonePaired ? "wizard-icon-success" : "wizard-icon-accent"}
                    />
                    <span>{phonePaired ? "Phone Paired" : "Phone Pairing Skipped for now (pair anytime via QR)"}</span>
                  </li>
                </ul>

                <label className="wizard-checkbox-row">
                  <input
                    type="checkbox"
                    checked={autoStart}
                    onChange={(e) => void handleToggleAutoStart(e.target.checked)}
                  />
                  <span>Launch Invictus Link automatically when Windows starts</span>
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="wizard-footer">
          <div className="wizard-footer-left">
            {step > 1 ? (
              <button
                type="button"
                className="secondary-button wizard-btn-inline"
                onClick={() => {
                  setError(null);
                  setStatusNote(null);
                  setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : 1));
                }}
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                className="wizard-link-btn"
                onClick={() => void finishWizard(false)}
              >
                Skip setup for now
              </button>
            )}
          </div>

          <div className="wizard-footer-right">
            {step < 4 ? (
              <button
                type="button"
                className="primary-button wizard-btn-inline"
                onClick={() => {
                  setError(null);
                  setStatusNote(null);
                  setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : 4));
                }}
              >
                <span>{step === 3 && !phonePaired ? "Skip Pairing →" : "Continue →"}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="secondary-button wizard-btn-inline"
                  onClick={() => void finishWizard(false)}
                >
                  Go to Command Hub
                </button>
                <button
                  type="button"
                  className="primary-button wizard-btn-inline"
                  onClick={() => void finishWizard(true)}
                >
                  <Globe size={15} aria-hidden="true" />
                  <span>Open Desktop Web Workspace</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
