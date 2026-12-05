import { z } from "zod";
import { withTenantTransaction } from "../../infrastructure/database/transaction";
import { AuditService } from "../audit/audit.service";
import { SafeHttpClient } from "../providers/safe-http";
import { McpClient, type McpTool } from "./mcp-client";

/**
 * Per-project registry of external MCP servers. A server is usable only after an administrator lists the exact tools it may
 * call (empty list = nothing). No credentials are stored in this slice: servers that need an Authorization header are not
 * supported yet. Endpoints must be https; the SSRF-guarded transport additionally refuses private and metadata addresses.
 */
const MAX_SERVERS_PER_PROJECT = 20;
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,64}$/;

const endpoint = z.string().trim().max(500).transform((value, ctx) => {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error("bad");
    return url.toString();
  } catch { ctx.addIssue({ code: "custom", message: "endpoint must be an https URL without credentials" }); return z.NEVER; }
});
const toolList = z.array(z.string().regex(TOOL_NAME)).max(100).transform((names) => [...new Set(names)]);

export const McpServerCreateSchema = z.object({ name: z.string().trim().min(1).max(80), endpoint, allowedTools: toolList.default([]) }).strict();
export const McpServerUpdateSchema = z.object({ name: z.string().trim().min(1).max(80), enabled: z.boolean(), allowedTools: toolList }).partial().strict();
export const McpToolCallSchema = z.object({ tool: z.string().regex(TOOL_NAME), arguments: z.record(z.string(), z.unknown()).default({}) }).strict();

export interface McpServerRecord { id: string; tenantId: string; projectId: string; name: string; endpoint: string; allowedTools: string[]; enabled: boolean; createdBy: string; createdAt: Date; updatedAt: Date }
export interface McpServerStore {
  projectExists(tenantId: string, projectId: string): Promise<boolean>;
  count(tenantId: string, projectId: string): Promise<number>;
  insert(row: Omit<McpServerRecord, "id" | "createdAt" | "updatedAt">): Promise<McpServerRecord>;
  list(tenantId: string, projectId: string): Promise<McpServerRecord[]>;
  get(tenantId: string, projectId: string, id: string): Promise<McpServerRecord | null>;
  update(tenantId: string, projectId: string, id: string, patch: Partial<Pick<McpServerRecord, "name" | "enabled" | "allowedTools">>): Promise<McpServerRecord | null>;
  remove(tenantId: string, projectId: string, id: string): Promise<boolean>;
}

export const publicServer = (r: McpServerRecord) => ({ id: r.id, name: r.name, endpoint: r.endpoint, enabled: r.enabled, allowedTools: r.allowedTools, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() });

type Auditor = { record(input: { tenantId: string; projectId?: string; actorUserId?: string; action: string; resourceType: string; resourceId?: string }): Promise<unknown> };

export class McpRegistryService {
  constructor(private readonly store: McpServerStore, private readonly http: () => SafeHttpClient = () => new SafeHttpClient(), private readonly audit?: Auditor) {}

  private async load(actor: { tenantId: string }, projectId: string, id: string) {
    const row = await this.store.get(actor.tenantId, projectId, id);
    if (!row) throw new Error("MCP_SERVER_NOT_FOUND");
    return row;
  }

  async create(actor: { tenantId: string; userId: string }, projectId: string, raw: unknown) {
    const input = McpServerCreateSchema.parse(raw);
    if (!(await this.store.projectExists(actor.tenantId, projectId))) throw new Error("PROJECT_NOT_FOUND");
    if ((await this.store.count(actor.tenantId, projectId)) >= MAX_SERVERS_PER_PROJECT) throw new Error("MCP_SERVER_LIMIT_REACHED");
    const row = await this.store.insert({ tenantId: actor.tenantId, projectId, name: input.name, endpoint: input.endpoint, allowedTools: input.allowedTools, enabled: true, createdBy: actor.userId });
    await this.audit?.record({ tenantId: actor.tenantId, projectId, actorUserId: actor.userId, action: "MCP_SERVER_REGISTERED", resourceType: "mcp_server", resourceId: row.id });
    return publicServer(row);
  }

  async list(actor: { tenantId: string }, projectId: string) { return (await this.store.list(actor.tenantId, projectId)).map(publicServer); }

  async update(actor: { tenantId: string; userId: string }, projectId: string, id: string, raw: unknown) {
    const patch = McpServerUpdateSchema.parse(raw);
    const clean: Partial<Pick<McpServerRecord, "name" | "enabled" | "allowedTools">> = {};
    if (patch.name !== undefined) clean.name = patch.name;
    if (patch.enabled !== undefined) clean.enabled = patch.enabled;
    if (patch.allowedTools !== undefined) clean.allowedTools = patch.allowedTools;
    const row = await this.store.update(actor.tenantId, projectId, id, clean);
    if (!row) throw new Error("MCP_SERVER_NOT_FOUND");
    await this.audit?.record({ tenantId: actor.tenantId, projectId, actorUserId: actor.userId, action: "MCP_SERVER_UPDATED", resourceType: "mcp_server", resourceId: id });
    return publicServer(row);
  }

