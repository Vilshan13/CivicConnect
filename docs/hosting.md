# Hosting on Vercel

The root Dockerfile builds the React client and ASP.NET Core API together. Vercel's Container runtime serves both from one deployment. The database is hosted PostgreSQL and report photos use Vercel Blob.

## Before deploying

- Create a Vercel project using the repository root and the Container framework preset. The container runtime is in beta and uses Fluid compute with Active CPU pricing. Review the current plan and usage costs before deploying.
- Create a Supabase project for the hosted PostgreSQL database. In Supabase, open **Connect** and copy the **Session pooler** connection string (port `5432`). Use that value as `DATABASE_URL` in Vercel. The session pooler is the safer choice for Entity Framework Core migrations at startup; do not use the transaction pooler (port `6543`) for the initial migration. Never commit the connection string or paste it into chat, issues or documentation.
- Create a public Vercel Blob store and connect it to the project. The server expects `BLOB_READ_WRITE_TOKEN` for photo uploads.
- Set `Database__ApplyMigrations` to `true` for initial database setup. The application applies migrations at startup when this setting is enabled.
- Set `AdministratorSeed__Email` and `AdministratorSeed__Password` for the initial administrator. Optionally set `OfficerSeed__Email` and `OfficerSeed__Password` for an officer. Existing accounts keep their passwords.

## Deploy

1. Commit and push these files to the intended GitHub branch.
2. In Vercel, import the repository with the project root set to the repository root.
3. Select Container as the framework preset. The Dockerfile listens on port 80.
4. Add the database and Blob connections and the account settings above for the deployment environment.
5. Deploy and open the provided URL.
6. Check citizen submission, photo display, administrator assignment, officer updates and citizen notifications.

Use a separate database for preview deployments if you want to keep demo data separate. The hosted photo limit is 4 MB to fit within the request size limit. Local development retains the 5 MB limit and local photo storage.

## Verification status

The local client and server builds have been checked. A Vercel deployment and real Blob upload still need to be verified in the Vercel project. No local accounts or reports are copied to the hosted database.

## References

- [Vercel container runtime](https://vercel.com/docs/functions/runtimes/container)
- [ASP.NET Core on Vercel](https://changelog.vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker)
- [Vercel Blob](https://vercel.com/docs/vercel-blob)
