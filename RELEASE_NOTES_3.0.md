# Invictus Link v3.0 â€” Release Notes

**Public Release:** **v3.0**  
**Platforms:** Android (`minSdk 26` / Android 8.0+) Â· Desktop Web Workspace (Offline) Â· Windows Desktop Companion (`LinkBridge`) Â· Node.js PC Bridge  
**License:** MIT (Open Source & Self-Hosted)

---

## The Big Picture: v2.0 â†’ v3.0

Invictus Link v2.0 proved that you could control your PC's coding agent and AI models from a native Android app over your own VPN.

**Invictus Link v3.0 is a complete generational leap.** It transforms Invictus Link into a polished, commercial-grade **multi-platform ecosystem** â€” adding a brand-new offline **Desktop Web Workspace**, a **Windows System-Tray Desktop Companion (`LinkBridge`)**, a **ground-up Android Pure Canvas chat redesign**, **6 WCAG-verified themes**, **on-device voice**, **durable assistant memory**, an **80% smaller R8 APK**, and **5 rounds of independent OWASP security hardening**.

### v2.0 â†’ v3.0 at a Glance

| Metric | Invictus Link v2.0 | Invictus Link v3.0 |
| :--- | :--- | :--- |
| **User Surfaces** | Android App + CLI Bridge | **Android App + Offline Web Workspace + Electron Desktop Companion + Bridge** |
| **Android APK Size** | `16.35 MB` (unminified) | **`3.26 MB`** (**~80% smaller** with R8 minification & resource shrinking) |
| **Themes & Appearance** | 1 fixed dark navy theme | **6 selectable themes** (3 palettes Ã— Dark/Light, WCAG 2.1 AA verified) |
| **Streaming Architecture** | Polling only | **Live Server-Sent Events (SSE)** with automatic polling fallback |
| **Desktop Setup & Pairing** | Terminal-only bridge management | **One-click Windows Tray App** with QR pairing modal & live log viewer |
| **Conversation Memory** | Grok-only threads + Rules | **Multi-turn threads for all providers** + **Durable Memory** + Obsidian `[[Vault]]` |
| **Security Verification** | Baseline fail-closed auth | **24-item hardening pass + 5 independent OWASP audits + SHA-256 OTA verification** |
| **Automated Test Suite** | Manual regression checklist | **41 automated tests (29 Bridge security/API + 12 Android JVM) + GitHub Actions CI** |

---

## Everything New in v3.0

### 1. Redesigned Android App â€” Pure Canvas Chat & Modern Ergonomics
- **Pure Canvas Chat Viewport:** Removed heavy nested response cards so conversations flow cleanly edge-to-edge across the full width of your phone â€” giving Markdown prose, code blocks, and wide GFM tables maximum breathing room with zero clipped columns.
- **Auto-Expanding Pill Composer:** Replaced the bulky fixed-height prompt box with a sleek single-line floating pill (`Ask Invictusâ€¦`) that expands smoothly up to 6 lines as you type. Action buttons adapt dynamically to context: **Voice (`â‰‹`)** when empty â†’ **Send (`â†‘`)** while typing â†’ **Stop (`â– `)** while streaming.
- **Streamlined Top Bar & Bottom-Sheet Provider Switcher:** Condensed header chrome into a clean single-row bar with an instant **Provider Switcher Bottom Sheet** (`Auto Routing`, Cursor, Grok, Claude, OpenAI, Gemini, Ollama, LM Studio) and a tidy overflow menu for turn counts, Markdown export, and clear.
- **On-Device Voice Dictation & Playback:** Built-in Android Speech-to-Text dictation and Text-to-Speech reply playback (`LinkSpeechHelper`) â€” runs directly on your device with no third-party voice API needed.
- **Enhanced Markdown Renderer:** Full text selection (`SelectionContainer`), 1-tap **Copy** on fenced code blocks, horizontally scrollable bounded GFM tables, `*italic*`, `~~strikethrough~~`, `> blockquotes`, and sanitized clickable links.
- **Swipeable Activity Screen:** Smooth horizontal swipe (`HorizontalPager`) across **Today**, **Agent log**, and **Approvals**, synced with pull-to-refresh.
- **5-Category Settings & Full Provider Management:** Inline **Appearance** selector plus organized drill-down pages for **AI Providers & Routing** (inline `Test`, `Edit`, capability badges, password visibility toggles), **Assistant Identity** (`Standing Instructions` | `Durable Memory`), **App Updates & About**, and **Developer & Host Tools**.
- **Tablet, Foldable & Landscape Support:** Extracted clean `LinkViewModel` state architecture (survives screen rotation cleanly), added adaptive Material 3 `NavigationRail` on screens `â‰¥ 600dp`, and compact landscape chrome.
- **80% Smaller APK & SHA-256 OTA Verification:** R8 code shrinking + resource shrinking cut the APK from `16.35 MB` down to `3.26 MB`, and in-app OTA updates now cryptographically verify the APK's SHA-256 hash before installing.

