# Fetches your PC WireGuard config from vpn-hub and saves it for import.
# Run once in PowerShell (you will be prompted for your Pi SSH password):
#   powershell -ExecutionPolicy Bypass -File .\scripts\invictus-networks\setup-windows-wireguard.ps1

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "Repair-WireGuardConfig.ps1")

$outDir = Join-Path $env:USERPROFILE "Documents\InvictusNetworks"
$outFile = Join-Path $outDir "invictus-pc.conf"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$remoteScript = @'
cd ~/wg-keys
LAN_IP=$(ip -4 addr show eth0 | sed -n 's/.*inet \([^/]*\).*/\1/p' | head -1)
PI_PUB=$(cat pi-public.key)
PC_PRIV=$(cat you-pc-private.key)
if [ -z "$LAN_IP" ]; then echo "ERROR: could not detect Pi LAN IP" >&2; exit 1; fi
cat <<EOF
[Interface]
PrivateKey = $PC_PRIV
Address = 10.66.66.21/24

[Peer]
PublicKey = $PI_PUB
Endpoint = ${LAN_IP}:51820
AllowedIPs = 10.66.66.0/24
PersistentKeepalive = 25
EOF
'@

Write-Host "Connecting to vpn-hub (enter SSH password for invictus if prompted)..."
$raw = ssh invictus@vpn-hub.local $remoteScript
if ($LASTEXITCODE -ne 0 -or -not $raw) {
    throw "Failed to fetch WireGuard config from Pi."
}

$config = Repair-WireGuardConfig $raw
Save-WireGuardConfig -Path $outFile -Content $config
Write-Host ""
Write-Host "Saved: $outFile"
Write-Host ""
Write-Host "Next (one time):"
Write-Host "  1. Open WireGuard on Windows"
Write-Host "  2. Import tunnel from file -> choose invictus-pc.conf"
Write-Host "  3. Activate the tunnel"
Write-Host "  4. Test: ping 10.66.66.1"
Write-Host ""
Write-Host "Endpoint uses Pi LAN IP (works at home). When away from home, edit Endpoint"
Write-Host "to YOUR_PUBLIC_IP:51820 in WireGuard (or re-run this script on Pi with away profile later)."
Write-Host ""
Write-Host "Invictus Link Connection URL: http://10.66.66.21:3003"

$wgExe = "C:\Program Files\WireGuard\wireguard.exe"
if (Test-Path $wgExe) {
    Start-Process $wgExe
}
