import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const BRIDGE_DIR = path.resolve(TEST_DIR, "..");
const DIST_DIR = path.join(BRIDGE_DIR, "dist");

const PORT = 3417;
const BASE = `http://127.0.0.1:${PORT}`;
const BRIDGE_TOKEN = "test-suite-bridge-token-9876543210abcdef";
const AUTH_HEADERS = { Authorization: `Bearer ${BRIDGE_TOKEN}` };

const ONE_PX_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "invictus-link-test-"));
const workspaceRoot = path.join(tmpRoot, "workspace");
const projectDir = path.join(workspaceRoot, "proj");
const siblingDir = path.join(tmpRoot, "proj-sibling");
const genDir = path.join(projectDir, "attachments", "generated");
const exportDir = path.join(tmpRoot, "exports");
const vaultDir = path.join(tmpRoot, "vault");
const mcpConfigPath = path.join(tmpRoot, "mcp.json");
const chatThreadsPath = path.join(tmpRoot, "chat-threads.json");
const rulesPath = path.join(tmpRoot, "rules.json");

fs.mkdirSync(genDir, { recursive: true });
fs.mkdirSync(siblingDir, { recursive: true });
fs.mkdirSync(exportDir, { recursive: true });
fs.mkdirSync(path.join(vaultDir, ".obsidian"), { recursive: true });
fs.mkdirSync(path.join(vaultDir, "notes"), { recursive: true });

// Plant test files
fs.writeFileSync(path.join(projectDir, "secret.env"), "BRIDGE_TOKEN=LEAKED\n");
fs.writeFileSync(path.join(projectDir, "outside.png"), ONE_PX_PNG);
fs.writeFileSync(path.join(projectDir, "attachments", "phone.png"), ONE_PX_PNG);
fs.writeFileSync(path.join(siblingDir, "secret.png"), "NOT_ALLOWED_SIBLING");
fs.writeFileSync(path.join(genDir, "evil.svg"), "<svg onload=alert(1)></svg>");
fs.writeFileSync(path.join(genDir, "evil.html"), "<script>alert(1)</script>");
fs.writeFileSync(path.join(genDir, "notes.txt"), "plain text");
fs.writeFileSync(path.join(genDir, "ok.png"), ONE_PX_PNG);
fs.writeFileSync(path.join(vaultDir, "notes", "public.md"), "# Public Note\nHello vault");
fs.writeFileSync(path.join(vaultDir, ".obsidian", "secret.md"), "TOP_SECRET_OBSIDIAN");
fs.writeFileSync(path.join(vaultDir, "notes", "secret.txt"), "NOT_MARKDOWN");

let symlinkCreated = false;
const symlinkTargetDir = path.join(genDir, "escape-dir");
const dirLinkType = process.platform === "win32" ? "junction" : "dir";
try {
  fs.symlinkSync(siblingDir, symlinkTargetDir, dirLinkType);
  symlinkCreated = true;
} catch {
  // Some restricted Windows environments disallow junctions/symlinks.
}

const projectsPath = path.join(tmpRoot, "projects.json");
const linkSessionsPath = path.join(tmpRoot, "link-sessions.json");
const lockPath = path.join(tmpRoot, ".bridge.lock.json");
const sessionsPath = path.join(tmpRoot, ".bridge.sessions.json");
const logPath = path.join(tmpRoot, "update-log.jsonl");
const providersPath = path.join(tmpRoot, "providers.json");

// Unmanaged session with .git folder inside projectDir (workspaceRoot) to verify DELETE preserves it
const unmanagedGitDir = path.join(projectDir, "unmanaged-git");
fs.mkdirSync(path.join(unmanagedGitDir, ".git"), { recursive: true });
fs.writeFileSync(path.join(unmanagedGitDir, "important.txt"), "KEEP_ME");

fs.writeFileSync(
  projectsPath,
  JSON.stringify([{ id: "rt", name: "TestProj", cwd: projectDir }], null, 2),
);
fs.writeFileSync(
  linkSessionsPath,
  JSON.stringify(
    [
      { id: "rt", name: "TestProj", createdAt: Date.now(), cwd: projectDir },
      { id: "unmanaged-git", name: "Unmanaged Git", createdAt: Date.now(), cwd: unmanagedGitDir },
    ],
    null,
    2,
  ),
);
fs.writeFileSync(providersPath, JSON.stringify({ providers: [] }, null, 2));

let bridgeChild = null;
let childStderr = "";

async function waitForHealth() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Test bridge did not start on ${BASE}. stderr=${childStderr}`);
}

test.before(async () => {
  bridgeChild = spawn(process.execPath, [path.join(DIST_DIR, "index.js")], {
    cwd: BRIDGE_DIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      PORT: String(PORT),
      BRIDGE_TOKEN,
      CURSOR_API_KEY: "dummy-test-key",
      PROJECTS_PATH: projectsPath,
      LINK_SESSIONS_PATH: linkSessionsPath,
      LINK_SESSIONS_ROOT: workspaceRoot,
      BRIDGE_LOCK_PATH: lockPath,
      BRIDGE_SESSIONS_PATH: sessionsPath,
      BRIDGE_UPDATE_LOG_PATH: logPath,
      PROVIDERS_PATH: providersPath,
      EXPORT_DIR: exportDir,
      MCP_CONFIG_PATH: mcpConfigPath,
      CHAT_THREADS_PATH: chatThreadsPath,
      RULES_PATH: rulesPath,
      OBSIDIAN_VAULT_PATH: vaultDir,
    },
  });
  bridgeChild.stderr.on("data", (d) => {
    childStderr += d.toString();
  });
  await waitForHealth();
});

test.after(async () => {
  if (bridgeChild) {
    bridgeChild.kill();
    await new Promise((r) => setTimeout(r, 300));
  }
  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

function distUrl(file) {
  return pathToFileURL(path.join(DIST_DIR, file)).href;
}

// =========================================================================
// #1: /qr XSS, open QR phishing, CSP, and URL validation
// =========================================================================
test("#1 /qr default renders 200 with strict CSP, nosniff, and Meridian IV-Orbit brand", async () => {
  const res = await fetch(`${BASE}/qr`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy") ?? "", /default-src 'none'/);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  const html = await res.text();
  assert.match(html, /<svg /);
  assert.match(html, /Invictus Link/);
  assert.ok(!/Gavin|Naasko/i.test(html), "/qr should not contain personal credit lines");
  assert.ok(!html.includes("fonts.googleapis.com"), "/qr must never load external CDN fonts");
});

test("#1 /qr blocks dangerous schemes, external hosts, userinfo, wrong port, oversized URLs", async () => {
  const badUrls = [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///C:/Windows/win.ini",
    "ftp://evil.example/a",
    "https://evil.example/fake-InvictusLink.apk",
    `http://evil.com@localhost:${PORT}/`,
    "http://localhost:8080/",
    `http://localhost:${PORT}/${"a".repeat(2100)}`,
  ];
  for (const badUrl of badUrls) {
    const res = await fetch(`${BASE}/qr?url=${encodeURIComponent(badUrl)}`);
    assert.equal(res.status, 400, `Expected 400 for ${badUrl}, got ${res.status}`);
    assert.match(res.headers.get("content-type") ?? "", /text\/plain/);
  }
});

