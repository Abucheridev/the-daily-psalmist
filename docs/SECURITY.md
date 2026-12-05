# Security baseline

These are mandatory design constraints for implementation.

1. Keep all secrets out of Git, client bundles, logs and screenshots.
2. Store production secrets in Cloudflare Worker secrets or the relevant provider's secret manager.
3. Use a dedicated, newly created Supabase project.
4. Enable RLS on every table exposed through Supabase APIs.
5. Deny access by default; grant only the minimum permissions required by each role.
6. Enforce role and ownership checks on the server and in database policies.
7. Never trust role names, user IDs, article status, prices or permissions supplied by the browser.
8. Validate and size-limit uploads; verify file type from content, not filename alone.
9. Rate-limit authentication, comments, AI usage and public write endpoints.
10. Record security-sensitive administrative actions in an audit log.
11. Keep unpublished articles and private reader data out of public APIs, search indexes and AI context.
12. Require human editorial approval for AI-generated stories.

Before production, add dependency scanning, secret scanning, security headers, CSRF/origin protections where applicable, abuse monitoring, backup/restore tests and an incident-response procedure.
