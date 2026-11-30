import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bridgeRoot = path.join(root, "..", "bridge");
const out = path.join(root, "bridge-bundle");
const shipConfig = path.join(root, "..", "SHIP", "v2Release", "bridge", "config");

function copyRecursive(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
}

function removeIfExists(target) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
  }
}

if (!fs.existsSync(path.join(bridgeRoot, "package.json"))) {
  console.error(`Bridge not found at ${bridgeRoot}`);
  process.exit(1);
}

const webBuildScript = path.join(root, "..", "scripts", "build-web-to-bridge.mjs");
if (fs.existsSync(webBuildScript)) {
  console.log("Building offline web workspace into bridge/public...");
  execSync(`"${process.execPath}" "${webBuildScript}"`, { cwd: path.join(root, ".."), stdio: "inherit" });
}

console.log("Building bridge...");
execSync("npm run build", { cwd: bridgeRoot, stdio: "inherit" });

removeIfExists(out);
fs.mkdirSync(out, { recursive: true });

for (const item of ["dist", "public", "package.json", "package-lock.json", ".env.example"]) {
  const from = path.join(bridgeRoot, item);
  if (!fs.existsSync(from)) {
    console.error(`Missing bridge artifact: ${from}`);
    process.exit(1);
  }
  copyRecursive(from, path.join(out, item));
}

const configOut = path.join(out, "config");
fs.mkdirSync(configOut, { recursive: true });

const bridgeConfigDir = path.join(bridgeRoot, "config");
if (fs.existsSync(bridgeConfigDir)) {
  for (const entry of fs.readdirSync(bridgeConfigDir)) {
    if (!entry.endsWith(".example")) continue;
    copyRecursive(path.join(bridgeConfigDir, entry), path.join(configOut, entry));
  }
} else if (fs.existsSync(shipConfig)) {
  for (const entry of fs.readdirSync(shipConfig)) {
    if (!entry.endsWith(".example")) continue;
    copyRecursive(path.join(shipConfig, entry), path.join(configOut, entry));
  }
}

const apkCandidates = [
  path.join(bridgeRoot, "public", "download", "InvictusLink.apk"),
  path.join(root, "..", "done", "bridge", "public", "download", "InvictusLink.apk"),
];
for (const apk of apkCandidates) {
  if (!fs.existsSync(apk)) continue;
  const downloadDir = path.join(out, "public", "download");
  fs.mkdirSync(downloadDir, { recursive: true });
  fs.copyFileSync(apk, path.join(downloadDir, "InvictusLink.apk"));
  break;
}

console.log("Installing bridge production dependencies into bundle...");
execSync("npm ci --omit=dev", { cwd: out, stdio: "inherit" });

console.log(`Bridge bundle ready at ${out}`);
