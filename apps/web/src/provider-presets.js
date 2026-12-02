// Curated connection presets for the generic OpenAI-compatible adapter.
// Presets identify endpoint configuration only; they do not imply free pricing,
// feature parity, availability, or a native provider-specific integration.
export const providerPresets = Object.freeze([
  Object.freeze({
    key: "openrouter",
    name: "OpenRouter",
    providerType: "OPENAI_COMPATIBLE",
    baseUrl: "https://openrouter.ai/api/v1",
    documentationUrl: "https://openrouter.ai/docs",
    requiresApiKey: true,
    pricingMode: "UNKNOWN",
    freeTierStatus: "UNKNOWN",
  }),
  Object.freeze({
    key: "groq",
    name: "Groq",
    providerType: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.groq.com/openai/v1",
    documentationUrl: "https://console.groq.com/docs/openai",
    requiresApiKey: true,
    pricingMode: "UNKNOWN",
    freeTierStatus: "UNKNOWN",
  }),
  Object.freeze({
    key: "deepseek",
    name: "DeepSeek",
    providerType: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.deepseek.com",
    documentationUrl: "https://api-docs.deepseek.com/quick_start/agent_integrations/",
    requiresApiKey: true,
    pricingMode: "UNKNOWN",
    freeTierStatus: "UNKNOWN",
  }),
  Object.freeze({
    key: "cerebras",
    name: "Cerebras",
    providerType: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.cerebras.ai/v1",
    documentationUrl: "https://inference-docs.cerebras.ai/",
    requiresApiKey: true,
    pricingMode: "UNKNOWN",
    freeTierStatus: "UNKNOWN",
  }),
  Object.freeze({
    key: "mistral",
    name: "Mistral",
    providerType: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.mistral.ai/openai/v1",
    documentationUrl: "https://docs.mistral.ai/inference/conversations/chat-completion",
    requiresApiKey: true,
    pricingMode: "UNKNOWN",
    freeTierStatus: "UNKNOWN",
  }),
  Object.freeze({
    key: "fireworks",
    name: "Fireworks AI",
    providerType: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.fireworks.ai/inference/v1",
    documentationUrl: "https://docs.fireworks.ai/",
    requiresApiKey: true,
    pricingMode: "UNKNOWN",
    freeTierStatus: "UNKNOWN",
  }),
  Object.freeze({
    key: "openai",
    name: "OpenAI",
    providerType: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.openai.com/v1",
    documentationUrl: "https://platform.openai.com/docs/api-reference",
    requiresApiKey: true,
    pricingMode: "UNKNOWN",
    freeTierStatus: "UNKNOWN",
  }),
]);

export function getProviderPreset(key) {
  return providerPresets.find((preset) => preset.key === key) ?? null;
}
