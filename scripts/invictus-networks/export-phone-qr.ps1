# Fetches phone WireGuard config from vpn-hub and writes a QR PNG for WireGuard Android.
# Run: powershell -ExecutionPolicy Bypass -File .\scripts\invictus-networks\export-phone-qr.ps1

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "Repair-WireGuardConfig.ps1")

$projectRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent

$bridgeDir = Join-Path $projectRoot "bridge"
$genQr = Join-Path $bridgeDir "scripts\gen-wireguard-qr.cjs"
$outDir = Join-Path $env:USERPROFILE "Documents\InvictusNetworks"
$confFile = Join-Path $outDir "invictus-phone.conf"
$qrFile = Join-Path $outDir "invictus-phone-qr.png"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$remoteScript = @'
cd ~/wg-keys
PUB=$(curl -4 -s ifconfig.me)
if [ -z "$PUB" ]; then echo "ERROR: could not detect public IP" >&2; exit 1; fi
PI_PUB=$(cat pi-public.key)
PHONE_PRIV=$(cat you-phone-private.key)
OUT="$HOME/invictus-phone.conf"
cat > "$OUT" <<EOF
[Interface]
PrivateKey = $PHONE_PRIV
Address = 10.66.66.10/24

[Peer]
PublicKey = $PI_PUB
Endpoint = ${PUB}:51820
AllowedIPs = 10.66.66.0/24
PersistentKeepalive = 25
EOF
cat "$OUT"
'@

Write-Host "Connecting to vpn-hub (enter SSH password if prompted)..."
$raw = ssh invictus@vpn-hub.local $remoteScript
if ($LASTEXITCODE -ne 0 -or -not $raw) {
    throw "Failed to fetch phone WireGuard config from Pi."
}

$config = Repair-WireGuardConfig $raw
Save-WireGuardConfig -Path $confFile -Content $config

Push-Location $bridgeDir
try {
    node $genQr $confFile $qrFile
    if ($LASTEXITCODE -ne 0) { throw "QR generation failed." }
} finally {
    Pop-Location
}

Write-Host ""
Write-Host "Config: $confFile"
Write-Host "QR code: $qrFile"
Write-Host ""
Write-Host "On your phone: WireGuard -> + -> Scan from QR code"
Write-Host "Requires router UDP 51820 -> 192.168.1.51 for use away from home Wi-Fi."
Write-Host ""

Start-Process $qrFile
