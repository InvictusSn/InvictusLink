# Fetches friend WireGuard .conf files from vpn-hub, generates phone QRs,
# and assembles per-friend InvictusLink handoff folders.
#
# Run: powershell -ExecutionPolicy Bypass -File .\scripts\invictus-networks\export-friend-packages.ps1
#
# Prerequisites on Pi: Step 3 client configs in ~/wg-keys/friends/*.conf

param(
    [string]$PiHost = "invictus@vpn-hub.local",
    [string]$RemoteDir = "~/wg-keys/friends"
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "Repair-WireGuardConfig.ps1")

$projectRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$bridgeDir = Join-Path $projectRoot "bridge"
$genQr = Join-Path $bridgeDir "scripts\gen-wireguard-qr.cjs"
$invictusLink = Join-Path $projectRoot "InvictusLink"
$staging = Join-Path $projectRoot "wireguard-friends"

$friends = @(
    @{
        Id = "friend-a"
        Label = "Friend A"
        PhoneIp = "10.66.66.20"
        PcIp = "10.66.66.21"
        BridgeUrl = "http://10.66.66.21:3003"
    },
    @{
        Id = "friend-b"
        Label = "Friend B"
        PhoneIp = "10.66.66.30"
        PcIp = "10.66.66.31"
        BridgeUrl = "http://10.66.66.31:3003"
    }
)

$confNames = @(
    "friend-a-pc.conf",
    "friend-a-phone.conf",
    "friend-b-pc.conf",
    "friend-b-phone.conf"
)

New-Item -ItemType Directory -Force -Path $staging | Out-Null

Write-Host "Fetching WireGuard configs from $PiHost ..."
Write-Host "(Enter your Pi SSH password when scp prompts.)"
New-Item -ItemType Directory -Force -Path $staging | Out-Null
scp "${PiHost}:${RemoteDir}/friend-*.conf" $staging
if ($LASTEXITCODE -ne 0) {
    throw "scp failed - run Step 3 on the Pi first (bash pi-generate-friend-configs.sh)."
}
foreach ($name in $confNames) {
    $local = Join-Path $staging $name
    if (-not (Test-Path $local)) {
        throw "Missing $name after scp - regenerate configs on the Pi."
    }
    $raw = Get-Content -Raw $local
    $fixed = Repair-WireGuardConfig $raw
    Save-WireGuardConfig -Path $local -Content $fixed
    Write-Host "  OK $name"
}

if (-not (Test-Path (Join-Path $bridgeDir "node_modules\qrcode"))) {
    Write-Host "Installing bridge dependencies (qrcode) ..."
    Push-Location $bridgeDir
    try {
        npm install --silent
        if ($LASTEXITCODE -ne 0) { throw "npm install failed in bridge/" }
    } finally {
        Pop-Location
    }
}

foreach ($f in $friends) {
    $pkgDir = Join-Path $invictusLink "packages\$($f.Id)"
    New-Item -ItemType Directory -Force -Path $pkgDir | Out-Null

    $phoneSrc = Join-Path $staging "$($f.Id)-phone.conf"
    $pcSrc = Join-Path $staging "$($f.Id)-pc.conf"
    $phoneOut = Join-Path $pkgDir "wireguard-phone.conf"
    $qrOut = Join-Path $pkgDir "wireguard-phone-qr.png"
    $pcOut = Join-Path $pkgDir "$($f.Id)-pc.conf"
    $sendSeparately = Join-Path $pkgDir "SEND_PC_CONFIG_SEPARATELY.txt"

    Copy-Item $phoneSrc $phoneOut -Force
    Copy-Item $pcSrc $pcOut -Force

    Push-Location $bridgeDir
    try {
        node $genQr $phoneOut $qrOut
        if ($LASTEXITCODE -ne 0) { throw "QR generation failed for $($f.Id)" }
    } finally {
        Pop-Location
    }

  # Copy shared InvictusLink files into each package folder
    $shared = @(
        "InvictusLink.apk",
        "README.md",
        "AGENTS.md",
        "START_HERE.txt",
        "bridge-env.example",
        "projects.json.example",
        "VERSION.txt"
    )
    foreach ($file in $shared) {
        $src = Join-Path $invictusLink $file
        if (Test-Path $src) {
            Copy-Item $src (Join-Path $pkgDir $file) -Force
        }
    }

    $notes = @(
        "$($f.Label) - hub admin notes (do not zip this file for the friend)"
        "================================================================"
        ""
        "Bridge URL to tell them: $($f.BridgeUrl)"
        "Phone VPN IP: $($f.PhoneIp)"
        "PC VPN IP: $($f.PcIp)"
        ""
        "Zip and send: everything in this folder EXCEPT:"
        "  - $($f.Id)-pc.conf (send via Signal or encrypted chat)"
        "  - SEND_PC_CONFIG_SEPARATELY.txt"
        "  - BRIDGE_URL.txt (optional; or just text them the URL)"
        ""
        "Phone files already in this folder:"
        "  wireguard-phone.conf"
        "  wireguard-phone-qr.png"
        ""
        "Also send separately:"
        "  - Bridge source zip (bridge/ + scripts/, no .env)"
        "  - $($f.Id)-pc.conf for their Windows WireGuard"
    ) -join "`n"
    Set-Content -Path $sendSeparately -Value $notes -Encoding UTF8

    "Bridge URL: $($f.BridgeUrl)" | Set-Content -Path (Join-Path $pkgDir "BRIDGE_URL.txt") -Encoding UTF8

    Write-Host ""
    Write-Host "$($f.Label) package ready: $pkgDir"
    Write-Host "  Phone QR:  $qrOut"
    Write-Host "  PC conf:   $pcOut  (send separately)"
    Write-Host "  Bridge:    $($f.BridgeUrl)"
}

Write-Host ""
Write-Host "Done. Open QR images to verify they scan in WireGuard."
Write-Host "Zip each packages\friend-* folder (minus PC conf) when ready to send."

foreach ($f in $friends) {
    $qr = Join-Path $invictusLink "packages\$($f.Id)\wireguard-phone-qr.png"
    if (Test-Path $qr) { Start-Process $qr }
}
