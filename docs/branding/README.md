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

The web copies live in `apps/web/assets/`. Provider names in the product are text or a neutral mark; third-party logos are not used as if they were ours.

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
