#!/usr/bin/env node
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { chmod, lstat, mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

const REPOSITORY = "online-life/free-online-ai-platform";
const RELEASE_API = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
const APP_NAME = "Free Online AI Platform";
const USER_AGENT = "free-online-ai-platform-cli";
const MAX_ARCHIVE_BYTES = 1024 * 1024 * 1024;

function help() {
  process.stdout.write(`
${APP_NAME}

Usage: free-ai <command> [options]

Commands:
  install [--no-start]  Download and verify the latest published stable release
  start                 Start the installed platform
  stop                  Stop services and preserve database data
  restart               Restart API and web services
  status                Show service status and health
  doctor                Check host prerequisites and installation health
  logs [service]        Follow application logs
  backup [file]         Create and verify a PostgreSQL backup
  config                Validate the Docker Compose configuration
  url                   Print the local web-console URL
  api-url               Print the local API base URL
  chat <prompt>         Send one prompt through a running platform (free-only router)
  version               Show CLI and installed platform versions
  update                Update a Git-based installation only
  uninstall             Remove application files; preserve database volume
  help                  Show this help

The npm CLI is a bootstrap and management client. The application itself runs
from a separately verified release archive and requires Docker Compose v2.

Package: free-online-ai-platform
Command: free-ai

chat environment: FREE_AI_API_URL (default http://127.0.0.1:3000), FREE_AI_PROJECT_ID and
FREE_AI_PROJECT_TOKEN (a project API token). Options: --model auto|<provider>/<model>.
The token is read from the environment only and is never printed or sent over plain
HTTP to a non-loopback host.

No stable release is published yet. Until one is published, 'install' will
stop safely instead of downloading an unpinned main branch.
`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", windowsHide: true, ...options });
  if (result.error) throw new Error(`Could not start ${command}: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status ?? "unknown"}`);
}

async function chat(args) {
  let model = "auto"; const words = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--model") { model = args[++i] ?? ""; continue; }
    words.push(args[i]);
  }
  const prompt = words.join(" ").trim();
  if (!prompt) throw new Error("Usage: free-ai chat <prompt> [--model auto|<provider>/<model>]");
  const base = new URL(process.env.FREE_AI_API_URL || "http://127.0.0.1:3000");
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname);
  if (base.protocol !== "https:" && !(base.protocol === "http:" && loopback)) throw new Error("FREE_AI_API_URL must be https, or http on a loopback host.");
  const project = process.env.FREE_AI_PROJECT_ID || "";
  const token = process.env.FREE_AI_PROJECT_TOKEN || "";
  if (!/^[a-zA-Z0-9_-]+$/.test(project) || !token) throw new Error("Set FREE_AI_PROJECT_ID and FREE_AI_PROJECT_TOKEN (create a project API token in the platform).");
  const response = await fetch(new URL(`/p/${project}/v1/messages`, base), {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(120_000),
    headers: { "content-type": "application/json", "x-api-key": token, "user-agent": USER_AGENT },
    body: JSON.stringify({ model, max_tokens: 1024, messages: [{ role: "user", content: prompt }] }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`The platform refused the request (HTTP ${response.status}${body?.error?.message ? `: ${String(body.error.message).slice(0, 80)}` : ""}).`);
  const text = (body?.content ?? []).filter(part => part?.type === "text").map(part => part.text).join("");
  process.stdout.write(`${text}\n`);
}

function commandExists(name) {
  const result = spawnSync(name, ["--version"], { stdio: "ignore", windowsHide: true });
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
  try {
    if ((await lstat(preferred)).isDirectory()) return preferred;
  } catch {}
  if (!process.env.FREE_AI_HOME) {
    const legacy = process.platform === "win32"
      ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "Programs", "FreeAIPlatform")
      : path.join(os.homedir(), ".local", "share", "free-ai-platform");
    try {
      if ((await lstat(legacy)).isDirectory()) return legacy;
    } catch {}
  }
  return preferred;
}

async function runInstalled(root, args) {
  const script = process.platform === "win32"
    ? path.join(root, "scripts", "free-ai.ps1")
    : path.join(root, "scripts", "free-ai");
  try {
    await lstat(script);
  } catch {
    throw new Error(`The application files are incomplete at ${root}. Run 'free-ai doctor' and repair the installation.`);
  }
  if (process.platform === "win32") {
    if (!commandExists("pwsh")) throw new Error("PowerShell 7 (pwsh) is required to manage the installed platform.");
    run("pwsh", ["-NoLogo", "-NoProfile", "-File", script, ...args], { cwd: root });
  } else {
    await chmod(script, 0o755);
    run(script, args, { cwd: root });
  }
}

async function requestJson(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("No published stable release is available yet. The installer will not substitute the moving main branch. Publish a versioned release with its archive and SHA-256 file first.");
    }
    throw new Error(`GitHub release lookup failed with HTTP ${response.status}.`);
  }
  return response.json();
}

