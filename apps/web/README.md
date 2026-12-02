# Free AI Mr. Joe Platform Web Application

The web application uses English-only copy and a left-to-right layout. Brand assets live in `assets/` and are copied into the production build along with the web manifest. The interface supports light and dark themes and responsive layouts.

## Development

Run `pnpm --filter @free-ai/web dev` for the loopback preview and `pnpm web:build` to generate `dist/`. The preview is not a production reverse proxy; configure the API origin, TLS, security headers, and service lifecycle in the deployment environment.

## Validation

The project owner has explicitly removed automated test and browser-smoke files from the repository. CI currently validates JavaScript syntax and the production web build only. Before release, manually review the public pages, brand assets, English copy, LTR layout, theme persistence, responsive navigation, authentication gating, and privacy/terms links in a clean browser session.

Authorization is always enforced by the API; client-side controls are not a security boundary.
