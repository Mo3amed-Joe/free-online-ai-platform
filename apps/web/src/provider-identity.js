// Visual identity for ecosystem connections. These are first-party UI monograms,
// not copied vendor trademarks or proof that a provider integration is verified.
export const providerIdentityRegistry = Object.freeze({
  OPENAI_COMPATIBLE: Object.freeze({ id: "OPENAI_COMPATIBLE", name: "OpenAI-compatible API", integrationType: "Compatible endpoint", verification: "Connector type", monogram: "API", color: "#42d6ff" }),
  LOCAL_OPENAI_COMPATIBLE: Object.freeze({ id: "LOCAL_OPENAI_COMPATIBLE", name: "Local OpenAI-compatible server", integrationType: "Self-hosted connector", verification: "Connector type", monogram: "LOC", color: "#4fd6a0" }),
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
  "cloudflare-workers-ai": { name: "Cloudflare Workers AI", monogram: "CF", color: "#f38020", category: "Inference provider" },
  openrouter: { name: "OpenRouter", monogram: "OR", color: "#a78bfa", category: "Hosted gateway" },
});

export function providerIdentity(type) {
  const key = String(type ?? "").toLowerCase();
  return providerBrandRegistry[key] ?? providerIdentityRegistry[type] ?? Object.freeze({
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
