import { chmod, mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

export const PACKAGE_NAME = "free-online-ai-platform";
export const APP_NAME = "Free Online AI Platform";
export const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const CLI_ENTRY = join(PKG_ROOT, "bin", "free-ai.js");
export const APP_DIR = join(PKG_ROOT, "app");
export const SCHEMA_PATH = join(PKG_ROOT, "prisma", "schema.prisma");
export const VERSION = JSON.parse(readFileSync(join(PKG_ROOT, "package.json"), "utf8")).version;

export class CliError extends Error {
  constructor(message, code = 1) { super(message); this.exitCode = code; }
}

export function dataDir() {
  if (process.env.FREE_AI_HOME) return resolve(process.env.FREE_AI_HOME);
  if (process.platform === "win32") return join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "FreeAI");
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support", "FreeAI");
  return join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "free-ai");
}

export function paths() {
  const root = dataDir();
  return {
    root,
    config: join(root, "config.env"),
    state: join(root, "state"),
    logs: join(root, "logs"),
    backups: join(root, "backups"),
    pid: join(root, "state", "supervisor.json"),
    stop: join(root, "state", "stop-request"),
    rollback: join(root, "state", "rollback.json")
  };
}

export async function ensureDirs() {
  const p = paths();
  for (const dir of [p.root, p.state, p.logs, p.backups]) await mkdir(dir, { recursive: true, mode: 0o700 });
  return p;
}

export const DEFAULTS = {
  NODE_ENV: "production",
  LOG_LEVEL: "info",
  API_HOST: "127.0.0.1",
  API_PORT: "3000",
  WEB_HOST: "127.0.0.1",
  WEB_PORT: "4173",
  SECRETS_KEY_VERSION: "v1"
};

// Keys the user may change with `free-ai config set`. Secrets that would break
// stored data if changed (SECRETS_MASTER_KEY) are deliberately not editable.
export const EDITABLE_KEYS = ["API_HOST", "API_PORT", "WEB_HOST", "WEB_PORT", "WEB_ORIGIN", "API_BASE_URL", "DATABASE_URL", "BACKUP_DATABASE_URL", "LOG_LEVEL", "CONTACT_SMTP_URL", "CONTACT_MAIL_TO", "CONTACT_MAIL_FROM"];
export const SECRET_KEYS = ["DATABASE_URL", "BACKUP_DATABASE_URL", "BOOTSTRAP_TOKEN", "SECRETS_MASTER_KEY", "CONTACT_SMTP_URL"];

export function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index < 1) continue;
    values[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
  }
  return values;
}

export async function readConfig() {
  const file = paths().config;
  if (!existsSync(file)) return null;
  return parseEnv(await readFile(file, "utf8"));
}

export async function writeConfig(values) {
  const p = await ensureDirs();
  const body = "# Free Online AI Platform configuration. Contains secrets: keep private.\n" +
    Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n") + "\n";
  const temporary = `${p.config}.${process.pid}.tmp`;
  await writeFile(temporary, body, { mode: 0o600 });
  await rename(temporary, p.config);
  if (process.platform !== "win32") await chmod(p.config, 0o600);
}

export function newConfig(overrides = {}) {
  const values = { ...DEFAULTS, ...overrides };
  values.BOOTSTRAP_TOKEN ||= randomBytes(32).toString("hex");
  values.SECRETS_MASTER_KEY ||= randomBytes(32).toString("base64");
  values.WEB_ORIGIN ||= `http://${values.WEB_HOST}:${values.WEB_PORT}`;
  values.API_BASE_URL ||= `http://${values.API_HOST}:${values.API_PORT}`;
  return values;
}

export async function requireConfig() {
  const config = await readConfig();
  if (!config) throw new CliError("Not installed. Run 'free-ai install' first.", 2);
  return { ...DEFAULTS, ...config };
}

export function apiUrl(config) { return `http://${config.API_HOST}:${config.API_PORT}`; }
export function webUrl(config) { return `http://${config.WEB_HOST}:${config.WEB_PORT}`; }

export async function probe(url, timeoutMs = 1500) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return response.ok;
  } catch { return false; }
}

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export function requireNode() {
  if (Number(process.versions.node.split(".")[0]) < 22) throw new CliError(`Node.js 22 or newer is required (found ${process.versions.node}).`, 2);
}

export function requireBundledApp() {
  if (!existsSync(join(APP_DIR, "api.cjs")) || !existsSync(join(APP_DIR, "web", "server.mjs")) || !existsSync(SCHEMA_PATH)) {
    throw new CliError("Application files are missing from this package. Reinstall with 'npm install -g free-online-ai-platform' (from a source checkout run 'pnpm cli:build').", 2);
  }
}

export function semverGreater(a, b) {
  const parse = (v) => v.split("-")[0].split(".").map((n) => Number.parseInt(n, 10) || 0);
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i += 1) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

export function redact(value) {
  try {
    const url = new URL(value);
    if (url.password) url.password = "****";
    return url.toString();
  } catch { return "****"; }
}
