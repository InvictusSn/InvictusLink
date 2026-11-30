# Security — Invictus Link v3.0

Invictus Link is designed for **private, self-hosted** use: your phone and desktop browser talk to **your own PC** over **your private VPN** (Tailscale or WireGuard). There is no Invictus cloud middleman.

Invictus Link v3.0 completed a **24-item baseline hardening program** and **5 independent OWASP security review rounds** across the PC Bridge, offline Web Workspace, Electron Desktop Companion, and Android application.

## Threat Model (What We Protect)

| Asset | Where It Lives | Protection |
| :--- | :--- | :--- |
| Cursor & AI Provider API keys | PC only (`bridge/.env`, `bridge/config/providers.json`) | Stored locally with `0o600` atomic writes; never shipped in the APK; never echoed in plaintext (masked tails only) |
| Master `BRIDGE_TOKEN` | PC `.env` only | Auto-generated with cryptographic entropy (`24` random bytes `base64url`); fail-closed auth; **never** crosses Electron IPC and **never** embedded in static QR codes |
| 1-Scan Pairing Tickets | Bridge memory only (SHA-256 hash) | Issued strictly on loopback (`127.0.0.1`/`::1`) with Bearer `BRIDGE_TOKEN`; single-use, 120s TTL, max 3 active, `timingSafeEqual` verification, coupled IP `429` rate limit |
| Mobile Session Tokens | Phone `EncryptedSharedPreferences` | `allowBackup=false`; instant revocation via `POST /auth/logout`; non-reversible SHA-256 log fingerprints only |
| Web Workspace Session Token | Browser `sessionStorage` only | Never written to `localStorage`; full in-memory chat & state wipe on Sign Out or `401` |
| Project Files & Vault Notes | Your PC disks | Canonical fail-closed path jailing (`isPathInsideRoot`) blocking symlink/junction escapes, UNC paths, cross-drive traversal, and Windows reserved filenames |
| Prompts & Replies | Phone / Browser <-> PC over private VPN | Direct local/VPN transport; no third-party relay |

## Hardening Guarantees in v3.0

- **Fail-Closed Authentication & Coupled Rate Limiting:** Unset `BRIDGE_TOKEN` rejects all authenticated endpoints. SHA-256 `timingSafeEqual` comparisons prevent timing leaks. Repeated invalid logins or pairing tickets trigger a coupled IP `429` lockout with `Retry-After` across both auth and API endpoints.
- **Header-Only SSE Authentication:** Live task streaming (`GET /tasks/:taskId/stream`) accepts Bearer tokens in headers only (rejects query-string tokens), enforces mid-stream session revocation checks, caps concurrent streams (`MAX_SSE_STREAMS = 16`), and cleans up cleanly on disconnect.
- **Strict Offline Web Workspace CSP:** Served locally from the PC bridge with `default-src 'self'`, `font-src 'self'`, `frame-ancestors 'none'`, zero external CDNs, explicit local/VPN CORS allowlist, and sanitized Markdown rendering (no `rehype-raw`, image `src` blocked).
- **Sandboxed Electron Desktop Companion (`LinkBridge`):** `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, CommonJS preload bridge, strict IPC sender origin verification (`assertAllowedIpcSender`) on every handler, zero `shell: true` command execution, sanitized log tailing with key & secret-value redaction, and explicit static allowlist for external onboarding URLs.
- **SSRF & Outbound Protections:** Provider base URLs validate against private metadata (`169.254.169.254`, IPv4-mapped IPv6, link-local) and bridge self-ports. Outbound MCP / email / calendar integrations follow a draft-first, approve-to-send model.
- **Biometric & Manual Approval Gates:** Risky shell, PowerShell, and destructive `git` commands pause in `awaiting_approval` until explicitly approved or denied from your phone or desktop.
- **Cryptographically Verified OTA Updates:** Android checks the SHA-256 digest from `/download/latest.json` before prompting to install an APK update.

## Operator Responsibilities

1. **Use a private VPN** — Tailscale (recommended default) or self-hosted WireGuard. **Never** port-forward TCP `3003` directly to the public internet.
2. **Protect `bridge/.env` and `bridge/config/providers.json`** — never commit them to git or share them in logs/archives.
3. **Keep Windows Firewall scoped to `Private`** — allow TCP `3003` only on Private/Tailscale interfaces, never `Public`.
4. **Rotate tokens** if you ever suspect a device, clipboard, or backup was exposed (`POST /auth/logout` or rotate `BRIDGE_TOKEN` in `.env`).

## Cleartext HTTP Over Private VPN

Invictus Link uses HTTP on `localhost` and private VPN addresses (Tailscale WireGuard mesh or self-hosted WireGuard tunnel), where the VPN layer provides end-to-end WireGuard transport encryption. Do not run Invictus Link over untrusted networks without Tailscale or WireGuard enabled.

## Reporting Security Issues

If you discover a security vulnerability, please open a GitHub issue with minimal reproduction steps and **never** post live tokens, API keys, or private logs.