test("#1 /qr neutralizes HTML/attribute injection and array query pollution", async () => {
  const xssUrls = [
    `http://localhost:${PORT}/<script>alert(1)</script>`,
    `http://localhost:${PORT}/"><img src=x onerror=alert(1)>`,
    `http://localhost:${PORT}/a'onmouseover='alert(1)`,
  ];
  for (const xssUrl of xssUrls) {
    const res = await fetch(`${BASE}/qr?url=${encodeURIComponent(xssUrl)}`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(!html.includes("<script>"), "raw <script> leaked");
    assert.ok(!html.includes("<img "), "raw <img> leaked");
    assert.ok(!html.includes("'onmouseover="), "unescaped single quote leaked");
  }

  const polluted = await fetch(`${BASE}/qr?url=javascript:alert(1)&url=http://evil.example`);
  assert.equal(polluted.status, 200);
  const pollutedHtml = await polluted.text();
  assert.ok(!pollutedHtml.includes("javascript:alert(1)"));
});

// =========================================================================
// #2: /api/images/file jailing & secret protection
// =========================================================================
test("#2 /api/images/file blocks unauth, traversal, non-images, and junctions; serves valid PNG", async () => {
  assert.equal(
    (await fetch(`${BASE}/api/images/file?projectId=rt&path=attachments/generated/ok.png`)).status,
    401,
  );

  const attacks = [
    "secret.env",
    "attachments/generated/../../secret.env",
    "attachments\\generated\\..\\..\\secret.env",
    "attachments/generated/%2e%2e/%2e%2e/secret.env",
    path.join(projectDir, "secret.env"),
    path.join(siblingDir, "secret.png"),
    "\\\\localhost\\c$\\Windows\\win.ini",
    "attachments/generated/ok.png\0.txt",
    "attachments/generated",
    "attachments/generated/evil.svg",
    "attachments/generated/evil.html",
    "attachments/generated/notes.txt",
    ...(symlinkCreated ? ["attachments/generated/escape-dir/secret.png"] : []),
  ];

  for (const attackPath of attacks) {
    const res = await fetch(
      `${BASE}/api/images/file?projectId=rt&path=${encodeURIComponent(attackPath)}`,
      { headers: AUTH_HEADERS },
    );
    assert.equal(res.status, 400, `Expected 400 for ${attackPath}, got ${res.status}`);
    const body = await res.text();
    assert.ok(!body.includes("LEAKED"));
    assert.ok(!body.includes("NOT_ALLOWED_SIBLING"));
  }

  const okRes = await fetch(
    `${BASE}/api/images/file?projectId=rt&path=${encodeURIComponent("attachments/generated/ok.png")}`,
    { headers: AUTH_HEADERS },
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await okRes.arrayBuffer()), ONE_PX_PNG);
});

// =========================================================================
// #3: isPathInsideRoot & isStrictlyInsideRoot fail-closed canonical checks
// =========================================================================
test("#3 isPathInsideRoot & isStrictlyInsideRoot reject cross-drive, UNC, sibling, null, and dangling junctions", async () => {
  process.env.PROJECTS_PATH = projectsPath;
  process.env.LINK_SESSIONS_PATH = linkSessionsPath;
  const { isPathInsideRoot, isStrictlyInsideRoot } = await import(distUrl("bridgeProjects.js"));

  const sampleRoot = path.join(tmpRoot, "jail-root");
  assert.equal(isPathInsideRoot(path.join(sampleRoot, "sub", "a.txt"), sampleRoot), true);
  assert.equal(isPathInsideRoot(sampleRoot, sampleRoot), true);
  assert.equal(isStrictlyInsideRoot(sampleRoot, sampleRoot), false);
  assert.equal(isStrictlyInsideRoot(path.join(sampleRoot, "sub"), sampleRoot), true);
  assert.equal(isPathInsideRoot(path.join(`${sampleRoot}-secret`, "a.txt"), sampleRoot), false);
  assert.equal(isPathInsideRoot(path.join(sampleRoot, "..", "outside"), sampleRoot), false);
  assert.equal(isPathInsideRoot(path.join(sampleRoot, "a\0b"), sampleRoot), false);
  assert.equal(isPathInsideRoot("", sampleRoot), false);

  if (process.platform === "win32") {
    assert.equal(isPathInsideRoot("C:\\root\\sub\\a.txt", "C:\\root"), true);
    assert.equal(isPathInsideRoot("C:\\root", "C:\\root"), true);
    assert.equal(isStrictlyInsideRoot("C:\\root", "C:\\root"), false);
    assert.equal(isStrictlyInsideRoot("c:\\root", "C:\\ROOT"), false);
    assert.equal(isStrictlyInsideRoot("C:\\root\\sub", "C:\\ROOT"), true);
    assert.equal(isPathInsideRoot("D:\\evil\\a.txt", "C:\\root"), false);
    assert.equal(isPathInsideRoot("\\\\server\\share\\x", "C:\\root"), false);
    assert.equal(isPathInsideRoot("C:\\root-secret\\a.txt", "C:\\root"), false);
    assert.equal(isPathInsideRoot("C:\\root\\..\\outside", "C:\\root"), false);
  }

  if (symlinkCreated) {
    assert.equal(isPathInsideRoot(path.join(symlinkTargetDir, "secret.png"), genDir), false);
    const vanishedDir = path.join(tmpRoot, "vanished-outside");
    fs.mkdirSync(vanishedDir, { recursive: true });
    const danglingLink = path.join(genDir, "dangling-escape");
    fs.symlinkSync(vanishedDir, danglingLink, dirLinkType);
    fs.rmSync(vanishedDir, { recursive: true, force: true });
    assert.equal(isPathInsideRoot(danglingLink, genDir), false);
    assert.equal(isPathInsideRoot(path.join(danglingLink, "out.txt"), genDir), false);
  }
});

