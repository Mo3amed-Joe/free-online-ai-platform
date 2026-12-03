#!/usr/bin/env node
import { createHash, randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, createWriteStream, closeSync, existsSync, openSync } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:net";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

const REPOSITORY = "online-life/free-online-ai-platform";
const RELEASE_API = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
const APP_NAME = "Free Online AI Platform";
const USER_AGENT = "free-online-ai-platform-cli";
const MAX_ARCHIVE_BYTES = 1024 * 1024 * 1024;
const SERVICES = {
  api: { entry: "apps/api/dist/apps/api/src/main.js", health: "/api/v1/health" },
  web: { entry: "apps/web/server.mjs", health: "/health" },
};

function help() {
  process.stdout.write(`
${APP_NAME}

Usage: free-ai <command> [options]

  install [--no-start]  Download and prepare a verified stable release
  start                 Start native API and web processes
  stop                  Stop native processes; preserve PostgreSQL data
  restart               Restart API and web processes
  status                Show process and health status
  doctor                Check Node, pnpm, database configuration and health
  logs [api|web]        Show recent service logs
  backup [file]         Create a PostgreSQL backup using native pg_dump
  config                Validate local configuration
  url                   Print the local web-console URL
  api-url               Print the local API base URL
  config-path           Open the private native runtime configuration file
  version               Show CLI and installed platform versions
  update                Update a Git-based installation only
  uninstall             Remove application files; preserve external database
  help                  Show this help

This release uses native host processes and does not rely on a container runtime.
PostgreSQL 16+ must be installed and running separately; set DATABASE_URL in .env.
Package: free-online-ai-platform
Command: free-ai
`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    windowsHide: true,
    shell: process.platform === "win32",
    ...options,
  });
  if (result.error) throw new Error(`Could not start ${command}: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status ?? "unknown"}`);
}

function commandExists(name, args = ["--version"]) {
  const result = spawnSync(name, args, { stdio: "ignore", windowsHide: true, shell: process.platform === "win32" });
  return !result.error && result.status === 0;
}

function defaultInstallRoot() {
  if (process.env.FREE_AI_HOME) return path.resolve(process.env.FREE_AI_HOME);
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    return path.join(local, "Programs", "FreeOnlineAIPlatform");
  }
  return path.join(os.homedir(), ".local", "share", "free-online-ai-platform");
}

async function installedRoot() {
  const preferred = defaultInstallRoot();
  try { if ((await lstat(preferred)).isDirectory()) return preferred; } catch {}
  return preferred;
}

function parseEnv(source) {
  const values = {};
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    values[match[1]] = value;
  }
  return values;
}

async function loadConfig(root) {
  const envPath = path.join(root, ".env");
  let values = {};
  try { values = parseEnv(await readFile(envPath, "utf8")); } catch {}
  return { envPath, values };
}

async function allocateLoopbackPort() {
  return await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Could not allocate a loopback service port.")));
        return;
      }
      server.close(error => error ? reject(error) : resolve(address.port));
    });
  });
}

async function ensureConfig(root) {
  const { envPath, values } = await loadConfig(root);
  if (!values.BOOTSTRAP_TOKEN) values.BOOTSTRAP_TOKEN = randomBytes(32).toString("hex");
  if (!values.SECRETS_MASTER_KEY && !values.SECRETS_MASTER_KEYRING) values.SECRETS_MASTER_KEY = randomBytes(32).toString("base64");
  if (values.SECRETS_MASTER_KEY && !values.SECRETS_KEY_VERSION) values.SECRETS_KEY_VERSION = "v1";
  if (!values.API_PORT) values.API_PORT = String(await allocateLoopbackPort());
  if (!values.WEB_PORT) values.WEB_PORT = String(await allocateLoopbackPort());
  if (values.API_PORT === values.WEB_PORT) values.WEB_PORT = String(await allocateLoopbackPort());
  if (!values.API_HOST) values.API_HOST = "127.0.0.1";
  if (!values.WEB_HOST) values.WEB_HOST = "127.0.0.1";
  const body = [
    "# Free Online AI Platform — private local configuration",
    "# Set DATABASE_URL to a PostgreSQL 16+ database owned by this installation.",
    ...Object.entries(values).map(([key, value]) => `${key}=${value}`),
    "",
  ].join("\n");
  await writeFile(envPath, body, { mode: 0o600, flag: "w" });
  if (process.platform !== "win32") {
    await chmod(envPath, 0o600);
  } else {
    const identity = process.env.USERDOMAIN
      ? `${process.env.USERDOMAIN}\\${process.env.USERNAME}`
      : process.env.USERNAME;
    if (!identity || !process.env.USERNAME) throw new Error("Could not determine the current Windows account for .env ACL protection.");
    run("icacls.exe", [envPath, "/inheritance:r", "/grant:r", `${identity}:(R,W)`], { shell: false, stdio: "ignore" });
  }
  return values;
}

