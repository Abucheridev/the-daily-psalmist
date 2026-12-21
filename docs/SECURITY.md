# Security baseline

1. Keep secrets out of Git, client bundles, logs and screenshots.
2. Store production credentials as Cloudflare Worker secrets.
3. Use Cloudflare D1 through server-side Worker bindings; never expose direct database credentials to browsers.
4. Deny access by default and grant only the minimum permissions required by each role.
5. Enforce role and ownership checks on the server.
6. Never trust role names, user IDs, article status or permissions supplied by the browser.
7. Hash passwords using a modern password-hashing approach supported by the chosen runtime; never store plaintext passwords.
8. Store only hashes of session tokens; use secure, HttpOnly, SameSite cookies and expiry/revocation.
9. Validate and size-limit uploads; verify file content type, not filename alone.
10. Rate-limit authentication, comments, AI usage and public write endpoints.
11. Record security-sensitive administrative actions in the audit log.
12. Keep unpublished articles and private reader data out of public APIs, search indexes and AI context.
13. Require human editorial approval for AI-generated stories.
14. Add CSRF/origin protections to authenticated write routes and appropriate security headers.

Before production, add dependency scanning, secret scanning, abuse monitoring, backup/restore tests and an incident-response procedure.
