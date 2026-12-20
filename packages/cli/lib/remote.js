// Terminal access to the governed catalog: skills, roles, plugins, agents, approvals and planning.
// All calls go to the local API with a user session; nothing here executes agent actions.
import { createInterface } from "node:readline/promises";
import { chmod, readFile, rm, writeFile } from "node:fs/promises";
import { Writable } from "node:stream";
import { CliError, apiUrl, ensureDirs, paths, requireConfig } from "./core.js";

const out = (text = "") => process.stdout.write(`${text}\n`);
const sessionFile = () => `${paths().root}/session.json`;

function parseArgs(args) {
  const flags = {}; const rest = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const [key, inline] = arg.slice(2).split("=");
      if (inline !== undefined) flags[key] = inline;
      else if (args[i + 1] !== undefined && !args[i + 1].startsWith("--")) flags[key] = args[++i];
      else flags[key] = true;
    } else rest.push(arg);
  }
  return { flags, rest };
}

async function ask(question, { hidden = false } = {}) {
  if (!process.stdin.isTTY) throw new CliError("This step needs an interactive terminal.", 2);
  const sink = hidden ? new Writable({ write(_c, _e, cb) { cb(); } }) : process.stdout;
  const rl = createInterface({ input: process.stdin, output: sink, terminal: true });
  if (hidden) process.stdout.write(question);
  try { return (await rl.question(hidden ? "" : question)).trim(); } finally { rl.close(); if (hidden) process.stdout.write("\n"); }
}

async function confirm(description, flags) {
  if (flags.yes === true) return;
  if (!process.stdin.isTTY) throw new CliError(`${description}\nThis needs your approval. Re-run with --yes to approve.`, 2);
  if ((await ask(`${description}\nType "yes" to approve: `)).toLowerCase() !== "yes") throw new CliError("Cancelled. Nothing was changed.", 2);
}

async function loadSession() {
  try { return JSON.parse(await readFile(sessionFile(), "utf8")); } catch { return null; }
}

export async function login(args) {
  const { flags } = parseArgs(args);
  const config = await requireConfig();
  const base = apiUrl(config);
  const tenantId = flags.tenant && flags.tenant !== true ? flags.tenant : await ask("Workspace (tenant) ID: ");
  const username = flags.user && flags.user !== true ? flags.user : await ask("Username: ");
  const password = await ask("Password (not shown): ", { hidden: true });
  const response = await fetch(`${base}/api/v1/auth/login`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tenantId, username, password }), signal: AbortSignal.timeout(20000)
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new CliError(`Login failed (${response.status}${body.code ? ` ${body.code}` : ""}).`, 2);
  const cookie = (response.headers.getSetCookie?.() ?? []).map((c) => c.split(";", 1)[0]).find((c) => c.startsWith("freeai_session="));
  if (!cookie || !body.csrfToken) throw new CliError("The server did not return a session.", 2);
  await ensureDirs();
  await writeFile(sessionFile(), JSON.stringify({ base, session: cookie, csrf: body.csrfToken, expiresAt: body.expiresAt, user: body.user?.username ?? username }), { mode: 0o600 });
  if (process.platform !== "win32") await chmod(sessionFile(), 0o600);
  out(`Signed in as ${body.user?.username ?? username}. The session is stored privately and expires ${body.expiresAt}.`);
  if (body.mustChangePassword) out("Your password must be changed in the web console before most commands work.");
}

export async function logout() {
  const session = await loadSession();
  if (session) {
    await fetch(`${session.base}/api/v1/auth/logout`, { method: "POST", headers: { cookie: `${session.session}; freeai_csrf=${encodeURIComponent(session.csrf)}`, "x-csrf-token": session.csrf }, signal: AbortSignal.timeout(10000) }).catch(() => {});
    await rm(sessionFile(), { force: true });
  }
  out("Signed out.");
}

