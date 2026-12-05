# Changelog

All notable changes to the repository are recorded here. This is an engineering pre-release; no stable version has been published.

## Unreleased — 2026-12-05

- Added PostgreSQL 16 acceptance coverage for migration deployment, tenant RLS, quota concurrency and provider-management HTTP flows.
- Applied migration `0020` to enforce RLS on six runtime tables after real-database verification exposed the gap.
- Added MCP client and per-project MCP server registry API foundations with SSRF protections, allow-lists and audit records.
- Added project-scoped API tokens, persistent conversations, provider quota counters and routing/usage attribution foundations.
- Updated the AI Ecosystem and project documentation to distinguish catalog entries, mock-tested adapters and verified live provider integrations.
- Recorded manual PostgreSQL backup/restore evidence and remaining operational limitations.

## Release status

Pre-release only. No stable npm publication, signed desktop installer, production deployment certification or live third-party provider verification is claimed. See [current status](docs/overview/status.md) and [migration evidence](docs/development/migrations.md).
