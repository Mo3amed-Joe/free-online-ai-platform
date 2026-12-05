// Visual identity for ecosystem connections. These are first-party UI monograms,
// not copied vendor trademarks or proof that a provider integration is verified.
export const providerIdentityRegistry = Object.freeze({
  OPENAI_COMPATIBLE: Object.freeze({ id: "OPENAI_COMPATIBLE", name: "OpenAI-compatible API", integrationType: "Compatible endpoint", verification: "Connector type", monogram: "API", color: "#42d6ff" }),
  LOCAL_OPENAI_COMPATIBLE: Object.freeze({ id: "LOCAL_OPENAI_COMPATIBLE", name: "Local OpenAI-compatible server", integrationType: "Self-hosted connector", verification: "Connector type", monogram: "LOC", color: "#4fd6a0" }),
  MODEL: Object.freeze({ id: "MODEL", name: "AI model", integrationType: "Model", verification: "Model identity", monogram: "ML", color: "#b58cff" }),
  DIRECT_PROVIDER: Object.freeze({ id: "DIRECT_PROVIDER", name: "Direct model provider", integrationType: "Direct provider", verification: "Category", monogram: "DP", color: "#42d6ff" }),
  HOSTED_GATEWAY: Object.freeze({ id: "HOSTED_GATEWAY", name: "Hosted gateway", integrationType: "Hosted gateway", verification: "Category", monogram: "HG", color: "#b58cff" }),
  GATEWAY_SOFTWARE: Object.freeze({ id: "GATEWAY_SOFTWARE", name: "Self-hosted gateway", integrationType: "Gateway", verification: "Category", monogram: "GW", color: "#8b7cff" }),
  LOCAL_RUNTIME: Object.freeze({ id: "LOCAL_RUNTIME", name: "Local model runtime", integrationType: "Local runtime", verification: "Category", monogram: "LR", color: "#4fd6a0" }),
  CODING_AGENT: Object.freeze({ id: "CODING_AGENT", name: "Coding client or agent", integrationType: "Coding agent", verification: "Category", monogram: "AG", color: "#f59e0b" }),
  MCP_SERVER: Object.freeze({ id: "MCP_SERVER", name: "MCP server", integrationType: "MCP connector", verification: "Category", monogram: "MCP", color: "#60a5fa" }),
  API_INFRASTRUCTURE: Object.freeze({ id: "API_INFRASTRUCTURE", name: "API infrastructure", integrationType: "API infrastructure", verification: "Category", monogram: "API", color: "#f97316" }),
  MEDIA_PROVIDER: Object.freeze({ id: "MEDIA_PROVIDER", name: "Media provider", integrationType: "Media provider", verification: "Category", monogram: "MED", color: "#e879f9" }),
});

