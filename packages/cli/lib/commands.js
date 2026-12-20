import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { existsSync } from "node:fs";
import { readFile, rm, stat, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { join } from "node:path";
import {
  APP_DIR, APP_NAME, CliError, EDITABLE_KEYS, PACKAGE_NAME, SECRET_KEYS, VERSION, apiUrl, dataDir, ensureDirs,
  newConfig, paths, probe, readConfig, redact, requireBundledApp, requireConfig, requireNode, semverGreater, webUrl, writeConfig
} from "./core.js";
import { assertSafeApplicationRole, clientGenerated, createBackup, generateClient, inspectRole, migrateDeploy, provisionApplicationRole, restoreBackup, toolExists } from "./db.js";
import { runSupervisor, startSupervisor, stopSupervisor, supervisorStatus } from "./supervisor.js";

const out = (text = "") => process.stdout.write(`${text}\n`);

function flags(args) {
  const values = {}; const rest = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const [key, inline] = arg.slice(2).split("=");
      if (inline !== undefined) values[key] = inline;
      else if (args[i + 1] !== undefined && !args[i + 1].startsWith("--") && ["database-url", "admin-database-url", "api-port", "web-port", "lines"].includes(key)) values[key] = args[++i];
      else values[key] = true;
    } else rest.push(arg);
  }
  return { flags: values, rest };
}

async function prompt(question) {
  if (!process.stdin.isTTY) return "";
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try { return (await rl.question(question)).trim(); } finally { rl.close(); }
}

// Final or hard-to-undo operations never run without an explicit human decision.
// Interactive: the user must type "yes". Non-interactive: --yes is mandatory.
async function confirmAction(description, f) {
  if (f.yes === true) return;
  if (!process.stdin.isTTY) throw new CliError(`${description}\nThis needs your approval. Re-run with --yes to approve (non-interactive session).`, 2);
  if ((await prompt(`${description}\nType "yes" to approve: `)).toLowerCase() !== "yes") throw new CliError("Cancelled. Nothing was changed.", 2);
}

function validPort(value, name) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new CliError(`${name} must be an integer between 1024 and 65535.`, 2);
  return String(port);
}

function npm(args, options = {}) {
  return spawnSync("npm", args, { stdio: "inherit", windowsHide: true, shell: process.platform === "win32", ...options });
}

function npmCapture(args) {
  return spawnSync("npm", args, { encoding: "utf8", windowsHide: true, shell: process.platform === "win32" });
}

export async function install(args) {
  const { flags: f } = flags(args);
  requireNode();
  requireBundledApp();
  if (!npmCapture(["--version"]).stdout) throw new CliError("npm was not found on PATH.", 2);
  await ensureDirs();
  const existing = await readConfig();
  const overrides = { ...(existing || {}) };
  if (f["api-port"]) { overrides.API_PORT = validPort(f["api-port"], "--api-port"); delete overrides.API_BASE_URL; }
  if (f["web-port"]) { overrides.WEB_PORT = validPort(f["web-port"], "--web-port"); delete overrides.WEB_ORIGIN; }
  const config = newConfig(overrides);

  let adminUrl = f["admin-database-url"] || process.env.FREE_AI_ADMIN_DATABASE_URL || "";
  let appUrl = f["database-url"] || process.env.FREE_AI_DATABASE_URL || config.DATABASE_URL || "";
  if (!adminUrl && !appUrl) {
    out("PostgreSQL is required (not installed by this CLI). Provide either:");
    out("  - an admin URL, used once to create the restricted 'freeai_app' role (never stored), or");
    out("  - the URL of an existing restricted application role.");
    adminUrl = await prompt("Admin PostgreSQL URL (blank to enter an application URL): ");
    if (!adminUrl) appUrl = await prompt("Application PostgreSQL URL: ");
  }
  if (!adminUrl && !appUrl) throw new CliError("A database is required. Use --admin-database-url or --database-url (or FREE_AI_ADMIN_DATABASE_URL / FREE_AI_DATABASE_URL).", 2);

  if (!clientGenerated()) { out("Generating the database client..."); generateClient(); }
  if (adminUrl) { out("Creating restricted application role..."); appUrl = provisionApplicationRole(adminUrl); }
  assertSafeApplicationRole(appUrl);
  config.DATABASE_URL = appUrl;
  out("Applying database migrations...");
  migrateDeploy(appUrl);
  await writeConfig(config);
  out("");
  out(`${APP_NAME} ${VERSION} is installed.`);
  out(`Configuration: ${paths().config} (private, includes secrets)`);
  out(`Database: ${redact(appUrl)}`);
  out("Next: 'free-ai start', then open the web console and complete first-owner setup.");
  out("The one-time setup token: free-ai config get BOOTSTRAP_TOKEN --reveal");
  if (!f["no-start"] && !args.includes("--no-start")) out("(Services are not started automatically; run 'free-ai start'.)");
}

