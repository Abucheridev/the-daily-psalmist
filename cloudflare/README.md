# Cloudflare API foundation

The Worker source is in `cloudflare/worker.ts`. It is committed for review and is not deployed.

## D1 binding
Configure a D1 binding named `DB` pointing to `daily-psalmist-db` (ID: `62b6f303-64c0-4b4e-a960-12af670bf0f2`) when provisioning the Worker.

## Public routes
- `GET /api/health`
- `GET /api/categories`
- `GET /api/articles?limit=20&offset=0` — published stories only; supports `category` filtering.

## Authentication routes
- `POST /api/auth/register` — creates reader accounts only. Required fields: `fullName`, `username`, `password`; optional `email`, `preferredLanguage` (`en` or `sw`). Password minimum is 12 characters.
- `POST /api/auth/login` — accepts `login` (username or email) and `password`.
- `POST /api/auth/logout`
- `GET /api/auth/me`

Passwords are hashed with PBKDF2-HMAC-SHA-256 (310,000 iterations and a unique random salt). Session tokens are random, only their SHA-256 hashes are stored, and the browser cookie is Secure, HttpOnly and SameSite=Strict with a seven-day expiry.

## Editorial routes
- `GET /api/editor/articles` — author sees own articles; editor/admin sees all.
- `POST /api/editor/articles` — author/editor/admin can create a draft.
- `PATCH /api/editor/articles/{uuid}` — author can edit own drafts and submit for review; editor/admin can edit and manage publication status.

Public registration never accepts a role. New accounts are always readers. There is no public endpoint to create or promote admins. Initial administrator provisioning must be performed as a separately controlled, audited owner operation after the first administrator account exists.

## Important limitations before production
This is an initial API foundation, not a production-ready authentication release. Add per-IP and per-account rate limiting, login abuse monitoring, email verification/recovery, stronger CSRF/origin checks for all write routes, session cleanup, security tests and an audited administrator bootstrap process. Review password hashing cost against Worker CPU limits and tune only with security review. Do not expose registration/login until these controls and the front end are tested.

No R2 binding is required. Media upload and video processing remain deferred until the free-account requirements and pricing are verified. Deployment remains disabled until the user explicitly approves it.

## Local development
The checked-in `migrations/0001_initial_schema.sql` is the reproducible baseline schema. It uses `IF NOT EXISTS` so it can be applied to an empty local D1 database or safely reconciled with the existing schema.

From the repository root:
```bash
npm install
npx wrangler d1 migrations apply daily-psalmist-db --local
npx wrangler dev
```
This starts a local Worker and uses local D1 data. It does not deploy or write to the remote production database. Do not use the `--remote` flag during local development.
