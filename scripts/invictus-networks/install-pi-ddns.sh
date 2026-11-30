#!/usr/bin/env bash
# Run on Pi hub: sudo bash install-pi-ddns.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

install -d /etc/invictus-pulse
install -m 755 "$SCRIPT_DIR/pi-ddns-update.sh" /opt/invictus-pulse/pi-ddns-update.sh

if [[ ! -f /etc/invictus-pulse/ddns.env ]]; then
  install -m 600 "$SCRIPT_DIR/ddns.env.example" /etc/invictus-pulse/ddns.env
  echo "Edit /etc/invictus-pulse/ddns.env with your DuckDNS domain + token"
fi

install -m 644 "$SCRIPT_DIR/invictus-ddns.service" /etc/systemd/system/invictus-ddns.service
install -m 644 "$SCRIPT_DIR/invictus-ddns.timer" /etc/systemd/system/invictus-ddns.timer

systemctl daemon-reload
systemctl enable invictus-ddns.timer
systemctl start invictus-ddns.timer

echo ""
echo "DDNS timer enabled (runs every 5 minutes + 2 min after boot)."
echo "After editing ddns.env: sudo systemctl start invictus-ddns.service"
echo "Phone away Endpoint: YOUR_SUBDOMAIN.duckdns.org:51820"
