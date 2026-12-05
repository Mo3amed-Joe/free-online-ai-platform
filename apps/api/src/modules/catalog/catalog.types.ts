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

export interface CatalogEntry {
  /** Stable slug. */
  id: string;
  name: string;
  categories: CatalogCategory[];
  /** Host/path exactly as supplied by the owner list; null when the owner list says it must be researched. */
  listedSite: string | null;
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
  connectorState?: CatalogConnectorState | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}
