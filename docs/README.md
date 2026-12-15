# Free Online AI Platform — Documentation

This index links to current setup and implementation guidance. Technical
specifications and older reports may describe proposed or historical behavior;
check [current status](STATUS.md) before relying on them.

## Getting started

- [Complete English user guide](USER-GUIDE.md) — installation, first launch, provider connections, model routing, terminal commands, backups and troubleshooting.
- [Installation path diagram](images/installation-paths.svg)
- [AI ecosystem connection map](images/ecosystem-connection-map.svg)
- [Provider and connector identity system](images/provider-icon-system.svg)
- [Model routing lifecycle](images/model-routing-lifecycle.svg)
- [System installation and free-ai command](getting-started/system-installation.md)
- [Installation and first run](getting-started/installation.md)
- [First-run owner setup](03-specifications/layer-01-platform-core/first-run-owner-setup.md)
- [User Guide](user-guide/README.md)

## Development

- [Developer Guide](developer-guide/README.md)
- [Development setup and commands](DEVELOPMENT.md)
- [Engineering standards](16-standards/engineering-standards.md)
- [Contributing](../CONTRIBUTING.md)

## Architecture

- [Architecture overview](ARCHITECTURE.md)
- [External tools, skills, and agent integrations](architecture/EXTERNAL-TOOLS-SKILLS-INTEGRATION.md)
- [Current module boundaries](17-architecture/module-boundaries.md)
- [Deployment topology](17-architecture/deployment-topology.md)
- [Data isolation](18-data-design/project-isolation.md)

## API and contracts

- The running API serves its OpenAPI document at `/api/v1/openapi.json`.
- Use the [developer guide](developer-guide/README.md#api-and-database) for
  API, database, and implementation pointers.
- [API guidelines](19-contracts/api-guidelines.md), [error catalog](19-contracts/error-catalog.md), and [event guidelines](19-contracts/event-guidelines.md) describe the current contract conventions; the runtime OpenAPI schema remains authoritative for implemented HTTP routes.

## Integrations

- [AI gateway and provider connector compatibility](integrations/AI-GATEWAY-COMPATIBILITY.md)
- [External tools upstream source and compatibility review](integrations/EXTERNAL-TOOLS-SOURCE-REVIEW.md)
- [LiteLLM gateway integration](integrations/LITELLM.md)
- [Bifrost gateway integration](integrations/BIFROST.md)
- [FreeLLMAPI local aggregator integration](integrations/FREELLMAPI.md)
- [OmniRoute local gateway integration](integrations/OMNIROUTE.md)
- [Claude Code, Codex and OpenCode client compatibility](integrations/CODING-AGENT-CLIENTS.md)
- [Provider setup and project execution](13-operations/provider-setup-and-execution.md)
- [Provider gateway specification](03-specifications/layer-05-provider-gateway/README.md)
- [Provider policy decision](21-technology-decisions/ADR-0008-free-provider-policy.md)

## Deployment and operations

- [Docker Compose quick start](getting-started/docker-compose.md)
- [Manual installation and first run](getting-started/installation.md)
- [Local installation, backup, and restore](13-operations/installation-backup-restore.md)
- [Provider setup and project execution](13-operations/provider-setup-and-execution.md)
- [Operations design](13-operations/operations-design.md)
- [Production readiness status](STATUS.md)

## Security

- [Acceptable use policy](../ACCEPTABLE-USE.md)
- [Security policy and reporting](../SECURITY.md)
- [Security implementation guidance](SECURITY.md)
- [Authorization model](20-security/authorization-model.md)
- [Threat model](20-security/threat-model.md)

## Agent workforce and freelance domain

- [Agent workforce and orchestration](architecture/AGENT-WORKFORCE.md)
- [Freelance workspace and human-agent workforce](architecture/FREELANCE-WORKSPACE.md)

## Product and distribution

- [Repository, npm and desktop release runbook](RELEASE-AND-DISTRIBUTION.md)
- [npm CLI package and release process](NPM-CLI.md)
- [npm, Desktop and free-provider ecosystem specification](PRODUCT-EXPANSION-SPEC.md)
- [CLI package source and commands](../packages/cli/README.md)

## Privacy and legal

- [Privacy Policy](../PRIVACY.md)
- [License](../LICENSE) and [third-party notices](../NOTICE)

## Project

- [Roadmap](ROADMAP.md)
- [Production-closure audit](reports/PRODUCTION-CLOSURE-AUDIT-2026-12-02.md)
