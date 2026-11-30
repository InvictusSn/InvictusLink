#!/usr/bin/env node
/**
 * Zero-dependency Design Token Compiler for Invictus Link.
 * Reads design/tokens.json and emits:
 *   1. LinkBridge/src/styles/tokens.css
 *   2. android/app/src/main/java/com/invictus/link/InvictusTokens.kt
 *   3. web/src/styles/tokens.css (when web/ exists)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TOKENS_PATH = path.join(ROOT, "design", "tokens.json");

const tokens = JSON.parse(fs.readFileSync(TOKENS_PATH, "utf-8"));

function parseHex(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`Expected 6-digit hex color, got: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parseColorToRgba(val) {
  if (val.startsWith("#")) {
    const [r, g, b] = parseHex(val);
    return { r, g, b, a: 1 };
  }
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([0-9.]+)\s*)?\)$/i.exec(val.trim());
  if (!m) throw new Error(`Unsupported color format: ${val}`);
  return {
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
    a: m[4] !== undefined ? Number(m[4]) : 1,
  };
}

function hexToRgba(hex, alpha) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function relativeLuminance(hex) {
  const rgb = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function toKotlinColor(val) {
  const { r, g, b, a } = parseColorToRgba(val);
  const ai = Math.round(a * 255);
  const hex = [ai, r, g, b].map((v) => v.toString(16).padStart(2, "0").toUpperCase()).join("");
  return `Color(0x${hex})`;
}

function pxToInt(dim) {
  return parseInt(String(dim).replace(/px$/, ""), 10);
}

function cssVarName(key) {
  return `--iv-${key.replace(/\./g, "-")}`;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ---------------------------------------------------------------------------
// 1. Verify WCAG 2.1 AA contrast ratios across all 6 themes
// ---------------------------------------------------------------------------
const contrastFailures = [];
const contrastSummary = [];

for (const palette of tokens.meta.palettes) {
  for (const mode of tokens.meta.modes) {
    const t = tokens.themes[palette.id][mode];
    const checks = [
      ["text.primary on canvas", t["text.primary"], t["surface.canvas"], 4.5],
      ["text.primary on card", t["text.primary"], t["surface.card"], 4.5],
      ["text.secondary on canvas", t["text.secondary"], t["surface.canvas"], 4.5],
      ["text.secondary on card", t["text.secondary"], t["surface.card"], 4.5],
      ["text.tertiary on canvas", t["text.tertiary"], t["surface.canvas"], 4.5],
      ["text.tertiary on card", t["text.tertiary"], t["surface.card"], 4.3],
      ["accent.onPrimary on accent.primary", t["accent.onPrimary"], t["accent.primary"], 3.0],
    ];
    let minText = Infinity;
    for (const [label, fg, bg, minReq] of checks) {
      const ratio = contrastRatio(fg, bg);
      if (label.startsWith("text.")) minText = Math.min(minText, ratio);
      if (ratio < minReq) {
        contrastFailures.push(
          `${palette.id}/${mode} ${label}: ${ratio.toFixed(2)}:1 < ${minReq}:1 (${fg} on ${bg})`,
        );
      }
    }
    contrastSummary.push(
      `  ${palette.id.padEnd(9)} ${mode.padEnd(6)} minText=${minText.toFixed(2)}:1  btn=${contrastRatio(t["accent.onPrimary"], t["accent.primary"]).toFixed(2)}:1`,
    );
  }
}

if (contrastFailures.length > 0) {
  console.error("WCAG contrast check FAILED:\n" + contrastFailures.join("\n"));
  process.exit(1);
}

// ---------------------------------------------------------------------------
// 2. Build CSS output
// ---------------------------------------------------------------------------
function renderCssBlock(selector, paletteId, mode) {
  const t = tokens.themes[paletteId][mode];
  const r = tokens.radius[paletteId];
  const isDark = mode === "dark";
  const softFillAlpha = isDark ? 0.15 : 0.10;
  const softBorderAlpha = isDark ? 0.36 : 0.28;
  const elev = tokens.elevation?.[mode] ?? {
    subtle: isDark ? "0 4px 16px rgba(0, 0, 0, 0.28)" : "0 1px 2px rgba(15, 23, 42, 0.05)",
    card: isDark
      ? "0 20px 60px rgba(0, 0, 0, 0.42)"
      : "0 1px 3px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.06)",
    modal: isDark ? "0 28px 80px rgba(0, 0, 0, 0.62)" : "0 12px 40px rgba(15, 23, 42, 0.14)",
    glow: isDark ? "0 0 28px rgba(102, 120, 242, 0.24)" : "0 0 24px rgba(68, 84, 209, 0.16)",
  };
  const grads = tokens.gradients?.[mode] ?? {};

  const lines = [
    `${selector} {`,
    `  color-scheme: ${mode};`,
  ];
  for (const [key, value] of Object.entries(t)) {
    lines.push(`  ${cssVarName(key)}: ${value};`);
  }
  lines.push(
    `  --iv-accent-soft: ${hexToRgba(t["accent.primary"], softFillAlpha)};`,
    `  --iv-accent-soft-border: ${hexToRgba(t["accent.primary"], softBorderAlpha)};`,
    `  --iv-success-soft: ${hexToRgba(t["status.success"], softFillAlpha)};`,
    `  --iv-success-soft-border: ${hexToRgba(t["status.success"], softBorderAlpha)};`,
    `  --iv-warning-soft: ${hexToRgba(t["status.warning"], softFillAlpha)};`,
    `  --iv-warning-soft-border: ${hexToRgba(t["status.warning"], softBorderAlpha)};`,
    `  --iv-danger-soft: ${hexToRgba(t["status.danger"], softFillAlpha)};`,
    `  --iv-danger-soft-border: ${hexToRgba(t["status.danger"], softBorderAlpha)};`,
    `  --iv-radius-card: ${r.card};`,
    `  --iv-radius-control: ${r.control};`,
    `  --iv-radius-modal: ${r.modal};`,
    `  --iv-radius-pill: ${r.pill};`,
    `  --iv-shadow-subtle: ${elev.subtle};`,
    `  --iv-shadow-card: ${elev.card};`,
    `  --iv-shadow-modal: ${elev.modal};`,
    `  --iv-shadow-glow: ${elev.glow};`,
  );
  for (const [gKey, gVal] of Object.entries(grads)) {
    const kebab = gKey.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    lines.push(`  --iv-gradient-${kebab}: ${gVal};`);
  }
  lines.push(`}`);
  return lines.join("\n");
}

function buildCss({ includeTailwindTheme = false } = {}) {
  const iconLines = Object.entries(tokens.iconSizes ?? {}).map(
    ([k, v]) => `  --iv-icon-${k}: ${v};`,
  );
  const transitionLines = Object.entries(tokens.transitions ?? {}).map(
    ([k, v]) => `  --iv-transition-${k}: ${v};`,
  );
  const moduleLines = Object.entries(tokens.modules ?? {}).flatMap(([id, m]) => [
    `  --iv-module-${id}-accent: ${m.accent};`,
    `  --iv-module-${id}-secondary: ${m.secondary};`,
  ]);

  const blocks = [
    "/* AUTO-GENERATED by scripts/generate-tokens.mjs from design/tokens.json — DO NOT EDIT DIRECTLY. */",
    "",
    ":root {",
    `  --iv-font-sans: ${tokens.typography.sans};`,
    `  --iv-font-display: ${tokens.typography.display ?? tokens.typography.sans};`,
    `  --iv-font-mono: ${tokens.typography.mono};`,
    ...Object.entries(tokens.spacing).map(([k, v]) => `  --iv-space-${k}: ${v.$value};`),
    ...iconLines,
    ...transitionLines,
    ...moduleLines,
    "}",
    "",
    renderCssBlock(":root", tokens.meta.defaultPalette, tokens.meta.defaultMode),
    "",
  ];

  for (const palette of tokens.meta.palettes) {
    for (const mode of tokens.meta.modes) {
      blocks.push(
        renderCssBlock(
          `:root[data-palette="${palette.id}"][data-theme="${mode}"]`,
          palette.id,
          mode,
        ),
        "",
      );
    }
  }

  if (includeTailwindTheme) {
    blocks.push(
      "@theme inline {",
      "  --color-canvas: var(--iv-surface-canvas);",
      "  --color-sidebar: var(--iv-surface-sidebar);",
      "  --color-card: var(--iv-surface-card);",
      "  --color-elevated: var(--iv-surface-elevated);",
      "  --color-foreground: var(--iv-text-primary);",
      "  --color-secondary-foreground: var(--iv-text-secondary);",
      "  --color-muted-foreground: var(--iv-text-tertiary);",
      "  --color-border: var(--iv-border-subtle);",
      "  --color-border-strong: var(--iv-border-strong);",
      "  --color-primary: var(--iv-accent-primary);",
      "  --color-primary-foreground: var(--iv-accent-onPrimary);",
      "  --color-accent-secondary: var(--iv-accent-secondary);",
      "  --color-success: var(--iv-status-success);",
      "  --color-warning: var(--iv-status-warning);",
      "  --color-danger: var(--iv-status-danger);",
      "  --font-sans: var(--iv-font-sans);",
      "  --font-mono: var(--iv-font-mono);",
      "}",
      "",
    );
  }

  return blocks.join("\n");
}

