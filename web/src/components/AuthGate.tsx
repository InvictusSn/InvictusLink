import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, Lock, Moon, ShieldCheck, Sun } from "lucide-react";
import { ApiError, bridgeApi } from "../api/bridgeClient";
import { IvLogo } from "./IvLogo";
import { PALETTE_OPTIONS, type PaletteId, type ThemeMode } from "../theme";
import { WEB_BRAND_ASSETS } from "../brandAssets";

interface AuthGateProps {
  palette: PaletteId;
  mode: ThemeMode;
  onPaletteChange: (p: PaletteId) => void;
  onModeChange: (m: ThemeMode) => void;
  onAuthenticated: (sessionToken: string) => void;
}

export function AuthGate({
  palette,
  mode,
  onPaletteChange,
  onModeChange,
  onAuthenticated,
}: AuthGateProps) {
  const [bridgeToken, setBridgeToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState(0);

  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryCountdown]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = bridgeToken.trim();
    if (!trimmed || loading || retryCountdown > 0) return;
    setLoading(true);
    setError(null);
    try {
      const { sessionToken } = await bridgeApi.login(trimmed);
      setBridgeToken("");
      onAuthenticated(sessionToken);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429 && err.retryAfterSec) {
          setRetryCountdown(err.retryAfterSec);
        }
        setError(
          err.status === 401
            ? "Invalid bridge token. Check BRIDGE_TOKEN in your PC bridge .env."
            : err.message,
        );
      } else {
        setError("Could not reach the PC bridge.");
      }
    } finally {
      setLoading(false);
    }
  };

  const backdropSrc =
    mode === "dark"
      ? WEB_BRAND_ASSETS.welcomeBackdrop.dark.src
      : WEB_BRAND_ASSETS.welcomeBackdrop.light.src;

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-6 bg-canvas text-foreground overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-70"
        style={{ backgroundImage: `url(${backdropSrc})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: "var(--iv-gradient-backdrop-scrim)" }}
      />
      <div className="relative z-10 w-full max-w-[420px] rounded-[var(--iv-radius-card)] bg-card/95 backdrop-blur-md border border-[var(--iv-border-subtle)] p-7 shadow-[var(--iv-shadow-modal)]">
        <div className="flex items-center gap-3 mb-2">
          <IvLogo size={34} />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Self-Hosted Workspace
            </p>
            <h1 className="text-xl font-bold tracking-tight text-foreground">Invictus Link</h1>
          </div>
        </div>
        <p className="text-sm text-secondary-foreground leading-relaxed mb-6">
          Sign in with your PC bridge token to exchange it for a revocable browser session.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="bridge-token-input"
              className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
            >
              Bridge Token
            </label>
            <div className="relative">
              <input
                id="bridge-token-input"
                type={showToken ? "text" : "password"}
                value={bridgeToken}
                onChange={(e) => setBridgeToken(e.target.value)}
                placeholder="Paste BRIDGE_TOKEN from bridge/.env"
                autoComplete="off"
                spellCheck={false}
                disabled={loading || retryCountdown > 0}
                className="w-full h-11 pl-3.5 pr-11 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-sm font-mono text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                aria-label={showToken ? "Hide bridge token" : "Show bridge token"}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-secondary-foreground hover:text-foreground cursor-pointer"
              >
                {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-[var(--iv-radius-control)] text-xs leading-relaxed border"
              style={{
                background: "var(--iv-danger-soft)",
                borderColor: "var(--iv-danger-soft-border)",
                color: "var(--iv-status-danger)",
              }}
            >
              {error}
              {retryCountdown > 0 && (
                <span className="block mt-1 font-mono tabular-nums font-semibold">
                  Locked for {retryCountdown}s (rate limited)
                </span>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || retryCountdown > 0 || !bridgeToken.trim()}
            className="w-full h-11 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition"
          >
            <Lock size={15} />
            <span>
              {loading
                ? "Authenticating…"
                : retryCountdown > 0
                  ? `Wait ${retryCountdown}s`
                  : "Sign in to Workspace"}
            </span>
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[var(--iv-border-subtle)] flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck size={14} className="text-success shrink-0" />
          <span>Exchanges once via /auth/login · API keys stay strictly on your PC</span>
        </div>

        <div className="mt-4 pt-4 border-t border-[var(--iv-border-subtle)] space-y-2">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[var(--iv-radius-control)] bg-sidebar border border-[var(--iv-border-subtle)]">
            {PALETTE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={palette === opt.id}
                onClick={() => onPaletteChange(opt.id)}
                className={`h-8 rounded-md text-xs font-semibold cursor-pointer transition ${
                  palette === opt.id
                    ? "bg-primary text-primary-foreground"
                    : "text-secondary-foreground hover:text-foreground"
                }`}
              >
                {opt.shortName}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-[var(--iv-radius-control)] bg-sidebar border border-[var(--iv-border-subtle)]">
            <button
              type="button"
              aria-pressed={mode === "dark"}
              onClick={() => onModeChange("dark")}
              className={`h-8 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === "dark"
                  ? "bg-primary text-primary-foreground"
                  : "text-secondary-foreground hover:text-foreground"
              }`}
            >
              <Moon size={13} />
              Dark
            </button>
            <button
              type="button"
              aria-pressed={mode === "light"}
              onClick={() => onModeChange("light")}
              className={`h-8 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === "light"
                  ? "bg-primary text-primary-foreground"
                  : "text-secondary-foreground hover:text-foreground"
              }`}
            >
              <Sun size={13} />
              Light
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
