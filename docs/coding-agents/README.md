# Coding agents

Status: **detection only**. Task execution, project assignment, execution history and monitoring are **planned**.

`POST /api/v1/ecosystem/detect/coding-agents` (requires `provider.manage` and CSRF) looks for these commands on PATH: `claude`, `codex`, `opencode`, `goose`, `crush`, `qwen`, `cline`, `cursor-agent` / `cursor`. It reports found or not found. It does not run them, verify their identity or configure them.

Coding clients consume a gateway endpoint; they are not model sources. The endpoints they usually need (`/v1/messages` for Claude Code, `/v1/responses` for Codex) exist but are mock-tested only (see [API](../api/README.md)). Automatic setup of agents, skills and environment variables is not built.
