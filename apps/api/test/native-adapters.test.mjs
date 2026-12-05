import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url);
const root = "../dist/apps/api/src/modules/providers/";
const { AnthropicAdapter, GeminiAdapter, CohereAdapter, BedrockAdapter } = require(root + "native-adapters.js");
const { signAwsRequest, parseAwsCredentials } = require(root + "aws-sigv4.js");
const { parseSse, SafeHttpClient } = require(root + "safe-http.js");
const { OpenAICompatibleAdapter } = require(root + "openai-compatible.adapter.js");
const { ProviderAdapterRegistry } = require(root + "provider-adapter.registry.js");

const PUBLIC = async () => ["93.184.216.34"];
const SECRET = "test-secret-value-1234567890";

/** A recording fake fetch. `handler(url, init)` returns {status?, json?, sse?}. */
function fake(handler) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url: String(url), init });
    const r = await handler(String(url), init);
    if (r.sse) {
      const enc = new TextEncoder();
      const stream = new ReadableStream({ start(c) { for (const part of r.sse) c.enqueue(enc.encode(part)); c.close(); } });
      return new Response(stream, { status: r.status ?? 200, headers: { "content-type": "text/event-stream" } });
    }
    return new Response(JSON.stringify(r.json ?? {}), { status: r.status ?? 200, headers: { "content-type": "application/json" } });
  };
  return { fetcher, calls };
}
const opts = (f, extra = {}) => ({ fetcher: f.fetcher, resolveHost: PUBLIC, ...extra });
const chat = (extra = {}) => ({ model: "m1", operation: "CHAT", messages: [{ role: "system", content: "be brief" }, { role: "user", content: "hi" }], parameters: {}, requestId: "r1", ...extra });
async function collect(iter) { const out = []; for await (const e of iter) out.push(e); return out; }

// ---------------- Anthropic ----------------
test("anthropic: request shape, header auth, usage and finish reason", async () => {
  const f = fake(() => ({ json: { id: "msg_1", content: [{ type: "text", text: "hello" }], stop_reason: "end_turn", usage: { input_tokens: 5, output_tokens: 2 } } }));
  const a = new AnthropicAdapter("anthropic", "https://api.anthropic.com/v1", opts(f));
  const r = await a.execute(chat({ parameters: { max_tokens: 50, temperature: 0.2 } }), SECRET);
  assert.equal(r.output, "hello"); assert.equal(r.finishReason, "end_turn"); assert.deepEqual(r.usage, { inputTokens: 5, outputTokens: 2, totalTokens: 7 });
  const c = f.calls[0];
  assert.equal(c.url, "https://api.anthropic.com/v1/messages");
  assert.equal(c.init.headers["x-api-key"], SECRET); assert.equal(c.init.headers["anthropic-version"], "2023-06-01");
  const body = JSON.parse(c.init.body);
  assert.equal(body.system, "be brief"); assert.equal(body.max_tokens, 50); assert.deepEqual(body.messages, [{ role: "user", content: "hi" }]);
  assert.ok(!c.init.body.includes(SECRET), "credential must be in a header only");
});
test("anthropic: defaults max_tokens, rejects unsupported parameters and operations", async () => {
  const f = fake(() => ({ json: { content: [] } }));
  const a = new AnthropicAdapter("anthropic", "https://api.anthropic.com/v1", opts(f));
  await a.execute(chat(), SECRET); assert.equal(JSON.parse(f.calls[0].init.body).max_tokens, 1024);
  await assert.rejects(a.execute(chat({ parameters: { logit_bias: {} } }), SECRET), /PROVIDER_PARAMETER_UNSUPPORTED/);
  await assert.rejects(a.execute(chat({ operation: "EMBEDDINGS" }), SECRET), /PROVIDER_OPERATION_UNSUPPORTED/);
  await assert.rejects(a.execute(chat({ messages: [{ role: "user", content: [{ type: "image_url" }] }] }), SECRET), /PROVIDER_CONTENT_UNSUPPORTED/);
  assert.equal(a.supports("EMBEDDINGS"), false); assert.equal(a.supports("CHAT_STREAM"), true);
});
test("anthropic: streaming events become normalized deltas with usage", async () => {
  const ev = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const f = fake(() => ({ sse: [ev("message_start", { type: "message_start", message: { id: "msg_s", usage: { input_tokens: 9 } } }), ev("content_block_delta", { type: "content_block_delta", delta: { type: "text_delta", text: "Hel" } }).slice(0, 40), ev("content_block_delta", { type: "content_block_delta", delta: { type: "text_delta", text: "Hel" } }).slice(40), ev("content_block_delta", { type: "content_block_delta", delta: { type: "text_delta", text: "lo" } }), ev("message_delta", { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 4 } }), ev("message_stop", { type: "message_stop" })] }));
  const a = new AnthropicAdapter("anthropic", "https://api.anthropic.com/v1", opts(f));
  const events = await collect(a.executeStream(chat(), SECRET));
  assert.equal(events.filter((e) => e.type === "delta").map((e) => e.text).join(""), "Hello");
  const done = events.at(-1);
  assert.deepEqual(done, { type: "done", finishReason: "end_turn", providerRequestId: "msg_s", usage: { inputTokens: 9, outputTokens: 4, totalTokens: 13 } });
  assert.equal(JSON.parse(f.calls[0].init.body).stream, true);
});
test("anthropic: model discovery", async () => {
  const f = fake(() => ({ json: { data: [{ id: "claude-a" }, { id: "claude-b" }] } }));
  assert.deepEqual(await new AnthropicAdapter("anthropic", "https://api.anthropic.com/v1", opts(f)).discoverModels(SECRET), ["claude-a", "claude-b"]);
});

