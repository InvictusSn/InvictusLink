/**
 * MCP / integration catalog for Link — phone configures, bridge hosts.
 * Bundles are configs only; outbound actions produce drafts for approve-to-send.
 */

export type McpBundle = {
  id: string;
  label: string;
  description: string;
  /** Suggested transport URL or command hint (no secrets). */
  hint: string;
  kinds: Array<"calendar" | "email" | "mcp" | "other">;
};

export const MCP_BUNDLES: McpBundle[] = [
  {
    id: "linear",
    label: "Linear",
    description: "Issues and projects via MCP (draft creates before write).",
    hint: "Configure Linear MCP on the PC bridge; Link only approves drafts.",
    kinds: ["mcp"],
  },
  {
    id: "notion",
    label: "Notion",
    description: "Pages and databases — writes stay draft-only until approved.",
    hint: "Point the bridge at your Notion MCP server URL.",
    kinds: ["mcp"],
  },
  {
    id: "github",
    label: "GitHub",
    description: "Issues/PRs via MCP; mutating calls require phone approval.",
    hint: "Use GitHub MCP with a fine-scoped token on the PC only.",
    kinds: ["mcp"],
  },
  {
    id: "calendar",
    label: "Calendar",
    description: "Create events as drafts — Approve before anything is written.",
    hint: "Bridge calendar connector (ICS / Graph) when configured.",
    kinds: ["calendar"],
  },
  {
    id: "email",
    label: "Email",
    description: "Compose outbound mail as a draft card; Approve to send.",
    hint: "SMTP or Graph connector on the PC — never send without Approve.",
    kinds: ["email"],
  },
  {
    id: "custom",
    label: "Your own MCP",
    description: "Any MCP URL or stdio command configured on the bridge.",
    hint: "POST /api/mcp/config with { url } or { command } (stored on PC).",
    kinds: ["mcp"],
  },
];

export type McpConfigStore = {
  /** User-supplied MCP endpoint URL (HTTP/SSE) — no secrets here. */
  customUrl?: string;
  /** Optional label */
  customLabel?: string;
  enabledBundleIds: string[];
};

import fs from "node:fs";
import path from "node:path";

const MCP_CONFIG_PATH =
  process.env.MCP_CONFIG_PATH ?? path.join(process.cwd(), "config", "mcp-config.json");

export function loadMcpConfig(): McpConfigStore {
  try {
    const raw = fs.readFileSync(MCP_CONFIG_PATH, "utf-8");
    const parsed = JSON.parse(raw) as McpConfigStore;
    return {
      customUrl: parsed.customUrl,
      customLabel: parsed.customLabel,
      enabledBundleIds: Array.isArray(parsed.enabledBundleIds)
        ? parsed.enabledBundleIds
        : [],
    };
  } catch {
    return { enabledBundleIds: [] };
  }
}

export function saveMcpConfig(next: McpConfigStore): McpConfigStore {
  fs.mkdirSync(path.dirname(MCP_CONFIG_PATH), { recursive: true });
  const clean: McpConfigStore = {
    customUrl: next.customUrl?.trim() || undefined,
    customLabel: next.customLabel?.trim() || undefined,
    enabledBundleIds: next.enabledBundleIds ?? [],
  };
  fs.writeFileSync(MCP_CONFIG_PATH, JSON.stringify(clean, null, 2), "utf-8");
  return clean;
}