export async function start() {
  requireNode();
  const config = await requireConfig();
  assertSafeApplicationRole(config.DATABASE_URL);
  const result = await startSupervisor();
  out(result.alreadyRunning ? "Already running." : "Started.");
  out(`Web: ${webUrl(config)}`);
  out(`API: ${apiUrl(config)}`);
}

export async function stop() {
  out((await stopSupervisor()) ? "Stopped. Database data is untouched." : "Not running.");
}

export async function restart() {
  await stopSupervisor();
  await start();
}

export async function status() {
  const config = await requireConfig();
  const { running, state } = await supervisorStatus();
  const [api, web] = await Promise.all([probe(`${apiUrl(config)}/health`), probe(`${webUrl(config)}/health`)]);
  out(`${APP_NAME} ${VERSION}`);
  out(`Supervisor: ${running ? `running (pid ${state.pid}, since ${new Date(state.startedAt).toISOString()})` : "stopped"}`);
  out(`API: ${api ? "healthy" : "down"}  ${apiUrl(config)}`);
  out(`Web: ${web ? "healthy" : "down"}  ${webUrl(config)}`);
  if (!(running && api && web)) process.exitCode = 3;
}

export async function logs(args) {
  const { flags: f, rest } = flags(args);
  const name = rest[0] || "api";
  if (!["api", "web"].includes(name)) throw new CliError("Usage: free-ai logs [api|web] [--lines N] [--follow]", 2);
  const file = join(paths().logs, `${name}.log`);
  if (!existsSync(file)) throw new CliError(`No log yet: ${file}`, 2);
  const show = async () => (await readFile(file, "utf8")).split("\n").slice(-Number(f.lines || 100)).join("\n");
  out(await show());
  if (f.follow) {
    let size = (await stat(file)).size;
    await new Promise(() => setInterval(async () => {
      const now = (await stat(file)).size;
      if (now > size) { createReadStream(file, { start: size, end: now }).pipe(process.stdout, { end: false }); }
      size = now;
    }, 1000));
  }
}

export async function config(args) {
  const { flags: f, rest } = flags(args);
  const [action = "show", key, ...valueParts] = rest;
  const current = await requireConfig();
  if (action === "path") return out(paths().config);
  if (action === "show") {
    for (const [name, value] of Object.entries(current)) out(`${name}=${SECRET_KEYS.includes(name) ? (name.endsWith("_URL") ? redact(value) : "****") : value}`);
    return;
  }
  if (action === "get") {
    if (!key || !(key in current)) throw new CliError("Unknown key.", 2);
    if (SECRET_KEYS.includes(key) && key !== "BOOTSTRAP_TOKEN" && !f.reveal) return out(key.endsWith("_URL") ? redact(current[key]) : "****");
    if (SECRET_KEYS.includes(key) && !f.reveal) throw new CliError(`${key} is secret; add --reveal to print it.`, 2);
    return out(current[key]);
  }
  if (action === "set") {
    if (!EDITABLE_KEYS.includes(key) || valueParts.length === 0) throw new CliError(`Usage: free-ai config set <${EDITABLE_KEYS.join("|")}> <value>`, 2);
    const before = { api: apiUrl(current), web: webUrl(current) };
    current[key] = valueParts.join(" ");
    if (["API_HOST", "API_PORT"].includes(key) && current.API_BASE_URL === before.api) current.API_BASE_URL = apiUrl(current);
    if (["WEB_HOST", "WEB_PORT"].includes(key) && current.WEB_ORIGIN === before.web) current.WEB_ORIGIN = webUrl(current);
    await writeConfig(current);
    return out(`${key} updated. Run 'free-ai restart' to apply.`);
  }
  throw new CliError("Usage: free-ai config [show|get KEY|set KEY VALUE|path]", 2);
}

