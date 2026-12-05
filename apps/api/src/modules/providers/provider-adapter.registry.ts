import type { ProviderAdapter } from "./provider.types";
import type { ProviderRecord } from "./provider.types";
import { OpenAICompatibleAdapter } from "./openai-compatible.adapter";
import { AnthropicAdapter, BedrockAdapter, CohereAdapter, GeminiAdapter } from "./native-adapters";

export class ProviderAdapterRegistry {
  private readonly adapters = new Map<string, ProviderAdapter>();
  private readonly factories = new Map<string, (provider: ProviderRecord) => ProviderAdapter>();

  constructor() {
    const compatibleFactory = (provider: ProviderRecord) => new OpenAICompatibleAdapter(
      provider.key,
      provider.baseUrl,
      undefined,
      {
        authenticationType: provider.authenticationType,
        customHeaders: provider.customHeaders,
        allowLocal: provider.providerType === "LOCAL_OPENAI_COMPATIBLE",
        ...(provider.discoveryQuery ? { modelDiscoveryQuery: provider.discoveryQuery } : {}),
        usageSnapshot: provider.usageSnapshotSupported === true,
      },
    );
    this.registerFactory("OPENAI_COMPATIBLE", compatibleFactory);
    this.registerFactory("LOCAL_OPENAI_COMPATIBLE", compatibleFactory);
    this.registerFactory("ANTHROPIC", (p) => new AnthropicAdapter(p.key, p.baseUrl));
    this.registerFactory("GOOGLE_GEMINI", (p) => new GeminiAdapter(p.key, p.baseUrl));
    this.registerFactory("COHERE", (p) => new CohereAdapter(p.key, p.baseUrl));
    this.registerFactory("AMAZON_BEDROCK", (p) => new BedrockAdapter(p.key, p.baseUrl));
  }

  register(adapter: ProviderAdapter) {
    if (this.adapters.has(adapter.providerKey)) {
      throw new Error("PROVIDER_ADAPTER_ALREADY_REGISTERED");
    }
    this.adapters.set(adapter.providerKey, adapter);
  }

  registerFactory(providerType: string, factory: (provider: ProviderRecord) => ProviderAdapter) {
    if (this.factories.has(providerType)) throw new Error("PROVIDER_FACTORY_ALREADY_REGISTERED");
    this.factories.set(providerType, factory);
  }

  get(provider: ProviderRecord) {
    const adapter = this.adapters.get(provider.key);
    if (adapter) return adapter;
    const factory = this.factories.get(provider.providerType);
    if (!factory) throw new Error("PROVIDER_ADAPTER_NOT_FOUND");
    return factory(provider);
  }

  list() {
    return [...this.adapters.keys()];
  }
}
