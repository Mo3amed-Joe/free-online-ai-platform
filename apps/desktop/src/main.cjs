"use strict";

const { app, BrowserWindow, ipcMain, shell } = require("electron");
const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { spawn } = require("node:child_process");
const { promisify } = require("node:util");
const { execFile } = require("node:child_process");
const execFileAsync = promisify(execFile);
const DESKTOP_VERSION = app.getVersion();
const CLI_PACKAGE = "free-online-ai-platform";
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { access, chmod, copyFile, mkdir, mkdtemp, readFile, rename, rm, symlink } = require("node:fs/promises");

let serviceOrigin = null;
let mainWindow;
let cliCommand = process.platform === "win32" ? null : "free-ai";
let operation = null;

function platformHome() {
  return path.join(app.getPath("userData"), "platform");
}

function runCli(args, timeout = 15 * 60 * 1000) {
  return new Promise((resolve, reject) => {
    const isJsEntry = typeof cliCommand === "string" && cliCommand.endsWith(".js");
    const executable = isJsEntry ? (process.env.FREE_AI_NODE_PATH || process.execPath) : cliCommand;
    const executableArgs = isJsEntry ? [cliCommand, ...args] : args;
    if (!executable) return reject(new Error("The free-ai CLI entry point is unavailable. Reinstall the desktop-managed CLI."));
    const child = spawn(executable, executableArgs, {
      shell: false,
      windowsHide: true,
      env: { ...process.env, CI: "1", FREE_AI_HOME: platformHome(), FREE_AI_NODE_PATH: process.env.FREE_AI_NODE_PATH || process.execPath, FREE_AI_PNPM_PATH: path.join(process.resourcesPath, "pnpm", "bin", "pnpm.cjs"), ELECTRON_RUN_AS_NODE: "1" },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill(), timeout);
    child.stdout.on("data", chunk => { stdout += chunk.toString(); });
    child.stderr.on("data", chunk => { stderr += chunk.toString(); });
    child.once("error", error => { clearTimeout(timer); reject(error); });
    child.once("close", code => {
      clearTimeout(timer);
      if (code === 0) resolve({ code, stdout, stderr });
      else reject(new Error((stderr || stdout || `free-ai exited with code ${code}`).trim()));
    });
  });
}

async function resolveNodeExecutable() {
  const candidates = process.platform === "win32"
    ? [["where.exe", ["node.exe"]]]
    : [["which", ["node"]]];
  for (const [command, args] of candidates) {
    try {
      const result = await execFileAsync(command, args, { windowsHide: true });
      const found = result.stdout.trim().split(/\r?\n/)[0];
      if (found) return found;
    } catch {}
  }
  return null;
}

async function resolveNpmCli(nodeExecutable) {
  if (process.platform !== "win32") return null;
  const nodeDirectory = path.dirname(nodeExecutable);
  const candidate = path.join(nodeDirectory, "node_modules", "npm", "bin", "npm-cli.js");
  try { await access(candidate); return candidate; } catch { return null; }
}

async function npmAvailable() {
  try {
    const nodeExecutable = await resolveNodeExecutable();
    if (!nodeExecutable) return false;
    const npmCli = await resolveNpmCli(nodeExecutable);
    if (process.platform === "win32" && !npmCli) return false;
    const npmArgs = npmCli ? [npmCli, "--version"] : ["--version"];
    const [nodeVersion, npmVersion] = await Promise.all([
      execFileAsync(nodeExecutable, ["--version"], { windowsHide: true }),
      execFileAsync(npmCli ? nodeExecutable : "npm", npmArgs, { windowsHide: true })
    ]);
    const nodeMajor = Number(nodeVersion.stdout.trim().replace(/^v/, "").split(".")[0]);
    return nodeMajor >= 22 && /^[0-9]+[.]/.test(npmVersion.stdout.trim());
  } catch { return false; }
}

async function findCli() {
  const bundledCli = path.join(process.resourcesPath, "cli", "bin", "free-ai.js");
  try { await access(bundledCli); cliCommand = bundledCli; return bundledCli; } catch {}
  const userPrefix = path.join(app.getPath("userData"), "npm-global");
  const userCli = process.platform === "win32"
    ? path.join(userPrefix, "node_modules", CLI_PACKAGE, "bin", "free-ai.js")
    : path.join(userPrefix, "lib", "node_modules", CLI_PACKAGE, "bin", "free-ai.js");
  try {
    await access(userCli);
    cliCommand = userCli;
    return userCli;
  } catch {}
  if (process.platform === "win32") {
    throw new Error("The desktop-managed free-ai CLI is not installed. Use the Install button to install the version matching this desktop release.");
  }
  if (process.env.FREE_AI_CLI_PATH) {
    cliCommand = process.env.FREE_AI_CLI_PATH;
    return cliCommand;
  }
  try {
    const result = await execFileAsync("which", ["free-ai"], { windowsHide: true });
    const found = result.stdout.trim().split(/\r?\n/)[0];
    if (found) { cliCommand = found; return found; }
  } catch {}
  throw new Error("The free-ai CLI is not installed.");
}

async function ensureNodeRuntime() {
  const binDirectory = path.join(app.getPath("userData"), "node-runtime");
  const executableName = process.platform === "win32" ? "node.exe" : "node";
  const nodePath = path.join(binDirectory, executableName);
  await mkdir(binDirectory, { recursive: true, mode: 0o700 });
  try { await access(nodePath); }
  catch {
    if (process.platform === "win32") await copyFile(process.execPath, nodePath);
    else await symlink(process.execPath, nodePath);
    if (process.platform !== "win32") await chmod(nodePath, 0o700);
  }
  process.env.ELECTRON_RUN_AS_NODE = "1";
  process.env.FREE_AI_NODE_PATH = nodePath;
  process.env.PATH = binDirectory + path.delimiter + (process.env.PATH || "");
  return nodePath;
}

async function ensureCli() {
  await ensureNodeRuntime();
  await findCli();
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(file);
    stream.on("data", chunk => hash.update(chunk));
    stream.once("error", reject);
    stream.once("end", () => resolve(hash.digest("hex")));
  });
}