// =========================================================================
// #4: CORS allowlist & global security headers
// =========================================================================
test("#4 CORS restricts origins and global security headers are set", async () => {
  const ext = await fetch(`${BASE}/health`, { headers: { Origin: "https://evil.example" } });
  assert.equal(ext.headers.get("access-control-allow-origin"), null);
  assert.equal(ext.headers.get("x-powered-by"), null);
  assert.equal(ext.headers.get("x-content-type-options"), "nosniff");
  assert.equal(ext.headers.get("x-frame-options"), "DENY");
  assert.equal(ext.headers.get("referrer-policy"), "no-referrer");

  for (const spoof of [`http://localhost:${PORT}.evil.com`, "null"]) {
    const r = await fetch(`${BASE}/health`, { headers: { Origin: spoof } });
    assert.equal(r.headers.get("access-control-allow-origin"), null);
  }

  const okOrigin = await fetch(`${BASE}/health`, { headers: { Origin: `http://localhost:${PORT}` } });
  assert.equal(okOrigin.headers.get("access-control-allow-origin"), `http://localhost:${PORT}`);
});

// =========================================================================
// #5: OTA SHA-256 & Host header spoof prevention
// =========================================================================
test("#5 /download/latest.json rejects Host spoof and encoded fallthrough", async () => {
  const apkOnDisk = path.join(BRIDGE_DIR, "public", "download", "InvictusLink.apk");
  if (fs.existsSync(apkOnDisk)) {
    const expected = createHash("sha256").update(fs.readFileSync(apkOnDisk)).digest("hex");
    const manifest = await (await fetch(`${BASE}/download/latest.json`)).json();
    assert.equal(manifest.sha256, expected);
    const headRes = await fetch(`${BASE}/download/InvictusLink.apk`, { method: "HEAD" });
    assert.equal(headRes.headers.get("x-apk-sha256"), expected);
  }

  const spoofManifest = await new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port: PORT,
        path: "/download/latest.json",
        headers: { Host: "evil.example:3417", "X-Forwarded-Proto": "https" },
      },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, body: data }));
      },
    );
    req.on("error", reject);
    req.end();
  });
  assert.ok(!spoofManifest.body.includes("evil.example"));

  const encodedDl = await fetch(`${BASE}/download/latest%2ejson`);
  assert.equal(encodedDl.status, 404);
});

// =========================================================================
// #7 + #13: Risky task approval gate, deny endpoint, expanded patterns
// =========================================================================
test("#7 & #13 risky prompts require approval, deny clears lock, double-deny -> 409", async () => {
  for (const riskyPrompt of ["delete everything", "run rm -rf /tmp/foo", "git push --force origin main"]) {
    const createRes = await fetch(`${BASE}/tasks`, {
      method: "POST",
      headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: riskyPrompt, projectId: "rt" }),
    });
    assert.equal(createRes.status, 202, `Expected 202 for risky prompt: ${riskyPrompt}`);
    const created = await createRes.json();
    assert.equal(created.status, "awaiting_approval");
    assert.equal(created.requiresApproval, true);

    const busyRes = await fetch(`${BASE}/tasks`, {
      method: "POST",
      headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "hello", projectId: "rt" }),
    });
    assert.equal(busyRes.status, 429);

    const denyRes = await fetch(`${BASE}/admin/pending-approvals/${created.taskId}/deny`, {
      method: "POST",
      headers: AUTH_HEADERS,
    });
    assert.equal(denyRes.status, 200);
    const denied = await denyRes.json();
    assert.equal(denied.ok, true);
    assert.equal(denied.status, "error");

    assert.equal(
      (await fetch(`${BASE}/admin/pending-approvals/${created.taskId}/deny`, {
        method: "POST",
        headers: AUTH_HEADERS,
      })).status,
      409,
    );
    assert.equal(
      (await fetch(`${BASE}/admin/pending-approvals/${created.taskId}/approve`, {
        method: "POST",
        headers: AUTH_HEADERS,
      })).status,
      409,
    );
  }

  assert.equal(
    (await fetch(`${BASE}/admin/pending-approvals/no-such-task/deny`, {
      method: "POST",
      headers: AUTH_HEADERS,
    })).status,
    404,
  );
});

