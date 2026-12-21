# Development setup

## Current infrastructure
- GitHub repository: `Abucheridev/the-daily-psalmist`
- Cloudflare account: existing account connected to this workspace
- D1 database: `daily-psalmist-db` (created and schema verified)
- Worker deployment: not yet approved or deployed
- R2: not enabled; do not activate a paid subscription

## Development principles
Use the Cloudflare-supported `cf` CLI for a new Cloudflare project unless the project already has a Wrangler configuration. Do not add a Wrangler configuration merely by habit. Read the current Cloudflare docs and generate configuration with the installed CLI/toolchain rather than relying on stale examples.

## Environment and secrets
1. Keep local secrets in untracked local environment files.
2. Store production credentials as Worker secrets, never in Git or browser code.
3. Gemini keys must remain server-side.
4. Never use credentials from legacy Daily Psalmist or Darasani projects.

## Quality gates
Before deployment:
- Run type checks, linting and production builds.
- Add tests for authentication, authorization, public article filtering and comments.
- Verify that readers cannot access drafts or administrative functions.
- Test mobile layouts, accessibility, low-bandwidth behaviour and error states.
- Confirm no secrets are present in Git history or client bundles.
- Test database backup and restore procedures.

## Deployment
Deployment is intentionally paused. Do not deploy, connect automated builds, or change production routing until the user explicitly approves deployment after reviewing the tested application.
