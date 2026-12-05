# MCP and tools

**Server: implemented, unit-tested only. Client and tool layer: not built.**

## MCP server

`POST /p/{projectId}/v1/mcp` speaks MCP over Streamable HTTP (protocol `2025-03-26`, JSON responses only, no sessions, no server-initiated messages, no batches). Authenticate with a session or a [project API token](../api/README.md). It needs `execution.submit` and access to the project.

| Method | Behaviour |
| --- | --- |
| `initialize`, `ping`, `tools/list` | Standard |
| `tools/call` `chat` | `prompt` (required), `model` (`auto` or `<providerKey>/<modelId>`), `max_tokens`, `temperature`. Goes through the same free-only router as every other client; tool failures come back in-band as a safe error code |
| anything else | JSON-RPC error `-32601` |

No other tool is exposed: no shell, no file or network access.

## MCP client (library only)

`modules/mcp/mcp-client.ts` can initialize against a Streamable HTTP MCP server, list its tools and call one. It uses the same SSRF-guarded transport as provider calls, sends credentials only in headers, and enforces:

- a tool can be called only if it is on the caller's explicit allow-list (an empty list permits nothing);
- arguments are checked against the tool's own input schema before any request is sent;
- results are reduced to text (other content types are noted as omitted) and capped at 100,000 characters;
- server errors surface as safe codes without upstream text.

Limits: JSON replies only (no SSE replies, no sessions), tested against a mock server only. ## Server registry (API)

Per project, under `/api/v1/projects/{projectId}/mcp-servers` (needs `platform.manage`; `…/{id}/call` needs `execution.submit`):

| Method and path | Effect |
| --- | --- |
| `GET`, `POST` `/mcp-servers` | list, register `{name, endpoint, allowedTools?}` |
| `PATCH`, `DELETE` `/mcp-servers/{id}` | change name, enabled flag, allow-list; remove |
| `GET` `/mcp-servers/{id}/tools` | discover tools and mark which are permitted (executes nothing) |
| `POST` `/mcp-servers/{id}/call` | call one permitted tool `{tool, arguments}` |

Rules: https endpoints only, no embedded credentials, at most 20 servers per project, a new server permits **no** tools until the allow-list names them, and registration, changes, removal and calls are audited by id only. Servers that need an Authorization header are **not supported yet**: no credential is stored. Table `mcp_servers` (migration `0019`) uses forced row-level security; it has not been applied to a real PostgreSQL. Tested with a mock server only. There is no console screen and no per-call approval flow yet.

## Not built

MCP gateways (for example MCP Context Forge, MCPJungle) appear in the [directory](../providers/catalog.md) as inventory only. The platform has no server registry, no stored tool permissions, no approval flow and no tool audit. Execution jobs run in the Linux sandbox under approval policy; see [Security](../security/README.md).
