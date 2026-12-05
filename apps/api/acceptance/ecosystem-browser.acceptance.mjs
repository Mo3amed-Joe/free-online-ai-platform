// Optional browser acceptance run for the AI Ecosystem screen. NOT part of `pnpm test`.
//
//   ACCEPTANCE_DATABASE_URL=postgresql://user:pw@127.0.0.1:5432/free_ai_acceptance \
//   [ACCEPTANCE_API_DATABASE_URL=<same database, non-superuser role>] \
//     pnpm acceptance:ecosystem-browser
//
// It drives the real web UI in Chromium against the real compiled API and a real PostgreSQL database, with a
// loopback mock OpenAI-compatible upstream. Playwright is NOT a repository dependency: the run is skipped when
// `playwright` cannot be resolved.
//
// Safety rules (same as ecosystem.acceptance.mjs), enforced before anything is written:
//  - loopback host, database name ending in "_acceptance", and no tenants present;
//  - everything created is removed afterwards, on success and on failure;
//  - no external network, no real keys, no model downloads.
import http from "node:http";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const apiRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const adminUrl = process.env.ACCEPTANCE_DATABASE_URL ?? "";
const appUrl = process.env.ACCEPTANCE_API_DATABASE_URL || adminUrl;

function refuse(message) { console.error(`REFUSED: ${message}`); process.exit(2); }
if (!adminUrl) { console.log("SKIPPED: set ACCEPTANCE_DATABASE_URL to a dedicated loopback database whose name ends in _acceptance."); process.exit(0); }
for (const url of new Set([adminUrl, appUrl])) {
  let parsed; try { parsed = new URL(url); } catch { refuse("database URL is not valid"); }
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(parsed.hostname)) refuse("database host must be loopback");
  if (!/^[a-z0-9_]*_acceptance$/.test(parsed.pathname.slice(1))) refuse("database name must end in _acceptance");
}

const require = createRequire(`${apiRoot}package.json`);
let chromium;
try { ({ chromium } = require("playwright")); }
catch { console.log("SKIPPED: the `playwright` package cannot be resolved (it is intentionally not a repository dependency)."); process.exit(0); }
const { PrismaClient } = require("@prisma/client");
const admin = new PrismaClient({ datasourceUrl: adminUrl });

