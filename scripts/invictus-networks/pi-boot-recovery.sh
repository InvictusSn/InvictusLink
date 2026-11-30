#!/usr/bin/env bash
# Restore WireGuard forwarding after power loss. Runs on every boot.
set -euo pipefail

sysctl -w net.ipv4.ip_forward=1 >/dev/null

iptables -C FORWARD -i wg0 -o wg0 -j ACCEPT 2>/dev/null || iptables -A FORWARD -i wg0 -o wg0 -j ACCEPT
iptables -C FORWARD -i wg0 -j ACCEPT 2>/dev/null || iptables -A FORWARD -i wg0 -j ACCEPT
iptables -C FORWARD -o wg0 -j ACCEPT 2>/dev/null || iptables -A FORWARD -o wg0 -j ACCEPT

# Ensure hub services are up (idempotent).
systemctl is-active --quiet wg-quick@wg0 || systemctl start wg-quick@wg0
systemctl is-active --quiet invictus-pulse || systemctl start invictus-pulse
systemctl is-active --quiet invictus-link-proxy 2>/dev/null && systemctl restart invictus-link-proxy || true

logger -t invictus-boot-recovery "WireGuard forwarding + hub services checked"
