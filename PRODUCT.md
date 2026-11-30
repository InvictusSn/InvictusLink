# Invictus Link v3.0 — Product Summary

> **Your universe, Your way**

Invictus Link is a **free, open-source (MIT), self-hosted AI & coding agent ecosystem** that connects your phone and browser directly to **Cursor**, cloud AI providers (**Grok, Claude, OpenAI, Gemini**), and zero-cost local models (**Ollama, LM Studio**) running on **your own PC**, over **your private VPN** (Tailscale or WireGuard).

---

## Three Unified Surfaces

| Surface | Role |
| :--- | :--- |
| **Android App (`android/`)** | Native Kotlin / Jetpack Compose app with Pure Canvas chat, auto-expanding pill composer, bottom-sheet provider switcher, on-device Voice STT/TTS, swipeable Activity tabs, adaptive tablet rail, 1-scan QR pairing, and SHA-256 verified OTA updates (~3.3 MB R8 APK). |
| **Offline Web Workspace (`web/` → `bridge/public/`)** | Full 100% offline React 19 + Vite 6 + Tailwind v4 desktop workspace served directly by your PC bridge at `http://127.0.0.1:3003` — 3-column layout, live SSE streaming, Provider Studio, `Ctrl+K` Command Palette, Approvals, Rules & `[[Vault]]`, Spending dashboard, and collapsible Bridge Inspector. |
| **LinkBridge Desktop Companion (`LinkBridge/`)** | Sandboxed Electron Windows app (`Invictus Link.exe`) with a 2-minute 4-step First-Run Setup Wizard, Tailscale auto-detection, 1-scan expiring QR pairing, System Tray controls, live sanitized activity logs, and native Windows approval notifications. |
| **PC Bridge (`bridge/`)** | Hardened Node.js / Express HTTP & SSE engine executing tasks inside path-jailed workspace folders, managing multi-provider routing, durable memory, spending limits, and approval gates. |

---

## Design System & Themes

One canonical W3C token source (`design/tokens.json`) generates all 6 WCAG 2.1 AA contrast-verified themes across Android, Web, and Electron:
- **Invictus Meridian** *(Dark & Light — default)*
- **Obsidian Command** *(Dark & Light)*
- **Solstice Atelier** *(Dark & Light)*

---

## Security & Privacy Highlights

- Zero cloud middleman — all traffic stays on localhost or your private Tailscale / WireGuard VPN
- API keys live strictly on your PC (`0o600` atomic writes) — never shipped to mobile
- Single-use 120s loopback-issued pairing tickets (master `BRIDGE_TOKEN` never crosses IPC or static QR)
- Fail-closed path jailing, SSRF validation, offline CSP, biometric & manual approval gates, and SHA-256 OTA verification

See [SECURITY.md](SECURITY.md) and [RELEASE_NOTES_3.0.md](RELEASE_NOTES_3.0.md) for full details.

---

## License

MIT — see [LICENSE](LICENSE). If you ship derivatives, include the license text and credit **Seth Naasko** — see [ATTRIBUTIONS.md](ATTRIBUTIONS.md) and [NOTICE](NOTICE).