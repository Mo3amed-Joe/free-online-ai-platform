import { z } from "zod";
import { ACTION_INDEX, BUILTIN_ROLES, BUILTIN_SKILLS } from "./action-catalog";

const key = z.string().regex(/^[a-z][a-z0-9._-]{2,63}$/);
const actionKey = z.string().refine((value) => ACTION_INDEX.has(value), "UNKNOWN_ACTION");

export const SkillInputSchema = z.object({
  key, name: z.string().trim().min(2).max(120), description: z.string().trim().max(1000).default(""),
  category: z.enum(["DEVELOPMENT", "ORCHESTRATION", "INFRASTRUCTURE", "SECURITY", "DOCUMENTATION", "CUSTOM"]).default("CUSTOM"),
  instructions: z.string().trim().min(10).max(8000),
  actions: z.array(actionKey).min(1).max(30)
}).strict().superRefine((skill, ctx) => {
  for (const action of skill.actions) if (ACTION_INDEX.get(action)?.risk === "FORBIDDEN") ctx.addIssue({ code: "custom", message: `FORBIDDEN_ACTION:${action}`, path: ["actions"] });
});

export const RoleInputSchema = z.object({
  key, name: z.string().trim().min(2).max(120), purpose: z.string().trim().min(5).max(2000),
  skills: z.array(key).min(1).max(20), deniedActions: z.array(actionKey).max(40).default([])
}).strict();

export const PluginManifestSchema = z.object({
  schemaVersion: z.literal(1), key: z.string().regex(/^[a-z][a-z0-9-]{2,39}$/), name: z.string().trim().min(2).max(120),
  version: z.string().regex(/^\d+\.\d+\.\d+$/), description: z.string().trim().max(2000).default(""),
  skills: z.array(SkillInputSchema).max(20).default([]), roles: z.array(RoleInputSchema).max(10).default([])
}).strict().superRefine((plugin, ctx) => {
  const prefix = `${plugin.key}.`;
  plugin.skills.forEach((s, i) => { if (!s.key.startsWith(prefix)) ctx.addIssue({ code: "custom", message: `PLUGIN_KEY_PREFIX:${prefix}`, path: ["skills", i, "key"] }); });
  plugin.roles.forEach((r, i) => { if (!r.key.startsWith(prefix)) ctx.addIssue({ code: "custom", message: `PLUGIN_KEY_PREFIX:${prefix}`, path: ["roles", i, "key"] }); });
});

export type SkillInput = z.infer<typeof SkillInputSchema>;
export type RoleInput = z.infer<typeof RoleInputSchema>;
export type PluginManifest = z.infer<typeof PluginManifestSchema>;

export type CatalogSource = "BUILTIN" | "CUSTOM" | "PLUGIN";
export interface CatalogEntryRow { kind: "SKILL" | "ROLE" | "PLUGIN"; key: string; status: string; definition: unknown }
export interface ResolvedSkill { key: string; name: string; category: string; description: string; instructions: string; actions: string[]; source: CatalogSource; plugin?: string }
export interface ResolvedRole { key: string; name: string; purpose: string; skills: string[]; deniedActions: string[]; actions: string[]; source: CatalogSource; plugin?: string }
export interface ResolvedCatalog { skills: Map<string, ResolvedSkill>; roles: Map<string, ResolvedRole> }