export const providerBrandRegistry = Object.freeze({
  freellmapi: { name: "FreeLLMAPI", monogram: "FL", color: "#42d6ff", category: "Gateway" },
  litellm: { name: "LiteLLM", monogram: "LT", color: "#8b7cff", category: "Gateway" },
  "litellm-local": { name: "LiteLLM", monogram: "LT", color: "#8b7cff", category: "Gateway" },
  omniroute: { name: "OmniRoute", monogram: "OR", color: "#f59e0b", category: "Gateway" },
  "omniroute-local": { name: "OmniRoute", monogram: "OR", color: "#f59e0b", category: "Gateway" },
  bifrost: { name: "Bifrost", monogram: "BF", color: "#60a5fa", category: "Gateway" },
  "bifrost-local": { name: "Bifrost", monogram: "BF", color: "#60a5fa", category: "Gateway" },
  ollama: { name: "Ollama", monogram: "OL", color: "#a3e635", category: "Local runtime" },
  "ollama-local": { name: "Ollama", monogram: "OL", color: "#a3e635", category: "Local runtime" },
  "lm-studio": { name: "LM Studio", monogram: "LM", color: "#c4b5fd", category: "Local runtime" },
  "lm-studio-local": { name: "LM Studio", monogram: "LM", color: "#c4b5fd", category: "Local runtime" },
  vllm: { name: "vLLM", monogram: "vL", color: "#38bdf8", category: "Local runtime" },
  "vllm-local": { name: "vLLM", monogram: "vL", color: "#38bdf8", category: "Local runtime" },
  sglang: { name: "SGLang", monogram: "SG", color: "#fb923c", category: "Local runtime" },
  "sglang-local": { name: "SGLang", monogram: "SG", color: "#fb923c", category: "Local runtime" },
  "llama-cpp": { name: "llama.cpp", monogram: "LC", color: "#94a3b8", category: "Local runtime" },
  localai: { name: "LocalAI", monogram: "LA", color: "#2dd4bf", category: "Local runtime" },
  jan: { name: "Jan", monogram: "JN", color: "#e879f9", category: "Local runtime" },
  koboldcpp: { name: "KoboldCpp", monogram: "KC", color: "#a3e635", category: "Local runtime" },
  "text-generation-inference": { name: "Text Generation Inference", monogram: "TGI", color: "#fb923c", category: "Local runtime" },
  openai: { name: "OpenAI", monogram: "OA", color: "#10a37f", category: "Direct provider" },
  anthropic: { name: "Anthropic", monogram: "AN", color: "#d97757", category: "Direct provider" },
  gemini: { name: "Google Gemini", monogram: "GE", color: "#4285f4", category: "Direct provider" },
  "google-ai-studio": { name: "Google AI Studio", monogram: "GA", color: "#4285f4", category: "Direct provider" },
  groq: { name: "Groq", monogram: "GQ", color: "#f97316", category: "Inference provider" },
  deepseek: { name: "DeepSeek", monogram: "DS", color: "#2563eb", category: "Direct provider" },
  cerebras: { name: "Cerebras", monogram: "CB", color: "#f97316", category: "Inference provider" },
  mistral: { name: "Mistral", monogram: "MI", color: "#f97316", category: "Direct provider" },
  fireworks: { name: "Fireworks AI", monogram: "FW", color: "#ef4444", category: "Inference provider" },
  "nvidia-nim": { name: "NVIDIA NIM", monogram: "NV", color: "#76b900", category: "Inference provider" },
  "xai-grok": { name: "xAI", monogram: "xA", color: "#d1d5db", category: "Direct provider" },
  xai: { name: "xAI", monogram: "xA", color: "#d1d5db", category: "Direct provider" },
  "fireworks-ai": { name: "Fireworks AI", monogram: "FW", color: "#ef4444", category: "Inference provider" },
  cohere: { name: "Cohere", monogram: "CO", color: "#39594d", category: "Direct provider" },
  bedrock: { name: "Amazon Bedrock", monogram: "AB", color: "#f59e0b", category: "Cloud AI platform" },
  "cloudflare-workers-ai": { name: "Cloudflare Workers AI", monogram: "CF", color: "#f38020", category: "Inference provider" },
  "access-platform": { name: "AI access platform", monogram: "AP", color: "#b58cff", category: "Access platform" },
  "access-platforms": { name: "AI access platform", monogram: "AP", color: "#b58cff", category: "Access platform" },
  "inference-provider": { name: "Inference provider", monogram: "IP", color: "#f97316", category: "Inference provider" },
  "cloud-ai-platform": { name: "Cloud AI platform", monogram: "CA", color: "#60a5fa", category: "Cloud AI platform" },
  "api-management": { name: "API management", monogram: "API", color: "#f97316", category: "API infrastructure" },
  "coding-client": { name: "Coding client", monogram: "CC", color: "#f59e0b", category: "Coding client" },
  "client-tool": { name: "Client tool", monogram: "CT", color: "#f59e0b", category: "Client tool" },
  "media-provider": { name: "Media provider", monogram: "MED", color: "#e879f9", category: "Media provider" },
  "direct-provider": { name: "Direct model provider", monogram: "DP", color: "#42d6ff", category: "Direct provider" },
  "gateway-software": { name: "Self-hosted gateway", monogram: "GW", color: "#8b7cff", category: "Gateway" },
  "local-runtime": { name: "Local model runtime", monogram: "LR", color: "#4fd6a0", category: "Local runtime" },
  "hosted-gateway": { name: "Hosted gateway", monogram: "HG", color: "#b58cff", category: "Hosted gateway" },
  "mcp-server": { name: "MCP server", monogram: "MCP", color: "#60a5fa", category: "MCP connector" },
  openrouter: { name: "OpenRouter", monogram: "OR", color: "#a78bfa", category: "Hosted gateway" },
});

export function providerIdentity(type) {
  const key = String(type ?? "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const connectorType = String(type ?? "").toUpperCase();
  return providerBrandRegistry[key] ?? providerIdentityRegistry[connectorType] ?? Object.freeze({
    id: "UNKNOWN", name: "Unverified provider", integrationType: "Unknown connection",
    verification: "Unverified", monogram: "AI", color: "#8b97ad", category: "Unclassified",
  });
}

export function providerMark(type, label) {
  const identity = providerIdentity(type);
  const accessibleName = escapeAttribute(label || identity.name);
  const color = escapeAttribute(identity.color || "#8b97ad");
  const initials = escapeAttribute(identity.monogram || "AI");
  const category = escapeAttribute(identity.category || identity.integrationType || "AI system");
  return `<span class="provider-identity-mark" role="img" aria-label="${accessibleName}" title="${escapeAttribute(identity.name)} · ${category}" style="--provider-mark-color:${color}"><span aria-hidden="true">${initials}</span></span>`;
}

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}
