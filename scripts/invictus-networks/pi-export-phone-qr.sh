#!/bin/bash
# Run ON the Pi (already SSH'd in): bash ~/pi-export-phone-qr.sh
# Or from PC: scp this file to Pi, then ssh invictus@vpn-hub.local bash pi-export-phone-qr.sh

set -euo pipefail
cd ~/wg-keys

PUB=$(curl -4 -s ifconfig.me)
if [ -z "$PUB" ]; then
  echo "ERROR: could not detect public IP" >&2
  exit 1
fi

PI_PUB=$(cat pi-public.key)
PHONE_PRIV=$(cat you-phone-private.key)
OUT=~/invictus-phone.conf
QR=~/invictus-phone-qr.png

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

if ! command -v qrencode >/dev/null 2>&1; then
  sudo apt install -y qrencode
fi

qrencode -t PNG -o "$QR" < "$OUT"
echo "Config: $OUT"
echo "QR PNG: $QR"
echo "From PC, copy QR: scp invictus@vpn-hub.local:~/invictus-phone-qr.png %USERPROFILE%\\Documents\\InvictusNetworks\\"
