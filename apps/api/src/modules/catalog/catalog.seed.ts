import type { CatalogAccessModel, CatalogCategory, CatalogEntry } from "./catalog.types";

/**
 * Owner-supplied discovery inventory (2026-12-05). This is a DIRECTORY, not a statement that any
 * service is free, available, officially identified or integrated. `listedSite` is copied from the
 * owner list; null means the owner list gave no site or asked for verification.
 */
const SOURCE_OWNER = "owner-list-2026-12-05";
const SOURCE_FREELLMAPI = "freellmapi-readme-via-owner-list-2026-12-05";

type Row = readonly [name: string, site: string | null, flags?: "research"];

/** Alias → canonical slug so the same service in several lists is one entry with several categories. */
const ALIASES: Record<string, string> = {
  "litellm cloud": "litellm", "google ai": "google-ai", google: "google-ai",
  "hugging face inference providers": "hugging-face", "mistral ai": "mistral", "baidu ai": "baidu",
  "baidu ai cloud": "baidu", "tencent ai": "tencent", "tencent cloud": "tencent",
  "alibaba cloud model studio": "alibaba-cloud", "ovhcloud ai": "ovhcloud", "ovh ai endpoints": "ovhcloud",
  "nvidia": "nvidia-nim", "cloudflare": "cloudflare-workers-ai", "kong ai gateway": "kong",
  "envoy / agentgateway": "agentgateway", "databricks model serving": "databricks",
  "yandex ai studio": "yandex-cloud-ai-studio", "scaleway ai": "scaleway", "groq": "groq",
  "z.ai": "z-ai", "moonshot ai": "moonshot-ai", "aion labs": "aion-labs", "opencode zen": "opencode-zen",
};

/** Web preset key → catalog slug. Presets are endpoint configs only. */
const PRESET_BY_SLUG: Record<string, string> = {
  openrouter: "openrouter", groq: "groq", deepseek: "deepseek", cerebras: "cerebras", mistral: "mistral",
  "fireworks-ai": "fireworks", openai: "openai", "nvidia-nim": "nvidia-nim", xai: "xai-grok",
  "google-ai": "google-ai-studio", "cloudflare-workers-ai": "cloudflare-workers-ai", freellmapi: "freellmapi",
  litellm: "litellm-local", bifrost: "bifrost-local", ollama: "ollama-local", "lm-studio": "lm-studio-local",
  vllm: "vllm-local", sglang: "sglang-local", omniroute: "omniroute-local",
};

/** Owner-stated: gives model access itself, possibly before the user adds any key. FreeLLMAPI is NOT here: its public release pools keys the operator adds. */
const PLATFORM_ACCESS_OWNER_STATED = new Set(["opencode-zen"]);

const ACCESS_BY_CATEGORY: Record<CatalogCategory, CatalogAccessModel> = {
  CODING_CLIENT: "CLIENT_TOOL",
  API_AGGREGATOR: "PROVIDER_KEY",
  SELF_HOSTED_GATEWAY: "GATEWAY_SOFTWARE",
  DIRECT_PROVIDER: "PROVIDER_KEY",
  INFERENCE_PROVIDER: "PROVIDER_KEY",
  CLOUD_PLATFORM: "PROVIDER_KEY",
  LOCAL_SERVER: "LOCAL_RUNTIME",
  MEDIA_PROVIDER: "PROVIDER_KEY",
  API_MANAGEMENT_GATEWAY: "INFRA_GATEWAY",
  MCP_A2A_GATEWAY: "INFRA_GATEWAY",
};

function classifyAccess(id: string, categories: readonly CatalogCategory[], sources: readonly string[]): Pick<CatalogEntry, "accessModel" | "accessModelBasis"> {
  if (PLATFORM_ACCESS_OWNER_STATED.has(id)) return { accessModel: "PLATFORM_ACCESS", accessModelBasis: "OWNER_STATED" };
  // Names that only appear in the FreeLLMAPI README list were not classified by the owner: leave undetermined.
  if (sources.length === 1 && sources[0] === SOURCE_FREELLMAPI) return { accessModel: "UNKNOWN", accessModelBasis: "UNDETERMINED" };
  const first = categories[0]!;
  // Prefer the most specific non-aggregator role when an entry has several categories.
  const priority: CatalogCategory[] = ["LOCAL_SERVER", "SELF_HOSTED_GATEWAY", "CODING_CLIENT", "DIRECT_PROVIDER", "INFERENCE_PROVIDER", "CLOUD_PLATFORM", "MEDIA_PROVIDER", "API_AGGREGATOR", "API_MANAGEMENT_GATEWAY", "MCP_A2A_GATEWAY"];
  const chosen = priority.find((c) => categories.includes(c)) ?? first;
  return { accessModel: ACCESS_BY_CATEGORY[chosen], accessModelBasis: "CATEGORY_DEFAULT" };
}

