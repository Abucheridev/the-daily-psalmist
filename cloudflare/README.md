# Cloudflare API foundation

The initial Worker source is in `cloudflare/worker.ts`.

## Required binding
Configure one D1 binding named `DB` pointing to database `daily-psalmist-db` (ID: `62b6f303-64c0-4b4e-a960-12af670bf0f2`) when the Worker is provisioned.

## Initial read-only routes
- `GET /api/health` — basic service response.
- `GET /api/categories` — returns categories.
- `GET /api/articles?limit=20&offset=0` — returns published articles only.
- `GET /api/articles?category=kenya` — optional category filter.

The public article query excludes drafts and future-dated articles. The initial foundation intentionally does not implement registration, login, comments, media upload or AI yet. Those require dedicated validation, authorization, rate limiting and security tests before being exposed.

## Deployment gate
This source is committed for review only. Do not upload/deploy it until deployment is explicitly approved. Do not add an R2 binding until R2 activation and cost conditions are confirmed.
