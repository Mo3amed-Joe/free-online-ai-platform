# Brand and design system

## Mark

Three sources converge on one routing node and leave as one output: many models, one controlled path. It is drawn in a 64×64 grid with 3.6 stroke and round caps, so it stays legible down to a 16 px favicon.

| Asset | File |
| --- | --- |
| Mark (dark / light / mono) | [`mark.svg`](../../assets/brand/mark.svg) · [`mark-light.svg`](../../assets/brand/mark-light.svg) · [`mark-mono.svg`](../../assets/brand/mark-mono.svg) |
| Horizontal logo (for dark / light backgrounds) | [`logo-horizontal-dark.svg`](../../assets/brand/logo-horizontal-dark.svg) · [`logo-horizontal-light.svg`](../../assets/brand/logo-horizontal-light.svg) |
| Stacked logo | [`logo-stacked-dark.svg`](../../assets/brand/logo-stacked-dark.svg) · [`logo-stacked-light.svg`](../../assets/brand/logo-stacked-light.svg) |
| Monochrome logo | [`logo-mono.svg`](../../assets/brand/logo-mono.svg) |
| Favicon / app icon | [`favicon.svg`](../../assets/brand/favicon.svg) · [`app-icon.svg`](../../assets/brand/app-icon.svg) (desktop PNG: `apps/desktop/build/icon.png`) |
| Banner / social preview | [`repository-banner.svg`](../../assets/brand/repository-banner.svg) · [`social-preview.svg`](../../assets/brand/social-preview.svg) / `.png` (1280×640) |

The web copies live in `apps/web/assets/`. Known provider and gateway entries use first-party colour-coded monogram marks; unknown systems use a neutral fallback. Third-party logos are not presented as our own.

## Colour

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--brand-cyan` | `#42d6ff` | | Focus ring, active icon |
| `--brand-indigo` / `--accent` | `#7b83ff` | `#4f57e0` | Primary actions, links |
| `--brand-violet` | `#b58cff` | | Gradient end |
| `--bg` / `--panel` / `--line` | `#0b0f1a` / `#111827` / `#233048` | `#f3f5fa` / `#ffffff` / `#dde2ee` | Surfaces |
| `--text` / `--soft` / `--muted` | `#eef2f9` / `#b6c0d2` / `#8b97ad` | `#131a2b` / `#39445c` / `#5d6a83` | Text |
| `--ok` `--warn` `--err` `--info` | green, amber, red, cyan | darker variants | Status; always with a text label |

Gradient: `#42d6ff → #7b83ff → #b58cff`, used for the mark, the accent word in headings and the banner only.

## Provider, model and connector icon system

![Provider and connector identity system](../images/provider-icon-system.svg)


The web console uses a consistent icon hierarchy:
- **Provider identity mark:** a compact, colour-coded monogram for a known provider or gateway preset. It is a UI identifier, not an official vendor logo.
- **Connector category mark:** semantic identifiers for direct providers, hosted gateways, self-hosted gateway software, local runtimes, coding agents, MCP servers, API infrastructure and media providers.
- **Model mark:** a neutral model glyph. Model capabilities and modalities must be shown as explicit labels when the API supplies verified capability metadata; never infer image/audio/video support from a model name or logo.
- **Integration state:** a separate text badge (directory-only, preset, mock-tested, real-service verified, failed, disabled). Brand colour never means verified or free.

Known provider monograms use a restrained provider-specific accent on a shared surface. Unknown systems fall back to the neutral AI mark. Do not scrape or redraw third-party trademarks and do not imply vendor endorsement. Official logos may be added only from a permitted, attributable asset source, with an attribution/licence record and a neutral fallback. All marks include accessible text labels and remain legible in dark and light themes.

Status colour is independent from provider colour: green = healthy/passed, amber = attention/stale/pending, red = failed/blocked, cyan = information/active, grey = unknown/not tested. Every status colour is paired with visible text.

## Screenshots and visual documentation

The user guide includes authored SVG diagrams for the installation paths, ecosystem connection model and model-routing lifecycle. Product screenshots must be captured from the actual running web build using a disposable tenant and mock upstream, labelled as demonstration data. Never publish fabricated workspace screens or use screenshots to claim a live provider integration.

