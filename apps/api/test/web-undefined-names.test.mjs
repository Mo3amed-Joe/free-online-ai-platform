import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");

// `node --check` cannot see a deleted or un-imported function; it only fails when a user clicks. This asks the
// TypeScript checker for "Cannot find name" (2304) / "Cannot find name, did you mean" (2552) in the web sources.
test("web sources reference no undefined identifiers", () => {
  const dir = fileURLToPath(new URL("../../web/src/", import.meta.url));
  const files = readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => dir + f);
  const program = ts.createProgram(files, { allowJs: true, checkJs: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, moduleResolution: ts.ModuleResolutionKind.Bundler, lib: ["lib.es2023.d.ts", "lib.dom.d.ts"], skipLibCheck: true, strict: false, types: [] });
  const problems = ts.getPreEmitDiagnostics(program)
    .filter((d) => d.file && files.includes(d.file.fileName) && [2304, 2552].includes(d.code))
    .map((d) => `${d.file.fileName.split("/").pop()}:${d.file.getLineAndCharacterOfPosition(d.start).line + 1} ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`);
  assert.deepEqual(problems, []);
});
