# Agent Instructions

Read CLAUDE.md and README.md before making changes.

All repository agents must follow the same security, scope,
validation, and reporting requirements defined in CLAUDE.md.

Do not assume that a task authorizes changes outside its explicit scope.

## Engineering Standards
Follow `README.md` (features and limits).
The specification, ADR and status documents were removed by the owner; the code and
`README.md` are the source of truth. Do not reintroduce specification documents
without approval.
Distribution and operation are npm-only (`packages/cli`, command `free-ai`).
Do not download models, activate providers, or start services without explicit approval.
