# Invictus Visual Design System

**Single Source of Truth:**
- **Design Tokens:** [`design/tokens.json`](../design/tokens.json) → compiled via `node scripts/generate-tokens.mjs` into:
  - `design/invictus-tokens.css` (universal standalone stylesheet for any Invictus web/Electron module)
  - `LinkBridge/src/styles/tokens.css` (Electron Desktop Command Hub)
  - `web/src/styles/tokens.css` (Bridge Web Workspace + Tailwind `@theme inline`)
  - `android/app/src/main/java/com/invictus/link/InvictusTokens.kt` (Android Jetpack Compose)
- **Visual Asset Library:** [`assets/manifest.json`](../assets/manifest.json) & [`assets/manifest.ts`](../assets/manifest.ts) → validated via `node scripts/generate-asset-manifest.mjs`.

> **Credits & License:** See [`ATTRIBUTIONS.md`](../ATTRIBUTIONS.md) and [`NOTICE`](../NOTICE) for project credits and MIT license terms.

---

## 1. Visual Identity & Design Philosophy

### Identity Name: **Meridian Precision / Celestial Monolith**

Invictus is engineered to feel like a **precision aerospace and scientific intelligence instrument** — combining the industrial restraint of luxury hardware (brushed titanium, sapphire optical glass, chamfered monolith geometry) with the calm clarity of deep-space observation.

**Core Principles:**
1. **Calm Authority Over Sci-Fi Noise:** Deep obsidian-midnight surfaces (`#0B0F17`) with disciplined negative space. Zero cluttered neon grids, zero glowing organic brains, zero generic robot heads.
2. **Optical Precision Lighting:** Directional upper-left (`135°`) studio rim illumination, hairline glass refractions in **Invictus Indigo (`#6678F2`)**, and surgical accents in **Celestial Copper (`#E09F4B`)**.
3. **One Ecosystem, Specialized Instruments:** Every Invictus branch shares the same dark sapphire circular meridian chassis, brushed platinum-titanium materiality, and proportional geometry, while owning a distinct central emblem and calibrated branch accent color.
4. **Legibility First:** Every theme combination (3 palettes × 2 modes = **6 themes**) is automatically verified against **WCAG 2.1 AA** contrast ratios at token compile time.

---

## 2. Color System

Never hardcode hex literals in UI components. Consume `--iv-*` CSS custom properties on Web/Electron or `InvictusBrand` / `LocalInvictusPalette` on Android.

### Selectable Ecosystem Palettes

| Palette | Personality | Card Radius | Primary Accent | Secondary Accent |
|---|---|---|---|---|
| **Invictus Meridian** *(Default)* | Midnight slate / crisp alabaster + Indigo & Copper | `14px` | `#6678F2` / `#4454D1` | `#E09F4B` / `#B46A18` |
| **Obsidian Command** | Pure obsidian / technical slate + Electric Blue & Cyan | `10px` | `#4F8BFF` / `#1D4ED8` | `#38BDF8` / `#0284C7` |
| **Solstice Atelier** | Warm espresso / ivory linen + Terracotta & Gold | `16px` | `#D4845A` / `#A9552C` | `#E2B25D` / `#9A6719` |

### Semantic Token Matrix (`design/tokens.json` v2.0.0)

| Semantic Token | Meridian Dark *(Default)* | Meridian Light | Obsidian Dark | Obsidian Light | Solstice Dark | Solstice Light |
|---|---|---|---|---|---|---|
| `surface.canvas` | `#0B0F17` | `#F6F8FC` | `#080B10` | `#F3F6FA` | `#13100E` | `#FAF7F2` |
| `surface.sidebar` | `#0F1522` | `#EEF2F9` | `#0C1018` | `#EAEFF6` | `#191512` | `#F2ECE3` |
| `surface.card` | `#141C2D` | `#FFFFFF` | `#111722` | `#FFFFFF` | `#211C18` | `#FFFFFF` |
| `surface.elevated` | `#1C263B` | `#F9FAFD` | `#182132` | `#F8FAFD` | `#2C2520` | `#F7F3EC` |
| `text.primary` | `#F2F5FC` | `#111827` | `#EEF2F8` | `#0F172A` | `#F5EFE9` | `#231D19` |
| `text.secondary` | `#9AA6C0` | `#4B5567` | `#92A0B8` | `#475569` | `#B5A596` | `#66594E` |
| `text.tertiary` | `#7E8BA6` | `#616D82` | `#77859E` | `#5C6B80` | `#968677` | `#74665A` |
| `accent.primary` | `#6678F2` | `#4454D1` | `#4F8BFF` | `#1D4ED8` | `#D4845A` | `#A9552C` |
| `accent.onPrimary` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#14110F` | `#FFFFFF` |
| `accent.secondary` | `#E09F4B` | `#B46A18` | `#38BDF8` | `#0284C7` | `#E2B25D` | `#9A6719` |
| `status.success` | `#34D399` | `#0E7A53` | `#22D399` | `#047857` | `#82B275` | `#3D6E35` |
| `status.warning` | `#F2B84B` | `#A66308` | `#F5B942` | `#B45309` | `#E0AC52` | `#A66912` |
| `status.danger` | `#F87171` | `#C23030` | `#F87171` | `#B91C1C` | `#DF7666` | `#B23E2E` |

