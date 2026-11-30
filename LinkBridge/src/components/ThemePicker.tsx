import { Moon, Sun } from "lucide-react";

export type PaletteId = "meridian" | "obsidian" | "solstice";
export type ThemeMode = "dark" | "light";

export const PALETTE_STORAGE_KEY = "invictus.palette";
export const MODE_STORAGE_KEY = "invictus.themeMode";

const PALETTE_OPTIONS: Array<{ id: PaletteId; label: string }> = [
  { id: "meridian", label: "Meridian" },
  { id: "obsidian", label: "Obsidian" },
  { id: "solstice", label: "Solstice" },
];

const CANVAS_HEX: Record<PaletteId, Record<ThemeMode, string>> = {
  meridian: { dark: "#0B0F17", light: "#F6F8FC" },
  obsidian: { dark: "#080B10", light: "#F3F6FA" },
  solstice: { dark: "#13100E", light: "#FAF7F2" },
};

export function loadSavedPalette(): PaletteId {
  try {
    const raw = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    if (raw === "meridian" || raw === "obsidian" || raw === "solstice") return raw;
  } catch {
    // ignore storage failures
  }
  return "meridian";
}

export function loadSavedThemeMode(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (raw === "dark" || raw === "light") return raw;
  } catch {
    // ignore storage failures
  }
  return "dark";
}

export function applyThemeToDocument(palette: PaletteId, mode: ThemeMode): void {
  document.documentElement.dataset.palette = palette;
  document.documentElement.dataset.theme = mode;
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage failures
  }
  const bg = CANVAS_HEX[palette][mode];
  if (typeof window.bridgeApi?.setBackgroundColor === "function") {
    void window.bridgeApi.setBackgroundColor(bg);
  }
}

interface ThemePickerProps {
  palette: PaletteId;
  mode: ThemeMode;
  onPaletteChange: (next: PaletteId) => void;
  onModeChange: (next: ThemeMode) => void;
}

export function ThemePicker({
  palette,
  mode,
  onPaletteChange,
  onModeChange,
}: ThemePickerProps) {
  return (
    <div className="theme-picker" aria-label="Appearance">
      <div className="segmented-group" role="group" aria-label="Color palette">
        {PALETTE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`seg-btn ${palette === opt.id ? "seg-btn--active" : ""}`}
            aria-pressed={palette === opt.id}
            onClick={() => onPaletteChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="segmented-group segmented-group--mode" role="group" aria-label="Color mode">
        <button
          type="button"
          className={`seg-btn ${mode === "dark" ? "seg-btn--active" : ""}`}
          aria-pressed={mode === "dark"}
          onClick={() => onModeChange("dark")}
          title="Dark mode"
        >
          <Moon size={13} aria-hidden="true" />
          <span>Dark</span>
        </button>
        <button
          type="button"
          className={`seg-btn ${mode === "light" ? "seg-btn--active" : ""}`}
          aria-pressed={mode === "light"}
          onClick={() => onModeChange("light")}
          title="Light mode"
        >
          <Sun size={13} aria-hidden="true" />
          <span>Light</span>
        </button>
      </div>
    </div>
  );
}
