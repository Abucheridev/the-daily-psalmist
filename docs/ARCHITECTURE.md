# Application architecture

## Runtime

The Daily Psalmist uses a single Vinext App Router application on Cloudflare Workers. The Cloudflare Vite plugin runs the app in the Workers runtime, and the Worker serves both application assets and API requests. API route handlers use the cloudflare:workers D1 binding through the shared API module.

## Services

| Concern | Service | Status |
|---|---|---|
| Source control | GitHub | Repository active |
| Web application | Vinext App Router + React | Reader and editorial UI committed; build validation pending |
| Runtime and hosting | Cloudflare Workers + Static Assets | Configured in source; not deployed |
| Database | Cloudflare D1: daily-psalmist-db | Created; schema verified |
| Authentication | Worker-managed sessions + D1 | Initial API and screens committed; security hardening pending |
| Media objects | Cloudflare R2 | Deferred; activation/pricing must be verified |
| Video delivery | External video URLs initially; evaluate later | Deferred |
| Bot protection | Cloudflare Turnstile | Not configured |
| AI | Gemini through a server-side Worker secret; optional Workers AI evaluation | Not configured |
| Background jobs | Add only when required; verify free limits first | Deferred |

## Data and access boundaries

- All privileged D1 access remains server-side.
- Never expose password hashes, session token hashes, private reader details or unpublished articles through public endpoints.
- Store only hashes of session tokens. Set session cookies HttpOnly, Secure and SameSite.
- Enforce role, ownership and publication-state checks on the server.
- New public registrations are reader-only. Administrator creation is a separate controlled operation.
- AI-generated editorial content remains a draft until a human editor approves it.
- Reader-facing AI must only receive published content.
- Validate and size-limit user input and uploads; apply rate limits to authentication, comments and AI endpoints.
- The browser and API share one origin to keep session cookies same-origin.

## Cost guardrails

- Prefer Cloudflare free-tier products and features.
- Do not create subscriptions, enable billing, or provision paid products without explicit approval.
- R2 remains disabled until activation requirements and current free allowance are confirmed.
- Do not enable Cloudflare Stream or other paid media services without a separate cost review.

## Data separation

This application uses the dedicated Cloudflare D1 database daily-psalmist-db. Do not connect Supabase or reuse any legacy Daily Psalmist or Darasani database. The separate portfolio Worker remains untouched.
