# Copy the local database to Supabase

Use this when the existing local CivicConnect data, including user accounts and
reports, must be kept in the hosted Supabase database.

## 1. Export from the local computer

Run this on the computer where PostgreSQL and the local CivicConnect database
are installed. Replace the username if yours is different from the development
example.

```sh
pg_dump -h localhost -p 5432 -U vilshanrangana -d civicconnect_db \
  -Fc --no-owner --no-privileges -f civicconnect.dump
```

The dump contains account password hashes and report data. Treat it as a
private file: do not commit it to GitHub or share it publicly.

If reports have photos, also keep a copy of `server/wwwroot/uploads`. The
database stores local paths such as `/uploads/<file>` for those photos, so the
files must be uploaded to Vercel Blob and the matching `Reports.PhotoPath`
values updated to the Blob URLs before the hosted site can display them.

## 2. Restore into Supabase

Create the Supabase project first. In Supabase, open **Connect** and copy the
**Session pooler** connection string (port `5432`). Run the restore from the
local computer so the database password stays on that computer:

```sh
pg_restore --no-owner --no-privileges \
  -d "<SUPABASE_SESSION_POOLER_CONNECTION_STRING>" civicconnect.dump
```

Do not paste the real connection string into chat, GitHub, or documentation.
The dump includes the Entity Framework migrations history table, so the hosted
app should recognise the restored schema instead of recreating it. Do not
create the CivicConnect tables manually in the Supabase Table Editor before
the restore, or the restore can conflict with those empty tables.

After the restore, run `hosting/supabase/after-restore.sql` once in the
Supabase SQL Editor. CivicConnect uses its own ASP.NET Core Identity tables
and a direct PostgreSQL connection, not Supabase Auth or the Supabase Data
API, so no Supabase Auth users or storage buckets are needed for the database
migration. Report photos use Vercel Blob in the hosted deployment.

## 3. Connect Vercel

In the Vercel project, set `DATABASE_URL` to the same Supabase Session pooler
connection string. Also set `Database__ApplyMigrations=true`, connect a public
Vercel Blob store so `BLOB_READ_WRITE_TOKEN` is available, and set the
administrator seed settings only if an administrator account still needs to be
created. Existing restored accounts keep their existing passwords.

## 4. Verify

After deployment, sign in with an existing local account, check that existing
reports and notifications are present, submit a new report with a photo, and
confirm the photo displays. Keep the local dump until the hosted copy has been
verified.
