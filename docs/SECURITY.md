# Security baseline

- Keep WordPress core, theme and plugins updated.
- Use HTTPS only; Render provides TLS for its service hostname.
- Use a unique administrator username and strong password. Enable MFA for administrators where supported.
- WordPress file editing in the dashboard is disabled. Deploy code through GitHub.
- Keep MySQL private to the Render workspace and use generated credentials.
- Store provider credentials in Render environment variables. Do not expose Neon, Gemini or Resend secrets to client-side code.
- Require authenticated reader accounts for comments. Comments publish immediately by product decision; configure spam controls and moderator reporting before public launch.
- Use least-privilege roles. Journalists must not receive administrator capabilities.
- Back up MySQL with logical dumps and back up media separately. Test restoration before launch.
- Review plugins before installation and avoid overlapping security/performance plugins.
- AI output is untrusted editorial material and must be reviewed by a human before publication.
