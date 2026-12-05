import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const dir = new URL("../prisma/migrations/", import.meta.url);
const names = readdirSync(dir).filter((n) => /^\d{4}_/.test(n)).sort();
const sql = names.map((n) => readFileSync(new URL(`${n}/migration.sql`, dir), "utf8")).join("\n");

test("migration identifiers are unique and strictly sequential", () => {
  names.forEach((n, i) => assert.equal(Number(n.slice(0, 4)), i + 1, `gap or duplicate near ${n}`));
});

test("every table that carries a tenant column has forced row-level security in some migration", () => {
  const tables = [...sql.matchAll(/CREATE TABLE "([a-z_]+)" \(([\s\S]*?)\n\);/g)].filter((m) => /"tenant_id"|"tenantId"/.test(m[2])).map((m) => m[1]);
  assert.ok(tables.length > 40, "expected the tenant-scoped tables to be discovered");
  // Some migrations apply RLS in a DO loop over a table-name list, so a table is covered when a migration that forces RLS names it.
  const forcing = names.map((n) => readFileSync(new URL(`${n}/migration.sql`, dir), "utf8")).filter((text) => /FORCE ROW LEVEL SECURITY/.test(text));
  const missing = tables.filter((t) => !forcing.some((text) => new RegExp(`(?:ALTER TABLE "?${t}"? FORCE ROW LEVEL SECURITY|['"]${t}['"])`).test(text)));
  assert.deepEqual(missing, [], `tenant-scoped tables without FORCE RLS: ${missing.join(", ")}`);
});

test("the pre-tenant lookup policies are SELECT-only and require a non-empty hash", () => {
  const m = readFileSync(new URL("0020_runtime_tables_rls/migration.sql", dir), "utf8");
  for (const name of ["device_pairings_hash_lookup", "runtime_devices_hash_lookup"]) {
    const policy = m.split("CREATE POLICY ").find((p) => p.startsWith(name));
    assert.ok(policy, name); assert.match(policy, /FOR SELECT/); assert.match(policy, /<> ''/);
  }
});
