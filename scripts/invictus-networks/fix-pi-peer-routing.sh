#!/usr/bin/env bash
# Fix Pi hub so phone (10.66.66.10) can reach PC (10.66.66.21) over WireGuard.
# Run on the Pi: bash fix-pi-peer-routing.sh

set -euo pipefail

echo "=== Invictus Pi peer routing fix ==="

# Detect primary LAN interface (eth0 vs wlan0 — may change after power loss)
IFACE=""
for cand in eth0 wlan0 enp0s3 end0; do
  if ip link show "$cand" 2>/dev/null | grep -q "state UP"; then
    IFACE="$cand"
    break
  fi
done
if [ -z "$IFACE" ]; then
  IFACE=$(ip route | awk '/default/ {print $5; exit}')
fi
echo "Primary LAN interface: ${IFACE:-unknown}"

# Enable IP forwarding (required for hub to relay between peers)
if ! grep -q '^net.ipv4.ip_forward=1' /etc/sysctl.conf 2>/dev/null; then
  echo 'net.ipv4.ip_forward=1' | sudo tee -a /etc/sysctl.conf
fi
sudo sysctl -w net.ipv4.ip_forward=1

# Allow WireGuard peer-to-peer forwarding
sudo iptables -C FORWARD -i wg0 -o wg0 -j ACCEPT 2>/dev/null || \
  sudo iptables -A FORWARD -i wg0 -o wg0 -j ACCEPT
sudo iptables -C FORWARD -i wg0 -j ACCEPT 2>/dev/null || \
  sudo iptables -A FORWARD -i wg0 -j ACCEPT
sudo iptables -C FORWARD -o wg0 -j ACCEPT 2>/dev/null || \
  sudo iptables -A FORWARD -o wg0 -j ACCEPT

# Restart WireGuard to re-apply PostUp if wg0.conf uses $IFACE
if [ -f /etc/wireguard/wg0.conf ]; then
  if grep -q 'PostUp.*eth0' /etc/wireguard/wg0.conf && [ "$IFACE" != "eth0" ]; then
    echo "NOTE: wg0.conf PostUp still references eth0 but active IF is $IFACE."
    echo "Consider updating PostUp/PostDown MASQUERADE to use $IFACE"
  fi
  sudo systemctl restart wg-quick@wg0 || sudo wg-quick down wg0 && sudo wg-quick up wg0
fi

echo ""
echo "WireGuard peers:"
sudo wg show wg0 2>/dev/null || sudo wg show

echo ""
echo "Done. On your phone (WireGuard ON), try opening:"
echo "  http://10.66.66.21:3003/health"
echo "If that loads JSON, Invictus Link will work."
