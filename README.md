# The Daily Psalmist

**Stories Beyond Headlines**

A multimedia digital news platform focused on timely, credible and engaging coverage of Kenya, Africa and the world.

## Approved rebuild architecture

The approved direction is self-hosted WordPress on Render, with GitHub-managed code and a hybrid database strategy.

- WordPress + Render MySQL 8: editorial content, user accounts, categories, pages and comments.
- Neon PostgreSQL: separate application data and analytics only; optional until the Neon project is connected.
- Render: WordPress hosting and a temporary onrender.com address.
- Cloudflare: DNS, security and R2 media offload when configured.
- Gemini: draft-only AI assistance.
- Resend: transactional email.

## Repository layout

- Dockerfile: WordPress image with the PostgreSQL PHP driver and custom theme/plugin.
- render.yaml: Render Blueprint for the WordPress web service and private MySQL service.
- wp-content/themes/daily-psalmist: responsive editorial theme.
- wp-content/plugins/daily-psalmist-core: journalist role, video reports and comment reporting.
- wp-content/mu-plugins: deployment security defaults.
- docs/: architecture, setup and security decisions.

## Deployment

Review render.yaml in Render as a Blueprint before approving resources. The initial configuration uses the smallest paid compute plan and 10 GB persistent disks. Persistent storage is required for WordPress files and uploads.

No secrets are committed. Add Neon, Gemini and Resend credentials through Render environment variables only after those services are provisioned.

## Initial setup after deployment

1. Complete WordPress installation using a unique administrator account.
2. Activate Daily Psalmist Core and select The Daily Psalmist theme.
3. Create coverage categories: Kenya, Africa, World, Business, Technology, Sports and Pep Talk.
4. Create the main navigation and About, Contact, Privacy Policy and Editorial Policy pages.
5. Configure the homepage and posts page.
6. Confirm reader registration is required and comments publish immediately.
7. Test journalist/editor permissions, video reports, comments and comment reporting.
8. Configure database and media backups before publishing real content.

## Safeguards

- Never commit database passwords, API keys, tokens or production credentials.
- Do not reuse databases or credentials from Darasani or the legacy Daily Psalmist project.
- Do not modify unrelated Render services.
- AI-generated editorial content remains a draft until a human editor approves it.
- Test reader and editorial workflows before public launch.