export async function doctor() {
  const checks = [];
  const add = (ok, name, detail = "") => checks.push({ ok, name, detail });
  add(Number(process.versions.node.split(".")[0]) >= 22, "Node.js >= 22", process.versions.node);
  const npmVersion = npmCapture(["--version"]);
  add(npmVersion.status === 0, "npm available", (npmVersion.stdout || "").trim());
  add(existsSync(join(APP_DIR, "api.cjs")), "Application files bundled");
  add(clientGenerated(), "Database client generated");
  add(toolExists("pg_dump") && toolExists("pg_restore"), "PostgreSQL client tools (backup/restore)", "optional but required for update and backup");
  const config = await readConfig();
  add(Boolean(config), "Installed (configuration present)", paths().config);
  if (config) {
    const role = inspectRole(config.DATABASE_URL || "");
    add(role.ok, "Database reachable", role.ok ? "" : role.error);
    if (role.ok) add(!(role.rolsuper || role.rolbypassrls), "Application role is restricted (RLS enforced)");
    add(Boolean(config.BACKUP_DATABASE_URL), "BACKUP_DATABASE_URL configured", "required for 'update' and 'backup'");
    const { running } = await supervisorStatus();
    add(true, "Services", running ? "running" : "stopped");
  }
  const latest = npmCapture(["view", PACKAGE_NAME, "version"]);
  if (latest.status === 0) add(!semverGreater(latest.stdout.trim(), VERSION), "Up to date", `installed ${VERSION}, latest ${latest.stdout.trim()}`);
  for (const check of checks) out(`[${check.ok ? "OK" : "FAIL"}] ${check.name}${check.detail ? ` - ${check.detail}` : ""}`);
  if (checks.some((c) => !c.ok && !c.name.startsWith("Up to date") && !c.name.startsWith("PostgreSQL client") && !c.name.startsWith("BACKUP"))) process.exitCode = 1;
}

export async function backup(args) {
  const { rest } = flags(args);
  const config = await requireConfig();
  if (!config.BACKUP_DATABASE_URL) throw new CliError("Set BACKUP_DATABASE_URL to a backup role with BYPASSRLS first: free-ai config set BACKUP_DATABASE_URL <url>", 2);
  const file = await createBackup(config.BACKUP_DATABASE_URL);
  out(`Backup created: ${rest[0] ? `${file} (ignore custom path: backups are kept in the data directory)` : file}`);
}

export async function restore(args) {
  const { flags: f, rest } = flags(args);
  if (!rest[0]) throw new CliError("Usage: free-ai restore <backup-file> --yes  (restores into the EMPTY database in RESTORE_DATABASE_URL)", 2);
  if ((await supervisorStatus()).running) throw new CliError("Stop services first: free-ai stop", 2);
  const target = process.env.RESTORE_DATABASE_URL;
  if (!target) throw new CliError("Set RESTORE_DATABASE_URL to a BYPASSRLS/admin URL of a new, empty database.", 2);
  if (!f.yes) throw new CliError("Add --yes to confirm the restore target is a new, empty database.", 2);
  restoreBackup(target, rest[0]);
  out("Restore succeeded. Point DATABASE_URL at the restored database (free-ai config set DATABASE_URL ...) and run 'free-ai doctor'.");
}

export async function migrate() {
  const config = await requireConfig();
  assertSafeApplicationRole(config.DATABASE_URL);
  migrateDeploy(config.DATABASE_URL);
}

function installVersion(version) {
  return npm(["install", "--global", `${PACKAGE_NAME}@${version}`]).status === 0;
}

function globalCli() {
  const root = npmCapture(["root", "--global"]).stdout.trim();
  return join(root, PACKAGE_NAME, "bin", "free-ai.js");
}

export async function update(args) {
  const { flags: f } = flags(args);
  const config = await requireConfig();
  const latestResult = npmCapture(["view", PACKAGE_NAME, "version"]);
  if (latestResult.status !== 0) throw new CliError("Could not read the latest version from the npm registry.", 2);
  const latest = latestResult.stdout.trim();
  out(`Installed ${VERSION}; latest ${latest}.`);
  if (!semverGreater(latest, VERSION)) return out("Already up to date.");
  if (f.check) { process.exitCode = 10; return out("Update available."); }
  await confirmAction(`Update ${VERSION} -> ${latest}: stops the services, runs 'npm install --global ${PACKAGE_NAME}@${latest}', applies database migrations${f["no-backup"] ? " WITHOUT a backup" : " after a verified backup"}.`, f);

  let backupFile = null;
  if (!f["no-backup"]) {
    if (!config.BACKUP_DATABASE_URL) throw new CliError("Refusing to update without a backup. Configure BACKUP_DATABASE_URL, or pass --no-backup to accept the risk.", 2);
    out("Creating pre-update backup...");
    backupFile = await createBackup(config.BACKUP_DATABASE_URL, VERSION);
    out(`Backup: ${backupFile}`);
  }
  const wasRunning = (await supervisorStatus()).running;
  if (wasRunning) await stopSupervisor();
  await writeFile(paths().rollback, JSON.stringify({ from: VERSION, to: latest, backup: backupFile, at: new Date().toISOString() }));

  out(`Installing ${PACKAGE_NAME}@${latest}...`);
  let ok = installVersion(latest);
  let migrated = false;
  if (ok) {
    const post = spawnSync(process.execPath, [globalCli(), "__post-update", ...(wasRunning ? ["--start"] : [])], { stdio: "inherit", windowsHide: true });
    ok = post.status === 0;
    migrated = post.status === 3; // migrated, but services did not become healthy
  }
  if (ok) return out(`Updated to ${latest}. Configuration, provider keys and project data were preserved.`);

  out("Update failed. Rolling back the application files...");
  const restored = installVersion(VERSION);
  if (restored && wasRunning) spawnSync(process.execPath, [globalCli(), "start"], { stdio: "inherit", windowsHide: true });
  out(restored ? `Application files restored to ${VERSION}.` : `Automatic rollback FAILED. Run: npm install --global ${PACKAGE_NAME}@${VERSION}`);
  if (migrated || !backupFile) out("Database migrations may already be applied. If the old version misbehaves, restore the pre-update backup into a new empty database (free-ai restore).");
  if (backupFile) out(`Pre-update backup: ${backupFile}`);
  throw new CliError("Update failed.", 4);
}

