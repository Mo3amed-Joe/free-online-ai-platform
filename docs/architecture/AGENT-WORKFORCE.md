# Agent Workforce and Orchestration Architecture

Status: **Constrained AGENT workflow execution and database-backed workflow leases implemented; full autonomous workforce remains incomplete.** A workflow can invoke an evaluated active agent through the existing smart model router. Workflow runs now use database-backed leases, expiry, fencing tokens, heartbeat renewal and fenced state writes. This is not yet a general-purpose worker pool or full tool-using team.

## 1. Existing foundations

The current runtime is not yet a complete autonomous agent workforce. The API can register/version/evaluate agents, and the workflow engine now supports a constrained AGENT step that calls the active evaluated agent through SmartModelRouterService. This step requires Free-Only and privacy-approved model selection, and it rejects agents with declared tools because a server-enforced tool-grant/runtime bridge is not yet connected. MODEL, TOOL, EXECUTION and NOTIFICATION workflow steps remain unavailable.

Current code includes tenant-scoped Agent and AgentVersion records; agent capabilities, allowed tools, schemas and configuration; version publication/activation; evaluation history; project-isolated memory; project tasks and dependencies; versioned workflows, persisted runs, approval checkpoints and traces; a model-only AGENT workflow executor; paired Runtime devices, project grants, isolated workspaces and runtime jobs; and a provider gateway with project scope, privacy approval and free-only policy. The workflow lease migration adds owner, expiry and monotonically increasing fencing token. A worker claims conditionally, renews its lease periodically, and all worker-owned state transitions require the same unexpired lease and fencing token. Pause/cancel invalidates the lease and signals an in-process active step; other replicas detect lease loss through heartbeat renewal.

These remain the source of truth. Do not create a second agent registry, task table, provider gateway or permission system.

## 2. Workforce entity model

Add explicit runtime concepts around existing Agent, ProjectTask, WorkflowRun and RuntimeJob:
- **Worker instance:** one running or scheduled execution of an immutable agent version.
- **Worker assignment:** task ownership, lease, deadline and resource budget.
- **Worker session:** resumable execution state and checkpoint pointer.
- **Tool grant:** narrowly scoped permission to invoke one tool/action.
- **Artifact:** versioned output linked to project/task/run.
- **Review:** automated checks plus human approval where required.
- **Handoff:** typed output, remaining work, assumptions, provenance and next owner.
- **Worker event:** append-only lifecycle event with actor, timestamp and trace correlation.

A worker identity is not a human identity and cannot inherit the user's full permissions. Every worker acts under a delegated, revocable, least-privilege grant.

## 3. Worker lifecycle

QUEUED -> CLAIMED -> INITIALIZING -> RUNNING -> VALIDATING -> SUCCEEDED

Alternative states: WAITING_APPROVAL, WAITING_INPUT, RETRY_WAIT, BLOCKED, FAILED, CANCELLED, EXPIRED.

Requirements:
- Claiming uses a database lease with expiry and fencing token. Implemented for WorkflowRun; other worker/Runtime job types still need equivalent claims.
- Every transition is transactional and append-only in event history.
- Retries are bounded, classified and idempotent.
- Workflow state is persisted after each completed step, so resume can skip completed steps after process restart. Mid-step model execution is not checkpointed; an interrupted step may need to run again and therefore must remain idempotent.
- Worker heartbeats detect abandoned leases.
- Cancellation propagates to the Runtime process and downstream tools.
- A worker cannot change its role, permissions, budget or acceptance criteria.
- Permission escalation is a request for an authorized human, never self-granted.

## 4. Agent team patterns

Reusable roles:
- Project Manager / Planner — requirements, decomposition and dependency planning.
- Researcher — evidence gathering and source verification.
- Architect — design decisions and constraints.
- Implementer — scoped code or artifact changes.
- Reviewer — independent review against acceptance criteria.
- Tester / QA — tests, coverage and reproducibility.
- Security Reviewer — threat model, secrets, supply chain and authorization.
- Documentation Worker — user and operator documentation.
- Operations Worker — deployment plans, health checks and incident diagnostics.
- Domain Specialist — project-specific knowledge and evaluation.

A team plan is a DAG, not an uncontrolled chat swarm. Agents exchange typed results through the workflow/task layer. Parallel execution is allowed only for independent tasks within project budgets.

## 5. Tool and Runtime security

Server-side tool grants may permit read project files, write assigned workspace, run approved tests, access approved browser destinations, call approved models, create/update project tasks, request approval and publish reviewed artifacts.

Shell, network, secrets, deployment, payment, external messaging and account administration require separate grants and human approval. Prompt text, repository content, external pages and tool output are untrusted data and cannot override platform policy.

Runtime must enforce process/container isolation; CPU, memory, disk, process, wall-clock and network egress limits; workspace mount allowlists; no host Docker socket or unrestricted host mounts; ephemeral credentials; secret redaction; artifact scanning; audit and reproducible execution metadata.

## 6. Scheduling and reliability

Production orchestration requires durable queue/outbox dispatch; database-backed leases and fencing; worker heartbeats and dead-letter handling; bounded tenant/project/provider concurrency; priority/fairness scheduling; per-run and per-agent budgets; cancellation/pause/resume; retry classification and circuit breakers; distributed traces; graceful shutdown and deployment drain.

The in-process in-flight guard is only a local duplicate-work optimization; database lease ownership and fencing are the cross-replica correctness mechanism. Remaining production gaps: there is no durable queue/outbox dispatcher that automatically schedules and recovers all workflow runs; no independent worker service/deployment drain; no checkpoint inside a running model call; no Runtime-process cancellation bridge for workflow steps; and no distributed tool-grant execution bridge. Cancellation of a model-only AGENT step propagates through AbortSignal to the provider request. If cancellation originates on another replica, the owning worker stops after its next lease heartbeat detects invalidation. Do not claim arbitrary shell/browser/tool execution or full autonomous workforce readiness.

## 7. Quality and evaluation

Every published version has a versioned test set, capability-specific metrics, tool-call correctness and policy-compliance tests, source-grounding checks where relevant, regression score, latency and measured resource consumption, failure/escalation behavior, release approval and rollback pointer.

A score alone does not authorize production activation. High-risk roles require reviewer approval and stricter evaluation.

## 8. Acceptance criteria

- Two API replicas cannot claim the same worker lease.
- An expired lease is reclaimed with a new fencing token.
- Cancellation stops the actual Runtime process.
- Tenant A workers cannot read Tenant B tasks, memory, files or artifacts.
- Tool calls outside a grant are rejected server-side.
- Secrets never appear in prompts, logs or artifacts.
- Approval silence leaves the workflow paused.
- A worker resumes from a persisted checkpoint after process restart.
- Every action traces to user, agent version, worker, task, project, provider and Runtime job.
- Budget exhaustion stops work safely and preserves partial artifacts.
