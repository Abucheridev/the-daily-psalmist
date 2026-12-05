# Initial architecture

## Application runtime

The application is planned as a Next.js App Router project running on Cloudflare Workers through vinext. Cloudflare currently recommends vinext as its default approach for new Next.js-on-Workers projects. vinext is still beta, so compatibility checks and end-to-end tests are mandatory before production use.

## Services

| Concern | Planned service | Status |
|---|---|---|
| Source control | GitHub | Repository created |
| Web application | Next.js + TypeScript | Foundation stage |
| Runtime and hosting | Cloudflare Workers | Not provisioned |
| Database | New Supabase PostgreSQL project | Not provisioned |
| Authentication | Supabase Auth | Not configured |
| Media objects | Cloudflare R2 | Evaluation pending |
| Video processing and delivery | Cloudflare Stream | Evaluation pending |
| Bot protection | Cloudflare Turnstile | Not configured |
| AI | Workers AI and approved external providers | Design stage |
| Background jobs | Cloudflare Queues / Workflows | Design stage |

## Trust boundaries

- Browser code may use only public Supabase configuration and public anon/publishable credentials.
- Service-role keys, Meta credentials, AI provider keys and Turnstile secrets must remain server-side.
- Authorization must be enforced by server-side checks and PostgreSQL Row Level Security (RLS), not by hiding interface controls.
- AI-generated editorial content remains a draft until a human editor approves it.
- Reader-facing AI must never access unpublished or unauthorised editorial content.

## Data separation

This application must use a fresh Supabase project. Do not reuse the legacy Daily Psalmist project or the Darasani project. Existing sites, data and services remain untouched.
