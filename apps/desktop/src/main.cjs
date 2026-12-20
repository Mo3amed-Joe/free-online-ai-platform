"use strict";

const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { promisify } = require("node:util");
const { execFile } = require("node:child_process");
const execFileAsync = promisify(execFile);
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { access, mkdir } = require("node:fs/promises");

let serviceOrigin = null;
let mainWindow;
let cliCommand = process.platform === "win32" ? "free-ai.cmd" : "free-ai";
let operation = null;

// GUI apps on macOS/Linux start with a minimal PATH (no Homebrew, no ~/.local/bin).
function augmentPath() {
  const extra = process.platform === "darwin" ? ["/opt/homebrew/bin", "/usr/local/bin"]
    : process.platform === "linux" ? ["/usr/local/bin", path.join(os.homedir(), ".local", "bin")] : [];
  const current = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  process.env.PATH = [...current, ...extra.filter(dir => !current.includes(dir))].join(path.delimiter);
}
augmentPath();

// A path with spaces must be quoted when it goes through cmd.exe.
function commandFor(command) {
  return process.platform === "win32" && /[\s&()^]/.test(command) ? `"${command}"` : command;
}

function redact(text) {
  return String(text).replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, "postgresql://[redacted]");
}

function validateInstallOptions(options) {
  if (options == null) return { databaseUrl: "", admin: false };
  if (typeof options !== "object" || Array.isArray(options)) throw new Error("Invalid installation options.");
  const databaseUrl = typeof options.databaseUrl === "string" ? options.databaseUrl.trim() : "";
  if (databaseUrl) {
    if (databaseUrl.length > 2048) throw new Error("The database URL is too long.");
    let parsed;
    try { parsed = new URL(databaseUrl); } catch { throw new Error("The database URL is not valid."); }
    if (!["postgres:", "postgresql:"].includes(parsed.protocol) || !parsed.hostname) throw new Error("The database URL must start with postgresql:// and name a host.");
  }
  return { databaseUrl, admin: options.admin === true };
}

function runCli(args, timeout = 15 * 60 * 1000, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(commandFor(cliCommand), args, {
      shell: process.platform === "win32",
      windowsHide: true,
      env: { ...process.env, ...extraEnv, CI: "1" },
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
      else reject(new Error(redact((stderr || stdout || `free-ai exited with code ${code}`).trim())));
    });
  });
}

async function npmAvailable() {
  try {
    const command = process.platform === "win32" ? "npm.cmd" : "npm";
    const [nodeVersion, npmVersion] = await Promise.all([
      execFileAsync(process.platform === "win32" ? "node.exe" : "node", ["--version"], { windowsHide: true }),
      execFileAsync(command, ["--version"], { windowsHide: true })
    ]);
    const nodeMajor = Number(nodeVersion.stdout.trim().replace(/^v/, "").split(".")[0]);
    return nodeMajor >= 22 && /^[0-9]+[.]/.test(npmVersion.stdout.trim());
  } catch { return false; }
}

async function findCli() {
  const userPrefix = path.join(app.getPath("userData"), "npm-global");
  const userCli = process.platform === "win32" ? path.join(userPrefix, "free-ai.cmd") : path.join(userPrefix, "bin", "free-ai");
  try { await access(userCli); cliCommand = userCli; return userCli; } catch {}
  if (process.env.FREE_AI_CLI_PATH) {
    cliCommand = process.env.FREE_AI_CLI_PATH;
    return cliCommand;
  }
  const candidates = process.platform === "win32"
    ? [["where.exe", ["free-ai.cmd"]], ["where.exe", ["free-ai"]]]
    : [["which", ["free-ai"]]];
  for (const [command, args] of candidates) {
    try {
      const result = await execFileAsync(command, args, { windowsHide: true });
      const found = result.stdout.trim().split(/\r?\n/)[0];
      if (found) { cliCommand = found; return found; }
    } catch { /* try next command name */ }
  }
  throw new Error("The free-ai CLI is not installed.");
}

async function ensureCli() {
  try { await findCli(); return; } catch {}
  if (!(await npmAvailable())) throw new Error("Install Node.js 22 or newer (npm is included), then reopen this desktop application.");
  const command = process.platform === "win32" ? "npm.cmd" : "npm";
  const userPrefix = path.join(app.getPath("userData"), "npm-global");
  const binaryDirectory = process.platform === "win32" ? userPrefix : path.join(userPrefix, "bin");
  const installEnv = { ...process.env, npm_config_prefix: userPrefix, PATH: binaryDirectory + path.delimiter + process.env.PATH };
  await new Promise((resolve, reject) => {
    const child = spawn(commandFor(command), ["install", "--global", "free-online-ai-platform"], {
      shell: process.platform === "win32", windowsHide: true, stdio: "inherit", env: installEnv
    });
    child.once("error", reject);
    child.once("close", code => code === 0 ? resolve() : reject(new Error("Could not install the free-ai command from npm. Check network access and npm registry permissions.")));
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

ipcMain.handle("platform:install-and-start", async (event, options) => {
  if (operation) throw new Error("Another platform operation is already running.");
  if (!mainWindow || event.sender !== mainWindow.webContents) throw new Error("Rejected: request did not come from the application window.");
  const input = validateInstallOptions(options);
  const hasCli = Boolean(await findCli().catch(() => null));
  // The approval dialog is drawn by the main process; page scripts cannot click it.
  const decision = await dialog.showMessageBox(mainWindow, {
    type: "question", buttons: ["Cancel", "Approve and install"], defaultId: 0, cancelId: 0, noLink: true,
    title: "Approve installation",
    message: "Install and start the local platform?",
    detail: [
      hasCli ? "The free-ai command is already installed." : "Runs: npm install --global free-online-ai-platform (into this app's own folder, not system-wide).",
      input.databaseUrl ? (input.admin ? "Uses the admin database URL once to create a restricted application role. The URL is not stored." : "Uses the restricted application database URL you entered.") : "Uses the existing installation settings.",
      "Applies database migrations and starts local services on 127.0.0.1 only.",
      "No AI models are downloaded and no provider is activated."
    ].join("\n")
  });
  if (decision.response !== 1) throw new Error("Installation cancelled. Nothing was changed.");
  const dbEnv = input.databaseUrl ? (input.admin ? { FREE_AI_ADMIN_DATABASE_URL: input.databaseUrl } : { FREE_AI_DATABASE_URL: input.databaseUrl }) : {};
  operation = (async () => {
    await ensureCli();
    await runCli(["install", "--no-start"], 15 * 60 * 1000, dbEnv);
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
