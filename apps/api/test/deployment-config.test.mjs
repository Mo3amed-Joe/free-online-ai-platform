import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
const compose = read("compose.yaml");
const service = (name) => compose.split(/\n(?=  [a-z]+:\n)/).find((b) => b.trimStart().startsWith(`${name}:`)) ?? "";

test("compose: every service restarts, has a health check, bounded memory, init and log rotation", () => {
  for (const name of ["db", "api", "web"]) {
    const block = service(name);
    for (const needle of ["restart: unless-stopped", "healthcheck:", "mem_limit:", "init: true", "stop_grace_period:", "max-size"]) assert.ok(block.includes(needle), `${name}: ${needle}`);
  }
});

test("compose: the database is never published; api and web bind loopback only; unprivileged services drop capabilities", () => {
  assert.ok(!/db:[\s\S]*?\n    ports:/.test(service("db")), "no db ports");
  for (const name of ["api", "web"]) {
    const block = service(name);
    assert.match(block, /127\.0\.0\.1:\$\{FREE_AI_/); assert.ok(block.includes("cap_drop: [ALL]") && block.includes("no-new-privileges"));
  }
});

test("compose: secrets must be supplied (no defaults), and the api receives SIGTERM directly (exec) for graceful shutdown", () => {
  for (const v of ["POSTGRES_ADMIN_PASSWORD", "APP_DB_PASSWORD", "SECRETS_MASTER_KEY"]) assert.match(compose, new RegExp(`\\$\\{${v}:\\?`));
  assert.match(service("api"), /exec pnpm api:start/);
  const main = read("apps/api/src/main.ts");
  assert.match(main, /process\.on\("SIGTERM", shutdown\)/); assert.match(main, /closeIdleConnections/); assert.match(main, /process\.exit\(1\), 25_000/);
});

test("the runtime image runs as a non-root user", () => {
  assert.match(read("Dockerfile"), /^USER node$/m);
});
