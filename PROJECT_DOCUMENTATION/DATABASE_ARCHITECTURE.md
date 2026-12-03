# Database architecture

- **Engine:** PostgreSQL on Supabase (project ref `feyuptbciaqfiadxxdfr`, Seoul
  region pooler `aws-1-ap-northeast-2.pooler.supabase.com`). Local tests use SQLite;
  CI uses Postgres.
- **Connection:** `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
  `DB_PASSWORD`). Production uses Supabase's **transaction pooler** (port 6543,
  `DB_TRANSACTION_POOLER`), which suits short serverless connections; statement
  and lock timeouts come from `DB_STATEMENT_TIMEOUT_MS` / `DB_LOCK_TIMEOUT_MS`.
- **Schema changes:** Django migrations in `<app>/migrations/`. Deploys do
  **not** migrate; run `python manage.py migrate` against production after a
  merge (see DEPLOYMENT_AND_ENVIRONMENT_CONFIGURATION.md).

## Row-level security (RLS)

Supabase exposes tables through its REST API to the `anon` and `authenticated`
roles. To stop anyone reading data that way, migrations enable RLS on the app
tables (`directory/migrations/0007_postgresql_row_level_security.py` and later
`*_rls.py` migrations in each app).

- `public.mysobo_rls_user_id()` reads the Postgres setting `mysobo.user_id`,
  which `accounts.middleware.PostgreSQLRLSContextMiddleware` sets for each request.
- `public.mysobo_rls_is_admin()` is true for super admins.
- Example: `accounts_notification` has `notification_owner_read` (own rows) and
  `notification_admin_manage` (admins), plus `notification_realtime_own` (migration
  `accounts/0011`) so a Supabase Realtime token for user X only receives X's rows.
- Django itself connects as the database owner, so its queries are not blocked;
  the permission checks in the views are what protect the API.

## Money and numbers

Money is stored as whole **paise** (`BigIntegerField`, e.g. ₹588.82 = 58882).
GST is 18% on top of the plan price. Tax invoice numbers use a gap-free sequence
assigned only when a payment is verified.

## Search

Postgres trigram / full-text indexes for business search are added in
`directory/migrations/0015_search_indexes.py` (skipped on SQLite).
