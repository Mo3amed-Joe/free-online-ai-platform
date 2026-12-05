// Opt-in acceptance run: row-level security as the NON-superuser runtime role. NOT part of `pnpm test`.
//
//   ACCEPTANCE_ADMIN_URL=postgresql://postgres@127.0.0.1:5432/x_acceptance   (superuser: seeds data only)
//   ACCEPTANCE_APP_URL=postgresql://runtime_role:pw@127.0.0.1:5432/x_acceptance
//     pnpm acceptance:rls
//
// The database must be loopback, named *_acceptance, already migrated (`prisma migrate deploy`) and contain no tenants.
// Everything seeded is removed afterwards.
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const apiRoot = fileURLToPath(new URL("..", import.meta.url));
const adminUrl = process.env.ACCEPTANCE_ADMIN_URL ?? "", appUrl = process.env.ACCEPTANCE_APP_URL ?? "";
function refuse(m) { console.error(`REFUSED: ${m}`); process.exit(2); }
if (!adminUrl || !appUrl) { console.log("SKIPPED: set ACCEPTANCE_ADMIN_URL and ACCEPTANCE_APP_URL."); process.exit(0); }
for (const u of [adminUrl, appUrl]) {
  let p; try { p = new URL(u); } catch { refuse("invalid URL"); }
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(p.hostname)) refuse("host must be loopback");
  if (!/^[a-z0-9_]*_acceptance$/.test(p.pathname.slice(1))) refuse("database name must end in _acceptance");
}
const { PrismaClient } = createRequire(`${apiRoot}package.json`)("@prisma/client");
const admin = new PrismaClient({ datasourceUrl: adminUrl }), app = new PrismaClient({ datasourceUrl: appUrl });
const results = []; let failed = 0;
const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`); if (!ok) failed++; };
const scoped = (tenantId, projectId, fn) => app.$transaction(async (tx) => {
  await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId ?? ""}, true), set_config('app.project_id', ${projectId ?? ""}, true)`;
  return fn(tx);
});
const denied = async (fn) => { try { await fn(); return false; } catch { return true; } };

