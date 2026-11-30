/**
 * LAN / localhost discovery for Ollama (11434) and LM Studio (1234).
 * Runs on the PC bridge only — short-lived, cancelable scans.
 */

import os from "node:os";
import { networkInterfaces } from "node:os";

export type DiscoveredLocalServer = {
  type: "ollama" | "lmstudio";
  baseUrl: string;
  label: string;
  /** true when host is loopback */
  local: boolean;
};

export type DiscoverStatus = {
  scanning: boolean;
  startedAt: number | null;
  finishedAt: number | null;
  results: DiscoveredLocalServer[];
  error?: string;
};

const PROBE_TIMEOUT_MS = 900;
const SCAN_BUDGET_MS = 8_000;
const PORTS: Array<{ type: "ollama" | "lmstudio"; port: number; label: string }> = [
  { type: "ollama", port: 11434, label: "Ollama" },
  { type: "lmstudio", port: 1234, label: "LM Studio" },
];

let status: DiscoverStatus = {
  scanning: false,
  startedAt: null,
  finishedAt: null,
  results: [],
};
let abortController: AbortController | null = null;

export function getDiscoverStatus(): DiscoverStatus {
  return { ...status, results: [...status.results] };
}

export function stopDiscover(): DiscoverStatus {
  abortController?.abort();
  abortController = null;
  if (status.scanning) {
    status = {
      ...status,
      scanning: false,
      finishedAt: Date.now(),
    };
  }
  return getDiscoverStatus();
}

function isPrivateRfc1918Ipv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function collectCandidateHosts(): string[] {
  const hosts = new Set<string>(["127.0.0.1"]);
  const ifaces = networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      const ip = entry.address;
      // Only scan RFC1918 private LAN interfaces (never APIPA 169.254.x.x or public IPs).
      if (!isPrivateRfc1918Ipv4(ip)) continue;
      hosts.add(ip);
      // Probe a small slice of the /24 around this NIC (gateway-ish neighbors).
      const parts = ip.split(".").map((p) => Number(p));
      const [a, b, c, d] = parts;
      for (let offset = -4; offset <= 4; offset++) {
        const last = d + offset;
        if (last < 1 || last > 254) continue;
        hosts.add(`${a}.${b}.${c}.${last}`);
      }
    }
  }
  return [...hosts];
}

async function probeOpenAiCompat(
  host: string,
  port: number,
  signal: AbortSignal,
): Promise<boolean> {
  const url = `http://${host}:${port}/v1/models`;
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(url, { redirect: "error", signal: controller.signal });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return false;
    }
    const json = (await res.json().catch(() => null)) as { data?: unknown; models?: unknown } | null;
    return Boolean(json && (Array.isArray(json.data) || Array.isArray(json.models)));
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
  }
}

function upsertResult(result: DiscoveredLocalServer) {
  const key = `${result.type}|${result.baseUrl}`;
  if (status.results.some((r) => `${r.type}|${r.baseUrl}` === key)) return;
  status = { ...status, results: [...status.results, result] };
}

/**
 * Start a fresh scan. If one is already running, return current status.
 * Localhost is probed first; LAN hosts follow until budget/cancel.
 */
export async function startDiscover(): Promise<DiscoverStatus> {
  if (status.scanning) return getDiscoverStatus();

  abortController?.abort();
  const controller = new AbortController();
  abortController = controller;

  status = {
    scanning: true,
    startedAt: Date.now(),
    finishedAt: null,
    results: [],
  };

  const deadline = Date.now() + SCAN_BUDGET_MS;
  const hosts = collectCandidateHosts();
  // Localhost first, then others.
  hosts.sort((a, b) => {
    const al = a === "127.0.0.1" || a === "::1" ? 0 : 1;
    const bl = b === "127.0.0.1" || b === "::1" ? 0 : 1;
    return al - bl || a.localeCompare(b);
  });

  void (async () => {
    try {
      for (const host of hosts) {
        if (controller.signal.aborted || Date.now() > deadline) break;
        for (const target of PORTS) {
          if (controller.signal.aborted || Date.now() > deadline) break;
          const ok = await probeOpenAiCompat(host, target.port, controller.signal);
          if (!ok) continue;
          const local = host === "127.0.0.1" || host === "::1";
          upsertResult({
            type: target.type,
            baseUrl: `http://${host}:${target.port}`,
            label: local ? `${target.label} (this PC)` : `${target.label} @ ${host}`,
            local,
          });
        }
      }
    } catch (err) {
      status = {
        ...status,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      if (abortController === controller) abortController = null;
      status = {
        ...status,
        scanning: false,
        finishedAt: Date.now(),
      };
    }
  })();

  return getDiscoverStatus();
}

/** Hostname hint for logs / UI (not required for probing). */
export function bridgeHostHint(): string {
  try {
    return os.hostname();
  } catch {
    return "pc";
  }
}
