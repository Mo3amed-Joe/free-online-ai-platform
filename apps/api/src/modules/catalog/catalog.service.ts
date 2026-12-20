import { withTenantTransaction } from "../../infrastructure/database/transaction";
import { ACTIONS, BUILTIN_ROLES, BUILTIN_SKILLS } from "./action-catalog";
import {
  PluginManifestSchema, RoleInputSchema, SkillInputSchema, resolveCatalog, validateAgentGrants,
  type CatalogEntryRow, type ResolvedCatalog
} from "./catalog.schemas";

interface Actor { tenantId: string; userId: string }
const MAX_ENTRIES_PER_KIND = 200;

export class CatalogService {
  private async rows(tenantId: string): Promise<CatalogEntryRow[]> {
    const rows = await withTenantTransaction({ tenantId }, (tx) => tx.catalogEntry.findMany({
      where: { tenantId }, select: { kind: true, key: true, status: true, definition: true }
    }));
    return rows as CatalogEntryRow[];
  }

  async resolve(tenantId: string): Promise<ResolvedCatalog> { return resolveCatalog(await this.rows(tenantId)); }

  async overview(tenantId: string) {
    const rows = await this.rows(tenantId);
    const resolved = resolveCatalog(rows);
    const plugins = rows.filter((r) => r.kind === "PLUGIN").map((r) => {
      const p = PluginManifestSchema.safeParse(r.definition);
      const actions = new Set<string>();
      if (p.success) for (const s of p.data.skills) s.actions.forEach((x) => actions.add(x));
      const risks = (key: string) => ACTIONS.find((a) => a.key === key)?.risk;
      return {
        key: r.key, status: r.status, valid: p.success,
        ...(p.success ? { name: p.data.name, version: p.data.version, description: p.data.description, skills: p.data.skills.map((s) => s.key), roles: p.data.roles.map((x) => x.key),
          approvalRequiredActions: [...actions].filter((a) => ["EXTERNAL", "IRREVERSIBLE"].includes(risks(a) ?? "")).sort() } : {})
      };
    });
    return {
      actions: ACTIONS,
      skills: [...resolved.skills.values()],
      roles: [...resolved.roles.values()],
      plugins,
      disabledCustom: rows.filter((r) => r.kind !== "PLUGIN" && r.status !== "ENABLED").map((r) => ({ kind: r.kind, key: r.key })),
      builtinCount: { skills: BUILTIN_SKILLS.length, roles: BUILTIN_ROLES.length }
    };
  }

  private async put(actor: Actor, kind: "SKILL" | "ROLE" | "PLUGIN", key: string, definition: unknown, status: "ENABLED" | "DISABLED") {
    return withTenantTransaction({ tenantId: actor.tenantId, userId: actor.userId }, async (tx) => {
      if (await tx.catalogEntry.findUnique({ where: { tenantId_kind_key: { tenantId: actor.tenantId, kind, key } }, select: { id: true } })) throw new Error("CATALOG_KEY_EXISTS");
      if ((await tx.catalogEntry.count({ where: { tenantId: actor.tenantId, kind } })) >= MAX_ENTRIES_PER_KIND) throw new Error("CATALOG_LIMIT_REACHED");
      return tx.catalogEntry.create({ data: { tenantId: actor.tenantId, kind, key, status, definition: definition as object, createdById: actor.userId }, select: { id: true, kind: true, key: true, status: true } });
    });
  }

  async addSkill(actor: Actor, raw: unknown) {
    const skill = SkillInputSchema.parse(raw);
    if (BUILTIN_SKILLS.some((s) => s.key === skill.key)) throw new Error("CATALOG_KEY_RESERVED");
    return this.put(actor, "SKILL", skill.key, skill, "ENABLED");
  }

  async addRole(actor: Actor, raw: unknown) {
    const role = RoleInputSchema.parse(raw);
    if (BUILTIN_ROLES.some((r) => r.key === role.key)) throw new Error("CATALOG_KEY_RESERVED");
    const catalog = await this.resolve(actor.tenantId);
    for (const k of role.skills) if (!catalog.skills.has(k)) throw new Error(`ROLE_SKILL_UNKNOWN:${k}`);
    return this.put(actor, "ROLE", role.key, role, "ENABLED");
  }

  /** Installed DISABLED: a plugin grants nothing until the user reviews it and enables it explicitly. */
  async installPlugin(actor: Actor, raw: unknown) {
    const manifest = PluginManifestSchema.parse(raw);
    const catalog = await this.resolve(actor.tenantId);
    const own = new Set(manifest.skills.map((s) => s.key));
    for (const s of manifest.skills) if (catalog.skills.has(s.key)) throw new Error(`CATALOG_KEY_RESERVED:${s.key}`);
    for (const r of manifest.roles) {
      if (catalog.roles.has(r.key)) throw new Error(`CATALOG_KEY_RESERVED:${r.key}`);
      for (const k of r.skills) if (!own.has(k) && !catalog.skills.has(k)) throw new Error(`ROLE_SKILL_UNKNOWN:${k}`);
    }
    return this.put(actor, "PLUGIN", manifest.key, manifest, "DISABLED");
  }

  async setStatus(actor: Actor, kind: "SKILL" | "ROLE" | "PLUGIN", key: string, status: "ENABLED" | "DISABLED") {
    const result = await withTenantTransaction({ tenantId: actor.tenantId, userId: actor.userId }, (tx) =>
      tx.catalogEntry.updateMany({ where: { tenantId: actor.tenantId, kind, key }, data: { status } }));
    if (result.count === 0) throw new Error("CATALOG_ENTRY_NOT_FOUND");
    return { kind, key, status };
  }

  async remove(actor: Actor, kind: "SKILL" | "ROLE" | "PLUGIN", key: string) {
    const result = await withTenantTransaction({ tenantId: actor.tenantId, userId: actor.userId }, (tx) =>
      tx.catalogEntry.deleteMany({ where: { tenantId: actor.tenantId, kind, key } }));
    if (result.count === 0) throw new Error("CATALOG_ENTRY_NOT_FOUND");
  }

  /** Used by the agent registry: roles must exist and tools must be granted by them. */
  readonly validateAgentGrants = async (tenantId: string, roles: readonly string[], tools: readonly string[]) => {
    validateAgentGrants(await this.resolve(tenantId), roles, tools);
  };
}