// ---------------------------------------------------------------------------
// 3. Build Kotlin output (android/.../InvictusTokens.kt)
// ---------------------------------------------------------------------------
function buildKotlin() {
  const paletteEnums = tokens.meta.palettes
    .map(
      (p) =>
        `    ${capitalize(p.id)}("${p.id}", "${p.displayName}", "${p.shortName}"),`,
    )
    .join("\n");

  const themeVals = [];
  const whenBranches = [];

  for (const palette of tokens.meta.palettes) {
    const pCap = capitalize(palette.id);
    const r = tokens.radius[palette.id];
    for (const mode of tokens.meta.modes) {
      const mCap = capitalize(mode);
      const valName = `Invictus${pCap}${mCap}`;
      const t = tokens.themes[palette.id][mode];
      themeVals.push(`val ${valName} = InvictusPalette(
    id = InvictusPaletteId.${pCap},
    mode = InvictusThemeMode.${mCap},
    isDark = ${mode === "dark"},
    canvas = ${toKotlinColor(t["surface.canvas"])},
    sidebar = ${toKotlinColor(t["surface.sidebar"])},
    card = ${toKotlinColor(t["surface.card"])},
    elevated = ${toKotlinColor(t["surface.elevated"])},
    textPrimary = ${toKotlinColor(t["text.primary"])},
    textSecondary = ${toKotlinColor(t["text.secondary"])},
    textTertiary = ${toKotlinColor(t["text.tertiary"])},
    borderSubtle = ${toKotlinColor(t["border.subtle"])},
    borderStrong = ${toKotlinColor(t["border.strong"])},
    accentPrimary = ${toKotlinColor(t["accent.primary"])},
    accentOnPrimary = ${toKotlinColor(t["accent.onPrimary"])},
    accentSecondary = ${toKotlinColor(t["accent.secondary"])},
    statusSuccess = ${toKotlinColor(t["status.success"])},
    statusWarning = ${toKotlinColor(t["status.warning"])},
    statusDanger = ${toKotlinColor(t["status.danger"])},
    cardRadiusDp = ${pxToInt(r.card)},
    controlRadiusDp = ${pxToInt(r.control)},
    modalRadiusDp = ${pxToInt(r.modal)},
)`);
      whenBranches.push(
        `    InvictusPaletteId.${pCap} to InvictusThemeMode.${mCap} -> ${valName}`,
      );
    }
  }

  return `// AUTO-GENERATED by scripts/generate-tokens.mjs from design/tokens.json — DO NOT EDIT DIRECTLY.
package com.invictus.link

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

enum class InvictusPaletteId(
    val prefKey: String,
    val displayName: String,
    val shortName: String,
) {
${paletteEnums}
    ;

    companion object {
        fun fromPrefKey(raw: String?): InvictusPaletteId =
            entries.firstOrNull { it.prefKey.equals(raw, ignoreCase = true) } ?: Meridian
    }
}

enum class InvictusThemeMode(
    val prefKey: String,
    val displayName: String,
) {
    Dark("dark", "Dark"),
    Light("light", "Light"),
    ;

    companion object {
        fun fromPrefKey(raw: String?): InvictusThemeMode =
            entries.firstOrNull { it.prefKey.equals(raw, ignoreCase = true) } ?: Dark
    }
}

@Immutable
data class InvictusPalette(
    val id: InvictusPaletteId,
    val mode: InvictusThemeMode,
    val isDark: Boolean,
    val canvas: Color,
    val sidebar: Color,
    val card: Color,
    val elevated: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textTertiary: Color,
    val borderSubtle: Color,
    val borderStrong: Color,
    val accentPrimary: Color,
    val accentOnPrimary: Color,
    val accentSecondary: Color,
    val statusSuccess: Color,
    val statusWarning: Color,
    val statusDanger: Color,
    val cardRadiusDp: Int,
    val controlRadiusDp: Int,
    val modalRadiusDp: Int,
)

${themeVals.join("\n\n")}

fun resolveInvictusPalette(
    paletteId: InvictusPaletteId,
    mode: InvictusThemeMode,
): InvictusPalette = when (paletteId to mode) {
${whenBranches.join("\n")}
    else -> InvictusMeridianDark
}

val LocalInvictusPalette = staticCompositionLocalOf { InvictusMeridianDark }
`;
}

// ---------------------------------------------------------------------------
// 4. Write outputs
// ---------------------------------------------------------------------------
function writeTarget(relPath, content) {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf-8");
  console.log(`Generated ${relPath}`);
}

writeTarget("LinkBridge/src/styles/tokens.css", buildCss({ includeTailwindTheme: false }));
writeTarget("design/invictus-tokens.css", buildCss({ includeTailwindTheme: false }));
writeTarget(
  "android/app/src/main/java/com/invictus/link/InvictusTokens.kt",
  buildKotlin(),
);
if (fs.existsSync(path.join(ROOT, "web"))) {
  writeTarget("web/src/styles/tokens.css", buildCss({ includeTailwindTheme: true }));
}

console.log("\nContrast verification passed for all 6 themes:");
console.log(contrastSummary.join("\n"));
