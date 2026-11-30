# Invictus Link — Bridge (desktop)

A simple desktop app for starting and restarting the Invictus Link bridge on your PC.

## Desktop shortcut (recommended)

One-time setup — builds the app, uses the Invictus logo as the icon, and puts **Invictus Link** on your desktop:

```powershell
cd "InvictusApps/LinkBridge"
& "C:\Program Files\nodejs\npm.cmd" install
& "C:\Program Files\nodejs\npm.cmd" run shortcut
```

Double-click **Invictus Link** on your desktop to open the bridge manager.

The packaged app lives at `LinkBridge\release\Invictus Link.exe`. You can pin that to the taskbar or Start menu too.

## Run from source (development)

```powershell
cd "InvictusApps/LinkBridge"
& "C:\Program Files\nodejs\npm.cmd" install
& "C:\Program Files\nodejs\npm.cmd" run dev
```

Or launch without the dev server:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\launch-link-bridge.ps1
```

## Build the portable app only

```powershell
& "C:\Program Files\nodejs\npm.cmd" run pack:win
```

## Bridge folder

On first launch, Invictus Link installs the bridge under:

`%LOCALAPPDATA%\InvictusLink\bridge`

You do not need the InvictusApps dev workspace on your PC. Override the install source with:

```powershell
$env:INVICTUS_BRIDGE_DIR = "C:\path\to\bridge"
```

Build the bridge once before packaging (handled automatically by `npm run pack:win`):

```powershell
cd ..\bridge
& "C:\Program Files\nodejs\npm.cmd" run build
```