const A = { t: randomUUID(), u: randomUUID(), p: randomUUID(), c: randomUUID(), s: randomUUID() };
const B = { t: randomUUID(), u: randomUUID(), p: randomUUID(), c: randomUUID(), s: randomUUID() };
let seeded = false;
try {
  if ((await admin.$queryRaw`SELECT count(*)::int AS n FROM tenants`)[0].n !== 0) refuse("database already contains tenants");

  const me = (await app.$queryRaw`SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`)[0];
  check("runtime role is not a superuser and does not bypass RLS", me.rolsuper === false && me.rolbypassrls === false);

  const tables = await admin.$queryRaw`
    SELECT c.relname, c.relrowsecurity AS rls, c.relforcerowsecurity AS forced
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r'
       AND EXISTS (SELECT 1 FROM information_schema.columns k WHERE k.table_schema = 'public' AND k.table_name = c.relname AND k.column_name IN ('tenant_id','tenantId'))`;
  const weak = tables.filter((t) => !t.rls || !t.forced).map((t) => t.relname);
  check(`every tenant-scoped table (${tables.length}) has enabled and forced RLS`, weak.length === 0, weak.join(","));

  for (const [k, X] of [["A", A], ["B", B]]) {
    await admin.$executeRaw`INSERT INTO tenants (id, name, slug, updated_at) VALUES (${X.t}::uuid, ${"T" + k}, ${"acc-" + k.toLowerCase() + "-" + X.t.slice(0, 8)}, now())`;
    await admin.$executeRaw`INSERT INTO users (id, tenant_id, username, normalized_username, password_hash, updated_at) VALUES (${X.u}::uuid, ${X.t}::uuid, ${"u" + k}, ${"u" + k.toLowerCase()}, 'x', now())`;
    await admin.$executeRaw`INSERT INTO projects (id, tenant_id, name, slug, updated_at) VALUES (${X.p}::uuid, ${X.t}::uuid, ${"P" + k}, ${"p" + k.toLowerCase()}, now())`;
    await admin.$executeRaw`INSERT INTO mcp_servers (id, tenant_id, project_id, name, endpoint, created_by) VALUES (${X.s}::uuid, ${X.t}::uuid, ${X.p}::uuid, ${"s" + k}, 'https://x.example.com/', ${X.u}::uuid)`;
    await admin.$executeRaw`INSERT INTO conversations (id, tenant_id, project_id, user_id, title) VALUES (${X.c}::uuid, ${X.t}::uuid, ${X.p}::uuid, ${X.u}::uuid, ${"c" + k})`;
  }
  seeded = true;

  const probes = [["projects", "id", "p"], ["users", "id", "u"], ["mcp_servers", "id", "s"], ["conversations", "id", "c"]];
  for (const [table, col, key] of probes) {
    const rows = await scoped(A.t, A.p, (tx) => tx.$queryRawUnsafe(`SELECT ${col}::text AS id FROM ${table}`));
    check(`${table}: tenant A sees only its own rows`, rows.length === 1 && rows[0].id === A[key], JSON.stringify(rows));
    const none = await scoped(null, null, (tx) => tx.$queryRawUnsafe(`SELECT 1 FROM ${table}`));
    check(`${table}: no tenant context sees nothing`, none.length === 0);
    const other = await scoped(randomUUID(), A.p, (tx) => tx.$queryRawUnsafe(`SELECT 1 FROM ${table}`));
    check(`${table}: an unrelated tenant sees nothing`, other.length === 0);
  }
  const cross = await scoped(A.t, A.p, (tx) => tx.$queryRawUnsafe(`SELECT 1 FROM mcp_servers WHERE id = '${B.s}'::uuid`));
  check("tenant A cannot read tenant B's MCP server by id", cross.length === 0);
  const crossConv = await scoped(A.t, B.p, (tx) => tx.$queryRawUnsafe(`SELECT 1 FROM conversations WHERE id = '${B.c}'::uuid`));
  check("tenant A with project B's id still cannot read B's conversation", crossConv.length === 0);
  const sameTenantOtherProject = await scoped(A.t, randomUUID(), (tx) => tx.$queryRawUnsafe(`SELECT 1 FROM conversations`));
  check("conversations are also isolated by project within a tenant", sameTenantOtherProject.length === 0);

  check("inserting a row for another tenant is rejected (WITH CHECK)", await denied(() => scoped(A.t, A.p, (tx) => tx.$executeRawUnsafe(`INSERT INTO mcp_servers (id, tenant_id, project_id, name, endpoint, created_by) VALUES ('${randomUUID()}'::uuid, '${B.t}'::uuid, '${B.p}'::uuid, 'evil', 'https://e.example.com/', '${B.u}'::uuid)`))));
  const upd = await scoped(A.t, A.p, (tx) => tx.$executeRawUnsafe(`UPDATE mcp_servers SET name = 'pwned' WHERE id = '${B.s}'::uuid`));
  const del = await scoped(A.t, A.p, (tx) => tx.$executeRawUnsafe(`DELETE FROM mcp_servers WHERE id = '${B.s}'::uuid`));
  const still = (await admin.$queryRaw`SELECT name FROM mcp_servers WHERE id = ${B.s}::uuid`)[0];
  check("tenant A cannot update or delete tenant B's rows", upd === 0 && del === 0 && still?.name === "sB");

  const auditId = randomUUID();
  await scoped(A.t, A.p, (tx) => tx.$executeRawUnsafe(`INSERT INTO audit_logs (id, tenant_id, action, resource_type, correlation_id) VALUES ('${auditId}'::uuid, '${A.t}'::uuid, 'ACC_TEST', 'acceptance', 'acc')`));
  check("audit_logs: tenant B cannot see tenant A's entry", (await scoped(B.t, B.p, (tx) => tx.$queryRawUnsafe(`SELECT 1 FROM audit_logs WHERE id = '${auditId}'::uuid`))).length === 0);
  check("audit_logs: UPDATE is rejected even for the owning tenant", await denied(() => scoped(A.t, A.p, (tx) => tx.$executeRawUnsafe(`UPDATE audit_logs SET action = 'X' WHERE id = '${auditId}'::uuid`))));
  check("audit_logs: DELETE is rejected even for the owning tenant", await denied(() => scoped(A.t, A.p, (tx) => tx.$executeRawUnsafe(`DELETE FROM audit_logs WHERE id = '${auditId}'::uuid`))));

  // Pre-tenant lookups (pairing code / device token hash) used by runtime enrolment and device authentication.
  const HASH = "a".repeat(64), OTHER = "b".repeat(64);
  await admin.$executeRaw`INSERT INTO device_pairings (id, tenant_id, owner_id, code_hash, expires_at) VALUES (${randomUUID()}::uuid, ${A.t}::uuid, ${A.u}::uuid, ${HASH}, now() + interval '10 minutes')`;
  const byHash = (tenant, hash) => app.$transaction(async (tx) => { await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenant}, true), set_config('app.lookup_hash', ${hash}, true)`; return tx.$queryRawUnsafe(`SELECT 1 FROM device_pairings`); });
  check("runtime tables: the matching hash admits exactly that pairing row with no tenant context", (await byHash("", HASH)).length === 1);
  check("runtime tables: a different hash, or none, admits nothing", (await byHash("", OTHER)).length === 0 && (await byHash("", "")).length === 0);
  check("runtime tables: tenant B cannot see tenant A's pairing", (await byHash(B.t, "")).length === 0);
  check("runtime tables: the hash policy never allows writes", await denied(() => app.$transaction(async (tx) => { await tx.$queryRaw`SELECT set_config('app.tenant_id', '', true), set_config('app.lookup_hash', ${HASH}, true)`; await tx.$executeRawUnsafe(`UPDATE device_pairings SET consumed_at = now()`).then((n) => { if (n === 0) throw new Error("no rows"); }); })));

  // Rollback: a failing transaction leaves nothing behind.
  await denied(() => scoped(A.t, A.p, async (tx) => { await tx.$executeRawUnsafe(`INSERT INTO mcp_servers (id, tenant_id, project_id, name, endpoint, created_by) VALUES ('${randomUUID()}'::uuid, '${A.t}'::uuid, '${A.p}'::uuid, 'rollback-me', 'https://r.example.com/', '${A.u}'::uuid)`); throw new Error("abort"); }));
  check("a failed transaction rolls back completely", (await admin.$queryRaw`SELECT count(*)::int AS n FROM mcp_servers WHERE name = 'rollback-me'`)[0].n === 0);
} finally {
  // The immutability trigger would also block cascade cleanup of the acceptance rows; lift it only on this throw-away database.
  if (seeded) { await admin.$executeRaw`ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_immutable`; await admin.$executeRaw`DELETE FROM audit_logs WHERE resource_type = 'acceptance'`; await admin.$executeRaw`ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_immutable`; }
  if (seeded) for (const X of [A, B]) {
    await admin.$executeRaw`DELETE FROM device_pairings WHERE tenant_id = ${X.t}::uuid`;
    await admin.$executeRaw`DELETE FROM conversations WHERE tenant_id = ${X.t}::uuid`;
    await admin.$executeRaw`DELETE FROM mcp_servers WHERE tenant_id = ${X.t}::uuid`;
    await admin.$executeRaw`DELETE FROM tenants WHERE id = ${X.t}::uuid`;
  }
  await admin.$disconnect(); await app.$disconnect();
}
console.log(results.join("\n")); console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exit(failed ? 1 : 0);