function assertConfig(values) {
  if (!values.DATABASE_URL) throw new Error("DATABASE_URL is missing. Set it in the private .env file to a PostgreSQL 16+ database; the database is managed separately and is not installed automatically.");
  let url;
  try { url = new URL(values.DATABASE_URL); } catch { throw new Error("DATABASE_URL is not a valid PostgreSQL connection URL."); }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname || url.pathname === "/") {
    throw new Error("DATABASE_URL must be a complete postgresql:// connection URL.");
  }
  if (!values.BOOTSTRAP_TOKEN) throw new Error("BOOTSTRAP_TOKEN is missing from .env.");
  if (!values.SECRETS_MASTER_KEY && !values.SECRETS_MASTER_KEYRING) throw new Error("Configure SECRETS_MASTER_KEY or SECRETS_MASTER_KEYRING in .env.");
  if (values.SECRETS_MASTER_KEYRING && !(values.SECRETS_ACTIVE_KEY_VERSION || values.SECRETS_KEY_VERSION)) throw new Error("SECRETS_ACTIVE_KEY_VERSION is required when using SECRETS_MASTER_KEYRING.");
  const apiPort = Number(values.API_PORT || 3000);
  const webPort = Number(values.WEB_PORT || 4173);
  if (!Number.isInteger(apiPort) || apiPort < 1024 || apiPort > 65535 ||
      !Number.isInteger(webPort) || webPort < 1024 || webPort > 65535 || apiPort === webPort) {
    throw new Error("API_PORT and WEB_PORT must be different valid ports between 1024 and 65535.");
  }
}

async function ensurePnpm(root) {
  const bundledEntry = process.env.FREE_AI_PNPM_PATH;
  if (bundledEntry && existsSync(bundledEntry)) return bundledEntry;
  const entry = path.join(root, ".runtime", "node_modules", "pnpm", "bin", "pnpm.cjs");
  if (existsSync(entry)) return entry;
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  if (!commandExists(npmCommand)) throw new Error("npm is required to provision the pinned package manager in the private application directory.");
  const toolsRoot = path.join(root, ".runtime");
  await mkdir(toolsRoot, { recursive: true, mode: 0o700 });
  run(npmCommand, ["install", "--prefix", toolsRoot, "--no-save", "--no-package-lock", "pnpm@9.12.0"], {
    cwd: root,
    shell: process.platform === "win32",
  });
  if (!existsSync(entry)) throw new Error("The pinned pnpm 9.12.0 runtime could not be provisioned.");
  return entry;
}

function pnpm(args, root, env = process.env) {
  const entry = env.FREE_AI_PNPM_PATH || path.join(root, ".runtime", "node_modules", "pnpm", "bin", "pnpm.cjs");
  if (!existsSync(entry)) throw new Error("The private pnpm runtime is missing. Run 'free-ai install' to repair it.");
  run(process.execPath, [entry, ...args], { cwd: root, env, shell: false });
}

async function prepareApplication(root, values) {
  await ensurePnpm(root);
  pnpm(["install", "--frozen-lockfile"], root);
  const env = {
    ...process.env,
    ...values,
    NODE_ENV: "production",
    DATABASE_URL: values.DATABASE_URL || "postgresql://build:build@127.0.0.1:5432/build?schema=public",
  };
  pnpm(["prisma:generate"], root, env);
  for (const script of ["api:build", "web:build", "runtime:build"]) pnpm([script], root, env);
}

