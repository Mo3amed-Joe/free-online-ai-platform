# Freelance Workspace and Human-Agent Workforce

Status: **Target domain specification and current-state gap assessment.** The repository has tenant/project/task/requirements, agent, workflow, Runtime and artifact foundations. It does not yet contain a complete freelance marketplace domain: profiles, listings, proposals, contracts, escrow, invoices, payouts, disputes and reputation are absent. Project tasks alone are not a freelancer system.

## 1. Product boundary

The Freelance Workspace is a governed work marketplace and delivery system. It supports human freelancers and teams, AI workers/agents, mixed delivery teams, internal work allocation and external client projects, milestones, reviews, time tracking and delivery evidence.

It is not a payment processor, bank, escrow custodian or identity-verification provider. These require external integrations and legal/regional approval.

## 2. Bounded contexts

### Talent and workforce profiles
Human profile, skills, languages, portfolio, verified credentials, availability, visibility, consent and lifecycle. Agent worker profiles include capabilities, model/tool requirements and evaluation evidence. Team profiles include membership and availability.

### Service catalog and discovery
Service listing/gig, scope, exclusions, deliverables, price model and lead time; categories and search; client brief and requirements; matching by capability, capacity, quality, price and risk; explainable recommendations and conflict-of-interest handling.

### Proposals and contracting
Invitation, proposal, quote, revisions and negotiation history; contract, statement of work, acceptance criteria and change orders; milestones, due dates, dependencies and cancellation terms; human sign-off; immutable contract versions and audit history.

### Delivery and collaboration
Project workspace linked to existing Project; tasks linked to existing ProjectTask; human/agent assignment and handoff; files linked to existing ProjectFile/StoredObject; comments, reviews, time entries and activity; acceptance evidence and change requests.

### Commercial operations
Invoice, credit note, tax fields, fee schedule, payment intent, escrow provider reference, payout request/status, refund, dispute and chargeback; platform fee and seller earnings ledger. Use append-only double-entry ledger entries, never mutable balance-only accounting.

### Trust and safety
Optional third-party KYC; legally required region/sanctions checks; fraud signals; dispute evidence and moderation; authentic reviews; privacy/retention/deletion; worker classification and local labor/tax compliance.

## 3. Contract and project lifecycle

DRAFT -> PROPOSED -> NEGOTIATING -> ACCEPTED -> ACTIVE -> DELIVERY_REVIEW -> COMPLETED

Alternative states: DECLINED, WITHDRAWN, CANCELLED, DISPUTED, ON_HOLD, EXPIRED.

A contract cannot become ACCEPTED through an AI worker action. A human with contract authority approves the exact immutable version. Scope changes require an approved change order.

Milestone lifecycle:
PENDING -> READY -> IN_PROGRESS -> SUBMITTED -> IN_REVIEW -> ACCEPTED

Alternative states: REVISION_REQUESTED, REJECTED, BLOCKED, CANCELLED.

A milestone is never financially released merely because an agent reports completion. Acceptance requires defined evidence and an authorized client decision.

## 4. Human and AI worker assignment

Assignments distinguish HUMAN, AGENT and TEAM worker kinds. Each records assignee identity/type; project/task/contract/milestone scope; capability-match evidence; delegated permissions; due date/SLA; cost/resource budget; accepted scope and deliverables; status; heartbeat for agents or availability for humans; review and handoff records.

AI agents cannot represent themselves as human freelancers, impersonate a verified person, accept legal contracts, approve payments or resolve disputes.

## 5. Data model direction

Add domain records only after migration and tenancy review:
TalentProfile, TalentSkill, PortfolioItem, AvailabilityWindow; ServiceListing, ServiceCategory, ClientBrief, MatchRecommendation; Proposal, ProposalRevision, Contract, ContractVersion, ChangeOrder; Milestone, MilestoneSubmission, ReviewDecision; WorkAssignment, TimeEntry, WorkLog, Handoff; Invoice, InvoiceLine, PaymentIntent, EscrowReference, Payout; LedgerAccount, LedgerEntry, Refund, Dispute, DisputeEvidence; ReputationReview, VerificationRecord, ModerationCase.