// =========================================================================
// #8: Singleton bridge lock (live PID, dead PID, corrupt lock)
// =========================================================================
test("#8 acquireBridgeLock blocks live PID and recovers stale/corrupt locks", async () => {
  const runLockSnippet = (snippet, envExtra) =>
    new Promise((resolve) => {
      const p = spawn(process.execPath, ["--input-type=module", "-e", snippet], {
        cwd: BRIDGE_DIR,
        env: { ...process.env, BRIDGE_UPDATE_LOG_PATH: logPath, ...envExtra },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let errOut = "";
      p.stderr.on("data", (d) => (errOut += d.toString()));
      p.on("exit", (code) => resolve({ code, errOut }));
    });

  const live = await runLockSnippet(
    `import { acquireBridgeLock } from ${JSON.stringify(distUrl("bridgeState.js"))}; acquireBridgeLock();`,
    { BRIDGE_LOCK_PATH: lockPath },
  );
  assert.notEqual(live.code, 0);
  assert.match(live.errOut, /Another bridge process is already running/);

  const staleLock = path.join(tmpRoot, "stale.lock.json");
  fs.writeFileSync(staleLock, JSON.stringify({ pid: 99999999 }));
  const stale = await runLockSnippet(
    `import { acquireBridgeLock, releaseBridgeLock } from ${JSON.stringify(distUrl("bridgeState.js"))}; acquireBridgeLock(); releaseBridgeLock();`,
    { BRIDGE_LOCK_PATH: staleLock },
  );
  assert.equal(stale.code, 0);

  const corruptLock = path.join(tmpRoot, "corrupt.lock.json");
  fs.writeFileSync(corruptLock, "{broken");
  const past = new Date(Date.now() - 10_000);
  fs.utimesSync(corruptLock, past, past);
  const corrupt = await runLockSnippet(
    `import { acquireBridgeLock, releaseBridgeLock } from ${JSON.stringify(distUrl("bridgeState.js"))}; acquireBridgeLock(); releaseBridgeLock();`,
    { BRIDGE_LOCK_PATH: corruptLock },
  );
  assert.equal(corrupt.code, 0);
});

// =========================================================================
// #11 + Section B: Exports >200KB, Windows reserved filenames, pre-auth 401
// =========================================================================
test("#11 /api/exports accepts >200KB payloads and sanitizes Windows reserved filenames", async () => {
  const bigMarkdown = "# Export\n" + "A".repeat(260 * 1024);
  const res = await fetch(`${BASE}/api/exports`, {
    method: "POST",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ filename: "CON.md", content: bigMarkdown }),
  });
  assert.equal(res.status, 201, `Expected 201 for >200KB export, got ${res.status}`);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(typeof data.name === "string" && data.name.length > 0);
  assert.ok(!/^con\.md$/i.test(data.name), `Reserved filename not sanitized: ${data.name}`);
  assert.ok(fs.existsSync(path.join(exportDir, data.name)));
});

test("Pre-auth 401 enforced before large body parsers on /api/attachments and /api/crashlog", async () => {
  const att = await fetch(`${BASE}/api/attachments?name=NUL.txt&projectId=rt`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: Buffer.from("hello"),
  });
  assert.equal(att.status, 401);

  const crash = await fetch(`${BASE}/api/crashlog`, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "crash trace",
  });
  assert.equal(crash.status, 401);

  // Authenticated upload with Windows reserved name (including space-before-dot) and JSON content-type succeeds safely
  const okAtt = await fetch(`${BASE}/api/attachments?name=${encodeURIComponent("CON .txt")}&projectId=rt`, {
    method: "POST",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ hello: "world" }),
  });
  assert.equal(okAtt.status, 201);
  const attJson = await okAtt.json();
  assert.ok(!/\/con\s*\.txt$/i.test(attJson.path), `Reserved attachment name leaked: ${attJson.path}`);
});

// =========================================================================
// #15: Session creation omits PC cwd; delete only wipes managed non-.git folders
// =========================================================================
test("#15 sessions omit cwd in response and DELETE preserves unmanaged .git folders", async () => {
  const createRes = await fetch(`${BASE}/api/sessions`, {
    method: "POST",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Managed Test Session" }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.cwd, undefined, "Session response must not leak PC cwd");
  assert.ok(created.id);

  // Delete the newly created managed session -> succeeds
  const delManaged = await fetch(`${BASE}/api/sessions/${encodeURIComponent(created.id)}`, {
    method: "DELETE",
    headers: AUTH_HEADERS,
  });
  assert.equal(delManaged.status, 200);

  // Delete the unmanaged .git session -> removes from list, MUST preserve folder on disk
  const delUnmanaged = await fetch(`${BASE}/api/sessions/unmanaged-git`, {
    method: "DELETE",
    headers: AUTH_HEADERS,
  });
  assert.equal(delUnmanaged.status, 200);
  assert.ok(
    fs.existsSync(path.join(unmanagedGitDir, "important.txt")),
    "Unmanaged .git folder was deleted!",
  );
});

// =========================================================================
// Section B: SSRF validation on provider baseUrl + MCP Zod validation
// =========================================================================
test("Provider baseUrl & IPv4-mapped IPv6 / SSRF checks block bypasses without public false positives", async () => {
  const { validateProviderBaseUrl, isPrivateOrLocalAddress } = await import(distUrl("providers.js"));
  const activeBridgePort = Number(process.env.PORT ?? 3003) || 3003;

  assert.throws(() => validateProviderBaseUrl("http://169.254.169.254/latest/meta-data", "custom"));
  assert.throws(() => validateProviderBaseUrl("http://[::ffff:169.254.169.254]/v1", "custom"));
  assert.throws(() => validateProviderBaseUrl("http://[fe80::1]/v1", "custom"));
  assert.throws(() => validateProviderBaseUrl("http://[febf::1]/v1", "custom"));
  assert.throws(() => validateProviderBaseUrl(`http://127.0.0.1:${activeBridgePort}/v1`, "custom"));
  assert.throws(() => validateProviderBaseUrl(`http://[::ffff:127.0.0.1]:${activeBridgePort}/v1`, "custom"));
  assert.throws(() => validateProviderBaseUrl(`http://0.0.0.0:${activeBridgePort}/v1`, "custom"));
  assert.throws(() => validateProviderBaseUrl(`http://[::]:${activeBridgePort}/v1`, "custom"));
  assert.throws(() => validateProviderBaseUrl(`http://localhost.:${activeBridgePort}/v1`, "custom"));
  assert.throws(() => validateProviderBaseUrl(`http://sub.localhost:${activeBridgePort}/v1`, "custom"));
  assert.throws(() => validateProviderBaseUrl("http://user:pass@localhost:11434/v1", "ollama"));
  assert.throws(() => validateProviderBaseUrl("file:///etc/passwd", "custom"));
  assert.throws(() => validateProviderBaseUrl("https://evil.example/v1", "openai"));
  assert.throws(() => validateProviderBaseUrl("https://evil.example/v1", "anthropic"));

  // Private/local helper checks (including no false positive on fcdn.example.com)
  assert.equal(isPrivateOrLocalAddress("fcdn.example.com"), false);
  assert.equal(isPrivateOrLocalAddress("fd00::1"), true);
  assert.equal(isPrivateOrLocalAddress("::ffff:7f00:1"), true);
  assert.equal(isPrivateOrLocalAddress("100.64.0.1"), true);

  // Valid local & custom HTTPS URLs allowed
  assert.equal(validateProviderBaseUrl("http://127.0.0.1:11434/v1/", "ollama"), "http://127.0.0.1:11434/v1");
  assert.equal(validateProviderBaseUrl("https://api.example.com/v1", "custom"), "https://api.example.com/v1");
});

test("POST /api/mcp/config validates schema via Zod", async () => {
  const bad = await fetch(`${BASE}/api/mcp/config`, {
    method: "POST",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ customUrl: "javascript:alert(1)", enabledBundleIds: "not-an-array" }),
  });
  assert.equal(bad.status, 400);

  const good = await fetch(`${BASE}/api/mcp/config`, {
    method: "POST",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ customUrl: "", enabledBundleIds: [] }),
  });
  assert.equal(good.status, 200);
});

