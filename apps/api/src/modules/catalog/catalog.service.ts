import { CATALOG_SEED } from "./catalog.seed";
import { integrationRecordOf, INTEGRATION_STATUSES, KEY_REQUIREMENTS, SYSTEM_TYPES, type IntegrationRecord } from "./integration-record";
import { ACCESS_MODELS, CATALOG_CATEGORIES, CONNECTOR_STATES, type CatalogEntry, type CatalogQuery } from "./catalog.types";

export type CatalogItem = CatalogEntry & { integration: IntegrationRecord };

export interface CatalogPage {
  total: number;
  items: readonly CatalogItem[];
  facets: { categories: Record<string, number>; connectorStates: Record<string, number>; accessModels: Record<string, number>; systemTypes: Record<string, number>; integrationStatuses: Record<string, number>; keyRequirements: Record<string, number> };
  notice: string;
}

const NOTICE =
  "Directory only: entries are an owner-supplied inventory. identityStatus UNVERIFIED and freeTierStatus UNKNOWN mean no official verification or free-tier evidence exists yet; such offers are blocked from free-first routing.";

export class CatalogService {
  private readonly items: readonly CatalogItem[];
  constructor(entries: readonly CatalogEntry[] = CATALOG_SEED) {
    this.items = entries.map((entry) => ({ ...entry, integration: integrationRecordOf(entry) }));
  }

  list(query: CatalogQuery = {}): CatalogPage {
    const q = query.q?.trim().toLowerCase();
    const filtered = this.items.filter((entry) => {
      if (query.systemType && entry.integration.systemType !== query.systemType) return false;
      if (query.integrationStatus && entry.integration.status !== query.integrationStatus) return false;
      if (query.keyRequirement && entry.integration.keyRequirement !== query.keyRequirement) return false;
      if (query.category && !entry.categories.includes(query.category)) return false;
      if (query.accessModel && entry.accessModel !== query.accessModel) return false;
      if (query.connectorState && entry.connectorState !== query.connectorState) return false;
      if (q && !(entry.name.toLowerCase().includes(q) || entry.id.includes(q) || (entry.listedSite ?? "").toLowerCase().includes(q))) return false;
      return true;
    });
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
    const offset = Math.max(query.offset ?? 0, 0);
    const categories: Record<string, number> = Object.fromEntries(CATALOG_CATEGORIES.map((c) => [c, 0]));
    const connectorStates: Record<string, number> = Object.fromEntries(CONNECTOR_STATES.map((s) => [s, 0]));
    const accessModels: Record<string, number> = Object.fromEntries(ACCESS_MODELS.map((m) => [m, 0]));
    const systemTypes: Record<string, number> = Object.fromEntries(SYSTEM_TYPES.map((v) => [v, 0]));
    const integrationStatuses: Record<string, number> = Object.fromEntries(INTEGRATION_STATUSES.map((v) => [v, 0]));
    const keyRequirements: Record<string, number> = Object.fromEntries(KEY_REQUIREMENTS.map((v) => [v, 0]));
    for (const entry of filtered) {
      systemTypes[entry.integration.systemType] = (systemTypes[entry.integration.systemType] ?? 0) + 1;
      integrationStatuses[entry.integration.status] = (integrationStatuses[entry.integration.status] ?? 0) + 1;
      keyRequirements[entry.integration.keyRequirement] = (keyRequirements[entry.integration.keyRequirement] ?? 0) + 1;
      accessModels[entry.accessModel] = (accessModels[entry.accessModel] ?? 0) + 1;
      for (const category of entry.categories) categories[category] = (categories[category] ?? 0) + 1;
      connectorStates[entry.connectorState] = (connectorStates[entry.connectorState] ?? 0) + 1;
    }
    return { total: filtered.length, items: filtered.slice(offset, offset + limit), facets: { categories, connectorStates, accessModels, systemTypes, integrationStatuses, keyRequirements }, notice: NOTICE };
  }

  get(id: string): CatalogItem | undefined {
    return this.items.find((entry) => entry.id === id);
  }
}
