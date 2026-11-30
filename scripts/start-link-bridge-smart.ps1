# Smart Invictus Link bridge launcher.
# If /health responds on port 3003, exit silently. Otherwise start the bridge minimized.
# Double-click: Desktop "Invictus Link Bridge.bat"

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path $PSScriptRoot -Parent
$BridgeDir = Join-Path $ProjectRoot "bridge"
$BridgeEntry = Join-Path $BridgeDir "dist\index.js"
$Port = 3003
$HealthUrl = "http://127.0.0.1:$Port/health"

function Test-BridgeHealthy {
    try {
        $response = Invoke-RestMethod -Uri $HealthUrl -TimeoutSec 2 -ErrorAction Stop
        return ($response.ok -eq $true)
    } catch {
        return $false
    }
}

function Show-BridgeMessage {
    param([string]$Text, [string]$Title = "Invictus Link Bridge")
    Add-Type -AssemblyName System.Windows.Forms
    [void][System.Windows.Forms.MessageBox]::Show($Text, $Title, [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Warning)
}

if (Test-BridgeHealthy) {
    exit 0
}

if (-not (Test-Path $BridgeEntry)) {
    Show-BridgeMessage "Bridge is not built yet.`n`nOpen PowerShell in the bridge folder and run:`nnpm run build"
    exit 1
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Show-BridgeMessage "Node.js was not found on PATH.`nInstall Node.js, then try again."
    exit 1
}

# Another launcher may have started the bridge between the health check and now.
$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
    Start-Sleep -Milliseconds 500
    if (Test-BridgeHealthy) {
        exit 0
    }
    Show-BridgeMessage "Port $Port is in use, but the bridge health check failed.`nClose the other process or restart your PC, then try again."
    exit 1
}

$logDir = Join-Path $BridgeDir "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir "bridge-smart-launch.log"

$startArgs = @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-Command",
    "& { Set-Location -LiteralPath '$BridgeDir'; node dist/index.js *>> '$logFile' 2>&1 }"
)

Start-Process -FilePath "powershell.exe" -ArgumentList $startArgs -WindowStyle Hidden | Out-Null

for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-BridgeHealthy) {
        Add-Type -AssemblyName System.Windows.Forms
        [void][System.Windows.Forms.MessageBox]::Show(
            "Invictus Link bridge is now running.`n`nIt is minimized to the taskbar. Keep that window open while using Link on your phone.",
            "Invictus Link Bridge",
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Information
        )
        exit 0
    }
}

Show-BridgeMessage "Tried to start the bridge, but /health did not respond in time.`n`nCheck: $logFile"
exit 1
