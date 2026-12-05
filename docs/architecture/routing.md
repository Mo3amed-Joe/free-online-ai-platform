# Free-first routing

![Model routing](../diagrams/model-routing.svg)

```mermaid
flowchart LR
  A[Request] --> B[Authenticate + authorize]
  B --> C[Resolve provider and model]
  C --> D{Free-only check}
  D -- FREE_* or LOCAL --> E{Provider AVAILABLE<br/>within 5 min?}
  D -- unknown / trial / paid --> X[Blocked: MODEL_BLOCKED_BY_FREE_ONLY_POLICY]
  E -- yes --> F[Decrypt key in memory, call adapter]
  E -- no --> Y[Blocked: PROVIDER_HEALTH_CHECK_REQUIRED]
  F --> G[Record usage + routing decision]
```

## What is implemented

- The unified gateway accepts an explicit provider and model. `POST /api/v1/projects/{id}/ai/execute` selects a model automatically by route mode and falls back (up to 2) on retryable errors, including quota exhaustion, only before any output was streamed. `POST /api/v1/models/route-preview` previews a selection without calling a provider. Fallback never crosses to a paid offer.
- Eligibility is decided **per model offer**, not per provider. A provider can have free and paid models; only free ones pass.
- Cost classes: `FREE_VERIFIED`, `FREE_LIMITED`, `FREE_TRIAL`, `PAID`, `LOCAL`, `SUBSCRIPTION_REQUIRED`, `UNKNOWN_COST`. Only free and local classes can pass the free route. Anything unknown is treated as blocked.
- Every executed request stores a **routing decision** in `provider_usage.metadata.decision`: requested model, resolved model, gateway, provider key, access mode, billing source, cost class, policy and reason. It never contains credentials.

## What is not implemented

- Budgets and spend controls; balancing by vendor-reported remaining quota (only operator-declared limits are enforced).
- The separate paid section. Policy: its own opt-in, budget, agents and accounting; a free route never silently falls back to paid.
- Streaming for Bedrock (non-streaming only).
