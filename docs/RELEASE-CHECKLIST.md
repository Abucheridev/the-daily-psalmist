# Release checklist

## Infrastructure
- [ ] Render Blueprint reviewed and approved.
- [ ] WordPress web service and private MySQL service healthy.
- [ ] WordPress persistent disk attached and uploads survive redeploy.
- [ ] Logical MySQL backups scheduled and restore tested.
- [ ] Temporary Render hostname uses HTTPS.

## WordPress setup
- [ ] Unique administrator account created; MFA enabled where available.
- [ ] Daily Psalmist Core plugin activated.
- [ ] Daily Psalmist theme activated.
- [ ] Categories and navigation created.
- [ ] About, Contact, Privacy Policy and Editorial Policy pages published.
- [ ] Reader registration required for comments.
- [ ] Comments publish immediately and report workflow tested.
- [ ] Journalist and editor permissions tested.

## Integrations
- [ ] Neon project provisioned and server-side connection tested.
- [ ] Gemini API key configured server-side; generated articles remain drafts.
- [ ] Resend sender/domain verified and transactional emails tested.
- [ ] Cloudflare R2 uploads, public delivery and deletion tested before media offload.
- [ ] Cloudflare Turnstile server-side verification enabled on public forms.

## Quality
- [ ] Mobile and desktop layout tested.
- [ ] Keyboard navigation and accessible labels checked.
- [ ] SEO titles, canonical URLs, sitemap and social metadata checked.
- [ ] Spam protection and rate limits tested.
- [ ] Error logging and uptime monitoring configured.
