<div align="center">

# Invictus Link

### Your PC AI & Coding Agent. In Your Pocket.

**Native Android App · Offline Desktop Web Workspace · Windows Desktop Companion**  
Run **Cursor**, **xAI Grok**, **Claude**, **OpenAI**, **Gemini**, or local **Ollama / LM Studio** on **your own PC**, over **your private VPN** — with zero cloud middleman.

[![Release](https://img.shields.io/github/v/release/InvictusSn/InvictusLink?label=Release&color=6678F2)](https://github.com/InvictusSn/InvictusLink/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-34D399.svg)](LICENSE)
[![Security](https://img.shields.io/badge/Security-5%20OWASP%20Audits%20%C2%B7%2038%20Tests-34D399)](#-security--privacy-built-for-zero-blind-trust)
[![Android 8+](https://img.shields.io/badge/Android-8.0%2B%20(API%2026%2B)-34D399)](https://github.com/InvictusSn/InvictusLink/releases)
[![Release APK](https://img.shields.io/badge/Release%20APK-3.26%20MB%20(R8)-6678F2)](https://github.com/InvictusSn/InvictusLink/releases)
[![Themes](https://img.shields.io/badge/Themes-6%20WCAG%20AA-E09F4B)](#-6-handcrafted-themes)

**[Download v3.0](https://github.com/InvictusSn/InvictusLink/releases) · [What's New in v3.0](RELEASE_NOTES_3.0.md) · [Security Architecture](#-security--privacy-built-for-zero-blind-trust) · [Quick Start](#-quick-start)**

</div>

---

## See Invictus Link v3 in Action

<!--
  PUBLISH TIP (Delete this comment once uploaded):
  Open README.md in GitHub's web editor and drag-and-drop `showcase/invictus-link-showcase-1080p.mp4`
  right here. GitHub will insert a `https://github.com/user-attachments/assets/...` link that renders
  as a crisp 1080p HTML5 video player directly inside the README!
-->

![Invictus Link v3 Product Showcase](docs/media/invictus-link-showcase-github.gif)

---

## What Is Invictus Link?

Most AI companion apps lock you into hosted cloud agents, remote sandboxes, and monthly subscriptions.

**Invictus Link is built differently:** a **self-hosted, local-first ecosystem** that connects your phone directly to the AI models and coding agents running on **your own computer**, over **your own private network** (Tailscale or WireGuard).

> **Your phone → Your private VPN → Your PC Bridge → Your AI & Code.**

Invictus Link is an **independent open-source project (MIT)**. It is not affiliated with, endorsed by, or sponsored by any third-party IDE or AI vendor.

---

## Highlights in v3.0

Invictus Link v3 is a ground-up modernization across **visual polish, onboarding simplicity, and defense-in-depth security** — turning v2's Android app + CLI bridge into a unified, audited three-surface platform.

| Pillar | What You Get in v3.0 |
| :--- | :--- |
| **Android App** *(Native Kotlin / Compose)* | Full-width **Pure Canvas** chat, auto-expanding pill composer, bottom-sheet provider switcher, on-device **Voice dictation & TTS**, swipeable Activity tabs, adaptive tablet/foldable rail, and an **80% smaller R8 APK (3.26 MB)** with **SHA-256 verified OTA updates**. |
| **Desktop Web Workspace** *(New in v3!)* | A complete, **100% offline React 19 workspace** served straight from your PC bridge at `http://127.0.0.1:3003` — 3-column layout, live SSE streaming, Provider Studio, `Ctrl+K` Command Palette, Approvals, Rules & `[[Vault]]`, Spending dashboard, and collapsible Bridge Inspector. |
| **LinkBridge Desktop Companion** *(New in v3!)* | Sandboxed **Electron companion app** (`Invictus Link.exe` for Windows) with a **2-minute First-Run Setup Wizard** (Tailscale auto-detect & 1-click install, folder picker, auto-generated `BRIDGE_TOKEN`), **1-scan expiring QR pairing**, System Tray controls, live sanitized logs, and native desktop approval alerts. |
| **Security & Hardening** *(Major v3 Overhaul!)* | **24 baseline security & reliability fixes + 5 independent OWASP audit rounds** — fail-closed path jailing, single-use 120s pairing tickets, timing-safe auth & coupled rate limits, SSRF defenses, strict offline CSP, sandboxed Electron IPC, biometric approval gates, and **38 automated security & unit tests** in CI. |
| **6 Unified Themes** *(New in v3!)* | Powered by one canonical W3C token source (`design/tokens.json`): **Invictus Meridian**, **Obsidian Command**, and **Solstice Atelier** in both **Dark** and **Light** modes — all **WCAG 2.1 AA contrast-verified**. |

---

## Security & Privacy — Built for Zero Blind Trust

Giving your phone remote control over an AI coding agent on your PC demands real engineering discipline — not hand-waving. **Security hardening was treated as a first-class pillar of Invictus Link v3**, undergoing a **24-item baseline audit** followed by **5 independent clean-slate OWASP security review rounds** across the PC Bridge, Web Workspace, Electron Companion, and Android app. Every Critical, High, Medium, and Low finding was patched and locked down with automated regression tests.

### Defense-in-Depth Architecture

| Security Layer | How Invictus Link v3 Protects You |
| :--- | :--- |
| **Zero Cloud Middleman** | No Invictus servers ever sit between your phone and your PC. Traffic flows directly over your own **Tailscale** or **WireGuard** private VPN tunnel. |
| **PC-Only API Keys & Secrets** | All AI provider keys (`CURSOR_API_KEY`, Grok, Claude, OpenAI, Gemini) live strictly on your PC with **`0o600` atomic writes**. Keys are never stored in the Android APK, never echoed in plaintext (masked tails only), and redacted from logs. |
| **Auto-Generated Token & 1-Scan Ephemeral Pairing** | Your master `BRIDGE_TOKEN` is auto-generated with 192-bit cryptographic entropy, **never crosses Electron IPC** to the renderer, and **never appears in static QR codes**. Instead, 1-scan QR pairing uses **loopback-issued, single-use 120-second tickets** stored in memory only as SHA-256 hashes and burned immediately on first scan. |
| **Fail-Closed Auth & Brute-Force Protection** | Unset `BRIDGE_TOKEN` refuses all authenticated requests. Logins and pairing tickets use **SHA-256 `timingSafeEqual`** checks, **coupled IP `429` rate limiting** across auth & API routes, instant revocation (`POST /auth/logout`), `EncryptedSharedPreferences` (`allowBackup=false`) on Android, and **`sessionStorage`-only** web tokens (wiped on Sign Out or `401`). |
| **Fail-Closed Filesystem Path Jailing** | Every workspace operation, upload, generated image, Markdown export, and Obsidian `[[Vault]]` note runs through a canonical ancestor-walking path jail (`isPathInsideRoot`) — blocking **symlink & dangling-junction escapes, Windows cross-drive/UNC paths, sibling-prefix tricks, null bytes, and Windows reserved filenames** (`CON`, `NUL`, `PRN`, etc.). |
| **Biometric & Manual Approval Gates** | Risky shell, PowerShell, and destructive `git` commands (such as force pushes or hard resets) pause automatically in `awaiting_approval` until you explicitly **Approve** or **Deny** from your phone or desktop. Outbound MCP, email, and calendar actions follow a **draft-first, approve-to-send** model. |
| **Hardened Offline Web & Sandboxed Electron** | The Web Workspace runs **100% offline** with strict CSP (`default-src 'self'`, `font-src 'self'`, `frame-ancestors 'none'`, zero external CDNs), explicit local CORS allowlisting, header-only SSE auth with mid-stream session revocation, and sanitized Markdown (no raw HTML, image `src` blocked). `LinkBridge` enforces **`sandbox: true`**, **`contextIsolation: true`**, **`nodeIntegration: false`**, IPC sender verification on every handler, zero `shell: true` calls, and secret-redacted logs. |
| **SSRF, `/qr` & Cryptographic OTA Integrity** | Provider base URLs and image downloads validate against private/metadata IPs (including IPv4-mapped IPv6) with `redirect: "error"`. The `/qr` route enforces a strict host/port/scheme allowlist with `default-src 'none'` CSP. Android verifies the live **SHA-256 checksum** from `/download/latest.json` before installing any OTA APK update. |

### What Changed Under the Hood Since v2.0
- **26 automated Bridge security & API integration tests** (`bridge/test/security-and-api.test.mjs`) + **12 Android JVM unit tests** (`LinkUnitTests.kt`) continuously verified in GitHub Actions CI.
- **Upgraded pairing security:** Replaced manual token typing with single-use, 2-minute expiring loopback pairing tickets — safer *and* faster.
- **Closed subtle Windows & web attack surfaces:** Hardened symlink/junction containment, Windows reserved-name sanitization, pre-auth body parser ordering, header-only SSE authentication, `POST /admin/pending-approvals/:taskId/deny`, and `Private`-profile-only Windows Firewall setup.

> **Operator Rule:** Invictus Link is built for **private VPN use** (Tailscale or WireGuard). Never port-forward TCP `3003` directly to the public internet. Read [SECURITY.md](SECURITY.md) for the full threat model and responsible disclosure policy.

---

## Key Capabilities

### Multi-Provider Routing & Zero-Cost Local AI
- Connect **Cursor** (full PC coding agent), **xAI / Grok**, **Anthropic Claude**, **OpenAI**, **Google Gemini**, **Ollama**, **LM Studio**, or any **OpenAI-compatible** endpoint.
- Switch providers on the fly from the bottom sheet, or enable **Auto Routing** (coding & repo tasks → Cursor, web/X research → Grok, quick questions → local models when online).
- **One-click LAN Discovery** automatically detects Ollama (`:11434`) and LM Studio (`:1234`) servers running on your PC or local network.
- **Persistent Multi-Turn Threads & Durable Memory:** Every provider keeps isolated per-session history with automatic compaction, plus optional **Standing Instructions (Rules)**, **Obsidian `[[Vault]]` references**, and **Durable Memory**.
- **Grok Prompt Caching & Live Cost Tracking:** Built-in `x-grok-conv-id` append-only threads, live per-model spending charts, local-model savings estimates, and optional daily/monthly spend caps with phone alerts.

### Built for Real Work From Your Phone
- **Pure Canvas Mobile Chat:** Maximum vertical reading room with edge-to-edge Markdown, syntax-highlighted code blocks with 1-tap **Copy**, and horizontally scrollable GFM tables with zero clipping.
- **Auto-Expanding Pill Composer:** Starts as a clean single-line pill (`Ask Invictus…`) and expands smoothly up to 6 lines as you type, morphing cleanly between **Voice (`≋`)**, **Send (`↑`)**, and **Stop (`■`)**.
- **On-Device Voice Mode:** Dictate prompts and listen to replies using Android's on-device speech engine — no extra cloud voice keys required.
- **Attachments, Prompt Library & Image Gen:** Attach up to 10 photos/files per prompt, reuse `{{variable}}` templates, generate images into your session folder, and export any thread to Markdown on your PC or phone share sheet.

### 6 Handcrafted Themes
Every surface — **Android**, **Desktop Web Workspace**, and **LinkBridge Companion** — shares the exact same design tokens:
1. **Invictus Meridian** *(Default)* — Dark & Light *(deep midnight slate, indigo accent, warm amber highlights)*
2. **Obsidian Command** — Dark & Light *(tactical high-contrast obsidian & crisp electric blue)*
3. **Solstice Atelier** — Dark & Light *(warm espresso / editorial parchment & terracotta)*

---

## Why Invictus Link?

| | Hosted Cloud Companion Apps | Invictus Link v3 |
| :--- | :--- | :--- |
| **Where the agent runs** | Vendor cloud servers | **Your own PC** — your repos, tools, and local models |
| **API keys & credentials** | Stored in third-party clouds | **PC only (`0o600`)** — never shipped to the phone |
| **Network path** | Public vendor relay | **Your private VPN** (Tailscale or WireGuard) |
| **Dangerous commands** | Often run unattended | **Biometric & manual approval gates** before execution |
| **Desktop & mobile sync** | Fragmented or browser-only | **Native Android + Offline Web Workspace + Electron Tray App** |
| **Security auditability** | Closed black box | **MIT Open Source + 5 OWASP audits + 38 automated tests** |

---

## Architecture

```text
┌───────────────────────────┐         Private VPN Only          ┌──────────────────────────────────────────┐
│   Android App (Kotlin)    │   (Tailscale / WireGuard Tunnel)  │              Your PC (:3003)             │
│  • Pure Canvas Chat       │ ◄───────────────────────────────► │  • Node.js / Express PC Bridge           │
│  • 1-Scan QR Pairing      │    Bearer Session + SSE Stream    │  • Offline React 19 Web Workspace (/)    │
│  • Voice STT / TTS        │                                   │  • Sandboxed LinkBridge Companion (Tray) │
│  • Biometric Approvals    │                                   │  • PC-Only Keys & Path-Jailed Workspaces │
│  • SHA-256 OTA Updates    │                                   └────────────────────┬─────────────────────┘
└───────────────────────────┘                                                        │
                                                                 ┌───────────────────┴───────────────────┐
                                                                 ▼                                       ▼
                                                       Local Coding & AI                       Cloud AI Providers
                                                (Cursor, Ollama, LM Studio)             (Grok, Claude, OpenAI, Gemini)
```

---

## Quick Start

### Option A — 2-Minute Guided Setup on Windows (Recommended)
No terminal, no Node.js install, and no `.env` editing required:

1. **Download `Invictus Link.exe`** from [Releases](https://github.com/InvictusSn/InvictusLink/releases) and double-click it — the **First-Run Setup Wizard** launches automatically:
   - **Step 1 · Private Network:** Auto-detects **Tailscale** on your PC (or installs it in 1 click) — with an Advanced toggle for self-hosted **WireGuard / Pi Hub** and optional `Private`-only Windows Firewall setup.
   - **Step 2 · Code & AI:** Pick your projects folder with a native folder dialog and paste your **Cursor API Key** (or click **Detect Local Ollama / LM Studio** for free local AI). Your `BRIDGE_TOKEN` is generated automatically and saved locally (`0o600`).
   - **Step 3 · 1-Scan Phone Pairing:** Scan the in-wizard QR to grab **`InvictusLink.apk`** (Android 8.0+), then scan the **single-use 2-minute Pairing QR** in the app — **paired in 3 seconds with zero manual typing**.
   - **Step 4 · Launch:** Click **Open Desktop Web Workspace** (`http://127.0.0.1:3003`) or start chatting from your phone!

### Option B — Run From Source (Developer CLI)
```bash
# 1. Generate shared design tokens and build the offline Web Workspace into the bridge
node scripts/build-web-to-bridge.mjs

# 2. Install, configure, and start the PC Bridge
cd bridge
npm install
cp .env.example .env   # Set BRIDGE_TOKEN (required) and optional provider keys
npm run build
npm start
```

> **Pro tip:** Clone this repo, open it in **Cursor**, and ask:
> *"Scan the workspace and walk me through setting up Invictus Link."*
> Cursor will guide you step-by-step for your machine.

For detailed walkthroughs, start with [START_HERE.txt](START_HERE.txt), [PC_BRIDGE_SETUP.md](docs/PC_BRIDGE_SETUP.md), or [FIRST_INSTALL_AND_UPDATES.md](docs/FIRST_INSTALL_AND_UPDATES.md).

---

## Make It Yours (Self-Updating Workflow)

Because Invictus Link connects directly to the coding agent on your PC, you aren't locked into someone else's roadmap — **you can literally text the app a new feature and watch it rewrite, compile, and update itself**:

1. Text your PC agent a tweak from your phone (a brand-new color palette, custom shortcut, or whole new screen).
2. Your PC agent edits the code, verifies contrast & tests (**38/38**), compiles a **3.26 MB R8 APK**, and publishes it to your local bridge.
3. Tap **Settings → Install Update** on your phone (SHA-256 verified before install) — your new feature is live in seconds, with zero USB cable or app store wait.

<!--
  PUBLISH TIP (Delete this comment once uploaded):
  Open README.md in GitHub's web editor and drag-and-drop `showcase/invictus-link-self-updating-1080p.mp4`
  right here to replace or accompany the GIF with a native 1080p HD HTML5 video player!
-->

![Invictus Link v3 — Text Your App a Feature, Watch It Build and Update Itself](docs/media/invictus-link-self-updating-github.gif)

---

## Repository Structure

| Path | Description |
| :--- | :--- |
| [android/](android/) | Native Android app (Kotlin, Jetpack Compose, Material 3, R8 release config, 12 JVM unit tests) |
| [bridge/](bridge/) | Node.js / Express PC Bridge (multi-provider router, SSE streaming, pairing tickets, approvals, memory, 26 security & API tests) |
| [web/](web/) | Offline React 19 + Vite 6 + Tailwind v4 Desktop Web Workspace |
| [LinkBridge/](LinkBridge/) | Sandboxed Electron Windows Desktop Companion (First-Run Wizard, System Tray, 1-scan QR pairing, live logs, bundled bridge manager) |
| [design/](design/) | Canonical W3C design tokens (`tokens.json`) powering all 6 themes across every platform |
| [scripts/](scripts/) | Token generator, web-to-bridge bundler, APK build & OTA publisher, firewall/startup helpers |
| [docs/](docs/) | Setup guides (Tailscale, WireGuard Pi Hub, PC Bridge, User Guide, Design System, Build & Release) |
| [examples/](examples/) | Safe template configs (`bridge-env.example`, `projects.json.example`, `latest.json.example`) |
| [RELEASE_NOTES_3.0.md](RELEASE_NOTES_3.0.md) | Detailed list of everything new in Invictus Link v3.0 |
| [SECURITY.md](SECURITY.md) | Full threat model, hardening guarantees, and responsible disclosure |
| [ATTRIBUTIONS.md](ATTRIBUTIONS.md) · [NOTICE](NOTICE) | Credits and MIT attribution guidance |

---

## Verification & CI

Invictus Link includes automated security, contrast, and unit checks (also enforced via `.github/workflows/ci.yml`):

```bash
# Shared tokens (WCAG 2.1 AA contrast check across all 6 themes) + Offline Web Workspace build
node scripts/build-web-to-bridge.mjs

# Bridge TypeScript build + 26 security & API integration tests
npm --prefix bridge test

# Android JVM unit tests (12 tests including QR payload & Markdown security checks)
cd android && ./gradlew :app:testDebugUnitTest
```

---

## License

Released under the **MIT License** — see [LICENSE](LICENSE).  
If you ship a derivative or build on Invictus Link, please include the license text and credit **Seth Naasko** — see [ATTRIBUTIONS.md](ATTRIBUTIONS.md) and [NOTICE](NOTICE).

---

## Follow & Contribute

- **Star** the repo if Invictus Link fits your local-first workflow.
- **Issues & PRs** are welcome for bug reports, security feedback, and provider improvements.
- Watch **[Releases](https://github.com/InvictusSn/InvictusLink/releases)** for new v3.x APK and desktop builds.
