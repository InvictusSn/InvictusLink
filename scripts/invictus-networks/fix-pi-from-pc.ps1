# Copy Pi peer-routing fix to vpn-hub and run it (SSH password prompt).
# Run from repo root in an interactive PowerShell window (not via background job):
#   cd InvictusApps
#   powershell -ExecutionPolicy Bypass -File .\scripts\invictus-networks\fix-pi-from-pc.ps1
#
# Optional:
#   -PiHost invictus@192.168.1.51

param(
    [string]$PiHost = "invictus@192.168.1.51"
)

$ErrorActionPreference = "Stop"

$Script = Join-Path $PSScriptRoot "fix-pi-peer-routing.sh"
$ProxyScript = Join-Path $PSScriptRoot "setup-pi-link-proxy.sh"
$PiIp = ($PiHost -split "@")[-1]

if (-not (Test-Path $Script)) { throw "Missing $Script" }
if (-not (Test-Path $ProxyScript)) { throw "Missing $ProxyScript" }

Write-Host "=== Invictus Pi fix (SSH) ===" -ForegroundColor Cyan
Write-Host "Target: $PiHost"
Write-Host ""
Write-Host "You should be prompted for the Pi SSH password (invictus) up to 3 times."
Write-Host "If nothing appears, run this in a normal PowerShell window - not minimized/background."
Write-Host ""

if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
    throw "OpenSSH client not found. Install OpenSSH Client in Windows Optional Features."
}

Write-Host "Checking Pi is reachable on LAN..."
if (-not (Test-Connection -ComputerName $PiIp -Count 1 -Quiet -ErrorAction SilentlyContinue)) {
    throw "Cannot ping $PiIp. Is the Pi powered on and on the same network as this PC?"
}
Write-Host "OK: $PiIp responds to ping."

$sshOpts = @(
    "-o", "StrictHostKeyChecking=accept-new",
    "-o", "ConnectTimeout=10",
    "-4"
)

Write-Host ""
Write-Host "Step 1/3: Copy scripts to Pi (enter SSH password when prompted)..." -ForegroundColor Yellow
& scp @sshOpts $Script $ProxyScript "${PiHost}:~/"
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "scp failed (exit $LASTEXITCODE)." -ForegroundColor Red
    Write-Host "Try manually first to accept the host key and confirm password auth:"
    Write-Host "  ssh invictus@192.168.1.51"
    exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Fixing Windows line endings on Pi..." -ForegroundColor Yellow
$stripCmd = "sed -i 's/\r$//' ~/fix-pi-peer-routing.sh ~/setup-pi-link-proxy.sh"
& ssh @sshOpts $PiHost $stripCmd
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "Step 2/3: Fix WireGuard peer routing on Pi..." -ForegroundColor Yellow
$routingCmd = 'chmod +x ~/fix-pi-peer-routing.sh; bash ~/fix-pi-peer-routing.sh'
& ssh @sshOpts $PiHost $routingCmd
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "Step 3/3: Install Link proxy on Pi (phone -> Pi -> PC)..." -ForegroundColor Yellow
$proxyCmd = 'chmod +x ~/setup-pi-link-proxy.sh; bash ~/setup-pi-link-proxy.sh 192.168.1.50 3003'
& ssh @sshOpts $PiHost $proxyCmd
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "Done." -ForegroundColor Green
Write-Host "In Invictus Link, set Bridge URL to: http://10.66.66.1:3003"
Write-Host "Test on phone browser (WireGuard ON): http://10.66.66.1:3003/health"