const results = []; let failed = 0;
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`); if (!ok) failed++; };
const KEY = `browser-key-${randomBytes(8).toString("hex")}`;
const freePort = () => new Promise((resolve) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
const waitFor = async (url) => { for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) return true; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 500)); } return false; };

let mockMode = "ok";
const mock = http.createServer((req, res) => {
  if (mockMode === "down") { res.writeHead(500); return res.end("{}"); }
  const ok = req.headers.authorization === `Bearer ${KEY}`;
  res.writeHead(ok ? 200 : 401, { "content-type": "application/json" });
  res.end(ok ? JSON.stringify({ data: [{ id: "bm-a" }, { id: "bm-b" }] }) : "{}");
});

let apiProcess; let webProcess; let verifiedEmpty = false; let browser;
async function cleanup() {
  try { await browser?.close(); } catch { /* already closed */ }
  for (const child of [apiProcess, webProcess]) { try { child?.kill("SIGTERM"); } catch { /* already stopped */ } }
  mock.close();
  if (!verifiedEmpty) { await admin.$disconnect(); return; } // never delete from a database not proven empty
  try {
    // audit_logs rejects row DELETE (immutable); TRUNCATE is the sanctioned reset of a database proven empty above.
    await admin.$executeRawUnsafe("TRUNCATE TABLE tenants CASCADE");
    await admin.$executeRawUnsafe("UPDATE platform_setup_state SET completed = false WHERE id = 1");
    await admin.$executeRawUnsafe("UPDATE global_model_policy SET custom_providers_enabled = false, local_models_enabled = false WHERE id = 1");
    const left = await admin.$queryRawUnsafe("SELECT count(*)::int AS n FROM tenants");
    console.log(`cleanup: tenants remaining = ${left[0].n}`);
  } catch (error) { console.log(`cleanup FAILED: ${error.message}`); failed++; }
  await admin.$disconnect();
}

async function main() {
  const migrate = spawnSync("pnpm", ["prisma:migrate:deploy"], { cwd: repoRoot, env: { ...process.env, DATABASE_URL: adminUrl }, encoding: "utf8" });
  if (migrate.status !== 0) refuse(`migration failed: ${migrate.stderr.slice(0, 300)}`);
  const tenants = await admin.$queryRawUnsafe("SELECT count(*)::int AS n FROM tenants");
  if (tenants[0].n !== 0) refuse(`database already holds ${tenants[0].n} tenant(s); use a fresh dedicated database`);
  verifiedEmpty = true;

  const mockPort = await freePort(); await new Promise((r) => mock.listen(mockPort, "127.0.0.1", r));
  const apiPort = await freePort(); const webPort = await freePort();
  const apiOrigin = `http://127.0.0.1:${apiPort}`, webOrigin = `http://127.0.0.1:${webPort}`;
  const bootstrapToken = randomBytes(24).toString("hex");
  apiProcess = spawn("node", ["apps/api/dist/apps/api/src/main.js"], { cwd: repoRoot, stdio: "ignore", env: { ...process.env, DATABASE_URL: appUrl, NODE_ENV: "development", API_HOST: "127.0.0.1", API_PORT: String(apiPort), WEB_ORIGIN: webOrigin, BOOTSTRAP_TOKEN: bootstrapToken, SECRETS_MASTER_KEY: randomBytes(32).toString("base64") } });
  webProcess = spawn("node", ["apps/web/server.mjs"], { cwd: repoRoot, stdio: "ignore", env: { ...process.env, WEB_PORT: String(webPort), WEB_HOST: "127.0.0.1", API_BASE_URL: apiOrigin } });
  if (!(await waitFor(`${apiOrigin}/health`)) || !(await waitFor(`${webOrigin}/`))) throw new Error("API or web server did not start (run `pnpm api:build && pnpm web:build` first)");

  browser = await chromium.launch();
  const shotDir = process.env.ACCEPTANCE_SCREENSHOT_DIR ?? "";
  const context = await browser.newContext(shotDir ? { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 } : {});
  const page = await context.newPage();
  // Optional: ACCEPTANCE_SCREENSHOT_DIR=<dir> also writes real-state screenshots of the screens this run reaches.
  // Data on them is the run's own throwaway data (mock upstream, generated key, auto-removed tenant): label it as such.
  const { mkdirSync } = await import("node:fs");
  if (shotDir) mkdirSync(shotDir, { recursive: true });
  const shot = async (name) => { if (!shotDir) return; await page.waitForTimeout(500); await page.screenshot({ path: `${shotDir}/${name}.png` }); };
  const errors = []; const serverErrors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("dialog", (d) => d.accept());
  page.on("response", (r) => { if (r.url().startsWith(apiOrigin) && r.status() >= 500) serverErrors.push(`${r.status()} ${r.url()}`); });
  const text = async (selector) => (await page.textContent(selector)) ?? "";

  // ---- first-run setup through the UI ----
  await page.goto(`${webOrigin}/#dashboard`);
  await page.getByRole("button", { name: "Sign in" }).first().click();
  await page.waitForSelector("#auth-bootstrap", { timeout: 15000 }); await page.click("#auth-bootstrap");
  await page.fill("[name=bootstrapToken]", bootstrapToken); await page.fill("[name=tenantName]", "Browser Acceptance");
  await page.click(".auth-submit");
  await page.waitForSelector("#bootstrap-login", { timeout: 15000 });
  const inputs = await page.$$eval("dialog input", (els) => els.map((e) => e.value));
  const tenantId = inputs.find((v) => /^[0-9a-f-]{36}$/.test(v));
  const username = inputs.find((v) => /^owner-/.test(v));
  const password = inputs.find((v) => v && v.length >= 32 && !/^[0-9a-f-]{36}$/.test(v));
  check("first-run setup shows workspace id and one-time credentials", !!tenantId && !!username && !!password);
  await page.click("#bootstrap-login");
  await page.fill("[name=tenantId]", tenantId); await page.fill("[name=username]", username); await page.fill("[name=password]", password);
  await page.click(".auth-submit");
  await page.waitForSelector("#forced-password-form", { timeout: 15000 });
  const newPassword = `Acc-${randomBytes(9).toString("hex")}`;
  await page.fill("#forced-password-form [name=newPassword]", newPassword); await page.fill("#forced-password-form [name=confirmPassword]", newPassword);
  await page.click("#forced-password-form button[type=submit]");
  await page.waitForSelector("#forced-password-form", { state: "hidden", timeout: 15000 });
  check("signed in through the UI after the forced password change", true);

  // ---- platform policy ----
  await page.goto(`${webOrigin}/#models`); await page.waitForSelector("#platform-model-policy-form", { timeout: 15000 });
  await page.check("#platform-model-policy-form [name=customProvidersEnabled]"); await page.check("#platform-model-policy-form [name=localModelsEnabled]");
  await page.click("#platform-model-policy-form button[type=submit]"); await page.waitForTimeout(800);

  // ---- overview "Live connection status" reflects real checks ----
  await page.goto(`${webOrigin}/#dashboard`); await page.waitForSelector(".status-panel .service-state", { timeout: 15000 });
  await page.waitForFunction(() => [...document.querySelectorAll(".status-panel .service-state")].slice(0, 2).every((e) => e.textContent === "Connected"), null, { timeout: 15000 }).catch(() => {});
  const states = await page.$$eval(".status-panel .service-state", (els) => els.map((e) => e.textContent.trim()));
  await shot("dashboard");
  check("overview: API and Database read Connected; Providers reads None configured", states[0] === "Connected" && states[1] === "Connected" && states[2] === "None configured", JSON.stringify(states));

  // ---- AI Ecosystem ----
  await page.goto(`${webOrigin}/#ecosystem`); await page.waitForSelector("#eco-create-form", { timeout: 15000 });
  await shot("ecosystem-empty");
  check("empty state before any system", (await text(".section-status")).includes("No systems connected"));
  await page.waitForSelector(".eco-directory-row");
  await shot("ecosystem-directory");
  check("directory loads from the API with integration status", (await page.$$(".eco-directory-row")).length > 100);
  await page.selectOption("#eco-dir-type", "LOCAL_RUNTIME"); await page.waitForTimeout(700);
  const filtered = (await page.$$(".eco-directory-row")).length;
  check("directory type filter narrows the results", filtered > 0 && filtered < 40, String(filtered));
  await page.click("#eco-detect-runtimes");
  await page.waitForFunction(() => { const t = document.querySelector("#eco-detect-output")?.textContent || ""; return t.length > 5 && !/^Loading/.test(t); });
  const detected = await text("#eco-detect-output");
  check("detection reports only what answered; never claims to have started anything", /Nothing was started or installed|identity not verified/.test(detected), detected.slice(0, 160));

  await page.selectOption("#eco-create-form [name=flavor]", "freellmapi");
  await page.fill("#eco-create-form [name=baseUrl]", `http://127.0.0.1:${mockPort}/v1`); await page.fill("#eco-create-form [name=apiKey]", KEY);
  await page.click("#eco-create-form button[type=submit]"); await page.waitForSelector(".ecosystem-card", { timeout: 15000 });
  const card = await text(".ecosystem-card");
  check("added system: declared FreeLLMAPI, not tested, key hidden", card.includes("FreeLLMAPI") && card.includes("Not tested yet") && card.includes("stored encrypted") && !card.includes(KEY));
  check("key field is empty after saving", (await page.inputValue("#eco-create-form [name=apiKey]")) === "");
  await page.click(".eco-toggle"); await page.waitForFunction(() => document.querySelector("[id^=eco-error-]")?.textContent.length > 5);
  check("enable without a check shows a readable reason", (await text("[id^=eco-error-]")).includes("Run Test connection first"));
  await page.click(".eco-test"); await page.waitForSelector(".eco-model", { timeout: 15000 });
  check("test passes and reports the discovered models", (await text("[id^=eco-error-]")).includes("2 model(s) discovered"));
  check("state reads Verified", (await text(".eco-state")).startsWith("Verified"));
  await shot("ecosystem-verified-models");
  const model = await text(".eco-model");
  check("models show UNKNOWN_COST and free-route blockers; none eligible", model.includes("UNKNOWN_COST") && model.includes("Blocked from the free route") && !model.includes("Eligible for the free route"), model.slice(0, 200));
  await page.click(".eco-toggle"); await page.waitForFunction(() => document.querySelector(".eco-toggle")?.textContent.trim() === "Disable");
  check("enabled after a verified check", true);
  mockMode = "down"; await page.click(".eco-test"); await page.waitForFunction(() => document.querySelector(".eco-state")?.textContent.startsWith("Last check failed"));
  check("failing upstream reads 'Last check failed' with an error code", (await text(".eco-state")).includes("error "), await text(".eco-state")); mockMode = "ok";
  await page.click(".ecosystem-card details >> nth=0"); await page.fill(".eco-edit-form [name=name]", "Renamed gateway"); await page.click(".eco-edit-form button[type=submit]");
  await page.waitForFunction(() => document.querySelector(".ecosystem-card strong")?.textContent === "Renamed gateway");
  check("edit keeps the declared type, disables the connection and resets its state", (await text(".ecosystem-card")).includes("FreeLLMAPI") && (await text(".eco-state")).startsWith("Not tested") && (await text(".eco-toggle")).trim() === "Enable");
  await page.click(".ecosystem-card details >> nth=0"); await page.fill(".eco-edit-form [name=apiKey]", "wrong-key"); await page.click(".eco-edit-form button[type=submit]"); await page.waitForSelector(".eco-test");
  await page.click(".eco-test"); await page.waitForFunction(() => document.querySelector(".eco-state")?.textContent.startsWith("Last check failed"));
  check("a wrong replacement key is reported as failed", true);
  await page.click(".ecosystem-card details >> nth=0"); await page.fill(".eco-edit-form [name=apiKey]", KEY); await page.click(".eco-edit-form button[type=submit]"); await page.waitForSelector(".eco-test");
  await page.click(".eco-test"); await page.waitForFunction(() => document.querySelector(".eco-state")?.textContent.startsWith("Verified"));
  check("the correct key verifies again", true);
  await page.click(".eco-disconnect"); await page.waitForFunction(() => document.querySelector(".ecosystem-card")?.textContent.includes("credential: none"));
  check("disconnect removes the key and disables; the card and its models remain", (await text(".ecosystem-card")).includes("credential: none") && (await text(".eco-toggle")).trim() === "Enable");

  if (shotDir) {
    for (const [route, name] of [["models", "model-catalog"], ["providers", "providers"], ["devices", "local-runtimes-devices"], ["agents", "agents"], ["routing", "smart-routing"], ["settings", "settings"]]) {
      await page.goto(`${webOrigin}/#${route}`); await page.waitForTimeout(900); await shot(name);
    }
    await page.goto(`${webOrigin}/#ecosystem`); await page.waitForTimeout(600);
  }
  const html = await page.content();
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
  check("no key material in the page or browser storage", ![KEY, "wrong-key"].some((secret) => html.includes(secret) || storage.includes(secret)));

  await page.setViewportSize({ width: 390, height: 800 });
  for (const route of ["dashboard", "providers", "ecosystem"]) {
    await page.goto(`${webOrigin}/#${route}`); await page.waitForTimeout(900);
    check(`no horizontal overflow at 390px on #${route}`, !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 4)));
  }
  check("no JavaScript errors during the whole run", errors.length === 0, errors.join(" | "));
  check("no 5xx responses from the API", serverErrors.length === 0, serverErrors.join(", "));
}

try { await main(); }
catch (error) { check("run completed without an unexpected error", false, (error.stack ?? String(error)).split("\n").slice(0, 3).join(" ")); }
finally { await cleanup(); }
console.log(results.join("\n")); console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
