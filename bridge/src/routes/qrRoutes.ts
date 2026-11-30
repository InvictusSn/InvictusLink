import type express from "express";
import qrcode from "qrcode";
import { DEFAULT_QR_URL, PORT, getAllowedBridgeHosts } from "../bridgeConfig.js";

const MAX_QR_URL_LENGTH = 2048;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getAllowedQrPorts(): Set<string> {
  const ports = new Set<string>([String(PORT)]);
  for (const raw of [process.env.PUBLIC_URL, DEFAULT_QR_URL]) {
    if (!raw?.trim()) continue;
    try {
      const u = new URL(raw.trim());
      if (u.port) ports.add(u.port);
    } catch {
      // ignore
    }
  }
  return ports;
}

function parseSafeQrUrl(raw: string): string | null {
  if (!raw || raw.length > MAX_QR_URL_LENGTH) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (parsed.port && !getAllowedQrPorts().has(parsed.port)) {
      return null;
    }
    if (!getAllowedBridgeHosts().has(parsed.hostname.toLowerCase())) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function registerQrRoutes(app: express.Application) {
  app.get("/qr", async (req, res) => {
    try {
      const urlParam = req.query.url;
      const rawUrl =
        typeof urlParam === "string" && urlParam.trim()
          ? urlParam.trim()
          : DEFAULT_QR_URL;

      const url = parseSafeQrUrl(rawUrl);
      if (!url) {
        res
          .status(400)
          .type("text/plain; charset=utf-8")
          .send("Invalid URL: only local/bridge http:// or https:// URLs up to 2048 characters are allowed.");
        return;
      }

      const svg = await qrcode.toString(url, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 2,
        scale: 8,
      });

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Invictus Link — Pair Phone QR</title>
    <style>
      :root {
        color-scheme: dark;
        --canvas: #0B0F17;
        --card: #141C2D;
        --elevated: #1C263B;
        --text: #F2F5FC;
        --muted: #9AA6C0;
        --tertiary: #7E8BA6;
        --border: rgba(242, 245, 252, 0.14);
        --accent: #6678F2;
        --secondary: #E09F4B;
        --success: #34D399;
      }
      @media (prefers-color-scheme: light) {
        :root {
          color-scheme: light;
          --canvas: #F6F8FC;
          --card: #FFFFFF;
          --elevated: #F9FAFD;
          --text: #111827;
          --muted: #4B5567;
          --tertiary: #616D82;
          --border: rgba(17, 24, 39, 0.12);
          --accent: #4454D1;
          --secondary: #B46A18;
          --success: #0E7A53;
        }
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
        background: var(--canvas);
        color: var(--text);
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 100vh;
        padding: 24px;
      }
      .card {
        width: min(440px, 94vw);
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 28px 24px 22px;
        text-align: center;
      }
      .brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 16px;
      }
      .brand-title {
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.02em;
      }
      .qr {
        display: inline-flex;
        justify-content: center;
        background: #FFFFFF;
        padding: 14px;
        border-radius: 12px;
        border: 1px solid var(--border);
      }
      .qr svg { display: block; width: min(260px, 68vw); height: auto; }
      .hint {
        color: var(--muted);
        font-size: 14px;
        margin-top: 16px;
        line-height: 1.45;
      }
      code {
        display: block;
        margin-top: 12px;
        padding: 10px 12px;
        border-radius: 9px;
        background: var(--elevated);
        border: 1px solid var(--border);
        color: var(--text);
        font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, ui-monospace, monospace;
        font-size: 12px;
        word-break: break-all;
      }
      .credit {
        margin-top: 16px;
        font-size: 11px;
        color: var(--tertiary);
      }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="brand">
        <svg viewBox="0 0 64 64" width="28" height="28" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" stroke="var(--accent)" stroke-width="2.6" opacity="0.92"/>
          <circle cx="32" cy="32" r="20.2" stroke="var(--accent)" stroke-width="0.9" opacity="0.34"/>
          <path d="M11.5 41.2 C7.8 34.5 14.5 23.8 26.8 18.2 C39.1 12.6 51.2 13.8 54.4 20.1" stroke="var(--secondary)" stroke-width="2.2" stroke-linecap="round" opacity="0.42"/>
          <path d="M18.5 19.5 H24.5 V44.5 H18.5 Z" fill="var(--text)"/>
          <path d="M27.2 19.5 H33.4 L37.8 36.2 L42.2 19.5 H48.2 L40.5 44.5 H35.0 Z" fill="var(--text)"/>
          <path d="M54.4 20.1 C57.2 26.4 50.0 37.8 37.2 43.8 C24.4 49.8 14.2 47.4 11.5 41.2" stroke="var(--secondary)" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="51.2" cy="18.2" r="2.1" fill="var(--secondary)"/>
        </svg>
        <span class="brand-title">Invictus Link</span>
      </div>
      <div class="qr">${svg}</div>
      <div class="hint">Scan with your phone to connect to your PC bridge</div>
      <code>${escapeHtml(url)}</code>
    </main>
  </body>
</html>`);
    } catch (err) {
      res
        .status(500)
        .type("text/plain; charset=utf-8")
        .send(
          `Failed to generate QR: ${err instanceof Error ? err.message : String(err)}`,
        );
    }
  });
}
