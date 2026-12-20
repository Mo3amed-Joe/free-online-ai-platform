import { AgentDefinitionSchema, AgentVersionSchema } from "./agent.schemas";
import type { AgentActor, AgentRepository } from "./agent.types";

/** Rejects an agent whose roles are unknown or whose tools exceed what those roles grant. */
export type AgentGrantValidator = (tenantId: string, roles: readonly string[], allowedTools: readonly string[]) => Promise<void>;

export class AgentRegistryService {
  constructor(private readonly repository: AgentRepository, private readonly validateGrants?: AgentGrantValidator) {}

  private async assertGoverned(tenantId: string, definition: { roles: string[]; allowedTools: string[] }) {
    if (definition.roles.length === 0) throw new Error("AGENT_ROLE_REQUIRED");
    if (!this.validateGrants) throw new Error("AGENT_GOVERNANCE_UNAVAILABLE");
    await this.validateGrants(tenantId, definition.roles, definition.allowedTools);
  }

  async register(actor: AgentActor, raw: unknown) {
    const definition = AgentDefinitionSchema.parse(raw);
    await this.assertGoverned(actor.tenantId, definition);
    const existing = await this.repository.findByKey(actor.tenantId, definition.key);

    if (existing) throw new Error("AGENT_KEY_ALREADY_EXISTS");

    return this.repository.create(
      actor.tenantId,
      actor.userId,
      definition,
    );
  }

  async publishVersion(
    actor: AgentActor,
    agentId: string,
    raw: unknown,
  ) {
    const input = AgentVersionSchema.parse(raw);
    await this.assertGoverned(actor.tenantId, input.definition);
    const agent = await this.repository.findById(actor.tenantId, agentId);

    if (!agent) throw new Error("AGENT_NOT_FOUND");

    return this.repository.createVersion(
      actor.tenantId,
      actor.userId,
      agentId,
      input.version,
      input.definition,
      input.changelog,
    );
  }

  async activate(
    actor: AgentActor,
    agentId: string,
    version: string,
  ) {
    const agent = await this.repository.findById(actor.tenantId, agentId);
    if (!agent) throw new Error("AGENT_NOT_FOUND");

    await this.repository.activate(actor.tenantId, agentId, version, actor.userId);

    return { agentId, version, status: "ACTIVE" as const };
  }

  async list(actor: AgentActor) {
    return this.repository.list(actor.tenantId);
  }

  async get(actor: AgentActor, agentId: string) {
    const agent = await this.repository.findById(actor.tenantId, agentId);
    if (!agent) throw new Error("AGENT_NOT_FOUND");
    return agent;
  }

  async disable(actor: AgentActor, agentId: string) {
    const agent = await this.repository.findById(actor.tenantId, agentId);
    if (!agent) throw new Error("AGENT_NOT_FOUND");
    await this.repository.setStatus(actor.tenantId, agentId, actor.userId, "DISABLED");
    return { agentId, status: "DISABLED" as const };
  }

  async archive(actor: AgentActor, agentId: string) {
    const agent = await this.repository.findById(actor.tenantId, agentId);
    if (!agent) throw new Error("AGENT_NOT_FOUND");
    await this.repository.setStatus(actor.tenantId, agentId, actor.userId, "ARCHIVED");
    return { agentId, status: "ARCHIVED" as const };
  }
}
