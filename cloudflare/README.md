# Cloudflare application and API

The web application and API now run through one Vinext application on Cloudflare Workers. The application uses the Cloudflare Vite plugin and cloudflare.config.ts; the old standalone Wrangler Worker entry has been retired.

## Runtime configuration

- Worker: daily-psalmist-api
- Entry point: vinext/server/fetch-handler
- D1 binding: DB → daily-psalmist-db
- Database ID: 62b6f303-64c0-4b4e-a960-12af670bf0f2
- Public assets are served by the same Worker.
- The catch-all route app/api/[...path]/route.ts forwards same-origin API requests to cloudflare/api.ts.

## Public routes

- GET /api/health
- GET /api/categories
- GET /api/articles?limit=20&offset=0 — published stories only; supports category filtering.
- GET /api/articles/{slug} — published story detail; increments its view count.
- GET /api/articles/{slug}/comments — visible comments on a published story.

## Authentication routes

- POST /api/auth/register — creates Reader or Writer/Editor accounts. Required: fullName, username, email, password; optional: accountType (reader or writer), preferredLanguage (en or sw). Writer registrations map to the author permission set. Password minimum is 12 characters.
- POST /api/auth/login — accepts login (username or email) and password.
- POST /api/auth/logout
- GET /api/auth/me

Passwords use PBKDF2-HMAC-SHA-256 with a unique random salt. Session tokens are random; only SHA-256 token hashes are stored. The cookie is Secure, HttpOnly, SameSite=Strict, host-only and expires after seven days. State-changing API requests require a matching Origin header.

## Editorial routes

- GET /api/editor/articles — authors see their own articles; editors/admins see all.
- POST /api/editor/articles — authors/editors/admins can create drafts.
- PATCH /api/editor/articles/{uuid} — Writer/Editor accounts can edit and publish their own stories; legacy editors/admins can manage publication status across the newsroom.
- POST /api/articles/{slug}/comments — signed-in readers can post immediately visible comments.
- POST /api/comments/{uuid}/report — signed-in readers can report a visible comment.
- GET /api/editor/comment-reports — editors/admins can inspect open reports.
- PATCH /api/editor/comments/{uuid} — editors/admins can hide, restore or remove comments.
- PATCH /api/editor/comment-reports/{uuid} — editors/admins can resolve reports.

Public registration accepts only the accountType values reader and writer. Writer/Editor signups are assigned the author permission set after email verification and can publish their own stories directly. They cannot edit other contributors’ stories or grant themselves elevated permissions. There is no public endpoint to create or promote administrators; first-admin provisioning remains a controlled owner operation.

## Development

- Install dependencies with npm install.
- Run npm run check:compat to review Vinext compatibility.
- Run npm run dev for local development.
- Run npm run build for a production build.
- npm run deploy is reserved for an explicitly approved deployment; do not run it without user approval.

The D1 migration in migrations/0001_initial_schema.sql is the baseline schema. Use a local D1 database for development and tests. Do not point local tests at the remote database unless the user explicitly authorizes that.

## Production blockers

This is not yet a public-ready authentication release. Before launch, add per-IP/per-account rate limiting for registration, login, comments and reports; login abuse monitoring; email verification and recovery; session cleanup; security tests; and audited first-admin provisioning. Review PBKDF2 CPU cost on the Workers runtime. Do not expose public registration/login until these controls and end-to-end tests are complete.

No R2 binding is required. Media uploads and video processing remain deferred until the free-account requirements and pricing are verified. Deployment remains disabled until the user explicitly approves it.


## R2 image storage

- Private R2 bucket: daily-psalmist-media
- Worker binding: MEDIA
- POST /api/editor/media accepts one JPEG, PNG or WebP image per request; contributors only, maximum 5 MB per image, maximum 30 uploads per account per hour.
- The Writer's Room can select and upload up to 8 images at once; files upload sequentially and are inserted into the article as Markdown image references.
- GET /media/{key} and HEAD /media/{key} deliver stored images through the Worker. The R2 bucket is not public.
- Video file uploads remain disabled; YouTube, Facebook and TikTok embeds are unchanged.
