# Contributing

This repository is under active development and is not production-certified.

Start with the [contributor guide](docs/contributing/README.md), then review [engineering and development guidance](docs/development/README.md), [architecture](docs/architecture/README.md), and the [security policy](SECURITY.md).

## Contribution requirements

- Keep changes focused, reviewable and reversible.
- Do not commit credentials, private infrastructure details or machine-specific secrets.
- Add or update tests for behavior changes and use disposable databases for migration acceptance tests.
- Report only checks that were actually executed; distinguish mocks from real upstream verification.
- Document security-sensitive behavior, permissions, tenant boundaries and known limitations.
- Do not publish packages, create stable releases or deploy production services without maintainer authorization.

For vulnerabilities, follow [SECURITY.md](SECURITY.md); do not disclose exploit details in public issues.
