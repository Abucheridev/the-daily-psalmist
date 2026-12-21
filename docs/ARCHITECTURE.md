# Initial architecture

## Application runtime
The application is planned as a mobile-first web app and installable PWA hosted on Cloudflare Workers with Workers Static Assets. Use the Cloudflare-recommended toolchain for the selected framework and validate compatibility before production.

## Services

| Concern | Service | Status |
|---|---|---|
| Source control | GitHub | Repository created |
| Web application | TypeScript web app / PWA | Foundation stage |
| Runtime and hosting | Cloudflare Workers + Static Assets | Not deployed |
| Database | Cloudflare D1: `daily-psalmist-db` | Created; schema verified |
| Authentication | Worker-managed sessions + D1 | Not implemented |
| Media objects | Cloudflare R2 | Deferred; account activation/pricing must be verified |
| Video delivery | External video URLs initially; evaluate later | Deferred |
| Bot protection | Cloudflare Turnstile | Free-tier setup pending |
| AI | Gemini through a server-side Worker secret; optional Workers AI evaluation | Not configured |
| Background jobs | Add only when required; verify free limits first | Deferred |

## Data and access boundaries
- The Worker is the only application component allowed to perform privileged D1 writes.
- Never expose password hashes, session token hashes, private reader details or unpublished articles through public endpoints.
- Store only hashes of session tokens. Set session cookies HttpOnly, Secure and SameSite.
- Enforce role, ownership and publication-state checks on the server; never trust role names or permissions supplied by the browser.
- AI-generated editorial content remains a draft until a human editor approves it.
- Reader-facing AI must only receive published content.
- Validate and size-limit all user input and uploads; apply rate limits to authentication, comments and AI endpoints.

## Cost guardrails
- Prefer Cloudflare free-tier products and features.
- Do not create subscriptions, enable billing, or provision paid products without explicit approval.
- R2 remains disabled until its activation requirements and current free allowance are confirmed. Media uploads can be deferred; articles may temporarily reference externally hosted media URLs.
- Do not enable Cloudflare Stream or other paid media services without a separate cost review.

## Data separation
This application uses the dedicated Cloudflare D1 database `daily-psalmist-db`. Do not connect it to Supabase or reuse any legacy Daily Psalmist or Darasani database. Existing sites and services remain untouched.
