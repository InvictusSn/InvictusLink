import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pngToIco from "png-to-ico";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pngPath = path.join(root, "build", "icon.png");
const icoPath = path.join(root, "build", "icon.ico");

if (!fs.existsSync(pngPath)) {
  console.error("Missing build/icon.png — copy Invictus launcher art first.");
  process.exit(1);
}

const buf = await pngToIco(pngPath);
fs.writeFileSync(icoPath, buf);
console.log(`Wrote ${icoPath}`);
