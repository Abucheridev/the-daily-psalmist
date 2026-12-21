# Development setup

## Current infrastructure

- GitHub repository: Abucheridev/the-daily-psalmist
- Cloudflare account: connected account already verified
- D1 database: daily-psalmist-db (created and schema verified)
- Application runtime: Vinext + Cloudflare Vite plugin, configured but not deployed
- R2: not enabled; do not activate a paid subscription

## Local development

1. Install dependencies with npm install.
2. Run npm run check:compat and review the compatibility report.
3. Run npm run dev for local development.
4. Run npm run build to verify the production bundle.

Use local D1 data for development. Do not run local tests against remote D1 or perform writes to the remote database unless the user explicitly authorizes it.

## Environment and secrets

1. Keep local secrets in untracked local environment files.
2. Store production credentials as Worker secrets, never in Git or browser code.
3. Gemini keys must remain server-side.
4. Never use credentials from legacy Daily Psalmist or Darasani projects.

## Quality gates

Before deployment:
- Pass the Vinext compatibility check, TypeScript checks and production build.
- Add tests for authentication, authorization, public article filtering and comments.
- Verify readers cannot access drafts or administrative functions.
- Test registration, login, logout, session expiry and session revocation.
- Test mobile layouts, accessibility, low-bandwidth behaviour and error states.
- Confirm no secrets are present in Git history or client bundles.
- Test database backup and restore procedures.

## Deployment

Deployment is intentionally paused. Do not run npm run deploy, connect automated deployments, or change production routing until the user explicitly approves deployment after reviewing the tested application.