> **Android Light-Mode Guard:** Primary filled controls MUST use `InvictusBrand.OnAccent` (`accent.onPrimary`), never `InvictusBrand.White`.

---

## 3. Typography

- **Primary UI Sans (`--iv-font-sans`):** `Inter` (100% self-hosted offline via `@fontsource/inter` on Web/Electron and `res/font/inter.ttf` on Android).
- **Display / Headings (`--iv-font-display`):** `Inter` (or `Space Grotesk` where available for telemetry HUDs like Insight), tight negative tracking (`-0.025em` to `-0.03em`).
- **Monospace / Technical (`--iv-font-mono`):** `JetBrains Mono` (`@fontsource/jetbrains-mono` offline on Web/Electron; system Monospace on Android). Always apply `font-variant-numeric: tabular-nums` (`fontFeatureSettings = "tnum"`) to latency metrics, token counts, timers, and spend figures.

| Role | Size | Line Height | Weight | Letter Spacing |
|---|---|---|---|---|
| `display` | `32px` (`2rem`) | `1.15` | `700` | `-0.03em` |
| `h1` | `24px` (`1.5rem`) | `1.20` | `700` | `-0.025em` |
| `h2` | `18.4px` (`1.15rem`) | `1.30` | `600` | `-0.015em` |
| `h3` | `15.2px` (`0.95rem`) | `1.35` | `600` | `-0.01em` |
| `body` | `14px` (`0.875rem`) | `1.58` | `400` | `0em` |
| `bodySm` | `13px` (`0.8125rem`) | `1.50` | `400` | `0em` |
| `label` | `11px` (`0.6875rem`) | `1.20` | `600` | `+0.10em` (uppercase) |
| `caption` | `12px` (`0.75rem`) | `1.40` | `500` | `+0.01em` |

---

## 4. Iconography & Ecosystem Module Identities

### Shared Visual DNA Rules
- **Container Canvas:** Deep midnight radial obsidian (`#0B0F17` → `#141C2D`).
- **Optical Meridian Ring:** Recessed dark sapphire-glass circular bezel centered with ≥16–19% outer safe padding so icons mask cleanly to Android circles/squircles, macOS rounded squares, and Windows `.ico` files.
- **Outer Orbital Arc:** Tapered brushed metallic accent arc sweeping around the meridian perimeter.
- **Standard UI Icon Scale (`--iv-icon-*`):** `xs: 14px`, `sm: 16px`, `md: 20px`, `lg: 24px`, `xl: 32px`, `2xl: 48px`, `hero: 64px`.
- **Small-Size Legibility Rule:** Every launcher icon must remain unmistakable at `32px` and `16px` on both Dark (`#0B0F17`) and Light (`#F6F8FC`) surfaces.

### Ecosystem Module Registry

| Module | Domain | Signature Emblem | Primary Accent | Secondary Accent | Master Asset |
|---|---|---|---|---|---|
| **Invictus** | Primary Ecosystem | Chamfered Titanium `IV` + Tilted Copper Orbit | `#6678F2` | `#E09F4B` | `assets/Applications/Invictus/icon-1024.png` |
| **Invictus Link** | Mobile/Web AI Bridge | Interlocking Titanium Quantum Bridge Arcs | `#6678F2` | `#E09F4B` | `assets/Applications/Link/icon-1024.png` |
| **Invictus Brain** | Cognition & CompanionHub | Faceted Sapphire-Titanium Icosahedral Prism | `#7B6CF6` | `#A5B4FC` | `assets/Applications/Brain/icon-1024.png` |
| **IDR** | Deep Research | Analytical Titanium Prism + Spectral Dispersion | `#38BDF8` | `#6678F2` | `assets/Applications/IDR/icon-1024.png` |
| **IDR Vault** | Secure Archive | 6-Blade Gunmetal Shutter + Gold Hex Core | `#E09F4B` | `#6678F2` | `assets/Applications/IDR-Vault/icon-1024.png` |
| **IDA** | Deep Aerospace | Swept Titanium Delta Spire + Orbital Arc | `#4F8BFF` | `#E09F4B` | `assets/Applications/IDA/icon-1024.png` |
| **IRIS-Lab** | Astronomy & Optics | Gold/Titanium Segmented Iris + Starlight Lens | `#2DD4BF` | `#E09F4B` | `assets/Applications/IRIS-Lab/icon-1024.png` |
| **Invictus Pulse** | Network Hub Monitor | Precision Emerald Telemetry Waveform + Radar | `#34D399` | `#6678F2` | `assets/Applications/Pulse/icon-1024.png` |
| **Invictus Insight** | Voice & Vision Co-Pilot | Sculpted Optical Aperture + Harmonic Bars | `#38BDF8` | `#6678F2` | `assets/Applications/Insight/icon-1024.png` |
| **Invictus Tree** | Growth Observatory | Titanium Trunk + Faceted Emerald/Gold Canopy | `#34D399` | `#E09F4B` | `assets/Applications/Tree/icon-1024.png` |

