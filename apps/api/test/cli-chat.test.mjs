import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../../../packages/cli/bin/free-ai.js", import.meta.url));
function run(args, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cli, ...args], { env: { PATH: process.env.PATH, ...env } });
    let out = "", err = ""; child.stdout.on("data", (d) => out += d); child.stderr.on("data", (d) => err += d);
    child.on("close", (code) => resolve({ code, out, err }));
  });
}
async function withServer(handler, fn) {
  const seen = []; const server = http.createServer((req, res) => { let b = ""; req.on("data", (d) => b += d); req.on("end", () => { seen.push({ url: req.url, headers: req.headers, body: b }); handler(req, res); }); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try { await fn(`http://127.0.0.1:${server.address().port}`, seen); } finally { server.close(); }
}
const TOKEN = "fapt_secret-token-value";

test("chat posts to the project messages route with the token in a header only, and prints the text", async () => {
  await withServer((req, res) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ content: [{ type: "text", text: "hello there" }] })); }, async (url, seen) => {
    const r = await run(["chat", "say", "hi", "--model", "gw/m"], { FREE_AI_API_URL: url, FREE_AI_PROJECT_ID: "proj-1", FREE_AI_PROJECT_TOKEN: TOKEN });
    assert.equal(r.code, 0, r.err); assert.equal(r.out, "hello there\n");
    assert.equal(seen[0].url, "/p/proj-1/v1/messages"); assert.equal(seen[0].headers["x-api-key"], TOKEN);
    assert.ok(!seen[0].url.includes(TOKEN) && !seen[0].body.includes(TOKEN));
    assert.deepEqual(JSON.parse(seen[0].body).messages, [{ role: "user", content: "say hi" }]); assert.equal(JSON.parse(seen[0].body).model, "gw/m");
  });
});

test("failures are reported without echoing the token and set a non-zero exit code", async () => {
  await withServer((req, res) => { res.statusCode = 403; res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ error: { message: `blocked ${TOKEN}`.slice(0, 20) } })); }, async (url) => {
    const r = await run(["chat", "x"], { FREE_AI_API_URL: url, FREE_AI_PROJECT_ID: "p", FREE_AI_PROJECT_TOKEN: TOKEN });
    assert.equal(r.code, 1); assert.match(r.err, /HTTP 403/); assert.ok(!(r.out + r.err).includes(TOKEN));
  });
});

test("chat refuses missing credentials, an empty prompt, odd project ids and cleartext non-loopback URLs", async () => {
  const base = { FREE_AI_API_URL: "http://127.0.0.1:9", FREE_AI_PROJECT_ID: "p", FREE_AI_PROJECT_TOKEN: TOKEN };
  assert.equal((await run(["chat"], base)).code, 1);
  assert.match((await run(["chat", "x"], { ...base, FREE_AI_PROJECT_TOKEN: "" })).err, /FREE_AI_PROJECT_TOKEN/);
  assert.match((await run(["chat", "x"], { ...base, FREE_AI_PROJECT_ID: "../x" })).err, /FREE_AI_PROJECT_ID/);
  const plain = await run(["chat", "x"], { ...base, FREE_AI_API_URL: "http://example.com" });
  assert.match(plain.err, /https, or http on a loopback/); assert.ok(!plain.err.includes(TOKEN));
});