async function serviceState(root, name) {
  const statePath = path.join(root, "var", "run", `${name}.json`);
  try {
    const state = JSON.parse(await readFile(statePath, "utf8"));
    if (!Number.isInteger(state.pid) || state.pid <= 0) return { running: false, statePath };
    try { process.kill(state.pid, 0); return { running: true, pid: state.pid, statePath }; }
    catch { await rm(statePath, { force: true }); return { running: false, statePath }; }
  } catch { return { running: false, statePath }; }
}

async function waitHealth(url, timeoutMs = 90000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return true;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  return false;
}

async function startService(root, name, values) {
  const definition = SERVICES[name];
  const entry = path.join(root, definition.entry);
  try { await lstat(entry); } catch { throw new Error(`Built service entry is missing: ${definition.entry}. Run 'free-ai install' again.`); }
  const current = await serviceState(root, name);
  if (current.running) return current;
  const logDir = path.join(root, "var", "log");
  const runDir = path.join(root, "var", "run");
  await mkdir(logDir, { recursive: true, mode: 0o700 });
  await mkdir(runDir, { recursive: true, mode: 0o700 });
  const logPath = path.join(logDir, `${name}.log`);
  const fd = openSync(logPath, "a", 0o600);
  const env = {
    ...process.env,
    ...values,
    NODE_ENV: "production",
    API_HOST: values.API_HOST || "127.0.0.1",
    API_PORT: String(values.API_PORT || 3000),
    WEB_HOST: values.WEB_HOST || "127.0.0.1",
    WEB_PORT: String(values.WEB_PORT || 4173),
    WEB_ORIGIN: `http://127.0.0.1:${values.WEB_PORT || 4173}`,
    API_BASE_URL: `http://127.0.0.1:${values.API_PORT || 3000}`,
  };
  const child = spawn(process.execPath, [entry], {
    cwd: root, env, detached: true, windowsHide: true, stdio: ["ignore", fd, fd],
  });
  closeSync(fd);
  child.once("error", error => { process.stderr.write(`Could not start ${name} service: ${error.message}\\n`); });
  child.unref();
  const statePath = path.join(runDir, `${name}.json`);
  await writeFile(statePath, JSON.stringify({ pid: child.pid, startedAt: new Date().toISOString(), entry }, null, 2), { mode: 0o600 });
  return { running: true, pid: child.pid, statePath };
}

async function stopService(root, name) {
  const state = await serviceState(root, name);
  if (!state.running) return;
  if (process.platform === "win32") {
    run("taskkill", ["/PID", String(state.pid), "/T", "/F"]);
  } else {
    try { process.kill(-state.pid, "SIGTERM"); } catch { try { process.kill(state.pid, "SIGTERM"); } catch {} }
  }
  await rm(state.statePath, { force: true });
}

async function startPlatform(root) {
  const { values } = await loadConfig(root);
  assertConfig(values);
  if (!await lstat(path.join(root, "node_modules")).then(() => true).catch(() => false)) {
    throw new Error("Dependencies are not installed. Run 'free-ai install' first.");
  }
  const env = { ...process.env, ...values, NODE_ENV: "production" };
  await ensurePnpm(root);
  pnpm(["prisma:migrate:deploy"], root, env);
  await startService(root, "api", values);
  if (!await waitHealth(`http://127.0.0.1:${values.API_PORT || 3000}/api/v1/health`)) {
    throw new Error("API did not become healthy. Inspect var/log/api.log; the PostgreSQL connection and migrations must be valid.");
  }
  await startService(root, "web", values);
  if (!await waitHealth(`http://127.0.0.1:${values.WEB_PORT || 4173}/health`)) {
    throw new Error("Web console did not become healthy. Inspect var/log/web.log.");
  }
  process.stdout.write(`Platform is running.\nWeb: http://127.0.0.1:${values.WEB_PORT || 4173}\nAPI: http://127.0.0.1:${values.API_PORT || 3000}\n`);
}

async function stopPlatform(root) {
  await stopService(root, "web");
  await stopService(root, "api");
  process.stdout.write("Native API and web processes stopped. PostgreSQL data was not modified.\n");
}