test("PATCH /api/providers/:id enforces auth, SSRF validation, built-in guard, and zero key leak", async () => {
  // 1) Unauthenticated PATCH rejected
  const unauth = await fetch(`${BASE}/api/providers/cursor-env`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-5" }),
  });
  assert.equal(unauth.status, 401);

  // 2) Built-in cursor-env cannot be overwritten via PATCH
  const builtIn = await fetch(`${BASE}/api/providers/cursor-env`, {
    method: "PATCH",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ apiKey: "sk-hijack-attempt" }),
  });
  assert.equal(builtIn.status, 400);

  // 3) Unknown provider returns 404
  const missing = await fetch(`${BASE}/api/providers/prov_missing`, {
    method: "PATCH",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "llama3" }),
  });
  assert.equal(missing.status, 404);

  // 4) Create a custom provider, verify SSRF rejection on PATCH, then update model + rotate key cleanly
  const createdRes = await fetch(`${BASE}/api/providers`, {
    method: "POST",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "custom",
      label: "Local Test",
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "llama3.1",
      apiKey: "sk-initial-secret-1111",
    }),
  });
  assert.equal(createdRes.status, 201);
  const { provider: created } = await createdRes.json();
  assert.ok(created.id);

  // SSRF attempt via PATCH baseUrl -> 400
  const ssrfPatch = await fetch(`${BASE}/api/providers/${encodeURIComponent(created.id)}`, {
    method: "PATCH",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ baseUrl: "http://169.254.169.254/latest/meta-data" }),
  });
  assert.equal(ssrfPatch.status, 400);

  const selfPortPatch = await fetch(`${BASE}/api/providers/${encodeURIComponent(created.id)}`, {
    method: "PATCH",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ baseUrl: `http://127.0.0.1:${PORT}/v1` }),
  });
  assert.equal(selfPortPatch.status, 400);

  // Valid model + key rotation -> 200, masked key returned, plaintext NEVER returned or logged
  const rotatedSecret = "sk-rotated-super-secret-9876";
  const okPatch = await fetch(`${BASE}/api/providers/${encodeURIComponent(created.id)}`, {
    method: "PATCH",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({
      label: "Local Updated",
      model: "qwen2.5-coder",
      apiKey: rotatedSecret,
    }),
  });
  assert.equal(okPatch.status, 200);
  const rawBody = await okPatch.text();
  assert.ok(!rawBody.includes(rotatedSecret), "Plaintext rotated API key leaked in PATCH response!");
  const updated = JSON.parse(rawBody);
  assert.equal(updated.ok, true);
  assert.equal(updated.provider.label, "Local Updated");
  assert.equal(updated.provider.model, "qwen2.5-coder");
  assert.equal(updated.provider.maskedKey, "••••9876");

  const rawLog = fs.readFileSync(logPath, "utf8");
  assert.ok(!rawLog.includes(rotatedSecret), "Plaintext rotated API key leaked in update-log.jsonl!");

  // Cleanup
  assert.equal(
    (await fetch(`${BASE}/api/providers/${encodeURIComponent(created.id)}`, {
      method: "DELETE",
      headers: AUTH_HEADERS,
    })).status,
    200,
  );
});

// =========================================================================
// Section B: chatAttachments jailing & rules.ts Obsidian vault hardening
// =========================================================================
test("loadChatImageAttachments jails strictly to attachments/ and blocks traversal", async () => {
  const { loadChatImageAttachments } = await import(distUrl("chatAttachments.js"));
  const loaded = loadChatImageAttachments(projectDir, [
    "attachments/phone.png",
    "outside.png",
    "attachments/../outside.png",
    path.join(siblingDir, "secret.png"),
    "attachments/generated/evil.svg",
  ]);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].relativePath, "attachments/phone.png");
});

test("Obsidian vault rules only load valid .md notes and reject .obsidian / traversal / non-.md", async () => {
  const res = await new Promise((resolve) => {
    const snippet = `
      import { addRule, buildRulesContext } from ${JSON.stringify(distUrl("rules.js"))};
      addRule({
        scope: "global",
        title: "Vault test",
        text: "Use vault",
        vaultNotes: ["notes/public.md", ".obsidian/secret.md", "notes/secret.txt", "../projects.json"],
      });
      const ctx = buildRulesContext("openai", "rt");
      console.log(JSON.stringify(ctx));
    `;
    const p = spawn(process.execPath, ["--input-type=module", "-e", snippet], {
      cwd: BRIDGE_DIR,
      env: { ...process.env, RULES_PATH: rulesPath, OBSIDIAN_VAULT_PATH: vaultDir },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d.toString()));
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("exit", (code) => resolve({ code, out, err }));
  });
  assert.equal(res.code, 0, res.err);
  const { block } = JSON.parse(res.out.trim());
  assert.match(block, /Hello vault/);
  assert.ok(!block.includes("TOP_SECRET_OBSIDIAN"));
  assert.ok(!block.includes("NOT_MARKDOWN"));
});