// ---------------- Gemini ----------------
test("gemini: contents/systemInstruction mapping, header key (never in URL), usage", async () => {
  const f = fake(() => ({ json: { responseId: "g1", candidates: [{ content: { parts: [{ text: "yo" }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 1, totalTokenCount: 4 } } }));
  const a = new GeminiAdapter("gemini", "https://generativelanguage.googleapis.com/v1beta", opts(f));
  const r = await a.execute(chat({ model: "gemini-x", messages: [{ role: "system", content: "s" }, { role: "user", content: "u" }, { role: "assistant", content: "a" }, { role: "user", content: "u2" }], parameters: { max_tokens: 9, top_p: 0.5 } }), SECRET);
  assert.equal(r.output, "yo"); assert.deepEqual(r.usage, { inputTokens: 3, outputTokens: 1, totalTokens: 4 }); assert.equal(r.finishReason, "STOP");
  const c = f.calls[0]; assert.equal(c.url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent");
  assert.ok(!c.url.includes(SECRET)); assert.equal(c.init.headers["x-goog-api-key"], SECRET);
  const b = JSON.parse(c.init.body);
  assert.deepEqual(b.contents.map((x) => x.role), ["user", "model", "user"]); assert.equal(b.systemInstruction.parts[0].text, "s");
  assert.deepEqual(b.generationConfig, { topP: 0.5, maxOutputTokens: 9 });
});
test("gemini: model id is validated, streaming works, discovery keeps only generateContent models", async () => {
  const f = fake((url) => url.includes("streamGenerateContent")
    ? { sse: [`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "a" }] } }] })}\n\n`, `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "b" }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 2 } })}\n\n`] }
    : { json: { models: [{ name: "models/g-a", supportedGenerationMethods: ["generateContent"] }, { name: "models/emb", supportedGenerationMethods: ["embedContent"] }] } });
  const a = new GeminiAdapter("gemini", "https://generativelanguage.googleapis.com/v1beta", opts(f));
  await assert.rejects(a.execute(chat({ model: "../evil" }), SECRET), /PROVIDER_MODEL_INVALID/);
  const events = await collect(a.executeStream(chat({ model: "g-a" }), SECRET));
  assert.equal(events.filter((e) => e.type === "delta").map((e) => e.text).join(""), "ab");
  assert.deepEqual(events.at(-1).usage, { inputTokens: 1, outputTokens: 2, totalTokens: 3 });
  assert.deepEqual(await a.discoverModels(SECRET), ["g-a"]);
});

// ---------------- Cohere ----------------
test("cohere: v2 chat mapping, bearer auth, token usage, streaming", async () => {
  const ev = (d) => `event: ${d.type}\ndata: ${JSON.stringify(d)}\n\n`;
  const f = fake((url, init) => JSON.parse(init.body).stream
    ? { sse: [ev({ type: "message-start", id: "c9" }), ev({ type: "content-delta", delta: { message: { content: { text: "x" } } } }), ev({ type: "content-delta", delta: { message: { content: { text: "y" } } } }), ev({ type: "message-end", delta: { finish_reason: "COMPLETE", usage: { tokens: { input_tokens: 2, output_tokens: 3 } } } })] }
    : { json: { id: "c1", finish_reason: "COMPLETE", message: { content: [{ type: "text", text: "ok" }] }, usage: { tokens: { input_tokens: 4, output_tokens: 1 } } } });
  const a = new CohereAdapter("cohere", "https://api.cohere.com", opts(f));
  const r = await a.execute(chat({ parameters: { top_p: 0.9 } }), SECRET);
  assert.equal(r.output, "ok"); assert.deepEqual(r.usage, { inputTokens: 4, outputTokens: 1, totalTokens: 5 });
  assert.equal(f.calls[0].url, "https://api.cohere.com/v2/chat"); assert.equal(f.calls[0].init.headers.authorization, `Bearer ${SECRET}`);
  assert.equal(JSON.parse(f.calls[0].init.body).p, 0.9);
  const events = await collect(a.executeStream(chat(), SECRET));
  assert.equal(events.filter((e) => e.type === "delta").map((e) => e.text).join(""), "xy");
  assert.deepEqual(events.at(-1), { type: "done", finishReason: "COMPLETE", providerRequestId: "c9", usage: { inputTokens: 2, outputTokens: 3, totalTokens: 5 } });
});

// ---------------- Bedrock + SigV4 ----------------
const AWS = JSON.stringify({ accessKeyId: "AKIDEXAMPLEEXAMPLE1", secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY", region: "us-east-1" });
test("sigv4 matches the AWS documented signing algorithm (known-answer test)", () => {
  // AWS General Reference "Signature Version 4 test suite", get-vanilla, using the suite's example credentials/date.
  const h = signAwsRequest({ method: "GET", url: new URL("https://example.amazonaws.com/"), service: "service", credentials: { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY", region: "us-east-1" }, body: "", now: new Date("2015-08-30T12:36:00Z") });
  assert.equal(h.authorization, "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31");
});
test("bedrock: converse request is signed, carries no secret, maps usage", async () => {
  const f = fake(() => ({ json: { output: { message: { content: [{ text: "bonjour" }] } }, stopReason: "end_turn", usage: { inputTokens: 6, outputTokens: 2, totalTokens: 8 } } }));
  const a = new BedrockAdapter("bedrock", "https://bedrock-runtime.us-east-1.amazonaws.com", opts(f, { now: () => new Date("2026-01-02T03:04:05Z") }));
  const r = await a.execute(chat({ model: "anthropic.claude-3-haiku-20240307-v1:0", parameters: { max_tokens: 20 } }), AWS);
  assert.equal(r.output, "bonjour"); assert.deepEqual(r.usage, { inputTokens: 6, outputTokens: 2, totalTokens: 8 });
  const c = f.calls[0];
  assert.equal(c.url, "https://bedrock-runtime.us-east-1.amazonaws.com/model/anthropic.claude-3-haiku-20240307-v1%3A0/converse");
  assert.match(c.init.headers.authorization, /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLEEXAMPLE1\/20260102\/us-east-1\/bedrock\/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=[0-9a-f]{64}$/);
  assert.ok(!c.init.body.includes("wJalrXUtn") && !JSON.stringify(c.init.headers).includes("wJalrXUtn"), "secret key never leaves the signer");
  assert.equal(JSON.parse(c.init.body).inferenceConfig.maxTokens, 20);
  assert.equal(a.supports("CHAT_STREAM"), false);
  await assert.rejects(a.execute(chat(), "not-json"), /PROVIDER_CREDENTIAL_INVALID/);
  assert.throws(() => parseAwsCredentials(JSON.stringify({ accessKeyId: "x", secretAccessKey: "y", region: "r" })), /PROVIDER_CREDENTIAL_INVALID/);
});

// ---------------- shared safety ----------------
test("native adapters refuse private destinations, plain http and credentialed URLs", async () => {
  const f = fake(() => ({ json: {} }));
  const a = new AnthropicAdapter("anthropic", "https://api.anthropic.com/v1", { fetcher: f.fetcher, resolveHost: async () => ["10.0.0.5"] });
  await assert.rejects(a.execute(chat(), SECRET), /PROVIDER_DESTINATION_NOT_ALLOWED/);
  assert.equal(f.calls.length, 0);
  assert.throws(() => new CohereAdapter("cohere", "http://api.cohere.com", {}), /PROVIDER_URL_MUST_USE_HTTPS/);
  assert.throws(() => new GeminiAdapter("gemini", "https://u:p@generativelanguage.googleapis.com/v1beta", {}), /PROVIDER_URL_INVALID/);
});
test("upstream errors map to stable codes without leaking the credential", async () => {
  for (const [status, code] of [[401, "PROVIDER_AUTHENTICATION_FAILED"], [429, "PROVIDER_RATE_LIMITED"], [503, "PROVIDER_UPSTREAM_UNAVAILABLE"], [400, "PROVIDER_REQUEST_REJECTED"]]) {
    const f = fake(() => ({ status, json: { error: `bad key ${SECRET}` } }));
    const a = new AnthropicAdapter("anthropic", "https://api.anthropic.com/v1", opts(f));
    await assert.rejects(a.execute(chat(), SECRET), (e) => e.message === code && !String(e.stack).includes(SECRET));
    await assert.rejects(collect(a.executeStream(chat(), SECRET)), (e) => e.message === code);
  }
});
test("registry builds native adapters from their provider types", () => {
  const reg = new ProviderAdapterRegistry();
  for (const [type, cls, base] of [["ANTHROPIC", AnthropicAdapter, "https://api.anthropic.com/v1"], ["GOOGLE_GEMINI", GeminiAdapter, "https://generativelanguage.googleapis.com/v1beta"], ["COHERE", CohereAdapter, "https://api.cohere.com"], ["AMAZON_BEDROCK", BedrockAdapter, "https://bedrock-runtime.us-east-1.amazonaws.com"]]) {
    assert.ok(reg.get({ key: "k1", providerType: type, baseUrl: base }) instanceof cls, type);
  }
});

// ---------------- SSE parser + OpenAI-compatible streaming ----------------
test("SSE parser handles split chunks, CRLF, comments and multi-line data", async () => {
  async function* chunks() { yield ": ping\r\n\r\nda"; yield "ta: one\r\n\r\nevent: x\ndata: a\ndata: b\n"; yield "\ndata: tail"; }
  assert.deepEqual(await collect(parseSse(chunks())), [{ data: "one" }, { event: "x", data: "a\nb" }, { data: "tail" }]);
});
test("openai-compatible streaming yields deltas, stops at [DONE] and reports usage", async () => {
  const chunk = (o) => `data: ${JSON.stringify(o)}\n\n`;
  const f = fake((url, init) => ({ sse: [chunk({ id: "o1", choices: [{ delta: { content: "A" } }] }), chunk({ choices: [{ delta: { content: "B" }, finish_reason: "stop" }] }), chunk({ choices: [], usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 } }), "data: [DONE]\n\n"] }));
  const a = new OpenAICompatibleAdapter("openrouter", "https://openrouter.ai/api/v1", f.fetcher, {}, PUBLIC);
  assert.equal(a.supports("CHAT_STREAM"), true);
  const events = await collect(a.executeStream(chat(), SECRET));
  assert.equal(events.filter((e) => e.type === "delta").map((e) => e.text).join(""), "AB");
  assert.deepEqual(events.at(-1), { type: "done", finishReason: "stop", providerRequestId: "o1", usage: { inputTokens: 3, outputTokens: 2, totalTokens: 5 } });
  const body = JSON.parse(f.calls[0].init.body); assert.equal(body.stream, true); assert.equal(f.calls[0].init.headers.authorization, `Bearer ${SECRET}`);
});

// ---------------- Image generation (OpenAI-compatible /images/generations) ----------------
test("image: strict parameters, header auth, normalized output, no unknown fields forwarded", async () => {
  const f = fake(() => ({ json: { data: [{ url: "https://img.example/a.png", revised_prompt: "ignored" }, { b64_json: "QUJD" }, { nothing: 1 }] } }));
  const a = new OpenAICompatibleAdapter("gw", "https://gw.example.com/v1", f.fetcher, {}, PUBLIC);
  assert.equal(a.supports("IMAGE"), true);
  const r = await a.execute({ model: "img1", operation: "IMAGE", input: "a red cube", parameters: { n: 2, size: "512x512", response_format: "url" }, requestId: "r" }, SECRET);
  assert.deepEqual(r.output, [{ url: "https://img.example/a.png" }, { b64_json: "QUJD" }]);
  assert.equal(f.calls[0].url, "https://gw.example.com/v1/images/generations");
  assert.deepEqual(JSON.parse(f.calls[0].init.body), { model: "img1", prompt: "a red cube", n: 2, size: "512x512", response_format: "url" });
  assert.ok(!f.calls[0].url.includes(SECRET) && !f.calls[0].init.body.includes(SECRET));
});
test("image: rejects bad prompts and parameters before any request, and empty results", async () => {
  const f = fake(() => ({ json: { data: [] } }));
  const a = new OpenAICompatibleAdapter("gw", "https://gw.example.com/v1", f.fetcher, {}, PUBLIC);
  const run = (input, parameters = {}) => a.execute({ model: "m", operation: "IMAGE", input, parameters, requestId: "r" }, SECRET);
  for (const input of [undefined, "", "   ", 5, "x".repeat(4001)]) await assert.rejects(run(input), /PROVIDER_INPUT_REQUIRED/);
  for (const p of [{ n: 0 }, { n: 5 }, { n: 1.5 }, { size: "big" }, { size: "1x1" }, { response_format: "file" }, { quality: "a b" }, { user: "u" }, { callback_url: "http://x" }]) await assert.rejects(run("ok", p), /PROVIDER_PARAMETER_UNSUPPORTED/);
  assert.equal(f.calls.length, 0);
  await assert.rejects(run("ok"), /PROVIDER_RESPONSE_INVALID/);
});