async function download(url, destination) {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/octet-stream" },
    redirect: "follow",
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok || !response.body) throw new Error(`Release download failed with HTTP ${response.status}.`);
  const finalUrl = new URL(response.url);
  if (finalUrl.protocol !== "https:" || !/(^|\.)github\.com$|(^|\.)githubusercontent\.com$/.test(finalUrl.hostname)) {
    throw new Error("Release download redirected to an untrusted host; refusing to continue.");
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
  if (result.error || result.status !== 0) throw new Error("The downloaded release archive is not a readable gzip tar file.");
  const entries = result.stdout.split(/\r?\n/).filter(Boolean);
  for (const entry of entries) {
    const normalized = entry.replace(/^\.\//, "");
    if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || normalized.split("/").includes("..")) {
      throw new Error("The release archive contains an unsafe path; extraction was blocked.");
    }
  }
  const verbose = spawnSync("tar", ["-tvzf", archive], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024, windowsHide: true });
  if (verbose.error || verbose.status !== 0) throw new Error("The release archive file metadata could not be inspected.");
  for (const line of verbose.stdout.split(/\r?\n/).filter(Boolean)) {
    if (!["-", "d"].includes(line[0])) {
      throw new Error("The release archive contains a link or special file; extraction was blocked.");
    }
  }
}

