#!/usr/bin/env bash
# Update DuckDNS (or echo IP) so phone WireGuard can use a hostname instead of a changing public IP.
# Install: sudo bash install-pi-ddns.sh
# Config:  /etc/invictus-pulse/ddns.env

set -euo pipefail

ENV_FILE="${DDNS_ENV:-/etc/invictus-pulse/ddns.env}"
LOG_TAG="invictus-ddns"

log() { logger -t "$LOG_TAG" "$*"; echo "$*"; }

if [[ ! -f "$ENV_FILE" ]]; then
  log "missing $ENV_FILE (copy ddns.env.example and set DUCKDNS_DOMAIN + DUCKDNS_TOKEN)"
  exit 0
fi

# shellcheck disable=SC1090
source "$ENV_FILE"

if [[ -z "${DUCKDNS_DOMAIN:-}" || -z "${DUCKDNS_TOKEN:-}" ]]; then
  log "DUCKDNS_DOMAIN or DUCKDNS_TOKEN not set in $ENV_FILE"
  exit 0
fi

current_ip="$(curl -fsS --max-time 10 https://api.ipify.org || true)"
if [[ -z "$current_ip" ]]; then
  log "could not detect public IP"
  exit 1
fi

url="https://www.duckdns.org/update?domains=${DUCKDNS_DOMAIN}&token=${DUCKDNS_TOKEN}&ip=${current_ip}"
result="$(curl -fsS --max-time 15 "$url" || true)"

if [[ "$result" == "OK" ]]; then
  log "updated ${DUCKDNS_DOMAIN}.duckdns.org -> ${current_ip}"
else
  log "duckdns update failed: ${result:-empty response}"
  exit 1
fi
