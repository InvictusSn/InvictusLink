# Refresh the phone WireGuard public Endpoint after an ISP outage (IP may have changed).
# Run: powershell -ExecutionPolicy Bypass -File .\scripts\invictus-networks\update-phone-endpoint.ps1
# Optional: -Mode Home  -> LAN endpoint (192.168.1.51) for use on home Wi-Fi only

param(
    [ValidateSet("Public", "Home", "DuckDns")]
    [string]$Mode = "Public",
    [string]$PiLanIp = "192.168.1.51",
    [int]$Port = 51820,
  # e.g. invictus-seth -> invictus-seth.duckdns.org (set once; survives ISP IP changes)
    [string]$DuckDnsDomain = ""
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "Repair-WireGuardConfig.ps1")

$outDir = Join-Path $env:USERPROFILE "Documents\InvictusNetworks"
$confFile = Join-Path $outDir "invictus-phone.conf"
$awayFile = Join-Path $outDir "invictus-phone-away.conf"
$homeFile = Join-Path $outDir "invictus-phone-home.conf"

if (-not (Test-Path $confFile)) {
    throw "Missing $confFile - run export-phone-qr.ps1 first or create the config manually."
}

$text = Get-Content -Raw -Path $confFile
if ($Mode -eq "Home") {
    $endpoint = "${PiLanIp}:${Port}"
} elseif ($Mode -eq "DuckDns") {
    if (-not $DuckDnsDomain) { throw "Set -DuckDnsDomain your-subdomain (from duckdns.org)" }
    $endpoint = "${DuckDnsDomain}.duckdns.org:${Port}"
} else {
    $endpoint = (Invoke-WebRequest -Uri "https://api.ipify.org" -UseBasicParsing -TimeoutSec 10).Content.Trim()
    if (-not $endpoint) { throw "Could not detect public IP." }
    $endpoint = "${endpoint}:${Port}"
}

$updated = $text -replace "(?m)^Endpoint\s*=\s*\S+", "Endpoint = $endpoint"
if ($updated -notmatch "(?m)^AllowedIPs\s*=\s*10\.66\.66\.0/24") {
    $updated = $updated -replace "(?m)^AllowedIPs\s*=\s*\S+", "AllowedIPs = 10.66.66.0/24"
}

Save-WireGuardConfig -Path $confFile -Content ($updated.Trim())
Copy-Item -Force $confFile $awayFile
Write-Host "Updated: $confFile"
Write-Host "Endpoint = $endpoint"
Write-Host "AllowedIPs = 10.66.66.0/24  (Pi + PC + Pulse)"
Write-Host ""

if ($Mode -eq "Public") {
    # Also write a home-LAN copy for two-tunnel setup on the phone.
    $homeText = $updated -replace "(?m)^Endpoint\s*=\s*\S+", "Endpoint = ${PiLanIp}:${Port}"
    Save-WireGuardConfig -Path $homeFile -Content ($homeText.Trim())
    Write-Host "Also wrote home profile: $homeFile"
    Write-Host "  Endpoint = ${PiLanIp}:${Port}  (home Wi-Fi only)"
    Write-Host ""
    Write-Host "Away from home: edit phone tunnel -> Endpoint = $endpoint"
    Write-Host "At home (if public endpoint fails): use $homeFile or Endpoint = ${PiLanIp}:${Port}"
    Write-Host ""
    Write-Host "Tip: use -Mode DuckDns -DuckDnsDomain yourname once, then ISP IP changes auto-update via Pi DDNS."
    Write-Host ""
    Write-Host "Router must forward UDP $Port -> ${PiLanIp} for away-from-home to work."
}
