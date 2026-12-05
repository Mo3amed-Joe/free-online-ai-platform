# Security

![Security architecture](../diagrams/security-architecture.svg)

| Control | Detail |
| --- | --- |
| Tenant isolation | PostgreSQL row-level security. The optional acceptance run exercises it with a non-superuser role |
| Sessions | Cookie or bearer sessions; CSRF token required on state-changing requests; first login forces a password change |
| Permissions | Role-based. Example: detection and connection management need `provider.manage`. Checked in-tenant by the acceptance run |
| Secrets | AES-256-GCM with a versioned keyring. Keys are never returned to the browser, written to logs, audit or routing records. Disconnect deletes the stored key |
| Audit | Append-only `audit_logs`: a trigger blocks row UPDATE and DELETE |
| Free-only policy | Unknown, trial and paid models are blocked; no silent paid fallback |
| Execution | Bubblewrap sandbox on Linux; actions need scoped authorization and approval. Untrusted code never runs with host root privileges |
| Rate limiting | Per-route limits in the API |
| Detection | Loopback/PATH only; starts nothing |

## Credential handling

![API credential flow](../diagrams/api-credential-flow.svg)

## Known limits

- No re-encryption tool for existing secrets after key rotation.
- No external security review has been done. Signed releases and an SBOM are not published.
- Detection does not verify identity; a different process may answer on a probed port.
- Tests focus on permissions, secret leakage and isolation; broader suites were removed by the owner.

Report vulnerabilities per [SECURITY.md](../../SECURITY.md). Data handling: [PRIVACY.md](../../PRIVACY.md).
