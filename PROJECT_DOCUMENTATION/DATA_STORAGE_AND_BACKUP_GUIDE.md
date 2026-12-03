# Data storage and backup guide

## Where every kind of data is

| Data | Where |
|---|---|
| Accounts, profiles, roles | Postgres: `accounts_user`, `accounts_profile`, `accounts_adminrole`, `accounts_socialidentity` |
| Businesses, catalog, offers, hours | Postgres: `directory_*` tables |
| Plans, invoices, payments, Razorpay attempts | Postgres: `billing_*` tables |
| Support tickets | Postgres: `support_ticket`, `support_ticketevent` |
| Notifications | Postgres: `accounts_notification` |
| Sign-in sessions | Postgres: `django_session` (cookie holds only the session id) |
| Photos, logos, avatars, invoice PDFs, attachments | Supabase Storage bucket (see FILE_STORAGE_AND_UPLOADS.md) |
| Language, theme, dismissed hints | Browser `localStorage` (plus `accounts_profile.language` / `.theme`) |
| Unsent form drafts (offer, support ticket) | Browser `sessionStorage`, this tab only, never passwords, OTPs or card data |
| Add-business wizard draft | Postgres `directory_businessdraft`; its photos in the browser's IndexedDB until uploaded |
| Card numbers, CVV, OTPs | **Never stored by MySobo.** Razorpay handles them on its own pages |

## Inspecting the database

- **Supabase dashboard → Table Editor / SQL Editor** (read-only queries are safe; avoid editing rows by hand).
- **pgAdmin or psql:** Supabase → Connect → *Session pooler* connection string
  (port 5432). In pgAdmin: Servers → Register → host, port 5432, database `postgres`,
  user `postgres.<project ref>`, password from Supabase, SSL mode *require*.
  App tables are in schema `public`.
- **Django shell** on a copy: `python manage.py shell` with `DATABASE_URL` pointing at a copy, never production for experiments.

## Exporting data

- Whole database: `pg_dump --format=custom --no-owner "<session pooler URL>" > mysobo.dump` (pg_dump 17+).
- One table as CSV (psql): `\copy (select * from billing_invoice) to 'invoices.csv' csv header`.
- Treat exports as personal data: keep them encrypted, never commit them.

## Backups

Automatic, encrypted, and test-restored by `.github/workflows/backups.yml`:
database daily (kept 30 days), storage weekly (kept 35 days). Setup,
download, decrypt and restore steps are in `docs/BACKUPS.md`.

## Restoring

Restore into a **new** Supabase project first, check it, then point Vercel's
`DATABASE_URL` at it (step-by-step in `docs/BACKUPS.md`). For storage, upload
the decrypted `storage/` folder to the new bucket and update the `SUPABASE_*` settings.

## What happens if something fails

| Failure | What users see | What keeps working | What to do |
|---|---|---|---|
| Backend function error | That request fails with a message | Everything else; data is safe | Check Vercel logs for `mysobo-u467` |
| Database down | API answers 503, app says try again | Static website shell | Supabase status page; restore from backup only if data is lost |
| Storage down / misconfigured | Images missing, uploads say "not set up" | All data and sign-in | `/api/health/` names the missing setting |
| Razorpay down | Checkout fails, Try again shown | Manual UPI/cash recording by admin | Payments verified later by webhook or reconciliation |
| Realtime off | Notifications arrive within 30 s instead of instantly | Everything | Check `SUPABASE_ANON_KEY` / `SUPABASE_JWT_SECRET` |
