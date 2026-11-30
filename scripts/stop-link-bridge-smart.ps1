# Stop Invictus Link bridge if it is listening on port 3003.
# Double-click: Desktop "Stop Invictus Link Bridge.lnk"

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Windows.Forms

$Port = 3003
$HealthUrl = "http://127.0.0.1:$Port/health"

function Show-BridgeMessage {
    param(
        [string]$Text,
        [string]$Title = "Invictus Link Bridge",
        [System.Windows.Forms.MessageBoxIcon]$Icon = [System.Windows.Forms.MessageBoxIcon]::Information
    )
    Add-Type -AssemblyName System.Windows.Forms
    [void][System.Windows.Forms.MessageBox]::Show(
        $Text,
        $Title,
        [System.Windows.Forms.MessageBoxButtons]::OK,
        $Icon
    )
}

function Test-BridgeHealthy {
    try {
        $response = Invoke-RestMethod -Uri $HealthUrl -TimeoutSec 2 -ErrorAction Stop
        return ($response.ok -eq $true)
    } catch {
        return $false
    }
}

$listeners = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
if ($listeners.Count -eq 0 -and -not (Test-BridgeHealthy)) {
    Show-BridgeMessage "Invictus Link bridge is not running."
    exit 0
}

$stopped = @()
foreach ($bridgePid in ($listeners | Select-Object -ExpandProperty OwningProcess -Unique)) {
    $proc = Get-Process -Id $bridgePid -ErrorAction SilentlyContinue
    if ($proc) {
        Stop-Process -Id $bridgePid -Force -ErrorAction SilentlyContinue
        $stopped += "$($proc.ProcessName) (PID $bridgePid)"
    }
}

Start-Sleep -Seconds 1

$stillListening = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($stillListening) {
    Show-BridgeMessage "Could not stop the bridge on port $Port." -Icon ([System.Windows.Forms.MessageBoxIcon]::Warning)
    exit 1
}

if ($stopped.Count -gt 0) {
    Show-BridgeMessage "Invictus Link bridge has been stopped."
} else {
    Show-BridgeMessage "Invictus Link bridge is not running."
}

exit 0
