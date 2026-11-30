# Prints Android WireGuard config (run on PC; prompts for Pi SSH password).
# Paste output into WireGuard app on your phone.

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "Repair-WireGuardConfig.ps1")

$remoteScript = @'
cd ~/wg-keys
PUB=$(curl -4 -s ifconfig.me)
PI_PUB=$(cat pi-public.key)
PHONE_PRIV=$(cat you-phone-private.key)
cat <<EOF
[Interface]
PrivateKey = $PHONE_PRIV
Address = 10.66.66.10/24

[Peer]
PublicKey = $PI_PUB
Endpoint = ${PUB}:51820
AllowedIPs = 10.66.66.0/24
PersistentKeepalive = 25
EOF
'@

Write-Host "Fetching phone config from vpn-hub..."
$raw = ssh invictus@vpn-hub.local $remoteScript
if ($LASTEXITCODE -ne 0 -or -not $raw) {
    throw "Failed to fetch phone WireGuard config from Pi."
}
Repair-WireGuardConfig $raw

Write-Host ""
Write-Host "Requires router UDP 51820 -> Pi (192.168.1.51) for use on cellular."
