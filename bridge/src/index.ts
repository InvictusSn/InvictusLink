import "dotenv/config";

import express from "express";
import cors from "cors";
import path from "node:path";
import { CursorAgentWatcher } from "./cursorAgentWatcher.js";
import { PORT } from "./bridgeConfig.js";
import {
  acquireBridgeLock,
  appendUpdateLog,
  releaseBridgeLock,
} from "./bridgeState.js";
import { authRateLimitMiddleware, loadSessionsFromDisk } from "./bridgeAuth.js";
import { registerRoutes } from "./registerRoutes.js";
import { ensureUpdateLogMigrated } from "./updateLogMigration.js";
import { listProviderRecords } from "./providers.js";
import { refreshXaiPricing } from "./xaiPricing.js";

const allowedOrigins = new Set<string>([
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  ...(process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
]);

const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (Android OkHttp, curl, Electron main) with no Origin,
      // plus explicit local bridge origins. Deny arbitrary external web origins.
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);
// Enforce auth rate limits BEFORE parsing any JSON request bodies.
app.use(authRateLimitMiddleware);

const defaultJsonParser = express.json({ limit: "200kb" });
const CUSTOM_BODY_ROUTES = new Set(["/api/exports", "/api/attachments", "/api/crashlog"]);
app.use((req, res, next) => {
  const normalizedPath = req.path.toLowerCase().replace(/\/+$/, "");
  // Routes with their own auth-first body parsers (raw/text/3mb JSON) bypass the global JSON parser.
  if (CUSTOM_BODY_ROUTES.has(normalizedPath)) {
    next();
    return;
  }
  defaultJsonParser(req, res, next);
});

registerRoutes(app);

const WEB_WORKSPACE_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'";

app.use(
  express.static(path.join(process.cwd(), "public"), {
    dotfiles: "deny",
    setHeaders(res, filePath) {
      if (filePath.toLowerCase().endsWith(".html")) {
        res.setHeader("Content-Security-Policy", WEB_WORKSPACE_CSP);
      }
    },
  }),
);

acquireBridgeLock();
ensureUpdateLogMigrated();
loadSessionsFromDisk();

// Warm the xAI model catalog so grok-latest resolves to the live frontier on first prompt.
refreshXaiPricing(listProviderRecords().find((p) => p.type === "xai")?.apiKey, true);

const cursorAgentWatcher = new CursorAgentWatcher();
cursorAgentWatcher.start(({ transcriptId, status, summaryPreview }) => {
  appendUpdateLog("cursor_agent_completed", {
    transcriptId,
    status,
    summaryPreview,
  });
});

process.on("exit", () => {
  cursorAgentWatcher.stop();
  releaseBridgeLock();
});
process.on("SIGINT", () => {
  cursorAgentWatcher.stop();
  releaseBridgeLock();
  process.exit(0);
});
process.on("SIGTERM", () => {
  cursorAgentWatcher.stop();
  releaseBridgeLock();
  process.exit(0);
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`InvictusLink bridge listening on http://localhost:${PORT}`);
});
