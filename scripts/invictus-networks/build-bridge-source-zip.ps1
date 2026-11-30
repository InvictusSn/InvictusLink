# Builds InvictusLink-bridge-source.zip for friends (no secrets, no Seth paths).
# Run: powershell -ExecutionPolicy Bypass -File .\scripts\invictus-networks\build-bridge-source-zip.ps1

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$outZip = Join-Path $projectRoot "InvictusLink\InvictusLink-bridge-source.zip"
$staging = Join-Path $env:TEMP "invictus-bridge-source-$(Get-Date -Format 'yyyyMMddHHmmss')"
$root = Join-Path $staging "InvictusLink-bridge-source"

function Copy-TreeFiltered {
    param(
        [string]$Source,
        [string]$Dest,
        [string[]]$ExcludeDirNames = @(),
        [string[]]$ExcludeFileNames = @()
    )
    if (-not (Test-Path $Source)) { return }
    New-Item -ItemType Directory -Force -Path $Dest | Out-Null
    Get-ChildItem -LiteralPath $Source -Force | ForEach-Object {
        if ($_.PSIsContainer) {
            if ($ExcludeDirNames -contains $_.Name) { return }
            Copy-TreeFiltered -Source $_.FullName -Dest (Join-Path $Dest $_.Name) -ExcludeDirNames $ExcludeDirNames -ExcludeFileNames $ExcludeFileNames
        } else {
            if ($ExcludeFileNames -contains $_.Name) { return }
            Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $Dest $_.Name) -Force
        }
    }
}

if (Test-Path $staging) { Remove-Item -Recurse -Force $staging }
New-Item -ItemType Directory -Force -Path $root | Out-Null

# --- bridge ---
$bridgeDest = Join-Path $root "bridge"
Copy-TreeFiltered `
    -Source (Join-Path $projectRoot "bridge") `
    -Dest $bridgeDest `
    -ExcludeDirNames @("node_modules", "sessions") `
    -ExcludeFileNames @(".env", ".bridge.sessions.json", ".bridge.lock.json", "update-log.jsonl")

# Friend-safe projects.json (no Seth paths)
@'
[
  {
    "id": "test",
    "name": "My main project",
    "cwd": "C:\\Users\\YOUR_NAME\\path\\to\\your\\project"
  }
]
'@ | Set-Content -Path (Join-Path $bridgeDest "config\projects.json") -Encoding UTF8

# .env.example with PORT
@'
# Bridge token used by the phone app to authenticate.
BRIDGE_TOKEN="change-me-to-a-long-random-string"

# Cursor API key (required for agent execution).
CURSOR_API_KEY="put-your-cursor-api-key-here"

# Must match :3003 in the app Connection URL.
PORT=3003

# Optional model id (defaults to composer-2.5 in code).
#CURSOR_MODEL_ID="composer-2.5"

# Max minutes one prompt may run before the bridge frees up (default 10).
#TASK_TIMEOUT_MINUTES=10
'@ | Set-Content -Path (Join-Path $bridgeDest ".env.example") -Encoding UTF8

# Empty download slot (no Seth APK)
$dl = Join-Path $bridgeDest "public\download"
New-Item -ItemType Directory -Force -Path $dl | Out-Null
Get-ChildItem $dl -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne ".gitkeep" } | Remove-Item -Force
if (-not (Test-Path (Join-Path $dl ".gitkeep"))) {
    New-Item -ItemType File -Path (Join-Path $dl ".gitkeep") | Out-Null
}

# --- scripts (friend-safe only) ---
$scriptsDest = Join-Path $root "scripts\invictus-networks"
New-Item -ItemType Directory -Force -Path $scriptsDest | Out-Null
$friendScripts = @(
    "allow-bridge-firewall.ps1",
    "Repair-WireGuardConfig.ps1"
)
foreach ($name in $friendScripts) {
    Copy-Item (Join-Path $projectRoot "scripts\invictus-networks\$name") $scriptsDest -Force
}
$publishSrc = Join-Path $projectRoot "scripts\build-and-publish-apk.ps1"
$publishDest = Join-Path $root "scripts\build-and-publish-apk.ps1"
Copy-Item $publishSrc $publishDest -Force
(Get-Content $publishDest -Raw) `
    -replace 'C:\\Users\\YOUR_NAME\\path\\to\\repo', '$PSScriptRoot\..\..' `
    -replace 'http://10\.66\.66\.11:3003', 'http://<your-pc-vpn-ip>:3003' |
    Set-Content $publishDest -Encoding UTF8

