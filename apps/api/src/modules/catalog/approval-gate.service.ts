import { createHash } from "node:crypto";
import { withTenantTransaction } from "../../infrastructure/database/transaction";
import { ACTION_INDEX } from "./action-catalog";
import { evaluatePolicy, type ResolvedCatalog } from "./catalog.schemas";

export const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

export interface GateContext { tenantId: string; projectId: string; userId: string; roleKey: string; agentKey?: string }
export type GateDecision =
  | { allowed: true; approvalId?: string }
  | { allowed: false; reason: string; approvalId?: string };

/** Stable JSON so the same payload always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}
export function payloadHash(payload: unknown): string { return createHash("sha256").update(canonicalJson(payload)).digest("hex"); }

export interface ApprovalStore {
  findLatest(c: GateContext, actionKey: string, hash: string): Promise<{ id: string; status: string; expiresAt: Date } | null>;
  create(c: GateContext, i: { actionKey: string; risk: string; summary: string; hash: string; expiresAt: Date }): Promise<{ id: string }>;
  /** Atomically moves APPROVED+unexpired -> CONSUMED; true only for the single caller that wins. */
  consume(c: GateContext, id: string, now: Date): Promise<boolean>;
}

/**
 * The only way an EXTERNAL / IRREVERSIBLE action may proceed: a user approval bound to the exact
 * role, action and payload, single-use and time-limited. Any internal error denies (fail closed).
 */
export class ApprovalGate {
  constructor(private readonly resolveCatalog: (tenantId: string) => Promise<ResolvedCatalog>, private readonly store: ApprovalStore, private readonly now: () => Date = () => new Date()) {}

  async authorize(c: GateContext, actionKey: string, payload: unknown, summary: string): Promise<GateDecision> {
    try {
      const policy = evaluatePolicy(await this.resolveCatalog(c.tenantId), c.roleKey, actionKey);
      if (!policy.allowed) return { allowed: false, reason: policy.reason };
      if (!policy.needsApproval) return { allowed: true };
      const hash = payloadHash(payload);
      const existing = await this.store.findLatest(c, actionKey, hash);
      const now = this.now();
      if (existing?.status === "APPROVED" && existing.expiresAt > now) {
        return (await this.store.consume(c, existing.id, now)) ? { allowed: true, approvalId: existing.id } : { allowed: false, reason: "APPROVAL_ALREADY_USED", approvalId: existing.id };
      }
      if (existing?.status === "REJECTED") return { allowed: false, reason: "APPROVAL_REJECTED", approvalId: existing.id };
      if (existing?.status === "PENDING" && existing.expiresAt > now) return { allowed: false, reason: "APPROVAL_REQUIRED", approvalId: existing.id };
      const created = await this.store.create(c, { actionKey, risk: ACTION_INDEX.get(actionKey)!.risk, summary: summary.slice(0, 500), hash, expiresAt: new Date(now.getTime() + APPROVAL_TTL_MS) });
      return { allowed: false, reason: "APPROVAL_REQUIRED", approvalId: created.id };
    } catch {
      return { allowed: false, reason: "GATE_ERROR" };
    }
  }
}

export class PrismaApprovalStore implements ApprovalStore {
  async findLatest(c: GateContext, actionKey: string, hash: string) {
    return withTenantTransaction({ tenantId: c.tenantId, projectId: c.projectId }, (tx) => tx.actionApproval.findFirst({
      where: { tenantId: c.tenantId, projectId: c.projectId, roleKey: c.roleKey, actionKey, payloadHash: hash, status: { in: ["PENDING", "APPROVED", "REJECTED"] } },
      orderBy: { createdAt: "desc" }, select: { id: true, status: true, expiresAt: true }
    }));
  }
  async create(c: GateContext, i: { actionKey: string; risk: string; summary: string; hash: string; expiresAt: Date }) {
    return withTenantTransaction({ tenantId: c.tenantId, projectId: c.projectId }, (tx) => tx.actionApproval.create({
      data: { tenantId: c.tenantId, projectId: c.projectId, requestedById: c.userId, agentKey: c.agentKey ?? null, roleKey: c.roleKey, actionKey: i.actionKey, risk: i.risk, summary: i.summary, payloadHash: i.hash, expiresAt: i.expiresAt },
      select: { id: true }
    }));
  }
  async consume(c: GateContext, id: string, now: Date) {
    const r = await withTenantTransaction({ tenantId: c.tenantId, projectId: c.projectId }, (tx) => tx.actionApproval.updateMany({
      where: { id, tenantId: c.tenantId, projectId: c.projectId, status: "APPROVED", consumedAt: null, expiresAt: { gt: now } },
      data: { status: "CONSUMED", consumedAt: now }
    }));
    return r.count === 1;
  }
}

/** Human decisions. Only a signed-in user calls this (route-level); agents and API keys have no path to it. */
export class ApprovalDecisionService {
  async list(tenantId: string, projectId: string | null, status?: string) {
    return withTenantTransaction({ tenantId }, (tx) => tx.actionApproval.findMany({
      where: { tenantId, ...(projectId ? { projectId } : {}), ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, projectId: true, agentKey: true, roleKey: true, actionKey: true, risk: true, summary: true, status: true, expiresAt: true, createdAt: true, decidedAt: true }
    }));
  }
  async decide(actor: { tenantId: string; userId: string }, id: string, decision: "APPROVED" | "REJECTED", comment?: string) {
    const now = new Date();
    const result = await withTenantTransaction({ tenantId: actor.tenantId, userId: actor.userId }, (tx) => tx.actionApproval.updateMany({
      where: { id, tenantId: actor.tenantId, status: "PENDING", expiresAt: { gt: now } },
      data: { status: decision, decidedById: actor.userId, decidedAt: now, decisionComment: comment?.slice(0, 1000) ?? null }
    }));
    if (result.count !== 1) throw new Error("APPROVAL_NOT_PENDING");
    return { id, status: decision };
  }
}
