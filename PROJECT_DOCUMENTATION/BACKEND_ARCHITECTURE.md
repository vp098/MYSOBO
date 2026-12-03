# Backend architecture

**Stack:** Python 3, Django 6, Django REST Framework, drf-spectacular (OpenAPI
at `/api/schema/`, Swagger UI at `/api/docs/`), WhiteNoise for static files,
django-storages (S3 API) for Supabase Storage, Pillow for images.

**Why:** Django gives a mature ORM, migrations, auth, sessions, CSRF and an
admin site out of the box; DRF adds validation and JSON views. The team
decided (Dec 2026) to keep Django rather than move to Node.js.

## How a request flows

1. The browser calls `https://mysobo.vercel.app/api/...` (same origin as the app).
2. Vercel's rewrite in `frontend/vercel.json` forwards it to the backend
   project (`mysobo-u467.vercel.app`), so the session cookie stays first-party.
3. `backend/vercel.json` sends every path to `mysobo/wsgi.py` (one serverless function).
4. Middleware (`settings.MIDDLEWARE`): security headers → WhiteNoise → CORS →
   sessions → CSRF → authentication → `accounts.middleware.PostgreSQLRLSContextMiddleware`
   (sets the Postgres setting `mysobo.user_id` for row-level security) → messages → clickjacking.
5. URL routing in `mysobo/urls.py`; views are DRF `APIView`s or ViewSets.
6. Responses are JSON. Errors are `{"detail", "code", "field"}` (see API_DOCUMENTATION.md).

## Apps

| App | Responsibility | Key modules |
|---|---|---|
| `accounts` | Users, profiles, sign-in, sessions, notifications, admin roles | `views.py`, `sessions.py`, `password_reset.py`, `notify.py`, `realtime.py` |
| `directory` | Categories, businesses, catalog, photos, offers, claims, reviews, reports, stats, audit log | `views.py`, `portal_views.py`, `photo_views.py`, `serializers.py` |
| `billing` | Plan prices, upgrade requests, invoices, payments, Razorpay | `services.py`, `payments.py`, `razorpay.py`, `pdf.py` |
| `support` | Tickets, replies, attachments | `views.py`, `notify.py` |

## Business rules enforced on the server

- Plan limits (photos, active offers): `billing/limits.py`, checked in the upload and offer views.
- Guests never see full phone numbers or long descriptions: `directory/serializers.py` (`hide_contact_details`).
- Owners can only change businesses they are members of (`members__user=request.user` in every owner query).
- Paid plans switch on only in `billing.services.settle_invoice`, which runs only after a verified payment.

## Scheduled work

`backend/vercel.json` runs `GET /api/cron/billing/` daily at 00:30 UTC
(`Authorization: Bearer <CRON_SECRET>`). It creates renewal payment requests,
marks overdue invoices, ends unpaid plans after the grace period
(`billing.services.run_billing`) and applies notification retention
(`accounts.notification_views.prune_notifications`).

## Management commands

`grant_superadmin`, `revoke_superadmin`, `run_billing`, `seed_mysobo`,
`seed_demo_users`, `seed_demo_listings`, `seed_dashboard_demo` (demo data,
local only), `verify_postgres_storage`.

## What if the backend fails?

- A crash in one request returns 500 for that request only; Vercel starts fresh functions.
- If the database is unreachable, `mysobo/exceptions.py` answers a JSON 503
  (`code: "unavailable"`) and the app shows a "try again" message.
- `/api/health/` reports database and storage status (setting names only, never values).
- No data is kept in the function between requests, so a restart loses nothing.