async function api(method, path, body) {
  const session = await loadSession();
  if (!session) throw new CliError("Not signed in. Run 'free-ai login'.", 2);
  const config = await requireConfig();
  if (session.base !== apiUrl(config)) throw new CliError("The saved session belongs to a different API address. Run 'free-ai login'.", 2);
  const response = await fetch(`${session.base}${path}`, {
    method, signal: AbortSignal.timeout(120000),
    headers: { cookie: `${session.session}; freeai_csrf=${encodeURIComponent(session.csrf)}`, "x-csrf-token": session.csrf, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw new CliError("Session expired. Run 'free-ai login'.", 2);
  if (!response.ok && response.status !== 202) throw new CliError(`${data.code ?? "ERROR"} (${response.status})${data.message ? `: ${data.message}` : ""}${data.problems ? `\n - ${data.problems.join("\n - ")}` : ""}`, 1);
  return data;
}

async function readJsonFile(file) {
  if (!file || file === true) throw new CliError("Pass --file <path to a JSON file>.", 2);
  let text; try { text = await readFile(file, "utf8"); } catch { throw new CliError(`Cannot read ${file}.`, 2); }
  if (text.length > 1_000_000) throw new CliError("The file is too large.", 2);
  try { return JSON.parse(text); } catch { throw new CliError(`${file} is not valid JSON.`, 2); }
}

const table = (rows, cols) => rows.forEach((r) => out(cols.map(([key, width]) => String(r[key] ?? "").padEnd(width)).join("  ").trimEnd()));
const KIND = { skills: "skills", roles: "roles", plugins: "plugins" };

function catalogCommand(kind) {
  return async (args) => {
    const [sub = "list", ...rest] = args;
    const { flags, rest: positional } = parseArgs(rest);
    if (sub === "list") {
      const data = await api("GET", "/api/v1/catalog");
      if (kind === "skills") table(data.skills.map((s) => ({ ...s, actions: s.actions.length })), [["key", 26], ["category", 15], ["source", 8], ["actions", 8], ["name", 30]]);
      else if (kind === "roles") table(data.roles.map((r) => ({ ...r, skills: r.skills.join(","), actions: r.actions.length })), [["key", 26], ["source", 8], ["actions", 8], ["skills", 50]]);
      else table(data.plugins.map((p) => ({ ...p, approvals: (p.approvalRequiredActions ?? []).length })), [["key", 20], ["status", 10], ["version", 9], ["approvals", 10], ["name", 30]]);
      return;
    }
    if (sub === "actions" && kind === "skills") { const data = await api("GET", "/api/v1/catalog"); table(data.actions, [["key", 22], ["risk", 18], ["description", 60]]); return; }
    if (sub === "add" || sub === "install") {
      const definition = await readJsonFile(flags.file);
      const created = await api("POST", `/api/v1/catalog/${KIND[kind]}`, definition);
      out(`${created.kind} '${created.key}' added (${created.status}).`);
      if (kind === "plugins") out(`Review it, then enable it: free-ai plugins enable ${created.key}`);
      return;
    }
    const key = positional[0];
    if (!key) throw new CliError(`Usage: free-ai ${kind} ${sub} <key>`, 2);
    if (sub === "enable" || sub === "disable") {
      if (sub === "enable" && kind === "plugins") {
        const data = await api("GET", "/api/v1/catalog");
        const p = data.plugins.find((x) => x.key === key);
        if (!p) throw new CliError("Plugin not found.", 2);
        await confirm(`Enable plugin '${key}' v${p.version}: adds skills [${p.skills.join(", ")}] and roles [${p.roles.join(", ")}].\nActions that will need your approval each time: ${p.approvalRequiredActions.join(", ") || "none"}.`, flags);
      }
      out(JSON.stringify(await api("POST", `/api/v1/catalog/${KIND[kind]}/${key}/${sub}`, sub === "enable" && kind === "plugins" ? { confirm: true } : {})));
      return;
    }
    if (sub === "remove") { await confirm(`Remove ${kind.slice(0, -1)} '${key}' from this workspace.`, flags); await api("DELETE", `/api/v1/catalog/${KIND[kind]}/${key}`); out("Removed."); return; }
    throw new CliError(`Unknown subcommand '${sub}'.`, 2);
  };
}
export const skills = catalogCommand("skills");
export const roles = catalogCommand("roles");
export const plugins = catalogCommand("plugins");

export async function agents(args) {
  const [sub = "list", ...rest] = args;
  const { flags, rest: positional } = parseArgs(rest);
  if (sub === "list") { table((await api("GET", "/api/v1/agents")).items, [["id", 28], ["key", 26], ["status", 10], ["currentVersion", 9], ["name", 30]]); return; }
  if (sub === "add") {
    let definition;
    if (flags.file) definition = await readJsonFile(flags.file);
    else {
      if (!flags.key || !flags.name || !flags.role || !flags.instructions) throw new CliError("Usage: free-ai agents add --key K --name N --role r1,r2 --instructions TEXT [--capability CODING,PLANNING] [--tool file.read,...] [--description D]  (or --file agent.json)", 2);
      definition = { key: flags.key, name: flags.name, description: flags.description && flags.description !== true ? flags.description : flags.name, systemInstructions: flags.instructions,
        roles: String(flags.role).split(",").filter(Boolean), capabilities: String(flags.capability && flags.capability !== true ? flags.capability : "REASONING").split(",").filter(Boolean), allowedTools: flags.tool && flags.tool !== true ? String(flags.tool).split(",").filter(Boolean) : [] };
    }
    const created = await api("POST", "/api/v1/agents", definition);
    out(`Agent '${created.key}' created as ${created.status}. Roles: ${(definition.roles ?? []).join(", ")}. Activate it: free-ai agents activate ${created.id} ${created.currentVersion}`);
    return;
  }
  if (sub === "activate") {
    const [id, version] = positional;
    if (!id || !version) throw new CliError("Usage: free-ai agents activate <id> <version>", 2);
    out(JSON.stringify(await api("POST", `/api/v1/agents/${id}/activate`, { version }))); return;
  }
  if (sub === "disable") { if (!positional[0]) throw new CliError("Usage: free-ai agents disable <id>", 2); out(JSON.stringify(await api("POST", `/api/v1/agents/${positional[0]}/disable`, {}))); return; }
  throw new CliError(`Unknown subcommand '${sub}'.`, 2);
}

export async function approvals(args) {
  const [sub = "list", ...rest] = args;
  const { flags, rest: positional } = parseArgs(rest);
  if (sub === "list") {
    const q = new URLSearchParams(); if (flags.project && flags.project !== true) q.set("projectId", flags.project); q.set("status", flags.status && flags.status !== true ? String(flags.status).toUpperCase() : "PENDING");
    table((await api("GET", `/api/v1/approvals?${q}`)).items.map((a) => ({ ...a, summary: a.summary.slice(0, 60) })), [["id", 28], ["risk", 13], ["roleKey", 22], ["actionKey", 18], ["summary", 60]]); return;
  }
  const id = positional[0];
  if (!id || !["approve", "reject"].includes(sub)) throw new CliError("Usage: free-ai approvals list [--project ID] [--status S] | approve <id> | reject <id> [--comment TEXT]", 2);
  if (sub === "approve") {
    // Approving is a human decision: never possible from a script or pipe, and --yes does not bypass it.
    if (!process.stdin.isTTY) throw new CliError("Approvals must be given by a person in an interactive terminal.", 2);
    const all = (await api("GET", "/api/v1/approvals?status=PENDING")).items;
    const item = all.find((a) => a.id === id);
    if (!item) throw new CliError("No pending approval with that id.", 2);
    if ((await ask(`Approve ${item.risk} action '${item.actionKey}' by role '${item.roleKey}' in project ${item.projectId}?\n  ${item.summary}\nType "approve" to confirm: `)) !== "approve") throw new CliError("Cancelled. Nothing was approved.", 2);
  }
  out(JSON.stringify(await api("POST", `/api/v1/approvals/${id}/decide`, { decision: sub === "approve" ? "APPROVED" : "REJECTED", ...(flags.comment && flags.comment !== true ? { comment: flags.comment } : {}) })));
}

export async function plan(args) {
  const { rest } = parseArgs(args);
  const [projectId, ...goal] = rest;
  if (!projectId || goal.length === 0) throw new CliError('Usage: free-ai plan <projectId> "<goal>"  (free models only; creates tasks, executes nothing)', 2);
  const result = await api("POST", `/api/v1/projects/${projectId}/orchestrate`, { goal: goal.join(" ") });
  out(`${result.summary}\nModel: ${result.providerKey}/${result.modelKey}`);
  table(result.tasks, [["ref", 5], ["role", 24], ["id", 28], ["title", 50]]);
  if (result.approvalsRequiredLater.length) out(`\nWill need your approval later: ${result.approvalsRequiredLater.map((a) => `${a.task}:${a.action}`).join(", ")}`);
  out(`\n${result.note}`);
}
