# The Daily Psalmist

**Stories Beyond Headlines**

A multimedia digital news platform focused on timely, credible and engaging coverage of Kenya, Africa and the world.

## Project status

This repository contains the new application foundation. It is separate from the legacy GitHub Pages website and its existing Supabase project. No production services have been provisioned and no deployment has been made.

## Planned platform

- Next.js App Router and TypeScript
- Cloudflare Workers runtime, using the Cloudflare-recommended vinext toolchain
- Supabase PostgreSQL and Supabase Auth
- Cloudflare R2 for object storage, subject to cost and access review
- Cloudflare Stream for video delivery, subject to evaluation
- English and Kiswahili
- Responsive website and installable PWA

## Start here

Read [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) before installing dependencies or configuring deployment. The Cloudflare setup is intentionally not hard-coded yet: run the official vinext initializer so it generates configuration compatible with the current toolchain.

## Important safeguards

- Never commit secrets, access tokens, service-role keys, or production credentials.
- Use environment variables and the untracked local `.env.local` file.
- Do not connect this repository to the legacy Daily Psalmist Supabase project.
- Do not deploy until local build, compatibility, security and editorial workflows have been tested and deployment is explicitly approved.

## Product documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Development setup](docs/DEVELOPMENT.md)
- [Security baseline](docs/SECURITY.md)
