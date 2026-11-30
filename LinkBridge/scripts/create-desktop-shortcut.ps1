# Creates a desktop shortcut for Invictus Link Bridge.
# Run after: npm run pack:win
#   powershell -ExecutionPolicy Bypass -File .\scripts\create-desktop-shortcut.ps1

$ErrorActionPreference = "Stop"

$LinkBridgeDir = Split-Path $PSScriptRoot -Parent
$ReleaseExe = Join-Path $LinkBridgeDir "release\Invictus Link.exe"
$SourceIconPath = Join-Path $LinkBridgeDir "build\icon.ico"
$MeridianIconPath = Join-Path $LinkBridgeDir "build\icon-meridian.ico"
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "Invictus Link.lnk"

if (-not (Test-Path $ReleaseExe)) {
    Write-Host "Packaged app not found. Building first..."
    Push-Location $LinkBridgeDir
    try {
        & npm.cmd run pack:win
        if ($LASTEXITCODE -ne 0) { throw "pack:win failed" }
    } finally {
        Pop-Location
    }
}

if (-not (Test-Path $ReleaseExe)) {
    throw "Expected packaged exe at: $ReleaseExe"
}

if (-not (Test-Path $SourceIconPath)) {
    throw "Missing icon at: $SourceIconPath (run npm run icon first)"
}

# Copy to a distinct icon path so Windows Explorer's path-keyed icon cache
# immediately loads the updated Meridian IV-Orbit icon instead of a stale bitmap.
Copy-Item -Path $SourceIconPath -Destination $MeridianIconPath -Force
$IconPath = $MeridianIconPath

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($ShortcutPath)
$shortcut.TargetPath = $ReleaseExe
$shortcut.WorkingDirectory = Split-Path $ReleaseExe -Parent
$shortcut.IconLocation = "$IconPath,0"
$shortcut.Description = "Invictus Link bridge manager"
$shortcut.Save()

try {
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class InvictusShellNotify {
    [DllImport("shell32.dll")]
    public static extern void SHChangeNotify(int wEventId, int uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
"@ -ErrorAction SilentlyContinue
    [InvictusShellNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {
    # non-fatal
}

try {
    Start-Process -FilePath "ie4uinit.exe" -ArgumentList "-show" -NoNewWindow -ErrorAction SilentlyContinue | Out-Null
} catch {
    # non-fatal
}

Write-Host ""
Write-Host "Desktop shortcut created:"
Write-Host "  $ShortcutPath"
Write-Host ""
Write-Host "Double-click Invictus Link on your desktop to open the bridge manager."
