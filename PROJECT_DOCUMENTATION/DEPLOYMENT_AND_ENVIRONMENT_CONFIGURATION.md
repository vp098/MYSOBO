# Deployment and environment configuration

## Environment variables (names only; values live in Vercel and `.env`)

| Group | Names |
|---|---|
| Django | `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `FRONTEND_URL`, `SECURE_HSTS_SECONDS` |
| Database | `DATABASE_URL` or `DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD`, `DB_TRANSACTION_POOLER`, `DB_SESSION_POOLER`, `DB_CONN_MAX_AGE`, `DB_STATEMENT_TIMEOUT_MS`, `DB_LOCK_TIMEOUT_MS` |
| Storage | `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_STORAGE_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY` |
| Live notifications | `SUPABASE_ANON_KEY` (public), `SUPABASE_JWT_SECRET` (server only) |
| Email (password reset) | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, `DEFAULT_FROM_EMAIL` |
| Sign-in | `GOOGLE_CLIENT_ID`, `ALLOW_PASSWORD_LOGIN`, `DEMO_EMAIL_LOGIN`, `SUPERADMIN_EMAILS`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| Billing | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `INVOICE_SELLER_NAME`, `INVOICE_SELLER_ADDRESS`, `INVOICE_SELLER_GSTIN`, `INVOICE_SELLER_EMAIL`, `INVOICE_SELLER_PHONE`, `CRON_SECRET` |
| Tests | `CI`, `OTP_SMS_BACKEND` |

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
   production `DATABASE_URL`), after checking the data they touch. Pending on this branch:
   `accounts.0011_notification_realtime` (and `billing.0008` if not yet applied).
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
