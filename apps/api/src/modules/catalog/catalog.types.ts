export const CATALOG_CATEGORIES = [
  "CODING_CLIENT",
  "API_AGGREGATOR",
  "SELF_HOSTED_GATEWAY",
  "DIRECT_PROVIDER",
  "INFERENCE_PROVIDER",
  "CLOUD_PLATFORM",
  "LOCAL_SERVER",
  "MEDIA_PROVIDER",
  "API_MANAGEMENT_GATEWAY",
  "MCP_A2A_GATEWAY",
] as const;
export type CatalogCategory = (typeof CATALOG_CATEGORIES)[number];

/** How far an entry has actually been verified. Nothing in the seed is above DIRECTORY_ONLY except presets. */
export const CONNECTOR_STATES = ["DIRECTORY_ONLY", "PRESET_AVAILABLE"] as const;
export type CatalogConnectorState = (typeof CONNECTOR_STATES)[number];

/**
 * How a user actually gets model access.
 * - PROVIDER_KEY: the company issues an API key to you (direct, inference, cloud, key-issuing aggregators).
 * - PLATFORM_ACCESS: a platform that exposes models itself, possibly without you adding any key (e.g. OpenCode Zen, FreeLLMAPI).
 * - GATEWAY_SOFTWARE: software you run; you bring the upstream keys.
 * - LOCAL_RUNTIME: models run on your own machine.
 * - CLIENT_TOOL: a coding client/app, not a model source.
 * - INFRA_GATEWAY: general API-management/MCP gateway infrastructure, not a model source.
 * - UNKNOWN: not yet determined; treated conservatively.
 */
export const ACCESS_MODELS = [
  "PROVIDER_KEY",
  "PLATFORM_ACCESS",
  "GATEWAY_SOFTWARE",
  "LOCAL_RUNTIME",
  "CLIENT_TOOL",
  "INFRA_GATEWAY",
  "UNKNOWN",
] as const;
export type CatalogAccessModel = (typeof ACCESS_MODELS)[number];

export interface CatalogEntry {
  /** Stable slug. */
  id: string;
  name: string;
  categories: CatalogCategory[];
  /** Host/path exactly as supplied by the owner list; null when the owner list says it must be researched. */
  listedSite: string | null;
  accessModel: CatalogAccessModel;
  /** OWNER_STATED = taken from an owner statement; CATEGORY_DEFAULT = inferred from category; both are unverified. */
  accessModelBasis: "OWNER_STATED" | "CATEGORY_DEFAULT" | "UNDETERMINED";
  /** UNVERIFIED until an official-source check is recorded with evidence. */
  identityStatus: "UNVERIFIED";
  /** UNKNOWN means blocked from free-first routing. Never inferred from the directory. */
  freeTierStatus: "UNKNOWN";
  connectorState: CatalogConnectorState;
  /** Key of the matching web provider preset, when one exists. */
  presetKey: string | null;
  /** True when the owner list itself flagged the identity/product as needing verification. */
  needsIdentityResearch: boolean;
  sources: string[];
}

export interface CatalogQuery {
  q?: string | undefined;
  category?: CatalogCategory | undefined;
  accessModel?: CatalogAccessModel | undefined;
  connectorState?: CatalogConnectorState | undefined;
  systemType?: string | undefined;
  integrationStatus?: string | undefined;
  keyRequirement?: string | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}
