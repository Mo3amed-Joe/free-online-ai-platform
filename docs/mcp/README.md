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

## Not built

MCP gateways (for example MCP Context Forge, MCPJungle) appear in the [directory](../providers/catalog.md) as inventory only. The platform has no MCP client, no discovery of external tools, no per-tool permissions or tool audit. Execution jobs run in the Linux sandbox under approval policy; see [Security](../security/README.md).
