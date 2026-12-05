import { SYSTEM_FLAVORS } from "../providers/gateway-systems";
import type { CatalogEntry } from "./catalog.types";

/** Finer system taxonomy; each type has its own lifecycle and adapter family. */
export const SYSTEM_TYPES = [
  "GATEWAY_SOFTWARE", "HOSTED_GATEWAY", "DIRECT_PROVIDER", "INFERENCE_PROVIDER", "LOCAL_RUNTIME",
  "CLOUD_AI_PLATFORM", "CODING_AGENT", "MEDIA_PROVIDER", "API_INFRASTRUCTURE", "MCP_SERVER", "CLIENT_TOOL",
] as const;
export type SystemType = (typeof SYSTEM_TYPES)[number];

/** Truthful lifecycle. Nothing is above UNIT_TESTED unless a real (non-mock) check was recorded, and none was. */
export const INTEGRATION_STATUSES = [
  "DISCOVERED", "UNDER_REVIEW", "SUPPORTED", "IMPLEMENTED", "UNIT_TESTED", "INTEGRATION_TESTED",
  "VERIFIED", "DEGRADED", "UNAVAILABLE", "DEPRECATED", "REJECTED",
] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];

export const KEY_REQUIREMENTS = ["NO_KEY_POSSIBLE", "CUSTOMER_KEY", "DEPENDS_ON_UPSTREAM", "NOT_APPLICABLE", "UNKNOWN"] as const;
export type KeyRequirement = (typeof KEY_REQUIREMENTS)[number];

/** Adapter code that actually exists in this repository. */
export type AdapterFamily =
  | "OPENAI_COMPATIBLE_CONNECTION"   // generic OpenAI-compatible adapter (health, discovery, free-only execution)
  | "LOCAL_RUNTIME_DETECTOR"          // loopback probe + connect through the generic adapter
  | "CODING_AGENT_DETECTOR"           // PATH detection only; no execution
  | "NATIVE_PROVIDER_ADAPTER"         // vendor-specific adapter (Anthropic, Gemini, Cohere, Bedrock); mock-tested only
  | "NONE";

export type BlockedOn = "AWAITING_USER_CREDENTIALS" | "AWAITING_RUNTIME_APPROVAL" | "ADAPTER_NOT_IMPLEMENTED" | "IDENTITY_RESEARCH_REQUIRED" | null;

export interface IntegrationRecord {
  systemType: SystemType;
  keyRequirement: KeyRequirement;
  adapterFamily: AdapterFamily;
  status: IntegrationStatus;
  /** Why the status is what it is. */
  statusBasis: string;
  /** Mock/loopback tests are recorded apart from real-provider verification. */
  verification: { mockTested: boolean; realVerified: false };
  blockedOn: BlockedOn;
}

/** Runtimes the loopback detector knows (see local-runtime-detector.ts). Kept in step by a test. */
export const DETECTABLE_RUNTIMES: ReadonlySet<string> = new Set(["ollama", "lm-studio", "vllm", "llama-cpp", "localai", "jan", "koboldcpp", "sglang", "text-generation-inference"]);
/** CLIs the PATH detector knows (see coding-agent-detector.ts). */
export const DETECTABLE_AGENTS: ReadonlySet<string> = new Set(["claude-code", "codex-cli", "opencode", "goose", "crush", "qwen-code", "cline", "cursor"]);

const HOSTED_GATEWAY_IDS = new Set(["openrouter", "vercel-ai-gateway", "cloudflare-ai-gateway", "eden-ai", "requesty", "portkey", "unify", "ai-ml-api", "cometapi", "opencode-zen", "helicone", "litellm", "atlas-cloud", "wavespeedai", "fal-ai", "replicate", "hugging-face", "nexos-ai", "devpass"]);

function systemTypeOf(entry: CatalogEntry): SystemType {
  const has = (c: CatalogEntry["categories"][number]) => entry.categories.includes(c);
  if (has("CODING_CLIENT")) return "CODING_AGENT";
  if (has("LOCAL_SERVER")) return "LOCAL_RUNTIME";
  if (has("SELF_HOSTED_GATEWAY")) return "GATEWAY_SOFTWARE";
  if (has("MCP_A2A_GATEWAY")) return "MCP_SERVER";
  if (has("API_MANAGEMENT_GATEWAY")) return "API_INFRASTRUCTURE";
  if (has("CLOUD_PLATFORM")) return "CLOUD_AI_PLATFORM";
  if (has("API_AGGREGATOR")) return HOSTED_GATEWAY_IDS.has(entry.id) || entry.accessModel === "PLATFORM_ACCESS" ? "HOSTED_GATEWAY" : has("MEDIA_PROVIDER") ? "MEDIA_PROVIDER" : "HOSTED_GATEWAY";
  if (has("MEDIA_PROVIDER") && !has("DIRECT_PROVIDER") && !has("INFERENCE_PROVIDER")) return "MEDIA_PROVIDER";
  if (has("INFERENCE_PROVIDER")) return "INFERENCE_PROVIDER";
  if (has("DIRECT_PROVIDER")) return "DIRECT_PROVIDER";
  return entry.accessModel === "CLIENT_TOOL" ? "CLIENT_TOOL" : "HOSTED_GATEWAY";
}