  async remove(actor: { tenantId: string; userId: string }, projectId: string, id: string) {
    if (!(await this.store.remove(actor.tenantId, projectId, id))) throw new Error("MCP_SERVER_NOT_FOUND");
    await this.audit?.record({ tenantId: actor.tenantId, projectId, actorUserId: actor.userId, action: "MCP_SERVER_REMOVED", resourceType: "mcp_server", resourceId: id });
  }

  /** Lists what the server offers and marks which tools are currently permitted. Read-only; nothing is executed. */
  async discover(actor: { tenantId: string }, projectId: string, id: string) {
    const row = await this.load(actor, projectId, id);
    if (!row.enabled) throw new Error("MCP_SERVER_DISABLED");
    const client = new McpClient(new URL(row.endpoint), { http: this.http(), allowedTools: new Set() });
    await client.initialize();
    const allowed = new Set(row.allowedTools);
    return (await client.listTools()).map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, permitted: allowed.has(t.name) }));
  }

  /** Calls one permitted tool. The allow-list is enforced here and again inside the client; both must agree. */
  async callTool(actor: { tenantId: string; userId: string }, projectId: string, id: string, raw: unknown) {
    const input = McpToolCallSchema.parse(raw);
    const row = await this.load(actor, projectId, id);
    if (!row.enabled) throw new Error("MCP_SERVER_DISABLED");
    if (!row.allowedTools.includes(input.tool)) throw new Error("MCP_TOOL_NOT_PERMITTED");
    const client = new McpClient(new URL(row.endpoint), { http: this.http(), allowedTools: new Set(row.allowedTools) });
    await client.initialize();
    const tool: McpTool | undefined = (await client.listTools()).find((t) => t.name === input.tool);
    if (!tool) throw new Error("MCP_TOOL_NOT_PERMITTED");
    await this.audit?.record({ tenantId: actor.tenantId, projectId, actorUserId: actor.userId, action: "MCP_TOOL_CALLED", resourceType: "mcp_server", resourceId: id });
    return client.callTool(tool, input.arguments);
  }
}

export class InMemoryMcpServerStore implements McpServerStore {
  readonly rows: McpServerRecord[] = []; readonly projects = new Set<string>(); private n = 0;
  async projectExists(t: string, p: string) { return this.projects.has(`${t}/${p}`); }
  async count(t: string, p: string) { return this.rows.filter((r) => r.tenantId === t && r.projectId === p).length; }
  async insert(r: Omit<McpServerRecord, "id" | "createdAt" | "updatedAt">) { const now = new Date(); const row = { ...r, id: `s${++this.n}`, createdAt: now, updatedAt: now }; this.rows.push(row); return row; }
  async list(t: string, p: string) { return this.rows.filter((r) => r.tenantId === t && r.projectId === p); }
  async get(t: string, p: string, id: string) { return this.rows.find((r) => r.tenantId === t && r.projectId === p && r.id === id) ?? null; }
  async update(t: string, p: string, id: string, patch: Partial<Pick<McpServerRecord, "name" | "enabled" | "allowedTools">>) { const r = await this.get(t, p, id); if (!r) return null; Object.assign(r, patch, { updatedAt: new Date() }); return r; }
  async remove(t: string, p: string, id: string) { const i = this.rows.findIndex((r) => r.tenantId === t && r.projectId === p && r.id === id); if (i < 0) return false; this.rows.splice(i, 1); return true; }
}

export class PrismaMcpServerStore implements McpServerStore {
  private scope(tenantId: string) { return { tenantId, projectId: "" }; }
  async projectExists(t: string, p: string) { return withTenantTransaction(this.scope(t), async (tx) => !!(await tx.project.findFirst({ where: { id: p, tenantId: t }, select: { id: true } }))); }
  async count(t: string, p: string) { return withTenantTransaction(this.scope(t), (tx) => tx.mcpServer.count({ where: { tenantId: t, projectId: p } })); }
  async insert(r: Omit<McpServerRecord, "id" | "createdAt" | "updatedAt">) { return withTenantTransaction(this.scope(r.tenantId), (tx) => tx.mcpServer.create({ data: r })); }
  async list(t: string, p: string) { return withTenantTransaction(this.scope(t), (tx) => tx.mcpServer.findMany({ where: { tenantId: t, projectId: p }, orderBy: { createdAt: "desc" }, take: 100 })); }
  async get(t: string, p: string, id: string) { return withTenantTransaction(this.scope(t), (tx) => tx.mcpServer.findFirst({ where: { id, tenantId: t, projectId: p } })); }
  async update(t: string, p: string, id: string, patch: Partial<Pick<McpServerRecord, "name" | "enabled" | "allowedTools">>) {
    return withTenantTransaction(this.scope(t), async (tx) => {
      if ((await tx.mcpServer.updateMany({ where: { id, tenantId: t, projectId: p }, data: patch })).count === 0) return null;
      return tx.mcpServer.findFirst({ where: { id, tenantId: t, projectId: p } });
    });
  }
  async remove(t: string, p: string, id: string) { return withTenantTransaction(this.scope(t), async (tx) => (await tx.mcpServer.deleteMany({ where: { id, tenantId: t, projectId: p } })).count > 0); }
}

export const defaultMcpRegistryService = () => new McpRegistryService(new PrismaMcpServerStore(), () => new SafeHttpClient(), new AuditService());
