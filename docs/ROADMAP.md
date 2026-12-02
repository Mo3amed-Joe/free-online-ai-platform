# Roadmap

## Implemented in the current mainline / Phase B pull request

- Phase A provider ecosystem contracts merged to `main` in PR #15.
- Phase B adds FreeLLMAPI ready-model discovery through the local OpenAI-compatible adapter, route-header attribution, normalized usage metadata and policy checks that do not mistake a self-hosted gateway for free upstream inference.
- User-owned generic OpenAI-compatible gateway presets for FreeLLMAPI, LiteLLM, Bifrost, OpenRouter, Ollama, LM Studio, vLLM and SGLang.
- Database-backed WorkflowRun leases with expiry, fencing tokens, heartbeat renewal and fenced state updates.
- A constrained model-only AGENT workflow step requiring an active evaluated agent version and Free-Only/privacy-approved model routing.
- Agent tool execution remains deliberately blocked until the server-enforced tool-grant and isolated Runtime bridge is complete.

## Remaining provider and connector work

- Persistent atomic quota ledger with independent budgets/reservations for provider credential, provider/model, user, agent, project and tenant; reconcile FreeLLMAPI `/v1/usage` snapshots, reset semantics and logical request records. The current `ProviderQuotaService` is not wired into the gateway and limited-quota providers are blocked.
- Live smoke tests against user-owned FreeLLMAPI, LiteLLM and Bifrost instances; no credentials or endpoints are assumed. Add dedicated NVIDIA, Google AI Studio and Cloudflare Workers AI connectors only after protocol/auth/terms/region/quota validation.
- Native LiteLLM/Bifrost management and usage APIs beyond generic OpenAI-compatible inference.
- Hosted Cloudflare AI Gateway, Vercel AI Gateway and Portkey connectors with account-specific auth, terms, region and usage review.
- Native Anthropic, Gemini, OpenAI Responses, image/audio/video, streaming, reranking and MCP adapters; generic presets do not imply native protocol support.
- Connector version/terms/region evidence, disable/rollback controls and production eligibility indicators.

## Remaining agent and workforce work

- Durable queue/outbox dispatch, independent worker service, graceful shutdown/drain and recovery of abandoned runs.
- Checkpointing within long-running tasks, resumable Runtime jobs, distributed cancellation and per-tenant fairness/concurrency budgets.
- Server-enforced delegated tool grants, approval-aware tool invocation and isolated Runtime execution for agents.
- Team planning/DAG orchestration, typed handoffs, artifact review, worker assignment, SLA/resource budgets and agent-to-agent evaluation.
- End-to-end multi-replica acceptance tests, security tests and production observability.

## Freelance workspace

- The current repository has project/task/agent/workflow/runtime foundations, not a complete freelance marketplace.
- Still required: talent profiles, service listings, client briefs, proposals, immutable contract versions, change orders, milestones, submissions, reviews, assignments, time tracking, invoices, ledger, payments, disputes, moderation and reputation.
- Build internal human/agent workforce and contract/milestone delivery first. Payment, escrow, KYC and payouts require provider, jurisdiction, tax, consumer-protection and legal approval. AI agents must never accept legal contracts, approve payouts or resolve disputes.

## Release gates

- Do not merge until required CI, CodeQL and Dependency Audit checks pass on the final PR head and a human code review is complete.
- Do not claim production-ready without database migration acceptance, multi-tenant and multi-replica tests, provider contract tests, live opt-in smoke tests, installer-backed deployment checks and monitoring/rollback.
- No live endpoint, credential, user machine or external account is assumed to be available in this repository workflow.