$fwPath = Join-Path $scriptsDest "allow-bridge-firewall.ps1"
(Get-Content $fwPath -Raw) `
    -replace 'http://10\.66\.66\.11:3003', 'http://<your-pc-vpn-ip>:3003' |
    Set-Content $fwPath -Encoding UTF8

# --- android (source for OTA publish; no local SDK paths) ---
$androidDest = Join-Path $root "android"
Copy-TreeFiltered `
    -Source (Join-Path $projectRoot "android") `
    -Dest $androidDest `
    -ExcludeDirNames @("build", ".gradle", ".idea") `
    -ExcludeFileNames @("local.properties")

# --- README ---
@'
Invictus Link - PC bridge source
================================

First-time setup (Windows):

1. Install Node.js 18+ from https://nodejs.org
2. Copy bridge/.env.example to bridge/.env and fill in:
   - BRIDGE_TOKEN (long random string = app pairing code)
   - CURSOR_API_KEY (from Cursor settings)
3. Edit bridge/config/projects.json - set cwd to a folder on YOUR PC.
4. Open PowerShell in the bridge folder:
     npm install
     npm run build
     npm start
5. Run as Administrator (once):
     ..\scripts\invictus-networks\allow-bridge-firewall.ps1
6. Turn on your PC WireGuard tunnel (config from hub admin).
7. In the app Connection tab: http://<your-pc-vpn-ip>:3003

Publishing app updates (optional):
  scripts\build-and-publish-apk.ps1 -BaseUrl "http://<your-pc-vpn-ip>:3003" -AutoBump

See the InvictusLink phone package README.md for the full guide.
'@ | Set-Content -Path (Join-Path $root "README-FIRST.txt") -Encoding UTF8

# --- AGENTS.md (instructions for the Cursor agent on the friend's PC) ---
@'
# Invictus Link bridge source - agent instructions

You are helping a user install or update the **Invictus Link PC bridge** from this zip.
Their phone app talks to this bridge over a WireGuard VPN at `http://<their-pc-vpn-ip>:3003`.

First, ask the user: **"Do you already have a working bridge folder, or is this a fresh setup?"**

---

## Path A - update an existing bridge (most common)

The user already has a bridge folder with their own `.env` and `config/projects.json`.
Those files are NOT in this zip and must survive the update untouched.

1. Find their existing bridge folder (it contains `.env`, `config/projects.json`, `src/`).
2. Stop the running bridge: `Ctrl+C` in its terminal, or kill the `node dist/index.js` process.
3. From this zip''s `bridge/` folder, copy over their existing folder:
   - `src/` (replace entirely)
   - `package.json`, `tsconfig.json`, `.env.example`
   - `scripts/` and `public/index.html` + `public/app.js` if present
4. Do NOT overwrite or delete:
   - `.env` (their token + Cursor API key)
   - `config/projects.json` (their project allowlist; its `id` must stay `"test"`)
   - `public/download/` (their published APK + manifest)
   - `.bridge.sessions.json` (keeps their phone paired)
5. In their bridge folder run:
   ```powershell
   npm install
   npm run build
   npm start
   ```
6. Verify: `Invoke-RestMethod http://127.0.0.1:3003/health` returns `ok: true`.
7. Have them send a short test prompt from the phone.

### What changed in this update

- **Task timeout**: a prompt that runs longer than 10 minutes is now marked as an
  error and the bridge frees up immediately - no more restarting the bridge after
  a stuck prompt. Configurable via `TASK_TIMEOUT_MINUTES` in `.env` (optional).

## Path B - fresh install

Follow `README-FIRST.txt` in this folder, step by step. Key points:

- They create their own `.env` from `.env.example` (`BRIDGE_TOKEN` = pairing code
  they invent; `CURSOR_API_KEY` from their Cursor settings).
- `config/projects.json`: copy the example, keep `"id": "test"`, set `cwd` to a real
  folder on their PC.
- Firewall: run `scripts/invictus-networks/allow-bridge-firewall.ps1` as Administrator.
- The phone app connects to `http://<their-pc-vpn-ip>:3003` with WireGuard ON.

## Rules

- Never put real tokens or API keys in chat, commits, or this folder.
- Never expose port 3003 to the public internet - VPN subnet only.
- The project id the phone sends is always `test`; `projects.json` must have an entry with that id.
'@ | Set-Content -Path (Join-Path $root "AGENTS.md") -Encoding UTF8

# --- zip ---
if (Test-Path $outZip) { Remove-Item -Force $outZip }
Compress-Archive -Path (Join-Path $root "*") -DestinationPath $outZip -CompressionLevel Optimal

Remove-Item -Recurse -Force $staging

$sizeMb = [math]::Round((Get-Item $outZip).Length / 1MB, 1)
Write-Host ""
Write-Host "Created: $outZip ($sizeMb MB)"
Write-Host "Send this same zip to Friend A and Friend B (each creates their own .env)."