---

## 5. Imagery, Backgrounds & Overlays

- **UI Readability Scrims:** Whenever placing a photographic or procedural background behind UI cards, apply `--iv-gradient-backdrop-scrim` (or an equivalent soft overlay at 45–80% opacity) so text maintains ≥4.5:1 WCAG contrast.
- **Format Delivery:** Ship `.webp` (`quality=88–90`) for web/Electron UI surfaces (`15–60 KB` per 1080p backdrop) while preserving lossless `.png` masters in `assets/Backgrounds/`.
- **Theme Matching:** Never display a dark-space backdrop behind Light Mode cards without switching to `bg-meridian-atelier-light` (or `bg-mobile-meridian-light`).
- **Motion Restraint:** Guard all ambient canvas animations (`Starfield.tsx`), CSS transitions (`--iv-transition-*`), and SVG loaders (`invictus-orbital-spinner.svg`) with `prefers-reduced-motion: reduce`.

---

## 6. Component Visual Standards

- **Cards & Panels:** Background `--iv-surface-card`, `1px solid var(--iv-border-subtle)`, border radius `--iv-radius-card`, subtle elevation `--iv-shadow-card`.
- **Elevated Surfaces & Inputs:** Background `--iv-surface-elevated`, border `--iv-border-strong`, focus ring `2px solid var(--iv-accent-primary)` (`outline-offset: 2px`).
- **Primary Buttons:** Fill `--iv-accent-primary`, label `--iv-accent-onPrimary`, radius `--iv-radius-control`, minimum height `36–40px` on desktop (`48dp` touch target on Android).
- **Status Banners & Pills:** Use paired `--iv-{accent|success|warning|danger}-soft` fills with `--iv-*-soft-border` and semantic ink.
- **Empty States:** Center the appropriate theme illustration (`ill-workspace-ready-dark` / `ill-workspace-ready-light`) or brand mark with calm heading + 1–2 lines of guidance.
- **Module Headers:** Pair the 24–32px module icon (`icon.svg` or `icon-transparent-256.png`) with an uppercase tracked `label` eyebrow and bold `h1`/`h2` product title.

---

## 7. Extending Invictus: Adding New Modules & Assets

### Creating a New Ecosystem Module Identity
1. Register the module's `accent`, `secondary`, `name`, and `domain` under `modules` in `design/tokens.json`.
2. Design the module icon using the shared **Meridian Precision** template: `#0B0F17` obsidian radial canvas, centered recessed dark sapphire meridian ring (~64–70% diameter), brushed platinum-titanium central geometric symbol, and tapered outer orbital arc in the module's accent color.
3. Place initial explorations in `assets/Experimental/<module>/` and run a multi-size legibility check (`128px` down to `16px` on dark & light).
4. Once approved, export the complete production suite into `assets/Applications/<Module>/` (`icon-1024.png` through `icon-32.png`, `icon-transparent-512.png`, `icon-adaptive-foreground.png`, `icon.ico`, `icon.svg`).
5. Register the module in `scripts/generate-asset-manifest.mjs`, run `node scripts/generate-tokens.mjs` and `node scripts/generate-asset-manifest.mjs`, and verify zero contrast or missing-file errors.

---

## 8. Commands Reference

```powershell
# Compile design tokens + verify WCAG 2.1 AA contrast across all 6 themes
node scripts/generate-tokens.mjs

# Validate and regenerate the Invictus Asset Library manifest (JSON + TypeScript)
node scripts/generate-asset-manifest.mjs

# Rebuild the offline Web Workspace and sync into bridge/public/
node scripts/build-web-to-bridge.mjs
```