async function installFromRelease(noStart) {
  if (!commandExists("docker")) throw new Error("Docker Engine/Desktop is required. Install and start Docker before installing the platform.");
  const compose = spawnSync("docker", ["compose", "version"], { stdio: "ignore", windowsHide: true });
  if (compose.error || compose.status !== 0) throw new Error("Docker Compose v2 is required.");
  if (!commandExists("tar")) throw new Error("The tar utility is required to extract the verified release archive.");
  if (!commandExists("git")) throw new Error("Git is required by the current platform setup scripts.");
  if (process.platform === "win32" && !commandExists("pwsh")) throw new Error("PowerShell 7 (pwsh) is required on Windows.");
  if (process.platform !== "win32" && !commandExists("openssl")) throw new Error("OpenSSL is required by the current Linux/macOS setup scripts.");

  const release = await requestJson(RELEASE_API);
  if (release.draft || release.prerelease || !/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(release.tag_name || "")) {
    throw new Error("The latest GitHub release is not a stable semantic-version release; refusing to install it.");
  }
  const archiveAsset = (release.assets || []).find(asset => /^free-online-ai-platform-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\.tar\.gz$/.test(asset.name));
  if (!archiveAsset || archiveAsset.size <= 0 || archiveAsset.size > MAX_ARCHIVE_BYTES) {
    throw new Error("The stable release does not contain a valid Free Online AI Platform source archive.");
  }
  const checksumAsset = (release.assets || []).find(asset => asset.name === `${archiveAsset.name}.sha256`);
  if (!checksumAsset) throw new Error("The release is missing its SHA-256 checksum asset.");
  const manifestName = archiveAsset.name.replace(/\.tar\.gz$/, ".manifest.json");
  const manifestAsset = (release.assets || []).find(asset => asset.name === manifestName);
  if (!manifestAsset || manifestAsset.size <= 0 || manifestAsset.size > 1024 * 1024) {
    throw new Error("The stable release is missing its bounded release manifest.");
  }

  const root = defaultInstallRoot();
  const parent = path.dirname(root);
  await mkdir(parent, { recursive: true, mode: 0o700 });
  try {
    await lstat(root);
    throw new Error(`An installation already exists at ${root}. Use its existing free-ai command; automatic replacement is disabled until transactional upgrade support is certified.`);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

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
    const expected = (await readFile(checksumFile, "utf8")).trim().split(/\s+/)[0].toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error("The release SHA-256 file has an invalid format.");
    const actual = await sha256(archive);
    if (actual !== expected) throw new Error("Release archive SHA-256 verification failed; no files were installed.");
    const releaseManifest = JSON.parse(await readFile(manifestFile, "utf8"));
    if (releaseManifest.schemaVersion !== 1 ||
        releaseManifest.product !== "Free Online AI Platform" ||
        releaseManifest.package !== "free-online-ai-platform" ||
        releaseManifest.repository !== REPOSITORY ||
        releaseManifest.version !== release.tag_name.replace(/^v/, "") ||
        releaseManifest.archive !== archiveAsset.name ||
        releaseManifest.sha256 !== actual ||
        !/^[a-f0-9]{40}$/i.test(releaseManifest.commit || "")) {
      throw new Error("Release manifest identity, version, commit, or archive digest does not match; no files were installed.");
    }

    safeTarEntries(archive);
    run("tar", ["-xzf", archive, "-C", stage]);
    for (const required of ["package.json", "compose.yaml", "scripts/free-ai", "scripts/free-ai.ps1", "scripts/docker-setup.sh", "scripts/docker-setup.ps1"]) {
      try { await lstat(path.join(stage, required)); }
      catch { throw new Error(`The release archive is missing required file: ${required}`); }
    }
    const manifest = JSON.parse(await readFile(path.join(stage, "package.json"), "utf8"));
    if (manifest.name !== "free-online-ai-platform-workspace") {
      throw new Error("The release archive has an unexpected workspace identity.");
    }
    const releaseVersion = release.tag_name.replace(/^v/, "");
    if (manifest.version !== releaseVersion) {
      throw new Error("The release tag and source archive version do not match.");
    }
    await rename(stage, root);
    moved = true;
    process.stdout.write(`Verified ${APP_NAME} ${release.tag_name} installed at ${root}.\n`);
    if (!noStart) await runInstalled(root, ["install"]);
    else process.stdout.write("Start later with: free-ai install\n");
  } finally {
    if (!moved) await rm(stage, { recursive: true, force: true });
    await rm(downloadDir, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const command = args.shift() || "help";
  if (command === "help" || command === "--help" || command === "-h") return help();

  const cliManifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const root = await installedRoot();
  if (command === "install") {
    const noStart = args.includes("--no-start");
    if (args.some(arg => arg !== "--no-start")) throw new Error("Supported install option: --no-start");
    const exists = await lstat(path.join(root, "compose.yaml")).then(() => true).catch(() => false);
    if (exists) {
      if (noStart) {
        process.stdout.write(`Platform files already exist at ${root}. No changes were made.\n`);
        return;
      }
      await runInstalled(root, ["install"]);
    } else {
      await installFromRelease(noStart);
    }
    return;
  }
  if (command === "chat") return chat(args);
  if (command === "version") {
    process.stdout.write(`${APP_NAME} CLI ${cliManifest.version}\n`);
    try {
      const appManifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
      process.stdout.write(`Installed application ${appManifest.version}\n`);
    } catch {
      process.stdout.write("Application not installed\n");
    }
    return;
  }
  if (command === "doctor") {
    if (await lstat(root).then(() => true).catch(() => false)) return runInstalled(root, ["doctor", ...args]);
    const required = ["node", "docker", "git", "tar"];
    let failed = false;
    process.stdout.write(`${APP_NAME} pre-install diagnostics\n`);
    for (const tool of required) {
      const ok = commandExists(tool);
      process.stdout.write(`  [${ok ? "OK" : "MISSING"}] ${tool}\n`);
      if (!ok) failed = true;
    }
    const compose = commandExists("docker") && spawnSync("docker", ["compose", "version"], { stdio: "ignore", windowsHide: true }).status === 0;
    process.stdout.write(`  [${compose ? "OK" : "MISSING"}] Docker Compose v2\n`);
    if (!compose) failed = true;
    if (failed) process.exitCode = 1;
    return;
  }
  if (command === "update") {
    if (await lstat(path.join(root, ".git")).then(() => true).catch(() => false)) return runInstalled(root, ["update", ...args]);
    throw new Error("This installation was created from a release archive. Transactional release upgrades are not enabled yet; back up your data and wait for a verified upgrade workflow. Do not use git pull inside this installation.");
  }
  if (!["start", "stop", "restart", "status", "logs", "backup", "config", "url", "api-url", "uninstall"].includes(command)) {
    throw new Error(`Unknown command: ${command}. Run 'free-ai --help'.`);
  }
  if (!(await lstat(path.join(root, "compose.yaml")).then(() => true).catch(() => false))) {
    throw new Error("The platform is not installed. Publish a stable release, then run 'free-ai install'.");
  }
  await runInstalled(root, [command, ...args]);
}

main().catch(error => {
  process.stderr.write(`free-ai: ${error.message}\n`);
  process.exitCode = 1;
});
