# The Daily Psalmist

**Stories Beyond Headlines**

A multimedia digital news platform focused on timely, credible and engaging coverage of Kenya, Africa and the world.

## Project status
The rebuild uses Cloudflare infrastructure. The Cloudflare D1 database `daily-psalmist-db` and its initial schema have been created and verified. The application and API are in the foundation stage; nothing has been deployed to production.

## Platform
- Mobile-first website and installable PWA
- Cloudflare Workers for server-side API and hosting
- Cloudflare D1 for application data
- Worker-managed reader authentication and sessions
- Editorial roles: admin, editor, author and reader
- English and Kiswahili support
- Public articles, registered-reader comments, bookmarks and moderation
- Gemini-powered reader assistant and draft-only editorial AI, with keys stored server-side
- R2 media storage deferred until free-account activation and pricing are verified

## Development
Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and [docs/SECURITY.md](docs/SECURITY.md) before continuing.

## Cost and safety guardrails
- Use free-tier services wherever practical.
- Do not enable billing, create paid subscriptions or activate paid products without explicit approval.
- Do not connect Supabase or reuse legacy Daily Psalmist or Darasani databases.
- Do not modify the separate portfolio Worker.
- Do not deploy or change production routing until the user explicitly approves it.
- Never commit secrets or real credentials.
