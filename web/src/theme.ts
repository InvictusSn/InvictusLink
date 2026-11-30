export type PaletteId = "meridian" | "obsidian" | "solstice";
export type ThemeMode = "dark" | "light";

export const PALETTE_KEY = "invictus.palette";
export const MODE_KEY = "invictus.themeMode";

export const PALETTE_OPTIONS: Array<{
  id: PaletteId;
  name: string;
  shortName: string;
  description: string;
}> = [
  {
    id: "meridian",
    name: "Invictus Meridian",
    shortName: "Meridian",
    description: "Midnight slate / crisp paper with indigo & copper accents",
  },
  {
    id: "obsidian",
    name: "Obsidian Command",
    shortName: "Obsidian",
    description: "Deep neutral obsidian / cool slate with electric blue accents",
  },
  {
    id: "solstice",
    name: "Solstice Atelier",
    shortName: "Solstice",
    description: "Warm espresso / ivory linen with terracotta & gold accents",
  },
];

export function loadPalette(): PaletteId {
  try {
    const raw = window.localStorage.getItem(PALETTE_KEY);
    if (raw === "meridian" || raw === "obsidian" || raw === "solstice") return raw;
  } catch {
    // ignore storage failures
  }
  return "meridian";
}

export function loadThemeMode(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(MODE_KEY);
    if (raw === "dark" || raw === "light") return raw;
  } catch {
    // ignore storage failures
  }
  return "dark";
}

export function applyTheme(palette: PaletteId, mode: ThemeMode): void {
  document.documentElement.dataset.palette = palette;
  document.documentElement.dataset.theme = mode;
  try {
    window.localStorage.setItem(PALETTE_KEY, palette);
    window.localStorage.setItem(MODE_KEY, mode);
  } catch {
    // ignore storage failures
  }
}
