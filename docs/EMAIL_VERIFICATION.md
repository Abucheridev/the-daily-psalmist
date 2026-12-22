# Email verification

Reader registration requires an email address. New reader accounts are created with the `pending` status and receive no session until their email is verified.

## Delivery provider

The Worker sends transactional verification messages through the Resend HTTP API. The API key is never exposed to the browser.

Before sending to readers:
1. Create a Resend account.
2. Add a domain you own (ideally a dedicated sending subdomain) and complete its DNS verification.
3. Create a restricted API key for sending email.
4. Configure these Worker values:
   - Secret `RESEND_API_KEY`: the Resend API key.
   - Variable `EMAIL_FROM`: a sender on the verified domain, e.g. `The Daily Psalmist <accounts@your-verified-domain>`.
   - Optional variable `APP_URL`: the canonical public site URL. If omitted, the request origin is used.

Do not commit the API key or paste it into source code. Add it as a Cloudflare Worker secret in the dashboard. Do not enable a paid Cloudflare plan for this integration.

## Verification behavior

- Tokens are 256-bit random values; only SHA-256 hashes are stored in D1.
- Each token expires after 24 hours and can be used once.
- Resending invalidates the previous token.
- Registration and resend endpoints are rate-limited.
- Email addresses are mandatory for new readers.
- Unverified accounts remain pending and cannot sign in; the API also rejects their existing sessions.
- The resend endpoint uses a generic response to avoid disclosing whether an address has an account.
- Verification activates the account but does not automatically sign the reader in.

## Endpoints

- `POST /api/auth/register`
- `POST /api/auth/verify-email`
- `POST /api/auth/resend-verification`

## Migration

Apply `migrations/0003_email_verification.sql` to the existing `daily-psalmist-db` D1 database before deploying the code. The migration adds the hashed-token table and lookup indexes. It does not modify or delete existing users.
