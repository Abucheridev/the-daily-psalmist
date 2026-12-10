# Development and deployment

## Local WordPress development
The production runtime is Docker-based WordPress. For local development, run WordPress and MySQL with Docker Compose or use a local PHP/MySQL stack. Mount the custom theme and plugin directories into the local WordPress instance.

## Render deployment
1. Review render.yaml and the Dockerfile.
2. Connect the GitHub repository to Render as a Blueprint.
3. Inspect the planned WordPress web service and private MySQL service, including paid compute and persistent-disk costs.
4. Apply only after reviewing the plan.
5. Finish WordPress installation at the generated Render hostname.
6. Confirm a test upload survives a redeploy before adding real media.

## Git workflow
- Work in feature branches.
- Keep the production branch protected when the team is ready.
- Run PHP syntax checks and test the Docker image before merging.
- Render deploys commits from the configured branch.

## Database separation
WordPress uses MySQL. Neon is a separate PostgreSQL database and must not be configured as WordPress's core database. Add Neon credentials to Render only when the Neon project is ready. Use separate migrations for Neon schema changes.

## Secrets
Set Neon, Gemini and Resend credentials in Render environment variables after the corresponding services are provisioned. Never add secret values to this repository or to browser-exposed variables.
