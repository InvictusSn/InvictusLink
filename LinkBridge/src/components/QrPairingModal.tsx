import { useCallback, useEffect, useState } from "react";
import { Check, Copy, KeyRound, RefreshCw, X } from "lucide-react";
import type { PairingQrPayload } from "../../electron/preload";
import { IvLogo } from "./IvLogo";

interface QrPairingModalProps {
  url: string;
  onClose: () => void;
}

function formatCountdown(expiresAt: number, nowMs: number): string {
  const remainingSec = Math.max(0, Math.ceil((expiresAt - nowMs) / 1000));
  const m = Math.floor(remainingSec / 60);
  const s = remainingSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function QrPairingModal({ url, onClose }: QrPairingModalProps) {
  const [mode, setMode] = useState<"ticket" | "url-only">("ticket");
  const [ticketQr, setTicketQr] = useState<PairingQrPayload | null>(null);
  const [urlQrDataUrl, setUrlQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedTokenNote, setCopiedTokenNote] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadTicketQr = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await window.bridgeApi.createOneTimePairingQr(url);
      setTicketQr(payload);
      setNowMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate 1-scan pairing QR.");
    } finally {
      setLoading(false);
    }
  }, [url]);

  const loadUrlOnlyQr = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dataUrl = await window.bridgeApi.getQrDataUrl(url);
      setUrlQrDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate QR code.");
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    if (mode === "ticket") {
      void loadTicketQr();
    } else {
      void loadUrlOnlyQr();
    }
  }, [mode, loadTicketQr, loadUrlOnlyQr]);

  useEffect(() => {
    if (mode !== "ticket") return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const displayUrl = mode === "ticket" ? (ticketQr?.displayUrl ?? url) : url;
  const activeQr = mode === "ticket" ? ticketQr?.qrDataUrl : urlQrDataUrl;
  const expired = mode === "ticket" && ticketQr != null && nowMs >= ticketQr.expiresAt;

  const handleCopyUrl = async () => {
    const ok = await window.bridgeApi.copyText(displayUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleCopyToken = async () => {
    const res = await window.bridgeApi.copyManualToken();
    if (res.ok) {
      setCopiedTokenNote(`Copied token (clears in ${res.clearsInSec}s)`);
      window.setTimeout(() => setCopiedTokenNote(null), 4500);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-group">
            <IvLogo size={22} />
            <h2 id="qr-modal-title" className="modal-title">
              Pair Phone
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close pairing QR modal"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="qr-mode-bar">
          <div className="qr-mode-tabs">
            <button
              type="button"
              className={`log-pill ${mode === "ticket" ? "log-pill--active" : ""}`}
              onClick={() => setMode("ticket")}
            >
              1-Scan Ticket (120s)
            </button>
            <button
              type="button"
              className={`log-pill ${mode === "url-only" ? "log-pill--active" : ""}`}
              onClick={() => setMode("url-only")}
            >
              URL-only QR
            </button>
          </div>
          {mode === "ticket" && ticketQr && (
            <span className={`qr-countdown ${expired ? "qr-countdown--expired" : ""}`}>
              {expired ? "Expired" : `Expires in ${formatCountdown(ticketQr.expiresAt, nowMs)}`}
            </span>
          )}
        </div>

        <p className="modal-subtitle">
          {mode === "ticket"
            ? "Scan once in Invictus Link on Android to pair instantly — zero typing required."
            : "Fills in your bridge address only; enter your manual pairing code on your phone."}
        </p>

        <div className="qr-stage">
          {activeQr && !loading ? (
            <img
              src={activeQr}
              alt={`QR code for ${displayUrl}`}
              className={`qr-image ${expired ? "qr-image--expired" : ""}`}
            />
          ) : error ? (
            <div className="error-banner">{error}</div>
          ) : (
            <div className="qr-skeleton" aria-label="Generating QR code" />
          )}
        </div>

        {mode === "ticket" && (
          <button
            type="button"
            className="secondary-button"
            onClick={() => void loadTicketQr()}
            disabled={loading}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>{loading ? "Generating…" : "Regenerate QR"}</span>
          </button>
        )}

        <div className="url-row">
          <code className="modal-url">{displayUrl}</code>
          <button
            type="button"
            className="icon-button"
            onClick={() => void handleCopyUrl()}
            aria-label="Copy bridge URL"
            title="Copy bridge URL"
          >
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          </button>
        </div>

        {mode === "url-only" && (
          <div className="wizard-inline-actions">
            <button
              type="button"
              className="secondary-button wizard-btn-inline"
              onClick={() => void handleCopyToken()}
            >
              <KeyRound size={14} aria-hidden="true" />
              <span>{copiedTokenNote ?? "Copy Manual Pairing Token"}</span>
            </button>
          </div>
        )}

        <p className="modal-security-note">
          {mode === "ticket"
            ? "Single-use 120s pairing ticket — your master Bridge Token never leaves this PC."
            : "Contains bridge URL only — your pairing token stays private on this PC."}
        </p>
      </div>
    </div>
  );
}
