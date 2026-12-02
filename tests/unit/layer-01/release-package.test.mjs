import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync, execFileSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";

test("source release package is reproducible, legally complete, and excludes secrets/internal material", async () => {
  const root = resolve(".");
  const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  const builder = join(root, "scripts/build-release-package.sh");
  const outputRoot = await mkdtemp(join(tmpdir(), "free-ai-release-package-test-"));
  try {
    const firstDir = join(outputRoot, "first");
    const secondDir = join(outputRoot, "second");
    for (const outputDir of [firstDir, secondDir]) {
      const build = spawnSync(builder, [outputDir], { cwd: root, encoding: "utf8" });
      assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);
    }
    const archiveName = `free-ai-platform-${packageJson.version}.tar.gz`;
    const first = await readFile(join(firstDir, archiveName));
    const second = await readFile(join(secondDir, archiveName));
    assert.equal(createHash("sha256").update(first).digest("hex"), createHash("sha256").update(second).digest("hex"));
    const entries = execFileSync("tar", ["-tzf", join(firstDir, archiveName)], { encoding: "utf8" }).split("\n");
    for (const required of ["LICENSE", "NOTICE", "SECURITY.md", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md", "README.md", ".env.example", "scripts/install-local.sh", "pnpm-lock.yaml", "apps/api/src/main.ts", "Dockerfile", "compose.yaml", ".env.docker.example", "scripts/docker-setup.sh", "docker/postgres/init/01-app-role.sh", "docs/getting-started/docker-compose.md"]) {
      assert.ok(entries.includes(required), `release archive is missing ${required}`);
    }
    assert.ok(!entries.some((entry) => entry.includes("node_modules/") || entry === ".env" || entry.endsWith("/.env") || entry.includes("skill-registry/") || entry.includes("docs/reports/") || entry.includes("docs/superpowers/") || entry.includes("docs/internal-platform-integration/") || entry.includes("docs/free-ai-audit/") || entry.endsWith("/dist/")));
  } finally {
    await rm(outputRoot, { recursive: true, force: true });
  }
});