## Internationalization and directionality

The current console defaults to English and left-to-right layout. The repository now includes an Arabic user guide, but the application language switcher, translated interface strings, locale-aware formatting and verified right-to-left layout are not implemented. Do not advertise Arabic UI support until navigation, forms, tables, charts, dialogs and keyboard navigation have passed RTL and accessibility checks.

## Type, shape, motion

System UI stack (Inter first); no web-font download. Radii 6 / 10 / 14 px. Elevation `--elev-1`/`--elev-2`, subtle. Spacing scale 4/8/12/16/24/32. `prefers-reduced-motion` disables animation.

## Components and accessibility

`brand.css` defines the tokens and shared rules: buttons (`.primary-button`, `.secondary-button`), badges (`.badge-ok|warn|err|info`), panels, forms, navigation. Every interactive element has a visible `:focus-visible` ring; the page has a skip link; nav uses `aria-current`; icons are inline SVG with `aria-hidden`. Light and dark themes share the same tokens.

Diagrams in `docs/diagrams/` are generated SVGs on a dark card so they read on any GitHub theme.

## GitHub repository metadata

These values are for the repository settings page; they cannot be changed from the repository contents, and no website exists, so the website field stays empty.

- **Description:** Self-hosted, free-first control plane for AI model sources: provider keys, gateways, local runtimes and agents, routed under a free-only policy.
- **Topics:** `artificial-intelligence`, `ai-platform`, `llm`, `llm-gateway`, `model-routing`, `self-hosted`, `open-source`, `ai-agents`, `ollama`, `api-gateway`, `mcp`, `developer-tools`
- **Social preview:** upload [`assets/brand/social-preview.png`](../../assets/brand/social-preview.png) (1280×640) under Settings → Social preview.
- **License:** Apache-2.0 ([`LICENSE`](../../LICENSE)).

## Repository settings that need the GitHub settings page

None of these can be applied from the repository contents. Each is a one-time change by a repository admin.

| Setting (Settings →) | Recommended value | Why |
| --- | --- | --- |
| General → Description, Topics | Values above | Search and first impression |
| General → Social preview | `assets/brand/social-preview.png` | Link cards |
| General → Website | Leave empty | No real site exists |
| General → Features | Issues on; Discussions optional | Issue templates already exist in `.github/ISSUE_TEMPLATE` |
| General → Pull Requests | Allow squash merge; delete head branches after merge | Keeps history linear |
| Branches → Branch protection for `main` | Require pull request; require the `CI` workflow checks (`build-and-static-validation`, `source-security`, `windows-installer-syntax`, `desktop-package`); no force pushes | Matches `.github/workflows/ci.yml` |
| Code security → Private vulnerability reporting | Enable | [`SECURITY.md`](../../SECURITY.md) asks for private reports |
| Code security → Dependabot alerts and updates | Enable | `.github/dependabot.yml` already exists |
| Code security → Secret scanning and push protection | Enable | Keys are the main sensitive data in this project |
| Code security → Code scanning | Keep default setup off; `codeql.yml` already runs | Avoids duplicate scans |
| Actions → General | Read-only default token permissions | Least privilege |
| Releases | Create only when a real release exists | The README states there is no release yet |

## Capturing workspace screenshots

Workspace screens (overview, AI Ecosystem, models, providers, devices, agents, routing, settings) need a running API and PostgreSQL, so they are not committed yet. When an authorized test environment exists:

```bash
pnpm api:build && pnpm web:build
ACCEPTANCE_DATABASE_URL=postgresql://user:pw@127.0.0.1:5432/free_ai_acceptance \
ACCEPTANCE_SCREENSHOT_DIR=/tmp/ecosystem-shots \
  pnpm acceptance:ecosystem-browser
```

The run writes `dashboard`, `ecosystem-empty`, `ecosystem-directory`, `ecosystem-verified-models`, `model-catalog`, `providers`, `local-runtimes-devices`, `agents`, `smart-routing` and `settings` as 1280×800 @2x PNGs. The data in them comes from a throwaway tenant, a loopback mock upstream and a generated key; label them "demonstration data, mock upstream" wherever they are published. Copy the ones you keep into `docs/images/` and reference them with descriptive alt text.
