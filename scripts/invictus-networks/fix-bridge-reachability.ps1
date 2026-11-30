# Fix Invictus Link "bridge not reachable" from phone over WireGuard.
# Run as Administrator:
#   powershell -ExecutionPolicy Bypass -File .\scripts\invictus-networks\fix-bridge-reachability.ps1

$ErrorActionPreference = "Stop"

Write-Host "=== Invictus Link bridge reachability fix ===" -ForegroundColor Cyan

# 1) Ensure WireGuard PC tunnel is up
$wgIp = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -eq "10.66.66.21" }
if (-not $wgIp) {
    Write-Host "WARNING: PC WireGuard IP 10.66.66.21 not found." -ForegroundColor Yellow
    Write-Host "Turn ON your invictus-pc WireGuard tunnel on this PC, then re-run."
} else {
    Write-Host "OK: PC VPN IP 10.66.66.21 on $($wgIp.InterfaceAlias)"
    $prof = Get-NetConnectionProfile -InterfaceAlias $wgIp.InterfaceAlias -ErrorAction SilentlyContinue
    if ($prof -and $prof.NetworkCategory -ne "Private") {
        Set-NetConnectionProfile -InterfaceAlias $wgIp.InterfaceAlias -NetworkCategory Private
        Write-Host "Set $($wgIp.InterfaceAlias) network to Private."
    }
}

# 2) Firewall: allow TCP 3003 from VPN subnet (existing rule)
& "$PSScriptRoot\allow-bridge-firewall.ps1"

# 3) Extra rule: inbound to local VPN IP (some Windows builds need this)
$rule2 = "Invictus Link Bridge 3003 VPN local"
$exists2 = netsh advfirewall firewall show rule name="$rule2" 2>&1
if ($LASTEXITCODE -ne 0) {
    netsh advfirewall firewall add rule `
        name="$rule2" `
        dir=in `
        action=allow `
        protocol=TCP `
        localport=3003 `
        localip=10.66.66.21 `
        remoteip=10.66.66.0/24 `
        profile=any
    Write-Host "Added firewall rule: $rule2"
} else {
    Write-Host "Firewall rule already exists: $rule2"
}

# 4) Verify bridge responds on VPN IP
try {
    $r = Invoke-WebRequest -Uri "http://10.66.66.21:3003/health" -UseBasicParsing -TimeoutSec 5
    Write-Host "OK: Bridge health on 10.66.66.21:3003 -> $($r.StatusCode)" -ForegroundColor Green
} catch {
    Write-Host "FAIL: Bridge not responding on 10.66.66.21:3003" -ForegroundColor Red
    Write-Host "Start the bridge: powershell -File .\scripts\invictus-networks\start-bridge.ps1"
}

Write-Host ""
Write-Host "Phone Link URL must be: http://10.66.66.21:3003" -ForegroundColor Cyan
Write-Host ""
Write-Host "If Link still fails, the Pi may not be forwarding phone -> PC." -ForegroundColor Yellow
Write-Host "SSH to the Pi and run:" -ForegroundColor Yellow
Write-Host "  bash ~/fix-pi-peer-routing.sh" -ForegroundColor White
Write-Host "(copy scripts/invictus-networks/fix-pi-peer-routing.sh to the Pi first)" -ForegroundColor Yellow
