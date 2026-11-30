# Launches Invictus Link Bridge from source (dev / installed repo).
# Useful before packaging, or if you prefer running from the repo.

$ErrorActionPreference = "Stop"

$LinkBridgeDir = Split-Path $PSScriptRoot -Parent
$ElectronExe = Join-Path $LinkBridgeDir "node_modules\electron\dist\electron.exe"

if (-not (Test-Path $ElectronExe)) {
    Write-Host "Electron not installed. Run npm install in LinkBridge first."
    exit 1
}

Push-Location $LinkBridgeDir
try {
    & npm.cmd run build:electron --silent 2>$null
    if ($LASTEXITCODE -ne 0) {
        & npm.cmd run build:electron
    }
    & $ElectronExe $LinkBridgeDir
} finally {
    Pop-Location
}
