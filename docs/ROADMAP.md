# Roadmap

This roadmap is ordered by release dependencies. A feature is complete only when its implementation, tests, documentation, and acceptance evidence are present.

## P0 — Stabilize the existing platform

- Complete the current system CLI symlink and backup hardening review.
- Close real-provider inference and authenticated browser acceptance.
- Verify provider credentials, free-only policy, quota accounting, and privacy metadata end to end.
- Complete clean-host installation, upgrade, backup, restore, and uninstall acceptance.
- Keep the current pre-release warning until all release gates are evidenced.

## P1 — NPM distribution and developer SDK

- Publish `@online-life/free-ai-platform` as a cross-platform CLI bootstrap and lifecycle manager, with the executable `free-ai`.
- Provide `npx` usage, pinned release downloads, checksums/signatures, rollback, and idempotent upgrades.
- Publish a typed JavaScript/TypeScript SDK over the existing API and gateway contracts.
- Add npm pack/content audits, Linux/macOS/Windows install tests, and provenance/SBOM.
- Keep the root workspace private; only the dedicated distribution packages are publishable.

## P2 — Free-provider ecosystem and quota-aware routing

- Extend the current provider adapter registry with native adapters where generic OpenAI compatibility is insufficient.
- Add verified provider/model catalog metadata, official evidence URLs, verification timestamps, and expiry.
- Add per-account key health, quota reservation/settlement, cooldowns, Retry-After, circuit breakers, and safe failover.
- Add transparent routing explanations, task capability matching, and usage ledgers.
- Support Ollama, LM Studio, llama.cpp server, and vLLM local inference.
- Preserve strict free-only defaults; unknown, stale, trial, and paid offers remain separately classified.
- Never bypass provider terms, account limits, or rate limits.

## P3 — Desktop applications

- Build a Tauri 2 desktop shell using the shared web UI and existing API contracts.
- Add first-run wizard, local lifecycle management, logs, diagnostics, system tray, and safe updater.
- Integrate OS credential stores and keep secrets out of renderer/browser storage.
- Build signed Windows, macOS, and Linux packages and verify on actual hosts.
- First release may use Docker Engine/Desktop as a clearly disclosed prerequisite; a bundled local runtime is a separate later milestone.

## P4 — Production release

- Complete threat model, SSRF and update-channel review, migration rollback, restore drills, supported-OS matrix, load tests, and observability.
- Publish signed, versioned artifacts with SBOM and provenance.
- Close all release gates in [current status](STATUS.md) before stable 1.0.

## Long-horizon ambition

The 100-trillion-token objective is an aggregate usage ambition, not a guaranteed free allocation. The dashboard must separate verified hosted-free tokens, local inference tokens, and trial/promotional/paid usage. Only measured provider usage is counted as actual tokens; estimates must be labeled. See [Product Expansion Specification](PRODUCT-EXPANSION-SPEC.md).

## Not claimed

- No unlimited or guaranteed third-party free quota.
- No paid inference hidden inside a free route.
- No account farming, key rotation to evade limits, or provider-policy circumvention.
- No stable production status until the required evidence is attached to a release.