async function showStatus(root) {
  const { values } = await loadConfig(root);
  for (const name of Object.keys(SERVICES)) {
    const state = await serviceState(root, name);
    let healthy = false;
    if (state.running) healthy = await waitHealth(`http://127.0.0.1:${name === "api" ? values.API_PORT || 3000 : values.WEB_PORT || 4173}${SERVICES[name].health}`, 1500);
    process.stdout.write(`${name}: ${state.running ? `PID ${state.pid}` : "stopped"}; ${healthy ? "healthy" : "unavailable"}\n`);
  }
}

async function showLogs(root, name) {
  const names = name ? [name] : ["api", "web"];
  for (const item of names) {
    if (!SERVICES[item]) throw new Error("Log target must be api or web.");
    const file = path.join(root, "var", "log", `${item}.log`);
    try {
      const data = await readFile(file, "utf8");
      process.stdout.write(`--- ${item} ---\n${data.slice(-40000)}\n`);
    } catch { process.stdout.write(`No log file for ${item}.\n`); }
  }
}

async function requestJson(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    if (response.status === 404) throw new Error("No stable release is published yet. The installer will not download the moving main branch.");
    throw new Error(`GitHub release lookup failed with HTTP ${response.status}.`);
  }
  return response.json();
}

async function download(url, destination) {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/octet-stream" },
    redirect: "follow", signal: AbortSignal.timeout(120000),
  });
  if (!response.ok || !response.body) throw new Error(`Release download failed with HTTP ${response.status}.`);
  const finalUrl = new URL(response.url);
  if (finalUrl.protocol !== "https:" || !/(^|\\.)github\\.com$|(^|\\.)githubusercontent\\.com$/.test(finalUrl.hostname)) {
    throw new Error("Release download redirected to an untrusted host.");
  }
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MAX_ARCHIVE_BYTES) throw new Error("Release archive exceeds the 1 GiB safety limit.");
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination, { flags: "wx", mode: 0o600 }));
}

function sha256(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(file);
    stream.on("data", chunk => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

function safeTarEntries(archive) {
  const result = spawnSync("tar", ["-tzf", archive], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024, windowsHide: true });
  if (result.error || result.status !== 0) throw new Error("The release archive is not a readable gzip tar file.");
  for (const entry of result.stdout.split(/\r?\n/).filter(Boolean)) {
    const normalized = entry.replace(/^\.\//, "");
    if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || normalized.split("/").includes("..")) {
      throw new Error("The release archive contains an unsafe path.");
    }
  }
  const verbose = spawnSync("tar", ["-tvzf", archive], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024, windowsHide: true });
  if (verbose.error || verbose.status !== 0) throw new Error("Release archive metadata could not be inspected.");
  for (const line of verbose.stdout.split(/\r?\n/).filter(Boolean)) {
    if (!["-", "d"].includes(line[0])) throw new Error("The release archive contains a link or special file.");
  }
}

