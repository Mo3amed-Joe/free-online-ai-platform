import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (p) => readFileSync(new URL(p, `file://${root}`), "utf8");

test("every asset referenced by the web shell exists", () => {
  const html = read("apps/web/index.html") + read("apps/web/manifest.webmanifest") + read("apps/web/src/main.js");
  const refs = [...new Set([...html.matchAll(/\/assets\/(free-ai-platform-[a-z-]+\.svg)/g)].map((m) => m[1]))];
  for (const name of refs) assert.ok(existsSync(`${root}apps/web/assets/${name}`), `missing ${name}`);
  assert.ok(existsSync(`${root}apps/web/src/brand.css`));
  assert.match(html, /\/src\/brand\.css/);
});

test("brand and diagram SVGs are well formed and carry a title", () => {
  for (const dir of ["assets/brand", "docs/diagrams", "docs/images", "apps/web/assets"]) {
    for (const file of readdirSync(`${root}${dir}`).filter((f) => f.endsWith(".svg"))) {
      const svg = read(`${dir}/${file}`);
      assert.match(svg, /^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${dir}/${file}`);
      assert.ok(svg.trimEnd().endsWith("</svg>"), `${dir}/${file} not closed`);
      assert.match(svg, /<title/, `${dir}/${file} lacks a <title>`);
    }
  }
});

test("web assets stay identical to the brand sources", () => {
  const pairs = [["mark.svg", "free-ai-platform-symbol.svg"], ["favicon.svg", "free-ai-platform-favicon.svg"], ["app-icon.svg", "free-ai-platform-app-icon.svg"], ["logo-horizontal-dark.svg", "free-ai-platform-logo-dark.svg"], ["logo-horizontal-light.svg", "free-ai-platform-logo-light.svg"]];
  for (const [src, copy] of pairs) assert.equal(read(`apps/web/assets/${copy}`), read(`assets/brand/${src}`), copy);
});

test("documentation links and images resolve", () => {
  const files = execFileSync("git", ["ls-files", "-c", "-o", "--exclude-standard", "*.md"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  const out = execFileSync("node", ["scripts/check-public-doc-links.mjs", ...files], { cwd: root, encoding: "utf8" });
  assert.match(out, /All local documentation links and image references resolve/);
});

test("documentation does not present unbuilt capabilities as implemented", () => {
  const status = read("docs/overview/status.md");
  for (const area of ["MCP registry console screen, per-call approvals and authenticated MCP servers", "Audio, transcription and video providers", "Coding-agent task execution"]) {
    const line = status.split("\n").find((l) => l.includes(area));
    assert.ok(line && /Planned/.test(line), `${area} must be marked Planned`);
  }
  assert.doesNotMatch(read("README.md"), /sk-[A-Za-z0-9]{16,}/, "README must not contain key-shaped strings");
});

test("the machine-readable feature registry agrees with the status table and never claims real verification", () => {
  const registry = JSON.parse(read("docs/overview/features.json"));
  const rows = read("docs/overview/status.md").split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| Area") && !l.startsWith("| ---")).map((l) => l.split("|").map((c) => c.trim()).slice(1, -1));
  assert.equal(registry.features.length, rows.length, "every table row has a registry entry and vice versa");
  const map = { Implemented: "IMPLEMENTED", Partial: "PARTIAL", Planned: "PLANNED", "Not published": "PLANNED" };
  rows.forEach(([area, status, notes], index) => {
    const f = registry.features[index];
    assert.equal(f.area, area); assert.equal(f.status, map[status], `${area}: status differs`); assert.equal(f.notes, notes ?? "");
    assert.equal(f.realVerified, false, `${area}: nothing may be marked verified against a real service`);
    assert.ok(!["VERIFIED"].includes(f.status));
  });
  assert.equal(new Set(registry.features.map((f) => f.id)).size, registry.features.length, "ids are unique");
});

test("every file the desktop package lists exists and is tracked by git (the icon was once git-ignored)", () => {
  const pkg = JSON.parse(read("apps/desktop/package.json"));
  const tracked = new Set(execFileSync("git", ["ls-files", "apps/desktop"], { cwd: root, encoding: "utf8" }).split("\n"));
  for (const file of pkg.build.files.filter((f) => !f.startsWith("!") && !f.includes("*"))) assert.ok(tracked.has(`apps/desktop/${file}`), `${file} must be tracked`);
});
