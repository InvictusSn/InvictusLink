#!/usr/bin/env bash
# Run ON the Pi after wg0 has 6 peers and friend keys exist in ~/wg-keys/friends/
# Usage: bash pi-generate-friend-configs.sh

set -euo pipefail
cd ~/wg-keys/friends

PI_PUB=$(cat ~/wg-keys/pi-public.key)
PUB_IP=$(curl -4 -s ifconfig.me)
if [ -z "$PUB_IP" ]; then
  echo "ERROR: could not detect public IP" >&2
  exit 1
fi

# Friend A - PC
cat > friend-a-pc.conf <<EOF
[Interface]
PrivateKey = $(cat friend-a-pc-private.key)
Address = 10.66.66.21/24

[Peer]
PublicKey = $PI_PUB
Endpoint = ${PUB_IP}:51820
AllowedIPs = 10.66.66.0/24
PersistentKeepalive = 25
EOF

# Friend A - phone
cat > friend-a-phone.conf <<EOF
[Interface]
PrivateKey = $(cat friend-a-phone-private.key)
Address = 10.66.66.20/24

[Peer]
PublicKey = $PI_PUB
Endpoint = ${PUB_IP}:51820
AllowedIPs = 10.66.66.21/32
PersistentKeepalive = 25
EOF

# Friend B - PC
cat > friend-b-pc.conf <<EOF
[Interface]
PrivateKey = $(cat friend-b-pc-private.key)
Address = 10.66.66.31/24

[Peer]
PublicKey = $PI_PUB
Endpoint = ${PUB_IP}:51820
AllowedIPs = 10.66.66.0/24
PersistentKeepalive = 25
EOF

# Friend B - phone
cat > friend-b-phone.conf <<EOF
[Interface]
PrivateKey = $(cat friend-b-phone-private.key)
Address = 10.66.66.30/24

[Peer]
PublicKey = $PI_PUB
Endpoint = ${PUB_IP}:51820
AllowedIPs = 10.66.66.31/32
PersistentKeepalive = 25
EOF

chmod 600 *.conf
ls -la *.conf
echo ""
echo "Configs written in $(pwd)"
echo "Public endpoint: ${PUB_IP}:51820"