async function unpackBundledSource() {
  const root = platformHome();
  try { await access(path.join(root, "package.json")); return root; } catch {}
  const archiveName = "free-online-ai-platform-" + DESKTOP_VERSION + ".tar.gz";
  const archive = path.join(process.resourcesPath, "platform-source.tar.gz");
  const checksumFile = path.join(process.resourcesPath, "platform-source.sha256");
  const manifestFile = path.join(process.resourcesPath, "platform-source.manifest.json");
  await access(archive); await access(checksumFile); await access(manifestFile);
  const expected = (await readFile(checksumFile, "utf8")).trim().split(/\s+/)[0].toLowerCase();
  const actual = await sha256File(archive);
  if (!/^[a-f0-9]{64}$/.test(expected) || actual !== expected) throw new Error("Bundled source archive SHA-256 verification failed.");
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  if (manifest.schemaVersion !== 1 || manifest.product !== "Free Online AI Platform" || manifest.package !== CLI_PACKAGE || manifest.repository !== "online-life/free-online-ai-platform" || manifest.version !== DESKTOP_VERSION || manifest.archive !== archiveName || manifest.sha256 !== actual || !/^[a-f0-9]{40}$/i.test(manifest.commit || "")) throw new Error("Bundled source manifest does not match this desktop release.");
  const listing = await execFileAsync("tar", ["-tzf", archive], { windowsHide: true, maxBuffer: 20 * 1024 * 1024 });
  for (const entry of listing.stdout.split(/\r?\n/).filter(Boolean)) {
    const normalized = entry.replace(/^\.\//, "");
    if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || normalized.split("/").includes("..")) throw new Error("Bundled source archive contains an unsafe path.");
  }
  const verbose = await execFileAsync("tar", ["-tvzf", archive], { windowsHide: true, maxBuffer: 20 * 1024 * 1024 });
  for (const line of verbose.stdout.split(/\r?\n/).filter(Boolean)) if (!["-", "d"].includes(line[0])) throw new Error("Bundled source archive contains a link or special file.");
  await mkdir(path.dirname(root), { recursive: true, mode: 0o700 });
  try { await access(root); throw new Error("An incomplete platform directory already exists; refusing to overwrite it."); } catch (error) { if (error && error.code !== "ENOENT") throw error; }
  const stage = await mkdtemp(path.join(path.dirname(root), ".free-ai-platform-stage-"));
  try {
    await execFileAsync("tar", ["-xzf", archive, "-C", stage], { windowsHide: true, maxBuffer: 20 * 1024 * 1024 });
    const workspace = JSON.parse(await readFile(path.join(stage, "package.json"), "utf8"));
    if (workspace.name !== "free-online-ai-platform-workspace" || workspace.version !== DESKTOP_VERSION) throw new Error("Bundled source workspace identity or version is invalid.");
    await rename(stage, root);
    return root;
  } catch (error) { await rm(stage, { recursive: true, force: true }); throw error; }
}