export function slugify(name: string): string {
  const alias = ALIASES[name.trim().toLowerCase()];
  if (alias) return alias;
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const LISTS: ReadonlyArray<{ category: CatalogCategory; source: string; rows: readonly Row[] }> = [
  { category: "CODING_CLIENT", source: SOURCE_OWNER, rows: [
    ["Claude Code", null], ["Codex CLI", null], ["Cline", null], ["OpenCode", null], ["Qwen Code", null], ["Roo Code", null],
    ["Goose", null], ["DeepSeek Harness", null, "research"], ["Crush", null], ["Kilo", null], ["MiMo Code", null, "research"],
    ["OpenClaw", null], ["Reasonix", null, "research"], ["Pi", null], ["Hermes", null], ["ZCode", null, "research"], ["Cursor", null],
  ] },
  { category: "API_AGGREGATOR", source: SOURCE_OWNER, rows: [
    ["OpenRouter", "openrouter.ai"], ["Vercel AI Gateway", "vercel.com/ai-gateway"], ["Cloudflare AI Gateway", "developers.cloudflare.com/ai-gateway"],
    ["Eden AI", "edenai.co"], ["Requesty", "requesty.ai"], ["Portkey", "portkey.ai"], ["Unify", "unify.ai"], ["AI/ML API", "aimlapi.com"],
    ["CometAPI", "cometapi.com"], ["OpenCode Zen", "opencode.ai/zen"], ["Helicone", "helicone.ai"], ["LiteLLM Cloud", "litellm.ai"],
    ["Atlas Cloud", "atlascloud.ai"], ["WaveSpeedAI", "wavespeed.ai"], ["fal.ai", "fal.ai"], ["Replicate", "replicate.com"],
    ["Hugging Face Inference Providers", "huggingface.co"], ["Nexos.ai", "nexos.ai"], ["DevPass", "devpass.ai", "research"],
    ["OpenAI-compatible API", null],
  ] },
  { category: "SELF_HOSTED_GATEWAY", source: SOURCE_OWNER, rows: [
    ["OmniRoute", null], ["FreeLLMAPI", null], ["LiteLLM", null], ["New API", null], ["One API", null], ["Bifrost", null], ["GPT-Load", null],
    ["Portkey Gateway", null], ["CLIProxyAPI", null], ["9Router", null], ["Manifest", null], ["AxonHub", null], ["Otari", null], ["Plano", null],
    ["Semantic Router", null], ["APIPark", null], ["AI Proxy", null], ["TensorZero", null], ["LLM Gateway", null],
    ["GoModel", null], ["Respan Gateway", null], ["ThinkWatch", null], ["Shepherd Model Gateway", null], ["Traceloop Hub", null],
    ["LLM-API-Key-Proxy", null], ["YoloRouter", null], ["LLMIO", null], ["AISIX", null], ["NadirClaw", null], ["OpenGateLLM", null],
    ["TokenHub", null], ["OptiLLM", null], ["AI Suite", null], ["RelayPlane", null], ["Kaeso", null, "research"], ["OpenProxyAI", null],
    ["MCPJungle", null], ["agentgateway", null], ["CPA-Manager-Plus", null], ["metapi", null], ["Claude Code Router", null], ["opencodex", null],
  ] },
  { category: "DIRECT_PROVIDER", source: SOURCE_OWNER, rows: [
    ["OpenAI", "openai.com"], ["Anthropic", "anthropic.com"], ["Google AI", "ai.google.dev"], ["DeepSeek", "deepseek.com"],
    ["Mistral AI", "mistral.ai"], ["xAI", "x.ai"], ["Cohere", "cohere.com"], ["AI21 Labs", "ai21.com"], ["Z.ai", "z.ai"],
    ["Moonshot AI", "moonshot.ai"], ["MiniMax", "minimax.io"], ["Alibaba Cloud", "alibabacloud.com"], ["Baidu AI", "cloud.baidu.com"],
    ["Tencent AI", "cloud.tencent.com"], ["ByteDance", "volcengine.com"], ["Xiaomi", "xiaomi.com"], ["Reka AI", "reka.ai"],
    ["Upstage", "upstage.ai"], ["Naver AI", "clova.ai"], ["Sarvam AI", "sarvam.ai"], ["Writer", "writer.com"],
    ["Aleph Alpha", "aleph-alpha.com"], ["Liquid AI", "liquid.ai"], ["Inception Labs", "inceptionlabs.ai"],
  ] },
  { category: "INFERENCE_PROVIDER", source: SOURCE_OWNER, rows: [
    ["Groq", "groq.com"], ["Cerebras", "cerebras.ai"], ["SambaNova", "sambanova.ai"], ["Together AI", "together.ai"],
    ["Fireworks AI", "fireworks.ai"], ["DeepInfra", "deepinfra.com"], ["Novita AI", "novita.ai"], ["SiliconFlow", "siliconflow.com"],
    ["Nebius AI", "nebius.com"], ["Baseten", "baseten.co"], ["FriendliAI", "friendli.ai"], ["Hyperbolic", "hyperbolic.xyz"],
    ["Featherless AI", "featherless.ai"], ["Chutes", "chutes.ai"], ["NVIDIA NIM", "build.nvidia.com"], ["Hugging Face", "huggingface.co"],
    ["Cloudflare Workers AI", "developers.cloudflare.com/workers-ai"], ["Replicate", "replicate.com"], ["fal.ai", "fal.ai"],
    ["RunPod", "runpod.io"], ["Modal", "modal.com"], ["Lepton AI", "lepton.ai"], ["Parasail", "parasail.io"],
    ["OVHcloud AI", "ovhcloud.com"], ["Scaleway AI", "scaleway.com"],
  ] },
  { category: "CLOUD_PLATFORM", source: SOURCE_OWNER, rows: [
    ["Amazon Bedrock", "aws.amazon.com/bedrock"], ["Microsoft Azure AI Foundry", "ai.azure.com"], ["Google Vertex AI", "cloud.google.com/vertex-ai"],
    ["IBM watsonx", "ibm.com/watsonx"], ["Oracle OCI Generative AI", "oracle.com"], ["Databricks", "databricks.com"], ["Snowflake Cortex", "snowflake.com"],
    ["Alibaba Cloud Model Studio", "alibabacloud.com"], ["Tencent Cloud", "cloud.tencent.com"], ["Baidu AI Cloud", "cloud.baidu.com"],
    ["Huawei Cloud ModelArts", "huaweicloud.com"], ["Yandex Cloud AI Studio", "yandex.cloud"], ["DigitalOcean Gradient AI", "digitalocean.com"],
  ] },
  { category: "LOCAL_SERVER", source: SOURCE_OWNER, rows: [
    ["Ollama", null], ["LM Studio", null], ["LocalAI", null], ["vLLM", null], ["llama.cpp", null], ["Jan", null], ["KoboldCpp", null],
    ["Text Generation Inference", null], ["MLC LLM", null], ["SGLang", null], ["Petals", null],
  ] },
  { category: "MEDIA_PROVIDER", source: SOURCE_OWNER, rows: [
    ["fal.ai", "fal.ai"], ["Replicate", "replicate.com"], ["Runway", null], ["Kling AI", null], ["Luma AI", null], ["Pika", null],
    ["Stability AI", null], ["Black Forest Labs", null], ["Ideogram", null], ["Leonardo AI", null], ["Recraft", null], ["ElevenLabs", null],
    ["Cartesia", null], ["Deepgram", null], ["AssemblyAI", null], ["Speechmatics", null], ["PlayHT", null], ["Murf AI", null],
    ["Suno", null], ["Udio", null],
  ] },
  { category: "API_MANAGEMENT_GATEWAY", source: SOURCE_OWNER, rows: [
    ["Kong AI Gateway", "konghq.com"], ["Apache APISIX", "apisix.apache.org"], ["Tyk", "tyk.io"], ["Higress", "higress.io"],
    ["Envoy / agentgateway", "agentgateway.dev"], ["kgateway", "kgateway.dev"], ["APIPark", "apipark.com"],
  ] },
  { category: "MCP_A2A_GATEWAY", source: SOURCE_OWNER, rows: [["MCP Context Forge", null], ["agentgateway", "agentgateway.dev"], ["MCPJungle", null]] },
  // Services named in the FreeLLMAPI README. Categorized by what they are, not by being "free".
  { category: "API_AGGREGATOR", source: SOURCE_FREELLMAPI, rows: [
    ["GitHub Models", "github.com/marketplace/models"], ["Pollinations", "pollinations.ai"], ["LLM7", "llm7.io"], ["AI Horde", "aihorde.net"],
    ["NaraRouter", null, "research"], ["NavyAI", null, "research"], ["Agnes AI", null, "research"], ["Routeway", null, "research"],
    ["BazaarLink", null, "research"], ["AINative Studio", null, "research"], ["Kilo", "kilo.ai"], ["Aion Labs", "aionlabs.ai"],
  ] },
];

function build(): readonly CatalogEntry[] {
  const map = new Map<string, CatalogEntry>();
  for (const list of LISTS) {
    for (const [name, site, flag] of list.rows) {
      const id = slugify(name);
      const existing = map.get(id);
      if (existing) {
        if (!existing.categories.includes(list.category)) existing.categories.push(list.category);
        if (!existing.sources.includes(list.source)) existing.sources.push(list.source);
        if (!existing.listedSite && site) existing.listedSite = site;
        if (flag === "research") existing.needsIdentityResearch = true;
        continue;
      }
      const presetKey = PRESET_BY_SLUG[id] ?? null;
      map.set(id, {
        id, name, categories: [list.category], listedSite: site, accessModel: "UNKNOWN", accessModelBasis: "UNDETERMINED", identityStatus: "UNVERIFIED", freeTierStatus: "UNKNOWN",
        connectorState: presetKey ? "PRESET_AVAILABLE" : "DIRECTORY_ONLY", presetKey,
        needsIdentityResearch: flag === "research", sources: [list.source],
      });
    }
  }
  for (const entry of map.values()) Object.assign(entry, classifyAccess(entry.id, entry.categories, entry.sources));
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export const CATALOG_SEED: readonly CatalogEntry[] = Object.freeze(build());
