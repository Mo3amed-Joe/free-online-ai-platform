import { spawn } from "node:child_process";
import { closeSync, existsSync, fstatSync, ftruncateSync, openSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { APP_DIR, CLI_ENTRY, CliError, VERSION, apiUrl, ensureDirs, paths, probe, requireBundledApp, requireConfig, sleep, webUrl } from "./core.js";

const HEARTBEAT_MS = 5000;
const STALE_MS = 20000;
const MAX_LOG_BYTES = 10 * 1024 * 1024;

async function readState() {
  try { return JSON.parse(await readFile(paths().pid, "utf8")); } catch { return null; }
}

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; }
}

export async function supervisorStatus() {
  const state = await readState();
  if (!state || !alive(state.pid) || Date.now() - state.heartbeat > STALE_MS) return { running: false, state: null };
  return { running: true, state };
}

export async function startSupervisor() {
  requireBundledApp();
  const config = await requireConfig();
  if ((await supervisorStatus()).running) return { alreadyRunning: true };
  await ensureDirs();
  await rm(paths().stop, { force: true });
  const child = spawn(process.execPath, [CLI_ENTRY, "__supervise"], { detached: true, stdio: "ignore", windowsHide: true, env: process.env });
  child.unref();
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    await sleep(1000);
    if (await probe(`${apiUrl(config)}/health`) && await probe(`${webUrl(config)}/health`)) return { alreadyRunning: false };
  }
  throw new CliError("Services did not become healthy within 90 seconds. Run 'free-ai status' and 'free-ai logs'.", 3);
}

export async function stopSupervisor() {
  const { running, state } = await supervisorStatus();
  if (!running) return false;
  await writeFile(paths().stop, String(Date.now()));
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    await sleep(500);
    if (!alive(state.pid)) break;
  }
  if (alive(state.pid)) {
    try { process.kill(state.pid, "SIGTERM"); } catch { /* already gone */ }
    await sleep(1500);
  }
  await rm(paths().stop, { force: true });
  await rm(paths().pid, { force: true });
  return true;
}

function openLog(name) {
  const file = join(paths().logs, `${name}.log`);
  const fd = openSync(file, "a", 0o600);
  try {
    // Size is read from the open descriptor (no check-then-use on the path); an oversized log is cleared.
    if (fstatSync(fd).size > MAX_LOG_BYTES) ftruncateSync(fd, 0);
  } catch { /* rotation is best effort */ }
  return fd;
}

// Runs in the detached supervisor process: keeps API and web alive with backoff.
export async function runSupervisor() {
  const config = await requireConfig();
  await ensureDirs();
  const p = paths();
  const env = { ...process.env, ...config };
  const services = [
    { name: "api", file: join(APP_DIR, "api.cjs") },
    { name: "web", file: join(APP_DIR, "web", "server.mjs") }
  ].map((service) => ({ ...service, child: null, delay: 1000, startedAt: 0, timer: null }));
  let stopping = false;

  const launch = (service) => {
    if (stopping) return;
    const log = openLog(service.name);
    service.startedAt = Date.now();
    service.child = spawn(process.execPath, [service.file], { env, stdio: ["ignore", log, log], windowsHide: true, cwd: APP_DIR });
    closeSync(log);
    service.child.once("exit", (code, signal) => {
      service.child = null;
      if (stopping) return;
      if (Date.now() - service.startedAt > 60000) service.delay = 1000;
      const wait = service.delay;
      service.delay = Math.min(service.delay * 2, 30000);
      process.stdout.write(`${service.name} exited (${code ?? signal}); restarting in ${wait}ms\n`);
      service.timer = setTimeout(() => launch(service), wait);
    });
  };

  const writeState = () => writeFile(p.pid, JSON.stringify({
    pid: process.pid, version: VERSION, startedAt, heartbeat: Date.now(),
    services: Object.fromEntries(services.map((s) => [s.name, s.child?.pid ?? null]))
  })).catch(() => {});
  const startedAt = Date.now();

  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    for (const service of services) { clearTimeout(service.timer); service.child?.kill("SIGTERM"); }
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline && services.some((s) => s.child)) await sleep(200);
    for (const service of services) service.child?.kill("SIGKILL");
    await rm(p.pid, { force: true });
    process.exit(0);
  };

  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, shutdown);
  services.forEach(launch);
  await writeState();
  setInterval(async () => {
    if (existsSync(p.stop)) return shutdown();
    await writeState();
  }, HEARTBEAT_MS);
  setInterval(() => { if (existsSync(p.stop)) shutdown(); }, 1000);
}
