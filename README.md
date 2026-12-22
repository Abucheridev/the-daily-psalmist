# The Daily Psalmist

**Stories Beyond Headlines**

A multimedia digital news platform focused on timely, credible and engaging coverage of Kenya, Africa and the world.

## Project status
The rebuild uses Cloudflare infrastructure. The Cloudflare D1 database `daily-psalmist-db` and its initial schema have been created and verified. The reader account, editorial studio, live story listing and story reading page are committed. The application and API are configured to run through one Vinext Worker with the existing D1 database. Build and runtime validation are pending; nothing has been deployed to production.

## Platform
- Mobile-first website and installable PWA
- Vinext App Router + Cloudflare Workers and Static Assets for server-side API and hosting
- Cloudflare D1 for application data
- Worker-managed reader authentication and sessions, exposed through same-origin API routes
- Editorial roles: admin, editor, author and reader
- English and Kiswahili support
- Public articles, registered-reader comments, bookmarks and moderation
- Gemini-powered reader assistant and draft-only editorial AI, with keys stored server-side
- R2 media storage deferred until free-account activation and pricing are verified

## Development
Run `npm install`, `npm run check:compat`, `npm run dev` and `npm run build` for local development and validation. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and [docs/SECURITY.md](docs/SECURITY.md) and [docs/EMAIL_VERIFICATION.md](docs/EMAIL_VERIFICATION.md) before continuing. GitHub Actions runs compatibility, build and TypeScript checks; it does not deploy.

## Cost and safety guardrails
- Use free-tier services wherever practical.
- Do not enable billing, create paid subscriptions or activate paid products without explicit approval.
- Do not connect Supabase or reuse legacy Daily Psalmist or Darasani databases.
- Do not modify the separate portfolio Worker.
- Do not deploy or change production routing until the user explicitly approves it.
- Never commit secrets or real credentials.
