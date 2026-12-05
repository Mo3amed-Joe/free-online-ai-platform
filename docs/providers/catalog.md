# Provider and system directory

This page is the full inventory of **180 services** in 7 access types. Every entry is currently **directory-only** unless marked ◆ (a ready-made connection preset exists; 19 do); no entry has verified free-tier evidence yet, so none is routed as free until it is verified. Access type is the platform's classification and is not yet verified against each vendor. † = identity/product still needs research.

## Providers that issue you an API key (92)

You create an account with the company and paste the key into the platform. Includes direct model companies, inference hosts, cloud AI platforms, key-based aggregators and media APIs.

AI/ML API, AI21 Labs, Aleph Alpha, Alibaba Cloud, Amazon Bedrock, Anthropic, AssemblyAI, Atlas Cloud, Baidu AI, Baseten, Black Forest Labs, ByteDance, Cartesia, Cerebras ◆, Chutes, Cloudflare AI Gateway, Cloudflare Workers AI ◆, Cohere, CometAPI, Databricks, Deepgram, DeepInfra, DeepSeek ◆, DevPass †, DigitalOcean Gradient AI, Eden AI, ElevenLabs, fal.ai, Featherless AI, Fireworks AI ◆, FriendliAI, Google AI ◆, Google Vertex AI, Groq ◆, Helicone, Huawei Cloud ModelArts, Hugging Face Inference Providers, Hyperbolic, IBM watsonx, Ideogram, Inception Labs, Kling AI, Leonardo AI, Lepton AI, Liquid AI, Luma AI, Microsoft Azure AI Foundry, MiniMax, Mistral AI ◆, Modal, Moonshot AI, Murf AI, Naver AI, Nebius AI, Nexos.ai, Novita AI, NVIDIA NIM ◆, OpenAI ◆, OpenAI-compatible API, OpenRouter ◆, Oracle OCI Generative AI, OVHcloud AI, Parasail, Pika, PlayHT, Portkey, Recraft, Reka AI, Replicate, Requesty, RunPod, Runway, SambaNova, Sarvam AI, Scaleway AI, SiliconFlow, Snowflake Cortex, Speechmatics, Stability AI, Suno, Tencent AI, Together AI, Udio, Unify, Upstage, Vercel AI Gateway, WaveSpeedAI, Writer, xAI ◆, Xiaomi, Yandex Cloud AI Studio, Z.ai

## Access platforms (model access without your own key) (1)

Platforms that expose models themselves, possibly before you add any key. Kept separate from key providers because their limits, terms and availability are set by the platform, not by a key you own.

OpenCode Zen

## Gateway software you run (42)

Self-hosted gateways/routers. You supply the upstream keys; the platform can sit in front of or behind them.

9Router, agentgateway, AI Proxy, AI Suite, AISIX, APIPark, AxonHub, Bifrost ◆, Claude Code Router, CLIProxyAPI, CPA-Manager-Plus, FreeLLMAPI ◆, GoModel, GPT-Load, Kaeso †, LiteLLM Cloud ◆, LLM Gateway, LLM-API-Key-Proxy, LLMIO, Manifest, MCPJungle, metapi, NadirClaw, New API, OmniRoute ◆, One API, opencodex, OpenGateLLM, OpenProxyAI, OptiLLM, Otari, Plano, Portkey Gateway, RelayPlane, Respan Gateway, Semantic Router, Shepherd Model Gateway, TensorZero, ThinkWatch, TokenHub, Traceloop Hub, YoloRouter

## Local model servers (11)

Models running on your own machine.

Jan, KoboldCpp, llama.cpp, LM Studio ◆, LocalAI, MLC LLM, Ollama ◆, Petals, SGLang ◆, Text Generation Inference, vLLM ◆

## Coding clients (17)

Tools that consume a gateway endpoint. They are not model sources.

Claude Code, Cline, Codex CLI, Crush, Cursor, DeepSeek Harness †, Goose, Hermes, Kilo, MiMo Code †, OpenClaw, OpenCode, Pi, Qwen Code, Reasonix †, Roo Code, ZCode †

## API-management and MCP gateways (6)

General gateway infrastructure; not model sources.

Apache APISIX, Higress, kgateway, Kong AI Gateway, MCP Context Forge, Tyk

## Unclassified (11)

Named in a source list but not yet classified.

Agnes AI †, AI Horde, AINative Studio †, Aion Labs, BazaarLink †, GitHub Models, LLM7, NaraRouter †, NavyAI †, Pollinations, Routeway †

Browse and filter the same data from a running instance: `GET /api/v1/catalog/providers?accessModel=PLATFORM_ACCESS&category=API_AGGREGATOR&q=zen`.

---
Back to [documentation index](../README.md).
