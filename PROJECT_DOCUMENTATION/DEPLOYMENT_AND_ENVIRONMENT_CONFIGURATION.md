# Deployment and environment configuration

## Environment variables (names only; values live in Vercel and `.env`)

The full list, with what each one does, where to get it and which are secret, is
in **`backend/.env.example`** and **`frontend/.env.example`**. Copy the example to
`.env` and fill it in; `.env` files are git-ignored. Keep the real production
values in a password manager, never in this public repository. To run without
Vercel, see [`docs/SELF_HOSTING.md`](../docs/SELF_HOSTING.md).

| Group | Names |
|---|---|
| Django | `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `SECURE_HSTS_SECONDS`, `SECURE_HSTS_INCLUDE_SUBDOMAINS` |
| Database | `DATABASE_URL` or `DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD`, `DB_SSL_REQUIRED`, `DB_TRANSACTION_POOLER`, `DB_SESSION_POOLER`, `DB_CONN_MAX_AGE`, `DB_STATEMENT_TIMEOUT_MS`, `DB_LOCK_TIMEOUT_MS` |
| Storage | `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_STORAGE_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY` |
| Live notifications | `SUPABASE_ANON_KEY` (public), `SUPABASE_JWT_SECRET` (server only) |
| Email (password reset) | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, `DEFAULT_FROM_EMAIL` |
| Sign-in | `GOOGLE_CLIENT_ID`, `ALLOW_PASSWORD_LOGIN`, `DEMO_EMAIL_LOGIN`, `SUPERADMIN_EMAILS`, `OTP_SMS_BACKEND`, `OTP_CONSENT_VERSION`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| Billing | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_ALLOW_TEST_MODE`, `INVOICE_SELLER_NAME`, `INVOICE_SELLER_ADDRESS`, `INVOICE_SELLER_GSTIN`, `INVOICE_SELLER_EMAIL`, `INVOICE_SELLER_PHONE`, `CRON_SECRET` |
| Tests | `CI` (allows `OTP_SMS_BACKEND=mock`) |
| Frontend (public, build time) | `VITE_GOOGLE_CLIENT_ID` (optional fallback; the backend sends the client id) |
| Set by Vercel itself | `VERCEL_URL`, `VERCEL_BRANCH_URL`, `VERCEL_PROJECT_PRODUCTION_URL` (added to allowed hosts) |

**Razorpay test keys on the live site:** the live site takes **test payments** for now
(`rzp_test_` keys, Razorpay's test checkout, no real money). That is allowed by default;
`RAZORPAY_ALLOW_TEST_MODE=false` switches online payment off while the keys are test keys. Put live keys in
the backend project's variables and redeploy to take real payments.

## Before every commit (from AGENTS.md)

```
cd frontend && npx tsc -b --noEmit && npm run build
cd backend && python manage.py check && python manage.py makemigrations --check --dry-run
CI=true OTP_SMS_BACKEND=mock DJANGO_DEBUG=true DATABASE_URL=sqlite:///<scratch>.sqlite3 python manage.py test
```

## CI and deploys

- `.github/workflows/ci.yml`: backend tests on Postgres (pytest) and the frontend build.
- `.github/workflows/backups.yml`: encrypted daily database and weekly photo backups (see `docs/BACKUPS.md`).
- Vercel builds both projects on every push; merging to `main` deploys production.
- **Migrations are not applied by the deploy.** After merging a PR with a
  migration, run `python manage.py migrate` against production.

## Release checklist

1. All checks above pass; PR reviewed; preview deploy checked.
2. Before merging, apply new migrations to production (`python manage.py migrate` with the
   production `DATABASE_URL`), after checking the data they touch
   (`showmigrations`, then `sqlmigrate <app> <number>`). Applied on production up to
   `accounts.0011`, `billing.0009` and `directory.0018` (December 2026). A deploy whose
   migration is missing fails on the new columns: this once stopped payments.
3. Set any new environment variables in Vercel (backend project `mysobo-u467`), then redeploy.
4. Merge; Vercel deploys `main` to production.

## Testing UI changes

Use a throwaway SQLite copy (never the live database), seed demo users with
`seed_demo_users` / `seed_dashboard_demo`, sign in through
`/api/auth/demo-email/` (needs `DEMO_EMAIL_LOGIN=true`), and check 320, 375,
768, 1024 and 1440px in light and dark themes.

## Known housekeeping items

- `backend/mysobo_backup.dump` (Nov 2026 database dump) is committed to git. It
  should be moved to the encrypted backup store and untracked; removing it from
  history needs a history rewrite.
- `design-exports/` holds design mock-ups and sticker art not used by the app.
