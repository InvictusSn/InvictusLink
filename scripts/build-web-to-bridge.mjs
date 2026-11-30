#!/usr/bin/env node
/**
 * Builds the offline Invictus Link Web Workspace (`web/`) and syncs `web/dist/`
 * into `bridge/public/` while strictly preserving `bridge/public/download/`
 * (OTA APKs & update manifests).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WEB_DIR = path.join(ROOT, "web");
const WEB_DIST = path.join(WEB_DIR, "dist");
const BRIDGE_PUBLIC = path.join(ROOT, "bridge", "public");

function resolveNpmCliJs() {
  const candidates = [
    path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
    process.env.APPDATA
      ? path.join(process.env.APPDATA, "npm", "node_modules", "npm", "bin", "npm-cli.js")
      : "",
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

function run(cmd, args, cwd) {
  execFileSync(cmd, args, {
    cwd,
    stdio: "inherit",
    shell: false,
  });
}

console.log("1) Regenerating design tokens...");
run(process.execPath, [path.join(ROOT, "scripts", "generate-tokens.mjs")], ROOT);

console.log("2) Building web workspace...");
const npmCli = resolveNpmCliJs();
if (npmCli) {
  run(process.execPath, [npmCli, "run", "build"], WEB_DIR);
} else {
  execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build"], {
    cwd: WEB_DIR,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

if (!fs.existsSync(path.join(WEB_DIST, "index.html"))) {
  throw new Error(`Expected built web/dist/index.html at ${WEB_DIST}`);
}

console.log("3) Syncing web/dist -> bridge/public (preserving bridge/public/download/)...");
fs.mkdirSync(BRIDGE_PUBLIC, { recursive: true });

for (const entry of fs.readdirSync(BRIDGE_PUBLIC)) {
  if (entry.toLowerCase() === "download") continue;
  fs.rmSync(path.join(BRIDGE_PUBLIC, entry), { recursive: true, force: true });
}

for (const entry of fs.readdirSync(WEB_DIST)) {
  if (entry.toLowerCase() === "download") continue;
  fs.cpSync(path.join(WEB_DIST, entry), path.join(BRIDGE_PUBLIC, entry), { recursive: true });
}

console.log("Done. bridge/public updated and bridge/public/download preserved.");