async function health(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1200) });
    return response.ok;
  } catch { return false; }
}

async function getServiceUrls() {
  const web = (await runCli(["url"], 30000)).stdout.trim();
  const api = (await runCli(["api-url"], 30000)).stdout.trim();
  const webUrl = new URL(web);
  const apiUrl = new URL(api);
  if (webUrl.protocol !== "http:" || webUrl.hostname !== "127.0.0.1" ||
      apiUrl.protocol !== "http:" || apiUrl.hostname !== "127.0.0.1") {
    throw new Error("The CLI returned a non-loopback service URL; refusing to open it in the desktop app.");
  }
  return { web: webUrl.origin, api: apiUrl.origin };
}

async function waitForPlatform() {
  const started = Date.now();
  while (Date.now() - started < 180000) {
    const urls = await getServiceUrls();
    if (await health(urls.web + "/health") && await health(urls.api + "/api/v1/health")) {
      serviceOrigin = urls.web;
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  throw new Error("The platform did not become healthy within 3 minutes. Run 'free-ai status' and 'free-ai logs' in a terminal.");
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 940, minWidth: 960, minHeight: 640,
    title: "Free Online AI Platform", backgroundColor: "#0b1020", show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      webSecurity: true, allowRunningInsecureContent: false
    }
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  const onboardingUrl = pathToFileURL(path.join(__dirname, "onboarding.html")).href;
  mainWindow.webContents.on("will-navigate", (event, url) => {
    let allowed = url === onboardingUrl;
    try { allowed = allowed || (serviceOrigin !== null && new URL(url).origin === serviceOrigin); } catch {}
    if (!allowed) event.preventDefault();
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.loadFile(path.join(__dirname, "onboarding.html"));
  mainWindow.on("closed", () => { mainWindow = null; });
}

ipcMain.handle("platform:status", async () => {
  const cli = Boolean(await findCli().catch(() => null));
  const urls = cli ? await getServiceUrls().catch(() => null) : null;
  const installed = await access(path.join(platformHome(), "package.json")).then(() => true).catch(() => false);
  const sourceAvailable = await access(path.join(process.resourcesPath, "platform-source.tar.gz")).then(() => true).catch(() => false);
  return {
    cli, installed, bootstrapAvailable: cli && sourceAvailable,
    web: urls ? await health(urls.web + "/health") : false,
    api: urls ? await health(urls.api + "/api/v1/health") : false,
    platform: process.platform, arch: process.arch
  };
});

ipcMain.handle("platform:install-and-start", async () => {
  if (operation) throw new Error("Another platform operation is already running.");
  operation = (async () => {
    await ensureCli();
    await unpackBundledSource();
    await runCli(["install", "--no-start"]);
    const envFile = await readFile(path.join(platformHome(), ".env"), "utf8");
    const databaseConfigured = /^DATABASE_URL=(?:postgres|postgresql):\/\/\S+/m.test(envFile);
    if (!databaseConfigured) return { ok: true, needsDatabase: true };
    await runCli(["start"]);
    await waitForPlatform();
    return { ok: true, needsDatabase: false };
  })();
  try { return await operation; } finally { operation = null; }
});

ipcMain.handle("platform:start", async () => {
  if (operation) throw new Error("Another platform operation is already running.");
  operation = (async () => {
    await ensureNodeRuntime();
    await findCli();
    await runCli(["start"]);
    await waitForPlatform();
    return { ok: true };
  })();
  try { return await operation; } finally { operation = null; }
});

ipcMain.handle("platform:stop", async () => { await ensureNodeRuntime(); await findCli(); return runCli(["stop"], 120000); });
ipcMain.handle("platform:diagnostics", async () => { await ensureNodeRuntime(); await findCli(); return runCli(["doctor"], 120000); });
ipcMain.handle("platform:open-config", async () => {
  await ensureNodeRuntime();
  await findCli();
  const configPath = (await runCli(["config-path"], 30000)).stdout.trim();
  if (!configPath || !path.isAbsolute(configPath)) throw new Error("The CLI returned an invalid configuration path.");
  const result = await shell.openPath(configPath);
  if (result) throw new Error(result);
  return { ok: true };
});
ipcMain.handle("platform:open-web", async () => {
  await ensureNodeRuntime();
  await findCli();
  const urls = await getServiceUrls();
  if (!(await health(urls.web + "/health"))) throw new Error("The local web console is not running. Start the platform first.");
  serviceOrigin = urls.web;
  await mainWindow.loadURL(urls.web);
  return { ok: true };
});

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
// Closing the UI intentionally leaves local services running to preserve active work.
