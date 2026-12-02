import { randomUUID } from "node:crypto";

const required = ["TENANT_ID", "USERNAME", "PASSWORD", "PROJECT_ID", "PROVIDER_KEY", "MODEL_KEY"];
for (const name of required) {
  if (!process.env[name]?.trim()) {
    process.stderr.write(`Missing required environment variable: ${name}\n`);
    process.exit(2);
  }
}

const apiBase = new URL(process.env.API_BASE_URL || "http://127.0.0.1:3000");
if (!["http:", "https:"].includes(apiBase.protocol) ||
    apiBase.username || apiBase.password || apiBase.search || apiBase.hash ||
    (apiBase.protocol !== "https:" && !["localhost", "127.0.0.1", "::1"].includes(apiBase.hostname))) {
  throw new Error("API_BASE_URL must be an HTTPS origin (or a loopback HTTP origin for local evaluation)");
}
apiBase.pathname = "/";
const webOrigin = process.env.WEB_ORIGIN || "http://127.0.0.1:4173";
if (new URL(webOrigin).origin !== webOrigin.replace(/\/$/, "")) {
  throw new Error("WEB_ORIGIN must be an origin without a path");
}

function cookieHeader(setCookies) {
  return (setCookies || []).map((cookie) => cookie.split(";", 1)[0]).join("; ");
}

async function request(path, options = {}) {
  const response = await fetch(new URL(path, apiBase), {
    method: options.method || "GET",
    signal: AbortSignal.timeout(options.timeoutMs || 30_000),
    headers: {
      origin: webOrigin,
      ...(options.cookies ? { cookie: options.cookies } : {}),
      ...(options.csrf ? { "x-csrf-token": options.csrf } : {}),
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const raw = await response.text();
  let body = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { /* response content is intentionally not echoed */ }
  return {
    status: response.status,
    body,
    cookies: cookieHeader(response.headers.getSetCookie?.() || []),
  };
}

function fail(label, result) {
  const code = typeof result.body?.code === "string" && /^[A-Z0-9_]+$/.test(result.body.code)
    ? result.body.code
    : "REQUEST_FAILED";
  throw new Error(`${label}: HTTP ${result.status} (${code})`);
}

try {
  const csrf = await request("/api/v1/auth/csrf");
  if (csrf.status !== 200 || typeof csrf.body?.csrfToken !== "string" || !csrf.cookies) fail("CSRF bootstrap", csrf);

  const login = await request("/api/v1/auth/login", {
    method: "POST",
    cookies: csrf.cookies,
    csrf: csrf.body.csrfToken,
    body: {
      tenantId: process.env.TENANT_ID,
      username: process.env.USERNAME,
      password: process.env.PASSWORD,
    },
  });
  if (login.status !== 200) fail("Login", login);
  if (login.body?.mustChangePassword) {
    throw new Error("PASSWORD_CHANGE_REQUIRED: sign in to the web console and change the temporary password before running this test");
  }
  if (!login.cookies || typeof login.body?.csrfToken !== "string") {
    throw new Error("LOGIN_SESSION_NOT_ESTABLISHED");
  }

  const execution = await request(
    `/api/v1/projects/${encodeURIComponent(process.env.PROJECT_ID)}/ai/execute`,
    {
      method: "POST",
      cookies: login.cookies,
      csrf: login.body.csrfToken,
      timeoutMs: 120_000,
      body: {
        providerKey: process.env.PROVIDER_KEY,
        modelKey: process.env.MODEL_KEY,
        operation: "CHAT",
        messages: [{ role: "user", content: process.env.SMOKE_PROMPT || "Reply with the single word READY." }],
        parameters: { max_tokens: 16 },
        requestId: randomUUID(),
      },
    },
  );
  if (execution.status !== 200) fail("Live provider inference", execution);

  const output = execution.body?.output;
  const outputLength = typeof output === "string"
    ? output.length
    : output === undefined ? 0 : JSON.stringify(output).length;
  if (!outputLength) throw new Error("PROVIDER_RETURNED_EMPTY_OUTPUT");
  const usage = execution.body?.usage && typeof execution.body.usage === "object"
    ? execution.body.usage
    : {};
  process.stdout.write([
    "LIVE_PROVIDER_SMOKE_TEST=PASSED",
    `PROVIDER_KEY=${process.env.PROVIDER_KEY}`,
    `MODEL_KEY=${process.env.MODEL_KEY}`,
    `OUTPUT_CHARACTERS=${outputLength}`,
    `INPUT_TOKENS=${Number.isFinite(usage.inputTokens) ? usage.inputTokens : "not-reported"}`,
    `OUTPUT_TOKENS=${Number.isFinite(usage.outputTokens) ? usage.outputTokens : "not-reported"}`,
    `TOTAL_TOKENS=${Number.isFinite(usage.totalTokens) ? usage.totalTokens : "not-reported"}`,
  ].join("\n") + "\n");
} catch (error) {
  const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";
  process.stderr.write(`LIVE_PROVIDER_SMOKE_TEST=FAILED\n${message.replace(/[\r\n]+/g, " ")}\n`);
  process.exitCode = 1;
}
