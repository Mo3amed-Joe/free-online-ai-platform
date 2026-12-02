import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { authorize } = require("../../../apps/api/dist/apps/api/src/modules/authorization/policy.js");

test("cross-tenant access is denied by the compiled authorization policy", () => {
  const result = authorize({
    userId: "user-a",
    tenantId: "tenant-a",
    permissions: [{
      id: "p1",
      resource: "project",
      action: "read",
      effect: "ALLOW"
    }]
  }, "project", "read", "tenant-b");

  assert.equal(result.allowed, false);
  assert.equal(result.reason, "TENANT_SCOPE_MISMATCH");
});

test("explicit deny overrides an allow grant", () => {
  const result = authorize({
    userId: "user-a",
    tenantId: "tenant-a",
    permissions: [
      { id: "p1", resource: "project", action: "read", effect: "ALLOW" },
      { id: "p2", resource: "project", action: "read", effect: "DENY" }
    ]
  }, "project", "read", "tenant-a");

  assert.equal(result.allowed, false);
  assert.equal(result.reason, "EXPLICIT_DENY");
});
