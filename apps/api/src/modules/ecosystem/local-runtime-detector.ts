/**
 * Detects OpenAI-compatible or native model servers that are ALREADY running on the API host's loopback
 * interface. It only issues unauthenticated GETs to fixed 127.0.0.1 ports with a short timeout. It never
 * starts, installs, downloads or loads anything, never follows redirects, and never sends credentials.
 *
 * Identity is NOT verified: several runtimes share default ports, so a hit is reported as candidates and the
 * user declares the type when connecting it.
 */
export interface RuntimeProbe { port: number; path: string; kind: "OPENAI_MODELS" | "OLLAMA_TAGS"; candidates: string[] }

export const RUNTIME_PROBES: readonly RuntimeProbe[] = [
  { port: 11434, path: "/api/tags", kind: "OLLAMA_TAGS", candidates: ["ollama"] },
  { port: 1234, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["lm-studio"] },
  { port: 8000, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["vllm"] },
  { port: 8080, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["llama-cpp", "localai", "text-generation-inference"] },
  { port: 1337, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["jan"] },
  { port: 5001, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["koboldcpp"] },
  { port: 30000, path: "/v1/models", kind: "OPENAI_MODELS", candidates: ["sglang"] },
];

export interface DetectedRuntime {
  endpoint: string;
  baseUrl: string;
  candidates: string[];
  modelCount: number;
  models: string[];
  identityVerified: false;
  scope: "API_HOST_LOOPBACK";
}

export type ProbeFetch = (url: string, init: { signal: AbortSignal; redirect: "error"; headers: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const MAX_MODELS_LISTED = 50;

/** Returns null when the body is not a recognisable model list (so an unrelated web server is never reported). */
function modelIds(kind: RuntimeProbe["kind"], body: unknown): string[] | null {
  if (typeof body !== "object" || body === null) return null;
  const list = kind === "OLLAMA_TAGS" ? (body as { models?: unknown }).models : (body as { data?: unknown }).data;
  if (!Array.isArray(list)) return null;
  return list
    .map((item) => (typeof item === "object" && item !== null ? (kind === "OLLAMA_TAGS" ? (item as { name?: unknown }).name : (item as { id?: unknown }).id) : undefined))
    .filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 160);
}

export async function detectLocalRuntimes(options: { probes?: readonly RuntimeProbe[]; fetchImpl?: ProbeFetch; timeoutMs?: number; host?: string } = {}): Promise<DetectedRuntime[]> {
  const probes = options.probes ?? RUNTIME_PROBES;
  const fetchImpl = options.fetchImpl ?? ((url, init) => fetch(url, init) as ReturnType<ProbeFetch>);
  const timeoutMs = Math.min(Math.max(options.timeoutMs ?? 800, 100), 3000);
  const host = options.host ?? "127.0.0.1";
  if (host !== "127.0.0.1") throw new Error("LOCAL_DETECTION_LOOPBACK_ONLY");
  const results = await Promise.all(probes.map(async (probe): Promise<DetectedRuntime | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`http://${host}:${probe.port}${probe.path}`, { signal: controller.signal, redirect: "error", headers: { accept: "application/json" } });
      if (!response.ok) return null;
      const ids = modelIds(probe.kind, await response.json().catch(() => null));
      if (ids === null) return null;
      return {
        endpoint: `${host}:${probe.port}`,
        baseUrl: `http://${host}:${probe.port}/v1`,
        candidates: probe.candidates,
        modelCount: ids.length,
        models: ids.slice(0, MAX_MODELS_LISTED),
        identityVerified: false,
        scope: "API_HOST_LOOPBACK",
      };
    } catch { return null; } finally { clearTimeout(timer); }
  }));
  return results.filter((item): item is DetectedRuntime => item !== null);
}