export async function postUpdate(args) {
  requireBundledApp();
  const config = await requireConfig();
  try { assertSafeApplicationRole(config.DATABASE_URL); migrateDeploy(config.DATABASE_URL); }
  catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 2; return; }
  if (args.includes("--start")) {
    try { await startSupervisor(); } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 3; }
  }
}

export async function rollback(args = []) {
  const { flags: f } = flags(args);
  let info;
  try { info = JSON.parse(await readFile(paths().rollback, "utf8")); } catch { throw new CliError("No recorded update to roll back.", 2); }
  if (info.from === VERSION) throw new CliError(`Already on ${VERSION}.`, 2);
  await confirmAction(`Roll back ${VERSION} -> ${info.from}: stops the services and reinstalls the older package. Database migrations are NOT reverted.`, f);
  const wasRunning = (await supervisorStatus()).running;
  if (wasRunning) await stopSupervisor();
  if (!installVersion(info.from)) throw new CliError(`Could not install ${info.from}.`, 4);
  if (wasRunning) spawnSync(process.execPath, [globalCli(), "start"], { stdio: "inherit", windowsHide: true });
  out(`Application files rolled back to ${info.from}. Database migrations from ${info.to} are not reverted.`);
  if (info.backup) out(`Pre-update backup: ${info.backup}`);
}

export async function uninstall(args) {
  const { flags: f } = flags(args);
  await confirmAction(`Uninstall: stops the services and removes the global npm package${f.purge ? ` AND deletes ALL local data in ${dataDir()}` : " (local data is kept)"}.`, f);
  await stopSupervisor();
  if (f.purge) {
    if (f.yes !== true && (await prompt(`Delete ALL local data in ${dataDir()} (config, keys, logs, backups)? Type DELETE: `)) !== "DELETE") throw new CliError("Cancelled.", 2);
    await rm(dataDir(), { recursive: true, force: true });
    out("Local data deleted. The PostgreSQL database was not touched.");
  } else out(`Configuration, backups and logs kept in ${dataDir()} (use --purge to delete). The PostgreSQL database is never dropped.`);
  out(`Removing the npm package...`);
  npm(["uninstall", "--global", PACKAGE_NAME]);
}

export async function urls(kind) {
  const config = await requireConfig();
  out(kind === "api" ? apiUrl(config) : webUrl(config));
}

export const HELP = `${APP_NAME} CLI (free-ai) ${VERSION}

Usage: free-ai <command>

  install   Configure and prepare the platform (PostgreSQL required)
              --admin-database-url URL   create the restricted app role (URL not stored)
              --database-url URL         use an existing restricted role
              --api-port N --web-port N  override default ports
  start | stop | restart | status
  update    [--check] [--no-backup] [--yes]   Update from npm with backup and rollback (asks first)
  rollback  [--yes]   Reinstall the previous version recorded by 'update' (asks first)
  doctor    Check prerequisites and installation health
  logs      [api|web] [--lines N] [--follow]
  config    [show | get KEY [--reveal] | set KEY VALUE | path]
  backup    Create a verified PostgreSQL backup (needs BACKUP_DATABASE_URL)
  restore   <file> --yes   Restore into a new, empty database (RESTORE_DATABASE_URL)
  migrate   Apply pending database migrations
  url | api-url | version
  uninstall [--purge] [--yes]   Remove the package; --purge also deletes local data

Governed catalog (needs a running platform and 'free-ai login'):
  login | logout                       Sign in with your workspace account (password is never stored)
  skills   list | actions | add --file F | enable|disable|remove KEY
  roles    list | add --file F | enable|disable|remove KEY
  plugins  list | install --file F | enable|disable|remove KEY   (declarative JSON only; installed disabled)
  agents   list | add --key K --name N --role R[,R] --instructions T | activate ID VERSION | disable ID
  approvals list [--project ID] [--status S] | approve ID | reject ID   (approve: interactive terminal only)
  plan     <projectId> "<goal>"        Free-model plan -> tasks; nothing is executed

PostgreSQL is never installed or dropped by this CLI. No AI models are downloaded.
`;

export { runSupervisor };