---

### 2. Brand-New Offline Desktop Web Workspace (`web/`)
Open `http://127.0.0.1:3003` on your PC to launch a full desktop AI & agent command center â€” built with **React 19 + TypeScript + Vite 6 + Tailwind CSS v4**, **100% offline** (zero external CDNs, bundled Inter & JetBrains Mono fonts):
- **Three-Column Command Layout:** Collapsible navigation & PC Sessions sidebar on the left, live multi-turn Markdown chat in the center, and a collapsible **Bridge Inspector** (`Ctrl+\`) on the right.
- **Provider Studio:** Add, edit, rotate API keys, test live connectivity, toggle Auto Routing, and run one-click **LAN/localhost discovery** for Ollama and LM Studio.
- **Unified Management Views:** Dedicated views for **Approvals**, **Rules & `[[Vault]]` Memory**, **Spending & Cache Savings**, and **Appearance (all 6 themes)**.
- **Keyboard-First Command Palette (`Ctrl+K`):** Jump to any view (`Ctrl+1..6`), toggle themes (`Ctrl+Shift+T`), or toggle the Bridge Inspector (`Ctrl+\`) without touching the mouse.
- **Hardened Auth Gate:** Token login with `429` lockout countdown, `sessionStorage`-only token persistence, and full client state/history wipe on sign-out or `401`.

---

### 3. Brand-New Electron Desktop Companion (`LinkBridge`) & 2-Minute Setup Wizard
Shipped publicly for the first time as a standalone Windows portable app (`Invictus Link.exe`) + open source â€” no terminal, no Node.js install, and no manual `.env` editing required:
- **Automated 4-Step First-Run Setup Wizard:**
  - **Tailscale Auto-Detect & 1-Click Install:** Automatically detects your PC's Tailscale IPv4 (`100.64.0.0/10`) or installs Tailscale via `winget` in 1 click (with an Advanced toggle for self-hosted WireGuard / Pi hubs and optional Private-profile Windows Firewall setup).
  - **Zero-Notepad Configuration:** Auto-generates a strong cryptographic `BRIDGE_TOKEN` (`0o600`), lets you pick your code folder via native Windows folder dialog, saves your Cursor API key securely (or detects local Ollama / LM Studio in 1 click), and optionally enables auto-start on Windows boot.
- **1-Scan Instant Phone Pairing (Expiring Single-Use Tickets):** Generates a temporary, single-use **120-second pairing QR** (`POST /auth/pairing-ticket`, loopback-only) so Android pairs in one camera scan with **zero manual token typing** â€” while keeping the permanent `BRIDGE_TOKEN` strictly off the renderer and out of static QR codes.
- **Dual-Mode Interface:** Compact control card when narrow; full **2-column Command Hub** when expanded (`â‰¥ 800px`) with one-click Bridge start/restart, Web Workspace launch, live sanitized logs, Security Strip, and 6-theme picker.
- **Windows System Tray & Native Approval Alerts:** Minimize/close cleanly to the System Tray and receive native Windows desktop notifications whenever a risky command awaits approval.
- **Hardened Electron Architecture:** Strict `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, IPC sender allowlisting on every handler, and `BRIDGE_TOKEN` kept strictly inside the main process.

---

### 4. Shared Multi-Platform Design System & 6 Themes (`design/`)
- **Single Source of Truth:** Canonical W3C design tokens in `design/tokens.json` compiled automatically into Android (`InvictusTokens.kt`), Desktop Web (`web/src/styles/tokens.css`), and Electron (`LinkBridge/src/styles/tokens.css`).
- **3 Selectable Palettes Ã— Dark & Light Mode:**
  - **Invictus Meridian** *(Default)* â€” Dark & Light
  - **Obsidian Command** â€” Dark & Light
  - **Solstice Atelier** â€” Dark & Light
- **Automated WCAG 2.1 AA Verification:** Every theme's contrast ratio is checked automatically during build (`4.80:1`+ minimum text contrast).
- **Unified Brand Identity:** Crisp new **Invictus IV-Orbit** vector emblem across Android, Electron, Web Workspace, and `/qr`.

---

### 5. Smarter PC Bridge & AI Capabilities (`bridge/`)
- **Multi-Turn Threads Across Every Provider (`chatThreads.ts`):** Persistent per-`(project, provider)` conversation threads with automatic 12k-token compaction so OpenAI, Claude, Gemini, Ollama, and LM Studio all support continuous multi-turn chats alongside Grok.
- **Live SSE Streaming (`GET /tasks/:taskId/stream`):** Header-authenticated Server-Sent Events streaming with mid-stream session revocation checks, heartbeats, and safe connection cleanup.
- **Per-Assistant Durable Memory (`assistantMemory.ts`):** Store remembered facts separately from standing Rules, scoped per provider or session.
- **Provider Edit API (`PATCH /api/providers/:id`):** Update provider models, names, base URLs, and rotate keys cleanly without exposing plaintext keys.
- **Image Generation (`imageRoutes.ts`):** Generate images via OpenAI or local OpenAI-compatible servers, saved safely into session `attachments/generated/` with magic-byte validation and SSRF defenses.
- **Local Model Auto-Discovery (`localDiscover.ts`):** Fast, cancelable scan on your PC/LAN for Ollama (`:11434`) and LM Studio (`:1234`).
- **Outbound Drafts & MCP Catalog (`outboundDrafts.ts`, `mcpCatalog.ts`):** Draft-only architecture for calendar, email, and MCP integrations â€” nothing executes until explicitly approved.
- **Pending Approval Deny (`POST /admin/pending-approvals/:taskId/deny`):** Cleanly deny risky commands and unblock the queue immediately.

---

### 6. Security, Privacy & Reliability Hardening
Completed a **24-item engineering audit** plus **5 independent OWASP security review rounds**:
- **Fail-Closed Path Canonicalization:** Rejects Windows cross-drive, UNC paths, sibling-prefix tricks, dangling symlinks/junctions, null bytes, and Windows reserved filenames (`CON`, `NUL`, `PRN`, etc.).
- **Auth & Brute-Force Hardening:** SHA-256 `timingSafeEqual` checks, coupled IP rate limiting (`/auth/login` + authenticated routes), instant `POST /auth/logout` revocation, `0o600` atomic session/provider storage, and hashed token fingerprints in logs.
- **SSRF & Injection Defenses:** Validates provider base URLs and image downloads against private/local IPs (including IPv4-mapped IPv6) with `redirect: "error"`; `/qr` strictly allowlists hosts/ports/schemes with `default-src 'none'` CSP; Markdown renderer blocks unsafe URLs and raw HTML.
- **Expanded Risky-Command Guardrails:** Catches destructive `git`, shell, and PowerShell patterns and holds them behind approval gates.
- **Reliability & Performance:** Fixed Windows singleton bridge lock races, eliminated Android main-thread stalls, added background `ON_STOP` battery-saving polling pauses, bounded task history pruning, and added **GitHub Actions CI** running **29 Bridge security/API tests** + **12 Android unit tests** on every push.

---

## How to Install or Upgrade

### Upgrading from Invictus Link v2.0
1. **Update your PC Bridge** (or switch to the new `Invictus Link.exe` Desktop Companion from this release).
2. **Build/restart the bridge** so the new v3.0 Web Workspace, SSE streaming, and security endpoints are active.
3. **Update the Android app:** Either install the v3.0 `InvictusLink.apk` directly, or use **Settings â†’ App Updates â†’ Check for update â†’ Install** once your bridge serves the v3.0 APK.

### New to Invictus Link?
1. Download **`InvictusLink.apk`** (Android) and **`Invictus Link.exe`** (Windows) from this release â€” or clone the repo and follow [START_HERE.txt](START_HERE.txt).
2. Connect your phone and PC over **Tailscale** ([TAILSCALE_SETUP.md](docs/TAILSCALE_SETUP.md)) or **WireGuard** ([RASPBERRY_PI_VPN_HUB.md](docs/RASPBERRY_PI_VPN_HUB.md)).
3. Pair once via QR or pairing code, and start shipping from your pocket.

---

## Credits & License

Created by **Seth Naasko**. See [ATTRIBUTIONS.md](ATTRIBUTIONS.md) and [NOTICE](NOTICE) for full credits and derivative attribution guidance.  
Licensed under the **MIT License** â€” fork it, customize it, make it yours.
