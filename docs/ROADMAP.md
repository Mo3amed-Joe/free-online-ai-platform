# Roadmap

## Near term

- Fix and verify the provider ecosystem contract build before merging Phase A.
- Implement FreeLLMAPI adapter behavior (ready-model discovery, route-header attribution, usage reconciliation) and its security/contract tests.
- Add user-owned LiteLLM and Bifrost gateway connectors after protocol and license review.
- Complete durable worker leases, fencing tokens, heartbeats, cancellation propagation and checkpoint resume.
- Implement the internal human/agent workforce MVP on top of existing projects, tasks, agents and workflows.
- Design and implement freelance contracts, milestones, reviews and audit before marketplace payments or escrow.
- Complete independent verification of builds and database-backed suites.
- Complete production installer and service lifecycle work.
- Complete authenticated provider and project browser acceptance.
- Complete deployment, TLS, monitoring, and operational recovery guidance.

## Ongoing

- Integrate user-owned local aggregators (starting with FreeLLMAPI) without turning single-user free tiers into a shared public inference service.
- Expand provider coverage without weakening free-provider or privacy policies.
- Expand agent, tool, workflow, search, and execution management.
- Improve runtime isolation, quota enforcement, and failure recovery.
- Add maintained CI coverage for database-backed integration and security tests.

## Not claimed

This roadmap describes intended work. Items are not complete merely because interfaces or documentation exist.