function keyRequirementOf(type: SystemType, entry: CatalogEntry): KeyRequirement {
  switch (type) {
    case "LOCAL_RUNTIME": return "NO_KEY_POSSIBLE";
    case "GATEWAY_SOFTWARE": return "DEPENDS_ON_UPSTREAM";
    case "API_INFRASTRUCTURE": return "NOT_APPLICABLE";
    case "DIRECT_PROVIDER": case "INFERENCE_PROVIDER": case "CLOUD_AI_PLATFORM": case "MEDIA_PROVIDER": return "CUSTOMER_KEY";
    case "HOSTED_GATEWAY": return entry.accessModel === "PLATFORM_ACCESS" ? "UNKNOWN" : "CUSTOMER_KEY";
    default: return "UNKNOWN";
  }
}

/** Catalog ids that have a native adapter in providers/native-adapters.ts. */
const NATIVE_ADAPTER_ENTRIES: ReadonlySet<string> = new Set(["anthropic", "google-ai", "cohere", "amazon-bedrock"]);

/** Derived from what the repository really contains, never from the directory text. */
export function integrationRecordOf(entry: CatalogEntry): IntegrationRecord {
  const systemType = systemTypeOf(entry);
  const keyRequirement = keyRequirementOf(systemType, entry);
  const flavor = SYSTEM_FLAVORS.has(entry.id);
  const detectableRuntime = systemType === "LOCAL_RUNTIME" && DETECTABLE_RUNTIMES.has(entry.id);
  const detectableAgent = systemType === "CODING_AGENT" && DETECTABLE_AGENTS.has(entry.id);
  const openAiCompatible = entry.presetKey !== null || flavor;
  const nativeAdapter = NATIVE_ADAPTER_ENTRIES.has(entry.id);

  let adapterFamily: AdapterFamily = "NONE";
  let status: IntegrationStatus = "DISCOVERED";
  let statusBasis = "Listed in the owner directory; no adapter code for this system.";
  let mockTested = false;
  let blockedOn: BlockedOn = "ADAPTER_NOT_IMPLEMENTED";

  if (nativeAdapter) {
    adapterFamily = "NATIVE_PROVIDER_ADAPTER"; status = "UNIT_TESTED"; mockTested = true;
    statusBasis = "A vendor-specific adapter (text chat, streaming where the API offers it) is implemented from public vendor documentation and tested against mock upstreams only; never run against the real service.";
    blockedOn = "AWAITING_USER_CREDENTIALS";
  } else if (detectableRuntime) {
    adapterFamily = "LOCAL_RUNTIME_DETECTOR"; status = "UNIT_TESTED"; mockTested = true;
    statusBasis = "Loopback detection and the generic OpenAI-compatible connection are implemented and tested against mock servers only; never run against this software.";
    blockedOn = "AWAITING_RUNTIME_APPROVAL";
  } else if (flavor) {
    adapterFamily = "OPENAI_COMPATIBLE_CONNECTION"; status = "UNIT_TESTED"; mockTested = true;
    statusBasis = "Declared-identity connection, discovery, health and free-only policy are implemented and tested against mock servers only; never run against this software.";
    blockedOn = "AWAITING_RUNTIME_APPROVAL";
  } else if (detectableAgent) {
    adapterFamily = "CODING_AGENT_DETECTOR"; status = "IMPLEMENTED"; mockTested = true;
    statusBasis = "Executable detection on PATH is implemented and tested with fake executables; task execution is not implemented.";
    blockedOn = "AWAITING_RUNTIME_APPROVAL";
  } else if (openAiCompatible && systemType !== "CODING_AGENT" && systemType !== "API_INFRASTRUCTURE" && systemType !== "MCP_SERVER") {
    adapterFamily = "OPENAI_COMPATIBLE_CONNECTION"; status = "IMPLEMENTED";
    statusBasis = "A preset configures the generic OpenAI-compatible adapter. Provider-specific behavior is unverified; no provider-specific adapter exists.";
    blockedOn = "AWAITING_USER_CREDENTIALS";
  } else if (entry.needsIdentityResearch) {
    status = "UNDER_REVIEW"; statusBasis = "The directory flags this entry's identity for research."; blockedOn = "IDENTITY_RESEARCH_REQUIRED";
  } else if (keyRequirement === "CUSTOMER_KEY" && systemType !== "MEDIA_PROVIDER" && systemType !== "CLOUD_AI_PLATFORM") {
    statusBasis = "No preset or adapter yet. If the provider exposes an OpenAI-compatible endpoint it can be added as a custom connection, but that is not verified here.";
    blockedOn = "ADAPTER_NOT_IMPLEMENTED";
  }
  return { systemType, keyRequirement, adapterFamily, status, statusBasis, verification: { mockTested, realVerified: false }, blockedOn };
}
