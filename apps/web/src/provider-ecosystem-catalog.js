// Ecosystem coverage inventory. Catalog membership is not proof of a working
// connector, free quota, pricing, availability, or upstream compatibility.
// Imported ecosystem lists are discovery leads only; each entry remains unverified.\n// A provider becomes executable only after its connector and model offer pass
// protocol, auth, terms, pricing, quota, privacy and security verification.
export const ecosystemCatalog = Object.freeze([
  { category: "Coding-agent clients", kind: "CLIENT", names: ["Claude Code","Codex CLI","Cline","OpenCode","Qwen Code","Roo Code","Goose","DeepSeek Harness","Crush","Kilo","MiMo Code","OpenClaw","Reasonix","Pi","Hermes","ZCode","Cursor"] },
  { category: "API gateways and aggregators", kind: "GATEWAY", names: ["OpenRouter","Vercel AI Gateway","Cloudflare AI Gateway","Eden AI","Requesty","Portkey","Unify","AI/ML API","CometAPI","OpenCode Zen","Helicone","LiteLLM","Atlas Cloud","WaveSpeedAI","fal.ai","Replicate","Hugging Face Inference Providers","Nexos.ai","DevPass","OpenAI-compatible API"] },
  { category: "Self-hosted API gateways", kind: "SELF_HOSTED_GATEWAY", names: ["OmniRoute","FreeLLMAPI","New API","One API","Bifrost","GPT-Load","Portkey Gateway","CLIProxyAPI","9Router","Manifest","AxonHub","Otari","Plano","Semantic Router","APIPark","AI Proxy","TensorZero","OpenGateLLM","RelayPlane","MCPJungle","agentgateway","OptiLLM","OpenProxyAI","LLM Gateway","GoModel","Respan Gateway","ThinkWatch","Shepherd Model Gateway","Traceloop Hub","LLM-API-Key-Proxy","YoloRouter","LLMIO","AISIX","NadirClaw","TokenHub","AI Suite","Kaeso","CPA-Manager-Plus","metapi","Claude Code Router","opencodex"] },
  { category: "Direct model providers", kind: "DIRECT_PROVIDER", names: ["OpenAI","Anthropic","Google AI","DeepSeek","Mistral AI","xAI","Cohere","AI21 Labs","Z.ai","Moonshot AI","MiniMax","Alibaba Cloud","Baidu AI","Tencent AI","ByteDance","Xiaomi","Reka AI","Upstage","Naver AI","Sarvam AI","Writer","Aleph Alpha","Liquid AI","Inception Labs"] },
  { category: "Inference providers", kind: "INFERENCE_PROVIDER", names: ["Groq","Cerebras","SambaNova","Together AI","Fireworks AI","DeepInfra","Novita AI","SiliconFlow","Nebius AI","Baseten","FriendliAI","Hyperbolic","Featherless AI","Chutes","NVIDIA NIM","Hugging Face","Cloudflare Workers AI","RunPod","Modal","Lepton AI","Parasail","OVHcloud AI","Scaleway AI"] },
  { category: "Cloud AI platforms", kind: "CLOUD_PLATFORM", names: ["Amazon Bedrock","Microsoft Azure AI Foundry","Google Vertex AI","IBM watsonx","Oracle OCI Generative AI","Databricks","Snowflake Cortex","Alibaba Cloud Model Studio","Tencent Cloud","Tencent Hunyuan","Baidu AI Cloud","Huawei Cloud ModelArts","Yandex Cloud AI Studio","DigitalOcean Gradient AI"] },
  { category: "Local model servers", kind: "LOCAL_RUNTIME", names: ["Ollama","LM Studio","LocalAI","vLLM","llama.cpp","Jan","KoboldCpp","Text Generation Inference","MLC LLM","SGLang","Petals"] },
  { category: "Image, video and audio providers", kind: "MEDIA_PROVIDER", names: ["fal.ai","Replicate","Runway","Kling AI","Luma AI","Pika","Stability AI","Black Forest Labs","Ideogram","Leonardo AI","Recraft","ElevenLabs","Cartesia","Deepgram","AssemblyAI","Speechmatics","PlayHT","Murf AI","Suno","Udio"] },
  { category: "API management and gateway infrastructure", kind: "API_MANAGEMENT", names: ["Kong","Apache APISIX","Tyk","Higress","Envoy","agentgateway","kgateway","MCP Context Forge","MCPJungle"] },
  { category: "FreeLLMAPI ecosystem sources (unverified)", kind: "FREELLMAPI_SOURCE", names: ["Google","Groq","Cerebras","NVIDIA","Mistral","OpenRouter","GitHub Models","Cohere","Cloudflare","Hugging Face","Z.ai","Ollama","Kilo","Pollinations","LLM7","OVH AI Endpoints","OpenCode Zen","AI Horde","NaraRouter","Aion Labs","Requesty","NavyAI","Agnes AI","Reka","SiliconFlow","Routeway","BazaarLink","AINative Studio"] },
]);

export const ecosystemCatalogItems = Object.freeze(
  ecosystemCatalog.flatMap((group) => group.names.map((name) => Object.freeze({
    id: `${group.kind.toLowerCase()}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
    name,
    category: group.category,
    kind: group.kind,
    integrationStatus: "CATALOG_ONLY",
    billingClass: "UNKNOWN",
    verificationState: "UNVERIFIED",
  }))),
);

export const ecosystemCatalogUniqueCount = new Set(ecosystemCatalogItems.map((item) => item.name)).size;
