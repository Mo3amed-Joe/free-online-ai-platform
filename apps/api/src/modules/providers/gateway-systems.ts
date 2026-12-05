/**
 * Identity of an external AI system behind a provider connection.
 *
 * A connection's `key` is a free-form label chosen by the user and proves nothing about what
 * runs behind the URL. The flavor is therefore DECLARED in `metadata.gatewayFlavor` and is only
 * a policy classification (is this an aggregator? can it claim self-hosted offers?). It never
 * implies protocol features: optional capabilities such as a usage endpoint are probed at runtime.
 *
 * Legacy rows created from the built-in presets (before flavors existed) are recognised by their
 * preset key so existing installations keep their guards.
 */
export type SystemKind = "GATEWAY_SOFTWARE" | "LOCAL_RUNTIME" | "REMOTE_PROVIDER" | "UNCLASSIFIED";

export interface FlavorDefinition {
  id: string;
  label: string;
  systemKind: Extract<SystemKind, "GATEWAY_SOFTWARE" | "LOCAL_RUNTIME">;
  /** Forwards requests to other providers, so upstream offers keep their own billing class. */
  aggregator: boolean;
  /** May the models it serves be classified SELF_HOSTED (computed on the user's own hardware)? */
  selfHostedOffers: boolean;
}

const FLAVOR_LIST: readonly FlavorDefinition[] = [
  { id: "freellmapi", label: "FreeLLMAPI", systemKind: "GATEWAY_SOFTWARE", aggregator: true, selfHostedOffers: false },
  { id: "litellm", label: "LiteLLM", systemKind: "GATEWAY_SOFTWARE", aggregator: true, selfHostedOffers: false },
  { id: "omniroute", label: "OmniRoute", systemKind: "GATEWAY_SOFTWARE", aggregator: true, selfHostedOffers: false },
  { id: "bifrost", label: "Bifrost", systemKind: "GATEWAY_SOFTWARE", aggregator: true, selfHostedOffers: false },
  { id: "ollama", label: "Ollama", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "lm-studio", label: "LM Studio", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "vllm", label: "vLLM", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "sglang", label: "SGLang", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "llama-cpp", label: "llama.cpp", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "localai", label: "LocalAI", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "jan", label: "Jan", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "koboldcpp", label: "KoboldCpp", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
  { id: "text-generation-inference", label: "Text Generation Inference", systemKind: "LOCAL_RUNTIME", aggregator: false, selfHostedOffers: true },
];

export const SYSTEM_FLAVORS: ReadonlyMap<string, FlavorDefinition> = new Map(FLAVOR_LIST.map((flavor) => [flavor.id, flavor]));
export const SYSTEM_FLAVOR_IDS = FLAVOR_LIST.map((flavor) => flavor.id) as [string, ...string[]];

const LEGACY_PRESET_KEY_FLAVORS: Readonly<Record<string, string>> = {
  freellmapi: "freellmapi",
  "litellm-local": "litellm",
  "omniroute-local": "omniroute",
  "bifrost-local": "bifrost",
  "ollama-local": "ollama",
  "lm-studio-local": "lm-studio",
  "vllm-local": "vllm",
  "sglang-local": "sglang",
};

export interface ResolvedSystem {
  flavor: string | null;
  label: string | null;
  systemKind: SystemKind;
  aggregator: boolean;
  /** Fail closed: only a declared local runtime may serve SELF_HOSTED offers. */
  selfHostedOffersAllowed: boolean;
  basis: "DECLARED" | "LEGACY_PRESET_KEY" | "NONE";
  /** Explicit, validated discovery query supplied by an administrator. Never inferred from the flavor or the key. */
  discoveryQuery: Record<string, string> | undefined;
}

export function resolveSystem(input: { key: string; providerType: string; metadata: unknown }): ResolvedSystem {
  const metadata = isRecord(input.metadata) ? input.metadata : {};
  const declared = typeof metadata.gatewayFlavor === "string" ? SYSTEM_FLAVORS.get(metadata.gatewayFlavor) : undefined;
  const legacyId = declared ? undefined : LEGACY_PRESET_KEY_FLAVORS[input.key];
  const definition = declared ?? (legacyId ? SYSTEM_FLAVORS.get(legacyId) : undefined);
  const basis = declared ? "DECLARED" : definition ? "LEGACY_PRESET_KEY" : "NONE";

  const explicitQuery = safeQuery(metadata.discoveryQuery);

  const systemKind: SystemKind = definition
    ? definition.systemKind
    : input.providerType === "LOCAL_OPENAI_COMPATIBLE" ? "UNCLASSIFIED" : "REMOTE_PROVIDER";
  return {
    flavor: definition?.id ?? null,
    label: definition?.label ?? null,
    systemKind,
    aggregator: definition?.aggregator ?? false,
    selfHostedOffersAllowed: definition?.selfHostedOffers === true && input.providerType === "LOCAL_OPENAI_COMPATIBLE",
    basis,
    discoveryQuery: explicitQuery,
  };
}

export function safeQuery(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined;
  const entries = Object.entries(value);
  if (entries.length === 0 || entries.length > 5) return undefined;
  const result: Record<string, string> = {};
  for (const [name, item] of entries) {
    if (!/^[a-z][a-z0-9_]{0,39}$/i.test(name) || typeof item !== "string" || !/^[A-Za-z0-9._-]{1,60}$/.test(item)) return undefined;
    result[name] = item;
  }
  return result;
}

/** Fields attached to ProviderRecord so policy code never re-derives identity from a key. */
export function systemRecordFields(input: { key: string; providerType: string; metadata: unknown }) {
  const system = resolveSystem(input);
  return {
    gatewayFlavor: system.flavor,
    aggregatorGateway: system.aggregator,
    selfHostedOffersAllowed: system.selfHostedOffersAllowed,
    discoveryQuery: system.discoveryQuery,
    usageSnapshotSupported: system.flavor === "freellmapi",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