async function installFromRelease(noStart) {
  if (!commandExists("node")) throw new Error("Node.js 22+ is required.");
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  if (nodeMajor < 22) throw new Error("Node.js 22 or newer is required.");
  if (!commandExists("tar")) throw new Error("The tar utility is required.");
  const release = await requestJson(RELEASE_API);
  if (release.draft || release.prerelease || !/^v?\d+\.\d+\.\d+$/.test(release.tag_name || "")) {
    throw new Error("The latest release is not a stable semantic-version release.");
  }
  const archiveAsset = (release.assets || []).find(asset => /^free-online-ai-platform-\d+\.\d+\.\d+\.tar\.gz$/.test(asset.name));
  if (!archiveAsset || archiveAsset.size <= 0 || archiveAsset.size > MAX_ARCHIVE_BYTES) throw new Error("The stable release is missing its source archive.");
  const checksumAsset = (release.assets || []).find(asset => asset.name === `${archiveAsset.name}.sha256`);
  const manifestName = archiveAsset.name.replace(/\.tar\.gz$/, ".manifest.json");
  const manifestAsset = (release.assets || []).find(asset => asset.name === manifestName);
  if (!checksumAsset || !manifestAsset) throw new Error("The release is missing its checksum or manifest.");

  const root = defaultInstallRoot();
  const parent = path.dirname(root);
  await mkdir(parent, { recursive: true, mode: 0o700 });
  try { await lstat(root); throw new Error(`An installation already exists at ${root}; automatic replacement is disabled.`); }
  catch (error) { if (error?.code !== "ENOENT") throw error; }

  const downloadDir = await mkdtemp(path.join(os.tmpdir(), "free-ai-release-"));
  const stage = await mkdtemp(path.join(parent, ".free-ai-stage-"));
  const archive = path.join(downloadDir, archiveAsset.name);
  const checksumFile = path.join(downloadDir, checksumAsset.name);
  const manifestFile = path.join(downloadDir, manifestAsset.name);
  let moved = false;
  try {
    await download(archiveAsset.browser_download_url, archive);
    await download(checksumAsset.browser_download_url, checksumFile);
    await download(manifestAsset.browser_download_url, manifestFile);
    const expected = (await readFile(checksumFile, "utf8")).trim().split(/\\s+/)[0].toLowerCase();
    const actual = await sha256(archive);
    if (!/^[a-f0-9]{64}$/.test(expected) || actual !== expected) throw new Error("Release archive SHA-256 verification failed.");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    if (manifest.schemaVersion !== 1 || manifest.product !== APP_NAME || manifest.package !== "free-online-ai-platform" ||
        manifest.repository !== REPOSITORY || manifest.version !== release.tag_name.replace(/^v/, "") ||
        manifest.archive !== archiveAsset.name || manifest.sha256 !== actual || !/^[a-f0-9]{40}$/i.test(manifest.commit || "")) {
      throw new Error("Release manifest identity or digest mismatch.");
    }
    safeTarEntries(archive);
    run("tar", ["-xzf", archive, "-C", stage]);
    for (const required of ["package.json", "pnpm-lock.yaml", "apps/api/package.json", "apps/web/package.json", "packages/cli/package.json"]) {
      try { await lstat(path.join(stage, required)); } catch { throw new Error(`Release archive is missing ${required}.`); }
    }
    const workspace = JSON.parse(await readFile(path.join(stage, "package.json"), "utf8"));
    if (workspace.name !== "free-online-ai-platform-workspace" || workspace.version !== manifest.version) {
      throw new Error("Release workspace identity or version mismatch.");
    }
    await rename(stage, root);
    moved = true;
    const values = await ensureConfig(root);
    await prepareApplication(root, values);
    process.stdout.write(`Verified ${APP_NAME} ${release.tag_name} installed at ${root}.\n`);
    process.stdout.write("Configure DATABASE_URL in the private .env file, then run free-ai start.\n");
    if (!values.DATABASE_URL) process.stdout.write("DATABASE_URL is intentionally blank; configure your separately managed PostgreSQL service before starting.\n");
    if (!noStart) await startPlatform(root);
  } finally {
    if (!moved) await rm(stage, { recursive: true, force: true });
    await rm(downloadDir, { recursive: true, force: true });
  }
}

