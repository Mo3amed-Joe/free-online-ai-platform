import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import type { ProviderRequestScope } from "./provider.types";
import type { RoutedStreamEvent, SmartModelRouterResult } from "../model-intelligence/smart-model-router.service";
import {
  CompatError, anthropicMessage, anthropicStreamEncoder, parseAnthropicMessages, parseCompatModel, parseResponses, responsesObject, responsesStreamEncoder,
} from "./compat-protocols";

export interface CompatRouter {
  execute(raw: unknown, scope: ProviderRequestScope, signal?: AbortSignal): Promise<SmartModelRouterResult>;
  stream(raw: unknown, scope: ProviderRequestScope, signal?: AbortSignal): AsyncGenerator<RoutedStreamEvent>;
}
export interface CompatIo {
  json(status: number, body: unknown): void;
  beginStream(): void;
  write(chunk: string): void;
  end(): void;
  isClosed(): boolean;
}
export type CompatKind = "messages" | "responses";

const STATUS: Record<string, number> = {
  MODEL_BLOCKED_BY_FREE_ONLY_POLICY: 403, MODEL_PRIVACY_NOT_APPROVED: 403, NO_COMPATIBLE_MODEL: 404, MODEL_NOT_AVAILABLE: 404,
  PROVIDER_NOT_FOUND: 404, PROVIDER_RATE_LIMITED: 429, PROVIDER_TIMEOUT: 504, PROVIDER_CANCELLED: 499,
};

/** Maps internal codes to a client-safe status and message. Upstream 401/403 are never relayed as the client's own auth failure. */
export function compatFailure(error: unknown): { status: number; code: string; message: string } {
  if (error instanceof CompatError) return { status: 400, code: error.code, message: error.message };
  if (error instanceof ZodError) return { status: 400, code: "VALIDATION_ERROR", message: "Request validation failed" };
  const code = error instanceof Error && /^[A-Z0-9_]{3,80}$/.test(error.message) ? error.message : "UPSTREAM_ERROR";
  return { status: STATUS[code] ?? 502, code, message: code };
}

function failureBody(kind: CompatKind, f: { code: string; message: string }) {
  return kind === "messages"
    ? { type: "error", error: { type: f.code === "VALIDATION_ERROR" || f.code.endsWith("REQUIRED") || f.code.endsWith("INVALID") ? "invalid_request_error" : "api_error", message: f.message } }
    : { error: { message: f.message, type: "invalid_request_error", code: f.code.toLowerCase() } };
}

export async function runCompat(kind: CompatKind, raw: unknown, router: CompatRouter, scope: ProviderRequestScope, io: CompatIo, signal?: AbortSignal): Promise<void> {
  let encoder: { encode(e: import("./provider.types").ProviderStreamEvent): string; error(m: string): string } | undefined;
  let streaming = false;
  try {
    const chat = kind === "messages" ? parseAnthropicMessages(raw) : parseResponses(raw);
    const target = parseCompatModel(chat.model);
    const selection = target.auto ? {} : { providerKey: target.providerKey, modelKey: target.modelKey };
    const smart = { selection, operation: "CHAT", messages: chat.messages, parameters: chat.parameters, requestId: randomUUID(), maxFallbacks: target.auto ? 1 : 0 };
    if (!chat.stream) {
      const result = await router.execute(smart, scope, signal);
      const text = typeof result.result.output === "string" ? result.result.output : JSON.stringify(result.result.output ?? "");
      const model = `${result.providerKey}/${result.modelKey}`;
      io.json(200, kind === "messages"
        ? anthropicMessage({ model, text, usage: result.result.usage, finishReason: result.result.finishReason, id: result.result.providerRequestId })
        : responsesObject({ model, text, usage: result.result.usage }));
      return;
    }
    for await (const event of router.stream(smart, scope, signal)) {
      if (event.type === "route") {
        encoder = kind === "messages" ? anthropicStreamEncoder(`${event.providerKey}/${event.modelKey}`) : responsesStreamEncoder(`${event.providerKey}/${event.modelKey}`);
        streaming = true; io.beginStream();
        continue;
      }
      if (io.isClosed()) return;
      io.write(encoder!.encode(event));
    }
    io.end();
  } catch (error) {
    const f = compatFailure(error);
    if (streaming && encoder) { io.write(encoder.error(f.message)); io.end(); }
    else io.json(f.status, failureBody(kind, f));
  }
}
