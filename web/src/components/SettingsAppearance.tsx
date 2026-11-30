import { LogOut, Moon, Palette, QrCode, ShieldCheck, Sun } from "lucide-react";
import { PALETTE_OPTIONS, type PaletteId, type ThemeMode } from "../theme";
import { WEB_BRAND_ASSETS } from "../brandAssets";

interface SettingsAppearanceProps {
  palette: PaletteId;
  mode: ThemeMode;
  bridgeVersion: string;
  onPaletteChange: (p: PaletteId) => void;
  onModeChange: (m: ThemeMode) => void;
  onSignOut: () => void;
}

const SWATCH_MAP: Record<PaletteId, { dark: [string, string, string]; light: [string, string, string] }> = {
  meridian: {
    dark: ["#0B0F17", "#6678F2", "#E09F4B"],
    light: ["#F7F8FB", "#4758D6", "#B86E18"],
  },
  obsidian: {
    dark: ["#090A0D", "#4F8EF7", "#94A3B8"],
    light: ["#F4F6FA", "#2563EB", "#475569"],
  },
  solstice: {
    dark: ["#13100E", "#E07A48", "#D9A84E"],
    light: ["#FBF8F3", "#A9552C", "#9A6719"],
  },
};

export function SettingsAppearance({
  palette,
  mode,
  bridgeVersion,
  onPaletteChange,
  onModeChange,
  onSignOut,
}: SettingsAppearanceProps) {
  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-foreground m-0">
            Appearance &amp; Workspace Settings
          </h2>
          <p className="text-xs text-secondary-foreground mt-0.5 m-0">
            All 6 color palette and Dark/Light combinations are WCAG 2.1 AA verified and persisted locally.
          </p>
        </div>

        {/* Palette & Mode Card */}
        <section className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Palette size={16} className="text-primary" />
              <h3 className="text-sm font-semibold text-foreground m-0">Color Palette</h3>
            </div>
            <div className="inline-flex gap-1 p-1 rounded-[var(--iv-radius-control)] bg-sidebar border border-[var(--iv-border-subtle)]">
              <button
                type="button"
                aria-pressed={mode === "dark"}
                onClick={() => onModeChange("dark")}
                className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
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
                className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PALETTE_OPTIONS.map((opt) => {
              const selected = palette === opt.id;
              const swatches = SWATCH_MAP[opt.id][mode];
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onPaletteChange(opt.id)}
                  className={`p-3.5 rounded-[var(--iv-radius-card)] border text-left cursor-pointer transition ${
                    selected
                      ? "bg-elevated border-primary ring-1 ring-primary/40"
                      : "bg-sidebar border-[var(--iv-border-subtle)] hover:border-[var(--iv-border-strong)]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-2.5">
                    {swatches.map((hex) => (
                      <span
                        key={hex}
                        className="w-5 h-5 rounded-full border border-white/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <p className="text-xs font-semibold text-foreground m-0">{opt.name}</p>
                  <p className="text-[11px] text-secondary-foreground mt-1 m-0 leading-relaxed">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Session & Pairing Card */}
        <section className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck size={18} className="text-success shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-foreground m-0">Session Security &amp; Phone Pairing</p>
              <p className="text-xs text-secondary-foreground mt-0.5 m-0">
                Open <code className="iv-inline-code">/qr</code> on your PC to pair the Android app, or sign out to revoke this browser session immediately.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/qr"
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3.5 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-semibold text-foreground inline-flex items-center gap-1.5 no-underline hover:border-primary"
            >
              <QrCode size={13} />
              Open /qr
            </a>
            <button
              type="button"
              onClick={onSignOut}
              className="h-9 px-3.5 rounded-[var(--iv-radius-control)] border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                background: "var(--iv-danger-soft)",
                borderColor: "var(--iv-danger-soft-border)",
                color: "var(--iv-status-danger)",
              }}
            >
              <LogOut size={13} />
              Sign Out
            </button>
          </div>
        </section>

        {/* About Card */}
        <section className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-5 flex items-center gap-4">
          <img
            src={WEB_BRAND_ASSETS.appIcon.src}
            alt="Invictus Link"
            width={48}
            height={48}
            className="w-12 h-12 rounded-[12px] shrink-0"
          />
          <div>
            <h3 className="text-sm font-bold text-foreground m-0">
              Invictus Link Web Workspace · v{bridgeVersion}
            </h3>
            <p className="text-[11px] text-secondary-foreground mt-1 m-0">
              Your universe, your way.
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5 m-0">
              100% offline-bundled fonts &amp; UI · Strict Content Security Policy · Self-hosted PC Bridge
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