/** Merges built-ins with enabled tenant entries. Built-in keys can never be shadowed; invalid rows are skipped (fail closed). */
export function resolveCatalog(rows: readonly CatalogEntryRow[]): ResolvedCatalog {
  const skills = new Map<string, ResolvedSkill>();
  const roles = new Map<string, ResolvedRole>();
  for (const s of BUILTIN_SKILLS) skills.set(s.key, { ...s, actions: [...s.actions], source: "BUILTIN" });
  const addSkill = (input: SkillInput, source: CatalogSource, plugin?: string) => {
    if (skills.has(input.key)) return;
    skills.set(input.key, { ...input, actions: [...new Set(input.actions)], source, ...(plugin ? { plugin } : {}) });
  };
  const addRole = (input: RoleInput, source: CatalogSource, plugin?: string) => {
    if (roles.has(input.key)) return;
    const actions = new Set<string>();
    for (const k of input.skills) for (const act of skills.get(k)?.actions ?? []) actions.add(act);
    for (const denied of input.deniedActions) actions.delete(denied);
    roles.set(input.key, { ...input, actions: [...actions].sort(), source, ...(plugin ? { plugin } : {}) });
  };
  const enabled = rows.filter((r) => r.status === "ENABLED");
  for (const r of enabled.filter((x) => x.kind === "SKILL")) { const p = SkillInputSchema.safeParse(r.definition); if (p.success) addSkill(p.data, "CUSTOM"); }
  const plugins = enabled.filter((x) => x.kind === "PLUGIN").flatMap((r) => { const p = PluginManifestSchema.safeParse(r.definition); return p.success ? [p.data] : []; });
  for (const plugin of plugins) for (const s of plugin.skills) addSkill(s, "PLUGIN", plugin.key);
  for (const r of BUILTIN_ROLES) { const actions = new Set<string>(); for (const k of r.skills) for (const act of skills.get(k)?.actions ?? []) actions.add(act); for (const d of r.deniedActions) actions.delete(d); roles.set(r.key, { ...r, skills: [...r.skills], deniedActions: [...r.deniedActions], actions: [...actions].sort(), source: "BUILTIN" }); }
  for (const r of enabled.filter((x) => x.kind === "ROLE")) { const p = RoleInputSchema.safeParse(r.definition); if (p.success) addRole(p.data, "CUSTOM"); }
  for (const plugin of plugins) for (const r of plugin.roles) addRole(r, "PLUGIN", plugin.key);
  return { skills, roles };
}

/** Roles that represent a human acting directly; agents can never hold them. */
export const RESERVED_ROLES: ReadonlySet<string> = new Set(["operator"]);

export type PolicyDecision =
  | { allowed: true; risk: "READ" | "WRITE_REVERSIBLE" | "EXTERNAL" | "IRREVERSIBLE"; needsApproval: boolean }
  | { allowed: false; reason: "ACTION_UNKNOWN" | "ROLE_UNKNOWN" | "ACTION_NOT_IN_ROLE" | "ACTION_FORBIDDEN" };

/** Pure policy: may this role ever perform this action, and does it need a user approval first? */
export function evaluatePolicy(catalog: ResolvedCatalog, roleKey: string, actionKey: string): PolicyDecision {
  const action = ACTION_INDEX.get(actionKey);
  if (!action) return { allowed: false, reason: "ACTION_UNKNOWN" };
  if (action.risk === "FORBIDDEN") return { allowed: false, reason: "ACTION_FORBIDDEN" };
  const role = catalog.roles.get(roleKey);
  if (!role) return { allowed: false, reason: "ROLE_UNKNOWN" };
  if (!role.actions.includes(actionKey)) return { allowed: false, reason: "ACTION_NOT_IN_ROLE" };
  return { allowed: true, risk: action.risk, needsApproval: action.risk === "EXTERNAL" || action.risk === "IRREVERSIBLE" };
}

/** Roles an agent holds must exist, and its tools must be actions those roles grant. */
export function validateAgentGrants(catalog: ResolvedCatalog, roles: readonly string[], allowedTools: readonly string[]): void {
  const granted = new Set<string>();
  for (const r of roles) { if (RESERVED_ROLES.has(r)) throw new Error(`AGENT_ROLE_RESERVED:${r}`); const role = catalog.roles.get(r); if (!role) throw new Error(`AGENT_ROLE_UNKNOWN:${r}`); role.actions.forEach((x) => granted.add(x)); }
  for (const tool of allowedTools) if (ACTION_INDEX.has(tool) && !granted.has(tool)) throw new Error(`AGENT_TOOL_NOT_GRANTED:${tool}`);
}
