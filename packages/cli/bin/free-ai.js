#!/usr/bin/env node
import * as commands from "../lib/commands.js";
import * as remote from "../lib/remote.js";
import { CliError, VERSION } from "../lib/core.js";

const [command = "help", ...args] = process.argv.slice(2);

const table = {
  install: () => commands.install(args),
  start: () => commands.start(),
  stop: () => commands.stop(),
  restart: () => commands.restart(),
  status: () => commands.status(),
  update: () => commands.update(args),
  rollback: () => commands.rollback(args),
  doctor: () => commands.doctor(),
  logs: () => commands.logs(args),
  config: () => commands.config(args),
  backup: () => commands.backup(args),
  restore: () => commands.restore(args),
  migrate: () => commands.migrate(),
  url: () => commands.urls("web"),
  "api-url": () => commands.urls("api"),
  version: () => process.stdout.write(`${VERSION}\n`),
  "--version": () => process.stdout.write(`${VERSION}\n`),
  uninstall: () => commands.uninstall(args),
  login: () => remote.login(args),
  logout: () => remote.logout(),
  skills: () => remote.skills(args),
  roles: () => remote.roles(args),
  plugins: () => remote.plugins(args),
  agents: () => remote.agents(args),
  approvals: () => remote.approvals(args),
  plan: () => remote.plan(args),
  help: () => process.stdout.write(commands.HELP),
  "--help": () => process.stdout.write(commands.HELP),
  __supervise: () => commands.runSupervisor(),
  "__post-update": () => commands.postUpdate(args)
};

try {
  if (!table[command]) throw new CliError(`Unknown command '${command}'. Run 'free-ai help'.`, 2);
  await table[command]();
} catch (error) {
  process.stderr.write(`${error instanceof CliError ? error.message : `Unexpected error: ${error.message}`}\n`);
  process.exitCode = error.exitCode || 1;
}
