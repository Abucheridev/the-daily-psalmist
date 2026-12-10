# The Daily Psalmist — target architecture

## Product
The Daily Psalmist is a multilingual multimedia digital publication: Stories Beyond Headlines. The first release covers Kenya, Africa, the world, business, technology, sports and Pep Talk. English and Kiswahili are the initial publishing languages.

## Runtime and source control
- CMS and frontend: self-hosted WordPress with a custom responsive theme.
- Hosting: Render Docker web service.
- Source control and deployment: GitHub. The Render Blueprint lives in this repository; the WordPress theme, custom plugin and Dockerfile are version-controlled.
- Temporary address: Render-provided onrender.com hostname until a permanent domain is connected.

## Data architecture
- Render MySQL 8: WordPress core tables, posts, pages, users, taxonomies, comments and plugin data.
- Neon PostgreSQL: separate application data only, such as reader activity analytics, video engagement and AI conversation metadata. WordPress remains the source of truth for editorial content and authentication. Do not duplicate WordPress passwords or editorial posts into Neon.
- Neon connection: server-side only through NEON_DATABASE_URL; never expose it to browser JavaScript. The PHP image includes PDO PostgreSQL support for the planned integration.

## Media and integrations
- Cloudflare R2 is the planned object store for media offload. WordPress uploads remain on the persistent Render disk until R2 is configured and tested.
- Gemini is the planned AI provider. AI-generated copy remains an unpublished draft until an editor approves it.
- Resend is the planned transactional email provider.
- Cloudflare DNS, CDN and Turnstile will be configured when the domain and account are ready.
- Video reports are a dedicated WordPress content type. Start with embedded or externally hosted clips; add dedicated streaming delivery after evaluating cost.

## Editorial and reader rules
- Administrators manage the platform.
- Editors manage newsroom content and review.
- Journalists can create and publish reporting.
- Registered readers can comment.
- Comments are configured to publish immediately; readers can report comments for moderator review.
- Comment reports do not automatically hide comments. Moderators retain the final decision.
- AI writing is draft-only; no autonomous publishing.

## Security boundaries
- Secrets are environment variables, never committed.
- WordPress code editing in wp-admin is disabled; deploy code through GitHub.
- WordPress handles authentication and editorial permissions.
- Neon credentials stay server-side.
- Render MySQL is private to the Render workspace.
- Backups must include a logical MySQL dump and a separate media backup. Render disk snapshots alone are not a database backup strategy.

## Existing resources
The existing darasani-enterprise Render service is unrelated and must not be modified. The existing abucherimedia.wordpress.com site is not the new Daily Psalmist deployment. The old Next.js prototype files are retained in this migration branch for reference; the Docker deployment uses the WordPress Dockerfile and wp-content directories.