All records carry tenant scope and explicit ownership. Cross-tenant marketplace discovery uses a separately reviewed public projection/search index; it must not query private project tables directly.

Financial records use append-only double-entry semantics, integer minor currency units, ISO currency codes, idempotency keys, reconciliation IDs and explicit reversals. Never store money as floating point.

## 6. Permission matrix

- Freelancer: manage own public profile, listings and proposals; access only awarded contracts/projects.
- Client: create briefs, invite talent, approve contract versions, accept/reject milestone submissions.
- Project manager: assign tasks and coordinate delivery within contract scope.
- Agent worker: execute delegated tasks; cannot create legal commitments, alter fees, approve payouts or close disputes.
- Reviewer: inspect submissions and record decisions within assigned scope.
- Finance operator: issue invoices/refunds/payouts only under policy and dual-control thresholds.
- Moderator: review trust/safety cases without unrestricted access to private work.
- Platform administrator: manage configuration, not silently alter contract history or ledger entries.

Sensitive actions require explicit permission, step-up authentication where available, immutable audit and dual control for financial actions.

## 7. External integrations

Use pluggable adapters:
- payments: choose a provider adapter per launch country only after platform eligibility, KYC, settlement, chargeback and marketplace rules are verified. For an Egypt-first launch, evaluate Paymob Marketplace plus Paymob Payouts as the initial candidate; retain Stripe Connect and Adyen for Platforms only for eligible platform entities/markets.
- identity: optional KYC provider;
- e-signature: document integrity and signature evidence;
- tax/invoicing: jurisdiction-specific adapter;
- notifications: existing notification engine with consent and delivery records;
- search: public talent projection with abuse controls;
- calendar: availability sync with explicit scopes.

Payment-provider availability does not prove escrow legality. Paymob's Marketplace product describes marketplace/split-payment capabilities, and its Payout API documents Egypt, UAE and KSA coverage subject to account-manager onboarding, legal agreement, staging and technical approval. This is not an escrow guarantee. Stripe's current global availability list does not include Egypt; Adyen for Platforms' published supported-country list also does not list Egypt. A foreign-incorporated platform entity may have different eligibility and must be assessed separately. Do not advertise escrow or instant payouts until provider contract, geography and operating model are confirmed.

## 8. MVP sequence

1. Internal workforce: talent/agent profiles, skills, assignments, timesheets, deliverables, reviews and project-linked milestones. No payment custody.
2. Client/freelancer contracts: briefs, proposals, contract versions, change orders, milestone acceptance and audit.
3. Commercial ledger: invoices, fee calculation, payment intents and reconciliation with a qualified provider.
4. Trust and marketplace: public discovery, verification, disputes, moderation and reputation.
5. Automation: AI matching, proposal drafting, project planning and agent execution under human approval.

## 9. Payment-provider market notes

- Egypt-first candidate: [Paymob Marketplace](https://paymob.com/en/marketplace) for marketplace/split-payment flows and [Paymob Payout API](https://developers.paymob.com/egypt/payouts/overview) for approved disbursement use cases. Confirm the actual marketplace contract, fees, recipient onboarding, payout settlement, refunds and chargebacks directly with Paymob before implementation.
- Global expansion: [Stripe Connect availability](https://stripe.com/global) and [Adyen for Platforms supported countries](https://docs.adyen.com/platforms/platform-setup/supported-countries/) must be checked against the platform legal entity and recipient countries. Do not assume Egypt is eligible.
- Never implement an internal escrow balance or custody flow without jurisdiction-specific legal advice and a licensed provider contract.

## 10. Release gates

Do not call this production-ready until schema/migrations and tenant isolation pass; contract acceptance/scope changes/audit pass; agents cannot sign/approve/settle; financial ledger reconciliation and idempotency pass; payment/KYC/legal checks pass for each launch country; dispute/refund/chargeback workflows pass; privacy/retention/deletion pass; authenticated UI E2E and monitoring pass.
