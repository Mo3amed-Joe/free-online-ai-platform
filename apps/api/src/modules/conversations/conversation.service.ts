import { z } from "zod";
import { withTenantTransaction } from "../../infrastructure/database/transaction";
import type { CompatRouter } from "../providers/compat-handler";
import { parseCompatModel } from "../providers/compat-protocols";

export const MAX_MESSAGES_PER_CONVERSATION = 400;
export const HISTORY_MESSAGES = 40;
export const HISTORY_CHARS = 60_000;
const MAX_CONVERSATIONS_PER_USER_PROJECT = 500;

export const ConversationCreateSchema = z.object({ title: z.string().trim().min(1).max(120).optional() }).strict();
export const ConversationSendSchema = z.object({
  content: z.string().min(1).max(100_000),
  model: z.string().max(200).optional(),
  maxTokens: z.number().int().min(1).max(32_000).optional(),
  temperature: z.number().min(0).max(2).optional(),
}).strict();

export interface Scope { tenantId: string; projectId: string; userId: string }
export interface ConversationRow { id: string; title: string; createdAt: Date; updatedAt: Date }
export interface MessageRow { id: string; role: "user" | "assistant"; content: string; providerKey: string | null; modelKey: string | null; inputTokens: number | null; outputTokens: number | null; createdAt: Date }

export interface ConversationStore {
  count(scope: Scope): Promise<number>;
  create(scope: Scope, title: string): Promise<ConversationRow>;
  list(scope: Scope): Promise<ConversationRow[]>;
  get(scope: Scope, id: string): Promise<ConversationRow | null>;
  messages(scope: Scope, id: string, limit: number, newest: boolean): Promise<MessageRow[]>;
  messageCount(scope: Scope, id: string): Promise<number>;
  append(scope: Scope, id: string, message: Omit<MessageRow, "id" | "createdAt">): Promise<MessageRow>;
  remove(scope: Scope, id: string): Promise<boolean>;
}

const view = (c: ConversationRow) => ({ id: c.id, title: c.title, createdAt: c.createdAt.toISOString(), updatedAt: c.updatedAt.toISOString() });
const msgView = (m: MessageRow) => ({ id: m.id, role: m.role, content: m.content, ...(m.providerKey ? { providerKey: m.providerKey, modelKey: m.modelKey } : {}), ...(m.inputTokens !== null ? { usage: { inputTokens: m.inputTokens, outputTokens: m.outputTokens } } : {}), createdAt: m.createdAt.toISOString() });

export class ConversationService {
  constructor(private readonly store: ConversationStore, private readonly router: Pick<CompatRouter, "execute">) {}

  async create(scope: Scope, raw: unknown) {
    const input = ConversationCreateSchema.parse(raw ?? {});
    if ((await this.store.count(scope)) >= MAX_CONVERSATIONS_PER_USER_PROJECT) throw new Error("CONVERSATION_LIMIT_REACHED");
    return view(await this.store.create(scope, input.title ?? "New conversation"));
  }
  async list(scope: Scope) { return { items: (await this.store.list(scope)).map(view) }; }

  async get(scope: Scope, id: string) {
    const conversation = await this.store.get(scope, id);
    if (!conversation) throw new Error("CONVERSATION_NOT_FOUND");
    return { ...view(conversation), messages: (await this.store.messages(scope, id, MAX_MESSAGES_PER_CONVERSATION, false)).map(msgView) };
  }
  async remove(scope: Scope, id: string) { if (!(await this.store.remove(scope, id))) throw new Error("CONVERSATION_NOT_FOUND"); }

  /** Stores the user message, answers through the free-only router with a bounded history window, stores the answer.
   *  If the model call fails the user message stays and no assistant message is written. */
  async send(scope: Scope, id: string, raw: unknown, signal?: AbortSignal) {
    const input = ConversationSendSchema.parse(raw);
    const target = parseCompatModel(input.model ?? "auto");
    const conversation = await this.store.get(scope, id);
    if (!conversation) throw new Error("CONVERSATION_NOT_FOUND");
    if ((await this.store.messageCount(scope, id)) + 2 > MAX_MESSAGES_PER_CONVERSATION) throw new Error("CONVERSATION_FULL");
    await this.store.append(scope, id, { role: "user", content: input.content, providerKey: null, modelKey: null, inputTokens: null, outputTokens: null });

    const recent = await this.store.messages(scope, id, HISTORY_MESSAGES, true);
    const window: MessageRow[] = []; let chars = 0;
    for (const m of recent) { // oldest → newest, keep the newest that fit; the latest user message is always kept
      chars += m.content.length; window.push(m);
    }
    while (window.length > 1 && chars > HISTORY_CHARS) chars -= window.shift()!.content.length;
    while (window.length > 1 && window[0]!.role !== "user") window.shift();

    const parameters: Record<string, unknown> = {};
    if (input.maxTokens !== undefined) parameters.max_tokens = input.maxTokens;
    if (input.temperature !== undefined) parameters.temperature = input.temperature;
    const result = await this.router.execute({
      selection: target.auto ? {} : { providerKey: target.providerKey, modelKey: target.modelKey },
      operation: "CHAT", messages: window.map((m) => ({ role: m.role, content: m.content })), parameters,
      requestId: crypto.randomUUID(), maxFallbacks: target.auto ? 1 : 0,
    }, { tenantId: scope.tenantId, projectId: scope.projectId }, signal);
    const output = typeof result.result.output === "string" ? result.result.output : JSON.stringify(result.result.output ?? "");
    const stored = await this.store.append(scope, id, {
      role: "assistant", content: output, providerKey: result.providerKey, modelKey: result.modelKey,
      inputTokens: result.result.usage?.inputTokens ?? null, outputTokens: result.result.usage?.outputTokens ?? null,
    });
    return msgView(stored);
  }
}