// =========================================================================
// #13, #14, #18: taskCancellation multi-handle, local digest date, chatThreads
// =========================================================================
test("#13 taskCancellation marks cancelled synchronously and cancels all handles + M7 risky patterns", async () => {
  const { tasks } = await import(distUrl("bridgeState.js"));
  const { registerTaskCancel, cancelTaskById, unregisterTaskCancel } = await import(
    distUrl("taskCancellation.js")
  );
  const { needsApproval } = await import(distUrl("bridgeTasks.js"));

  for (const risky of [
    "git   -C . push origin main",
    "git reset   --hard HEAD~1",
    "Remove-Item -Recurse C:\\temp",
    "taskkill /F /PID 1234",
    "DROP   TABLE users",
  ]) {
    assert.equal(needsApproval(risky), true, `Expected risky prompt to require approval: ${risky}`);
  }
  assert.equal(needsApproval("explain how React hooks work"), false);

  tasks.set("t-multi", {
    taskId: "t-multi",
    projectId: "rt",
    prompt: "multi",
    status: "running",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  let count = 0;
  let sawCancelledInsideHandle = false;
  registerTaskCancel("t-multi", {
    cancel: async () => {
      sawCancelledInsideHandle = Boolean(tasks.get("t-multi")?.cancelled);
      count += 1;
    },
  });
  registerTaskCancel("t-multi", { cancel: async () => { count += 1; } });
  assert.equal(await cancelTaskById("t-multi"), true);
  assert.equal(sawCancelledInsideHandle, true, "task.cancelled must be true before handle.cancel() runs");
  assert.equal(count, 2);
  unregisterTaskCancel("t-multi");
  tasks.delete("t-multi");
});

test("#14 buildTodayDigest aligns date string with local timezone", async () => {
  const { buildTodayDigest } = await import(distUrl("bridgeState.js"));
  const digest = buildTodayDigest();
  const now = new Date();
  const expectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  assert.equal(digest.date, expectedDate);
});

test("#18 chatThreads persists multi-turn history, isolates providers, compacts, and resets", async () => {
  const res = await new Promise((resolve) => {
    const snippet = `
      import assert from "node:assert/strict";
      import { buildChatThreadMessages, appendChatTurn, resetChatThreadsForProject } from ${JSON.stringify(distUrl("chatThreads.js"))};
      appendChatTurn("projA", "openai_1", "Remember code 42", "Got it, 42.");
      const msgsOpenAi = buildChatThreadMessages("projA", "openai_1", "sys", "What is the code?");
      assert.equal(msgsOpenAi.length, 4);
      assert.equal(msgsOpenAi[1].content, "Remember code 42");
      const msgsClaude = buildChatThreadMessages("projA", "claude_1", "sys", "What is the code?");
      assert.equal(msgsClaude.length, 2);
      // Force compaction over 12k tokens
      for (let i = 0; i < 12; i++) {
        appendChatTurn("projA", "openai_1", "U".repeat(3000), "A".repeat(3000));
      }
      const compacted = buildChatThreadMessages("projA", "openai_1", "sys", "Latest?");
      assert.ok(compacted[0].content.includes("[Earlier conversation summary]"));
      assert.ok(compacted.length < 20, "Expected compaction to trim history, got " + compacted.length);
      resetChatThreadsForProject("projA");
      const afterReset = buildChatThreadMessages("projA", "openai_1", "sys", "Fresh?");
      assert.equal(afterReset.length, 2);
      console.log("OK");
    `;
    const p = spawn(process.execPath, ["--input-type=module", "-e", snippet], {
      cwd: BRIDGE_DIR,
      env: { ...process.env, CHAT_THREADS_PATH: chatThreadsPath },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d.toString()));
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("exit", (code) => resolve({ code, out, err }));
  });
  assert.equal(res.code, 0, res.err);
  assert.equal(res.out.trim(), "OK");
});

// =========================================================================
// Phase 2: Offline Web Workspace served at / with strict offline CSP
// =========================================================================
test("GET / serves Invictus Link Web Workspace with offline CSP while /qr stays default-src 'none'", async () => {
  const rootRes = await fetch(`${BASE}/`);
  assert.equal(rootRes.status, 200);
  const rootCsp = rootRes.headers.get("content-security-policy") ?? "";
  assert.ok(rootCsp.includes("default-src 'self'"), `Missing default-src 'self' CSP on /: ${rootCsp}`);
  assert.ok(rootCsp.includes("font-src 'self'"), `Missing font-src 'self' CSP on /: ${rootCsp}`);
  assert.ok(rootCsp.includes("frame-ancestors 'none'"), `Missing frame-ancestors 'none' on /: ${rootCsp}`);
  const rootHtml = await rootRes.text();
  assert.ok(rootHtml.includes("Invictus Link"), "Root HTML should serve Invictus Link Web Workspace");
  assert.ok(!rootHtml.includes("fonts.googleapis.com"), "Root HTML must not reference external Google Fonts");

  const qrRes = await fetch(`${BASE}/qr`);
  assert.equal(qrRes.status, 200);
  const qrCsp = qrRes.headers.get("content-security-policy") ?? "";
  assert.ok(qrCsp.includes("default-src 'none'"), `/qr must retain default-src 'none' CSP, got: ${qrCsp}`);
});

// =========================================================================
// Phase 3: GET /tasks/:taskId/stream SSE auth & live event delivery
// =========================================================================
test("GET /tasks/:taskId/stream enforces header auth (blocks query token) and streams task updates", async () => {
  // 1) Create a held risky task we can safely deny and watch terminate over SSE
  const createRes = await fetch(`${BASE}/tasks`, {
    method: "POST",
    headers: { ...AUTH_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "rm -rf /tmp/sse-test-only" }),
  });
  assert.equal(createRes.status, 202);
  const { taskId } = await createRes.json();

  // 2) Unauthenticated request & query-string token MUST be rejected with 401
  const unauth = await fetch(`${BASE}/tasks/${encodeURIComponent(taskId)}/stream`);
  assert.equal(unauth.status, 401);
  const queryTok = await fetch(
    `${BASE}/tasks/${encodeURIComponent(taskId)}/stream?token=${encodeURIComponent(BRIDGE_TOKEN)}`,
  );
  assert.equal(queryTok.status, 401, "SSE must never accept bearer tokens in query string");

  // 3) Unknown task returns 404
  const missing = await fetch(`${BASE}/tasks/nonexistent-sse-task/stream`, { headers: AUTH_HEADERS });
  assert.equal(missing.status, 404);

  // 4) Authenticated stream receives initial awaiting_approval snapshot, then terminates when denied
  const streamRes = await fetch(`${BASE}/tasks/${encodeURIComponent(taskId)}/stream`, {
    headers: AUTH_HEADERS,
  });
  assert.equal(streamRes.status, 200);
  assert.match(streamRes.headers.get("content-type") ?? "", /text\/event-stream/);

  // Deny task shortly after stream opens so stream emits terminal state and closes cleanly
  setTimeout(() => {
    void fetch(`${BASE}/admin/pending-approvals/${encodeURIComponent(taskId)}/deny`, {
      method: "POST",
      headers: AUTH_HEADERS,
    });
  }, 150);

  const body = await streamRes.text();
  assert.ok(body.includes("event: task"), `Expected SSE task events, got: ${body}`);
  assert.ok(body.includes("awaiting_approval"), "Expected initial awaiting_approval snapshot");
  assert.ok(body.includes('"status":"error"'), "Expected terminal error state after deny");
  assert.ok(body.includes("event: done"), "Expected SSE done event on completion");
});

// =========================================================================
// v3.0 Setup Wizard: Loopback-only, single-use 120s pairing tickets
// =========================================================================
test("v3.0 POST /auth/pairing-ticket & /auth/pair-ticket enforce loopback, auth, single-use, log safety, and 429 brute-force lockout", async () => {
  const pairPort = PORT + 1;
  const pairBase = `http://127.0.0.1:${pairPort}`;
  const pairTmp = fs.mkdtempSync(path.join(os.tmpdir(), "invictus-link-pair-test-"));
  const pairLogPath = path.join(pairTmp, "update-log.jsonl");
  const pairChild = spawn(process.execPath, [path.join(DIST_DIR, "index.js")], {
    cwd: BRIDGE_DIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      PORT: String(pairPort),
      BRIDGE_TOKEN,
      CURSOR_API_KEY: "dummy-test-key",
      PROJECTS_PATH: projectsPath,
      LINK_SESSIONS_PATH: linkSessionsPath,
      LINK_SESSIONS_ROOT: workspaceRoot,
      BRIDGE_LOCK_PATH: path.join(pairTmp, ".bridge.lock.json"),
      BRIDGE_SESSIONS_PATH: path.join(pairTmp, ".bridge.sessions.json"),
      BRIDGE_UPDATE_LOG_PATH: pairLogPath,
      PROVIDERS_PATH: providersPath,
      EXPORT_DIR: exportDir,
      MCP_CONFIG_PATH: mcpConfigPath,
      CHAT_THREADS_PATH: chatThreadsPath,
      RULES_PATH: rulesPath,
      OBSIDIAN_VAULT_PATH: vaultDir,
    },
  });

  try {
    for (let i = 0; i < 40; i++) {
      try {
        const h = await fetch(`${pairBase}/health`);
        if (h.ok) break;
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 150));
    }

    // 1) Spoofed X-Forwarded-For rejected with 403 even from 127.0.0.1 with valid token
    const spoofed = await fetch(`${pairBase}/auth/pairing-ticket`, {
      method: "POST",
      headers: { ...AUTH_HEADERS, "X-Forwarded-For": "203.0.113.50" },
    });
    assert.equal(spoofed.status, 403);

    // 2) Missing / wrong BRIDGE_TOKEN rejected with 401
    assert.equal((await fetch(`${pairBase}/auth/pairing-ticket`, { method: "POST" })).status, 401);
    assert.equal(
      (await fetch(`${pairBase}/auth/pairing-ticket`, {
        method: "POST",
        headers: { Authorization: "Bearer wrong-bridge-token" },
      })).status,
      401,
    );

    // 3) Valid loopback + BRIDGE_TOKEN issues a 120s ticket
    const issuedRes = await fetch(`${pairBase}/auth/pairing-ticket`, {
      method: "POST",
      headers: AUTH_HEADERS,
    });
    assert.equal(issuedRes.status, 200);
    const issued = await issuedRes.json();
    assert.equal(typeof issued.ticket, "string");
    assert.ok(issued.ticket.length >= 24);
    assert.equal(issued.ttlSec, 120);
    assert.ok(issued.expiresAt > Date.now());

    // 4) Unauthenticated /admin/sessions/count rejected with 401
    assert.equal((await fetch(`${pairBase}/admin/sessions/count`)).status, 401);
    const beforeCount = (await (await fetch(`${pairBase}/admin/sessions/count`, { headers: AUTH_HEADERS })).json()).count;

    // 5) Redeem ticket once via POST /auth/pair-ticket -> 200 with working sessionToken
    const redeemRes = await fetch(`${pairBase}/auth/pair-ticket`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket: issued.ticket }),
    });
    assert.equal(redeemRes.status, 200);
    const redeemed = await redeemRes.json();
    assert.ok(typeof redeemed.sessionToken === "string" && redeemed.sessionToken.startsWith("sess_"));
    assert.equal(redeemed.permanent, true);
    assert.ok(redeemed.expiresAt > Date.now());

    // Session works immediately and increments /admin/sessions/count
    const sessHdr = { Authorization: `Bearer ${redeemed.sessionToken}` };
    assert.equal((await fetch(`${pairBase}/api/providers`, { headers: sessHdr })).status, 200);
    const afterCount = (await (await fetch(`${pairBase}/admin/sessions/count`, { headers: AUTH_HEADERS })).json()).count;
    assert.equal(afterCount, beforeCount + 1);

    // 6) Replay of the exact same ticket MUST fail with 401
    const replayRes = await fetch(`${pairBase}/auth/pair-ticket`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket: issued.ticket }),
    });
    assert.equal(replayRes.status, 401);
    const replayJson = await replayRes.json();
    assert.equal(replayJson.error, "invalid_or_expired_ticket");

    // 7) Brute-forcing invalid tickets triggers coupled IP 429 rate limit
    for (let i = 1; i <= 4; i++) {
      const bad = await fetch(`${pairBase}/auth/pair-ticket`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket: `invalid-ticket-attempt-${i}-000000` }),
      });
      assert.equal(bad.status, 401);
    }
    const locked = await fetch(`${pairBase}/auth/pair-ticket`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket: "invalid-ticket-attempt-6-000000" }),
    });
    assert.equal(locked.status, 429);
    assert.ok(Number(locked.headers.get("retry-after")) > 0);
    // Coupled lockout also blocks /auth/login
    const lockedLogin = await fetch(`${pairBase}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bridgeToken: BRIDGE_TOKEN }),
    });
    assert.equal(lockedLogin.status, 429);

    // 8) Raw ticket string must NEVER appear in update-log.jsonl
    const rawLog = fs.readFileSync(pairLogPath, "utf8");
    assert.ok(!rawLog.includes(issued.ticket), "Raw pairing ticket leaked into update-log.jsonl!");
    assert.match(rawLog, /auth_pairing_ticket_created/);
    assert.match(rawLog, /auth_pair_ticket_success/);
    assert.match(rawLog, /auth_pair_ticket_rate_limited/);
  } finally {
    pairChild.kill();
    await new Promise((r) => setTimeout(r, 250));
    fs.rmSync(pairTmp, { recursive: true, force: true });
  }
});

test("v3.0 pairing ticket TTL expiration & max-3 active cap work deterministically", async () => {
  const { createPairingTicket, consumePairingTicket, MAX_ACTIVE_PAIRING_TICKETS } = await import(
    distUrl("bridgeAuth.js")
  );
  assert.equal(MAX_ACTIVE_PAIRING_TICKETS, 3);

  // Expired ticket rejected
  const shortLived = createPairingTicket(25);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(consumePairingTicket(shortLived.ticket), false, "Expired ticket must be rejected");

  // Creating 4 tickets evicts the oldest so only the latest 3 remain valid
  const t1 = createPairingTicket(60_000);
  await new Promise((r) => setTimeout(r, 5));
  const t2 = createPairingTicket(60_000);
  await new Promise((r) => setTimeout(r, 5));
  const t3 = createPairingTicket(60_000);
  await new Promise((r) => setTimeout(r, 5));
  const t4 = createPairingTicket(60_000);

  assert.equal(consumePairingTicket(t1.ticket), false, "Oldest ticket should be evicted past max 3");
  assert.equal(consumePairingTicket(t2.ticket), true);
  assert.equal(consumePairingTicket(t2.ticket), false, "Consumed ticket must not replay");
  assert.equal(consumePairingTicket(t3.ticket), true);
  assert.equal(consumePairingTicket(t4.ticket), true);
});

// =========================================================================
// #6: Auth revocation + coupled rate limiting (run LAST — locks out localhost IP)
// =========================================================================
test("#6 session revocation, safe log fingerprinting, and coupled login/auth rate limiting", async () => {
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bridgeToken: BRIDGE_TOKEN }),
  });
  assert.equal(loginRes.status, 200);
  const { sessionToken } = await loginRes.json();
  const sessHdr = { Authorization: `Bearer ${sessionToken}` };

  assert.equal((await fetch(`${BASE}/api/providers`, { headers: sessHdr })).status, 200);
  assert.equal((await fetch(`${BASE}/auth/logout`, { method: "POST", headers: sessHdr })).status, 200);
  assert.equal((await fetch(`${BASE}/api/providers`, { headers: sessHdr })).status, 401);
  assert.equal((await fetch(`${BASE}/auth/rotate-session`, { method: "POST", headers: sessHdr })).status, 401);
  assert.equal((await fetch(`${BASE}/auth/logout`, { method: "POST", headers: sessHdr })).status, 401);

  const rawLog = fs.readFileSync(logPath, "utf8");
  assert.ok(!rawLog.includes(sessionToken.slice(0, 12)), "Raw token prefix leaked to log!");

  for (let i = 1; i <= 5; i++) {
    const r = await fetch(`${BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bridgeToken: `wrong-${i}` }),
    });
    assert.equal(r.status, 401);
  }
  const r6 = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bridgeToken: BRIDGE_TOKEN }),
  });
  assert.equal(r6.status, 429);
  assert.ok(Number(r6.headers.get("retry-after")) > 0);

  // Coupled lockout blocks uppercase / trailing-slash paths & /auth/pair-ticket immediately
  assert.equal((await fetch(`${BASE}/API/providers/`, { headers: { Authorization: "Bearer guess" } })).status, 429);
  assert.equal((await fetch(`${BASE}/auth/logout/`, { method: "POST", headers: { Authorization: "Bearer guess" } })).status, 429);
  assert.equal((await fetch(`${BASE}/ADMIN/activity`, { headers: { Authorization: "Bearer guess" } })).status, 429);
  const lockedTicket = await fetch(`${BASE}/auth/pair-ticket`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticket: "0123456789abcdef0123456789abcdef" }),
  });
  assert.equal(lockedTicket.status, 429);
  assert.ok(Number(lockedTicket.headers.get("retry-after")) > 0);

  // Public /health stays reachable during auth lockout
  assert.equal((await fetch(`${BASE}/health`)).status, 200);
});

test("v3.0 POST /auth/pair-ticket brute-force alone triggers coupled IP 429 lockout", async () => {
  const { checkAuthRateLimit, recordLoginFailure } = await import(distUrl("bridgeAuth.js"));
  const fakeReq = { ip: "198.51.100.77", socket: { remoteAddress: "198.51.100.77" } };
  assert.equal(checkAuthRateLimit(fakeReq).limited, false);
  for (let i = 0; i < 5; i++) {
    recordLoginFailure(fakeReq);
  }
  const rate = checkAuthRateLimit(fakeReq);
  assert.equal(rate.limited, true);
  assert.ok(rate.retryAfterSec > 0);
});
