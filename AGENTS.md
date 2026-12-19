# Agent Instructions

Read CLAUDE.md, README.md and docs/STATUS.md before making changes.

All repository agents must follow the same security, scope,
validation, and reporting requirements defined in CLAUDE.md.

Do not assume that a task authorizes changes outside its explicit scope.

## Engineering Standards
Follow `README.md` and `docs/STATUS.md` (the current feature and limitation record).
The detailed specification and ADR documents were removed by the owner; the code and
`docs/STATUS.md` are the source of truth. Do not reintroduce specification documents
without approval.
Distribution and operation are npm-only (`packages/cli`, command `free-ai`); Docker is not used.
Do not download models, activate providers, or start services without explicit approval.