export class InMemoryConversationStore implements ConversationStore {
  readonly conversations: Array<ConversationRow & { tenantId: string; projectId: string; userId: string }> = [];
  readonly rows: Array<MessageRow & { conversationId: string }> = [];
  private n = 0;
  private own(s: Scope, id: string) { return this.conversations.find((c) => c.id === id && c.tenantId === s.tenantId && c.projectId === s.projectId && c.userId === s.userId); }
  async count(s: Scope) { return this.conversations.filter((c) => c.tenantId === s.tenantId && c.projectId === s.projectId && c.userId === s.userId).length; }
  async create(s: Scope, title: string) { const now = new Date(); const c = { id: `c${++this.n}`, title, createdAt: now, updatedAt: now, ...s }; this.conversations.push(c); return c; }
  async list(s: Scope) { return this.conversations.filter((c) => c.tenantId === s.tenantId && c.projectId === s.projectId && c.userId === s.userId).reverse(); }
  async get(s: Scope, id: string) { return this.own(s, id) ?? null; }
  async messages(s: Scope, id: string, limit: number, newest: boolean) { if (!this.own(s, id)) return []; const all = this.rows.filter((r) => r.conversationId === id); return newest ? all.slice(-limit) : all.slice(0, limit); }
  async messageCount(s: Scope, id: string) { return this.own(s, id) ? this.rows.filter((r) => r.conversationId === id).length : 0; }
  async append(s: Scope, id: string, m: Omit<MessageRow, "id" | "createdAt">) { if (!this.own(s, id)) throw new Error("CONVERSATION_NOT_FOUND"); const row = { ...m, id: `m${++this.n}`, createdAt: new Date(), conversationId: id }; this.rows.push(row); return row; }
  async remove(s: Scope, id: string) { const c = this.own(s, id); if (!c) return false; this.conversations.splice(this.conversations.indexOf(c), 1); for (let i = this.rows.length - 1; i >= 0; i--) if (this.rows[i]!.conversationId === id) this.rows.splice(i, 1); return true; }
}

export class PrismaConversationStore implements ConversationStore {
  private run<T>(s: Scope, op: (tx: Parameters<Parameters<typeof withTenantTransaction>[1]>[0]) => Promise<T>) { return withTenantTransaction({ tenantId: s.tenantId, projectId: s.projectId, userId: s.userId }, op); }
  private where(s: Scope) { return { tenantId: s.tenantId, projectId: s.projectId, userId: s.userId }; }
  count(s: Scope) { return this.run(s, (tx) => tx.conversation.count({ where: this.where(s) })); }
  create(s: Scope, title: string) { return this.run(s, (tx) => tx.conversation.create({ data: { ...this.where(s), title }, select: { id: true, title: true, createdAt: true, updatedAt: true } })); }
  list(s: Scope) { return this.run(s, (tx) => tx.conversation.findMany({ where: this.where(s), orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, title: true, createdAt: true, updatedAt: true } })); }
  get(s: Scope, id: string) { return this.run(s, (tx) => tx.conversation.findFirst({ where: { id, ...this.where(s) }, select: { id: true, title: true, createdAt: true, updatedAt: true } })); }
  async messages(s: Scope, id: string, limit: number, newest: boolean) {
    const rows = await this.run(s, (tx) => tx.conversationMessage.findMany({ where: { conversationId: id, tenantId: s.tenantId, projectId: s.projectId, conversation: { userId: s.userId } }, orderBy: { createdAt: newest ? "desc" : "asc" }, take: limit }));
    return (newest ? rows.reverse() : rows) as MessageRow[];
  }
  messageCount(s: Scope, id: string) { return this.run(s, (tx) => tx.conversationMessage.count({ where: { conversationId: id, tenantId: s.tenantId, projectId: s.projectId, conversation: { userId: s.userId } } })); }
  append(s: Scope, id: string, m: Omit<MessageRow, "id" | "createdAt">) {
    return this.run(s, async (tx) => {
      const owned = await tx.conversation.updateMany({ where: { id, ...this.where(s) }, data: { updatedAt: new Date() } });
      if (!owned.count) throw new Error("CONVERSATION_NOT_FOUND");
      return (await tx.conversationMessage.create({ data: { tenantId: s.tenantId, projectId: s.projectId, conversationId: id, ...m } })) as MessageRow;
    });
  }
  remove(s: Scope, id: string) { return this.run(s, async (tx) => (await tx.conversation.deleteMany({ where: { id, ...this.where(s) } })).count > 0); }
}
