// Assembles the self-contained npm payload: bundled API, web console and Prisma schema/migrations.
import { spawnSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const cli = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(cli, "..", "..");
const shared = spawnSync("pnpm", ["--filter", "@free-ai/shared", "build"], { cwd: repo, stdio: "inherit", shell: process.platform === "win32" });
if (shared.status !== 0) throw new Error("Building @free-ai/shared failed");

await rm(join(cli, "app"), { recursive: true, force: true });
await rm(join(cli, "prisma"), { recursive: true, force: true });
await mkdir(join(cli, "app", "web"), { recursive: true });

await build({
  entryPoints: [join(repo, "apps/api/src/main.ts")],
  outfile: join(cli, "app/api.cjs"),
  bundle: true, platform: "node", target: "node22", format: "cjs",
  external: ["@prisma/client"], logLevel: "info"
});

for (const entry of ["index.html", "src", "assets", "manifest.webmanifest", "server.mjs"]) {
  await cp(join(repo, "apps/web", entry), join(cli, "app/web", entry), { recursive: true });
}
await mkdir(join(cli, "prisma"), { recursive: true });
await cp(join(repo, "apps/api/prisma/schema.prisma"), join(cli, "prisma/schema.prisma"));
await cp(join(repo, "apps/api/prisma/migrations"), join(cli, "prisma/migrations"), { recursive: true });
process.stdout.write("CLI application payload built in packages/cli/app and packages/cli/prisma\n");
