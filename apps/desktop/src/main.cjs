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
const { access, mkdir, mkdtemp, readFile, rename, rm } = require("node:fs/promises");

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
    const executable = isJsEntry ? process.env.FREE_AI_NODE_PATH || "node" : cliCommand;
    const executableArgs = isJsEntry ? [cliCommand, ...args] : args;
    if (!executable) return reject(new Error("The free-ai CLI entry point is unavailable. Reinstall the desktop-managed CLI."));
    const child = spawn(executable, executableArgs, {
      shell: false,
      windowsHide: true,
      env: { ...process.env, CI: "1", FREE_AI_HOME: platformHome(), FREE_AI_NODE_PATH: process.execPath, FREE_AI_PNPM_PATH: path.join(process.resourcesPath, "pnpm", "bin", "pnpm.cjs"), ELECTRON_RUN_AS_NODE: "1" },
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

async function ensureCli() {
  try { await findCli(); return; } catch {}
  const nodeExecutable = await resolveNodeExecutable();
  if (!(await npmAvailable()) || !nodeExecutable) {
    throw new Error("Install Node.js 22 or newer with npm, then reopen this desktop application.");
  }
  const npmCli = await resolveNpmCli(nodeExecutable);
  const userPrefix = path.join(app.getPath("userData"), "npm-global");
  const installArgs = npmCli
    ? [npmCli, "install", "--global", "--prefix", userPrefix, `${CLI_PACKAGE}@${DESKTOP_VERSION}`]
    : ["install", "--global", "--prefix", userPrefix, `${CLI_PACKAGE}@${DESKTOP_VERSION}`];
  const installExecutable = npmCli ? nodeExecutable : "npm";
  await new Promise((resolve, reject) => {
    const child = spawn(installExecutable, installArgs, {
      shell: false, windowsHide: true, stdio: "inherit",
      env: { ...process.env, npm_config_prefix: userPrefix }
    });
    child.once("error", reject);
    child.once("close", code => code === 0 ? resolve() : reject(new Error(`Could not install ${CLI_PACKAGE}@${DESKTOP_VERSION}. Check network access and npm registry permissions.`)));
  });
  await findCli();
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
  return {
    cli,
    bootstrapAvailable: await npmAvailable(),
    web: urls ? await health(urls.web + "/health") : false,
    api: urls ? await health(urls.api + "/api/v1/health") : false,
    platform: process.platform, arch: process.arch
  };
});

ipcMain.handle("platform:install-and-start", async () => {
  if (operation) throw new Error("Another platform operation is already running.");
  operation = (async () => {
    await ensureCli();
    await runCli(["install", "--no-start"]);
    await runCli(["start"]);
    await waitForPlatform();
    return { ok: true };
  })();
  try { return await operation; } finally { operation = null; }
});

ipcMain.handle("platform:start", async () => {
  if (operation) throw new Error("Another platform operation is already running.");
  operation = (async () => {
    await findCli();
    await runCli(["start"]);
    await waitForPlatform();
    return { ok: true };
  })();
  try { return await operation; } finally { operation = null; }
});

ipcMain.handle("platform:stop", async () => { await findCli(); return runCli(["stop"], 120000); });
ipcMain.handle("platform:diagnostics", async () => { await findCli(); return runCli(["doctor"], 120000); });
ipcMain.handle("platform:open-config", async () => {
  await findCli();
  const configPath = (await runCli(["config-path"], 30000)).stdout.trim();
  if (!configPath || !path.isAbsolute(configPath)) throw new Error("The CLI returned an invalid configuration path.");
  const result = await shell.openPath(configPath);
  if (result) throw new Error(result);
  return { ok: true };
});
ipcMain.handle("platform:open-web", async () => {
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
