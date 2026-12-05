import { CATALOG_SEED } from "./catalog.seed";
import { ACCESS_MODELS, CATALOG_CATEGORIES, CONNECTOR_STATES, type CatalogEntry, type CatalogQuery } from "./catalog.types";

export interface CatalogPage {
  total: number;
  items: readonly CatalogEntry[];
  facets: { categories: Record<string, number>; connectorStates: Record<string, number>; accessModels: Record<string, number> };
  notice: string;
}

const NOTICE =
  "Directory only: entries are an owner-supplied inventory. identityStatus UNVERIFIED and freeTierStatus UNKNOWN mean no official verification or free-tier evidence exists yet; such offers are blocked from free-first routing.";

export class CatalogService {
  constructor(private readonly entries: readonly CatalogEntry[] = CATALOG_SEED) {}

  list(query: CatalogQuery = {}): CatalogPage {
    const q = query.q?.trim().toLowerCase();
    const filtered = this.entries.filter((entry) => {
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
    for (const entry of filtered) {
      accessModels[entry.accessModel] = (accessModels[entry.accessModel] ?? 0) + 1;
      for (const category of entry.categories) categories[category] = (categories[category] ?? 0) + 1;
      connectorStates[entry.connectorState] = (connectorStates[entry.connectorState] ?? 0) + 1;
    }
    return { total: filtered.length, items: filtered.slice(offset, offset + limit), facets: { categories, connectorStates, accessModels }, notice: NOTICE };
  }

  get(id: string): CatalogEntry | undefined {
    return this.entries.find((entry) => entry.id === id);
  }
}
