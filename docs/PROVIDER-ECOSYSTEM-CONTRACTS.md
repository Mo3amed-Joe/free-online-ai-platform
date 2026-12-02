# Provider Ecosystem Contracts — Phase A

Status: **Contract baseline added; persistence and routing integration remain gated.**

## Design boundary

The current `ProviderConnection`, `ProviderModel`, `ProviderAdapterRegistry`,
`UnifiedGatewayService`, and `ProviderUsage` remain the single execution and
persistence path. This phase adds versioned, validated metadata contracts; it
does not create a parallel provider registry or a second gateway.

The contracts are intended to live in the existing JSON metadata fields until
a later migration is justified by query patterns and a backward-compatible
migration plan.

## Normalized offer metadata

Each provider/model offer can describe:

- Billing class: `FREE_PERMANENT`, `FREE_LIMITED`, `TRIAL_CREDIT`,
  `PAID`, `SELF_HOSTED`, or `UNKNOWN`.
- Verification state, evidence URLs, capture time, verification time, and
  expiry time.
- Account prerequisites and regional availability.
- Published RPM/TPM/RPD/TPD/concurrency limits and observed quota windows.
- Model capabilities and privacy/training/retention declarations.
- Provenance: direct provider, aggregator, or local runtime, including
  upstream provider/model/account references where known.

A verified offer requires evidence plus a bounded verification lifetime.
A `FREE_PERMANENT` classification is rejected unless the record is verified.
Absence of a quota value means **unknown**, not unlimited.

A model can submit this contract through the dedicated top-level `ecosystem`
field in the existing model-definition API. The management service persists it
inside the existing model `metadata` JSON field and preserves older metadata
when legacy clients update a model without sending the new field.

The normalized offer is mapped into the legacy execution-policy columns:
verified permanent-free offers map to the existing verified-free state;
verified limited offers map to the existing limited state (which remains
blocked until quota enforcement is implemented); trials and paid offers
remain blocked by the free-only gateway; stale or unverified hosted offers
are downgraded to `UNKNOWN`. Self-hosted offers are accepted only for an
explicit local provider connector.

## Usage attribution and the 100T objective

Usage is classified independently as hosted-free, local, trial/promotional,
paid, or unknown. Measurement is provider-reported, local-runtime-reported,
estimated, or unavailable.

Aggregator records preserve upstream provider/model identifiers and a root
request ID. The accounting layer must count one logical inference once; it
must not count both the aggregator hop and its upstream provider as two
separate model generations. If upstream attribution is unavailable, the
record remains explicitly unattributed rather than being silently merged.

Only measured usage belongs in measured totals. Estimates remain estimates.
Local inference, promotional/trial usage, and paid usage are separate from
verified hosted-free usage.

## Quota semantics

A quota window records its type, limit, optional used/remaining values,
observation time, optional reset timestamp, and optional timezone. If both
used and remaining are supplied, they must reconcile to the limit. A missing
reset timestamp is unknown; the platform must not invent a reset schedule.

## Security and tenancy

These schemas contain metadata only. Credentials remain in the existing
encrypted secret vault and are never accepted by these contracts. Existing
tenant/project scoping, authorization, audit logging, SSRF controls, and
free-only execution policy remain authoritative.

No account creation automation, credential sharing, quota evasion, or
cross-account rate-limit circumvention is permitted.

## Acceptance tests in this phase

- Verified offers require evidence and an expiry.
- Unverified offers cannot claim permanent-free status.
- Quota observations reconcile.
- Aggregator usage preserves upstream provenance.
- Local and hosted usage cannot be mislabeled as each other.
- Trial, paid, local, and hosted-free usage remain distinct.

## Next implementation gates

1. Map existing provider/model JSON metadata to these schemas with tolerant
   reads for legacy records.
2. Add provider-account and aggregator source references only where current
   tenancy/credential ownership permits.
3. Add quota reservation/settlement with transactional concurrency tests.
4. Add idempotent usage deduplication based on root request/upstream identity.
5. Integrate native provider adapters only after protocol-specific contract
   tests and opt-in live smoke tests exist.
