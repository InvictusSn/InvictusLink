# One-shot helper: stop any bridge on 3003, then start it via the smart launcher (no popups).
$ErrorActionPreference = "Stop"

$pids = Get-NetTCPConnection -LocalPort 3003 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique
foreach ($p in $pids) {
    Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
    Write-Host "Stopped PID $p"
}
Start-Sleep -Seconds 1

$ProjectRoot = Split-Path $PSScriptRoot -Parent
$BridgeDir = Join-Path $ProjectRoot "bridge"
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
    try {
        $response = Invoke-RestMethod -Uri "http://127.0.0.1:3003/health" -TimeoutSec 2 -ErrorAction Stop
        if ($response.ok -eq $true) {
            Write-Host "Bridge healthy. Version: $($response.bridgeVersion)"
            exit 0
        }
    } catch { }
}
Write-Host "Bridge did not respond to /health in time. Check $logFile"
exit 1