async function backupDatabase(root, destination) {
  const { values } = await loadConfig(root);
  assertConfig(values);
  const url = new URL(values.DATABASE_URL);
  if (!commandExists("pg_dump")) throw new Error("Native PostgreSQL pg_dump is required for backups.");
  const output = path.resolve(destination || path.join(os.homedir(), `free-ai-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.dump`));
  await mkdir(path.dirname(output), { recursive: true });
  const temporary = `${output}.tmp-${process.pid}`;
  const env = { ...process.env };
  if (url.password) env.PGPASSWORD = decodeURIComponent(url.password);
  const args = ["--format=custom", "--no-owner", "--no-acl", "--file", temporary,
    "--host", url.hostname, "--port", url.port || "5432", "--username", decodeURIComponent(url.username),
    "--dbname", decodeURIComponent(url.pathname.slice(1))];
  const sslmode = url.searchParams.get("sslmode");
  if (sslmode && ["disable", "allow", "prefer", "require", "verify-ca", "verify-full"].includes(sslmode)) args.push(`--sslmode=${sslmode}`);
  const child = spawn("pg_dump", args, { env, windowsHide: true, stdio: "inherit" });
  const code = await new Promise((resolve, reject) => { child.once("error", reject); child.once("close", resolve); });
  if (code !== 0) { await rm(temporary, { force: true }); throw new Error("pg_dump failed; the incomplete backup was removed."); }
  await chmod(temporary, 0o600).catch(() => {});
  await rename(temporary, output);
  process.stdout.write(`Database backup created: ${output}\n`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args.shift() || "help";
  if (["help", "--help", "-h"].includes(command)) return help();
  const cliManifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const root = await installedRoot();

  if (command === "install") {
    const noStart = args.includes("--no-start");
    if (args.some(arg => arg !== "--no-start")) throw new Error("Supported install option: --no-start");
    if (await lstat(path.join(root, "package.json")).then(() => true).catch(() => false)) {
      const values = await ensureConfig(root);
      await prepareApplication(root, values);
      if (!noStart) await startPlatform(root);
      else process.stdout.write("Native dependencies and application builds are ready. Configure DATABASE_URL before start.\n");
    } else await installFromRelease(noStart);
    return;
  }
  if (command === "version") {
    process.stdout.write(`${APP_NAME} CLI ${cliManifest.version}\n`);
    try {
      const appManifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
      process.stdout.write(`Installed application ${appManifest.version}\n`);
    } catch { process.stdout.write("Application not installed\n"); }
    return;
  }
  if (command === "doctor") {
    const { values } = await loadConfig(root);
    process.stdout.write(`${APP_NAME} native runtime diagnostics\n`);
    for (const [label, ok] of [
      ["Node.js 22+", Number(process.versions.node.split(".")[0]) >= 22],
      ["Pinned pnpm runtime", Boolean(process.env.FREE_AI_PNPM_PATH && existsSync(process.env.FREE_AI_PNPM_PATH)) || existsSync(path.join(root, ".runtime", "node_modules", "pnpm", "bin", "pnpm.cjs"))],
      ["PostgreSQL connection configured", Boolean(values.DATABASE_URL)],
      ["pg_dump backup utility", commandExists("pg_dump")],
    ]) process.stdout.write(`  [${ok ? "OK" : "MISSING"}] ${label}\n`);
    if (values.DATABASE_URL) {
      try { assertConfig(values); process.stdout.write("  [OK] Database URL format\n"); }
      catch (error) { process.stdout.write(`  [ERROR] ${error.message}\n`); process.exitCode = 1; }
    } else process.exitCode = 1;
    await showStatus(root);
    return;
  }
  if (command === "config") {
    const { values } = await loadConfig(root);
    assertConfig(values);
    process.stdout.write("Native runtime configuration is valid.\n");
    return;
  }
  if (command === "config-path") {
    process.stdout.write(path.join(root, ".env") + "\n");
    return;
  }
  if (command === "url" || command === "api-url") {
    const { values } = await loadConfig(root);
    process.stdout.write(`http://127.0.0.1:${command === "url" ? values.WEB_PORT || 4173 : values.API_PORT || 3000}\n`);
    return;
  }
  if (command === "install" || command === "start") return startPlatform(root);
  if (command === "stop") return stopPlatform(root);
  if (command === "restart") { await stopPlatform(root); return startPlatform(root); }
  if (command === "status") return showStatus(root);
  if (command === "logs") return showLogs(root, args[0]);
  if (command === "backup") return backupDatabase(root, args[0]);
  if (command === "update") throw new Error("Transactional release upgrades are not enabled. Back up the database and install a verified release after upgrade/rollback support is certified.");
  if (command === "uninstall") {
    const answer = args.includes("--yes") ? "y" : "";
    if (!answer) throw new Error("Uninstall requires explicit --yes. External PostgreSQL data is never deleted.");
    await stopPlatform(root);
    const resolved = path.resolve(root);
    if (resolved === path.parse(resolved).root || resolved === os.homedir()) throw new Error("Refusing to remove an unsafe installation path.");
    await rm(resolved, { recursive: true, force: true });
    process.stdout.write("Application files removed. External PostgreSQL database was preserved.\n");
    return;
  }
  throw new Error(`Unknown command: ${command}. Run 'free-ai --help'.`);
}

main().catch(error => {
  process.stderr.write(`free-ai: ${error.message}\n`);
  process.exitCode = 1;
});
