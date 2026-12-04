# API documentation

Django 6.1, Django REST Framework, drf-spectacular (schema at `/api/schema/`,
Swagger at `/api/docs/`). Session auth with CSRF for the web app.

## Apps (details in BACKEND_ARCHITECTURE.md)

| App | Owns |
|---|---|
| `accounts` | User, Profile, OTP challenges, Google identities, admin roles, notifications (`notify.py`) |
| `directory` | Categories, subcategories, category fields, businesses, products/services, members, claims, hours, photos, posts (offers), events, audit log, owner drafts |
| `billing` | Plan prices, subscriptions and requests, payments, invoices, Razorpay orders and webhook events, app settings |
| `support` | Tickets and ticket events (replies, status changes, attachments) |

## Sign-in

- `POST /api/auth/google/`: Google ID token. `intent: "login"` never creates accounts (`no_account`).
- `POST /api/auth/email/register/`, `/email/login/`: only when `ALLOW_PASSWORD_LOGIN` (off in production).
- `POST /api/auth/demo-email/`: only when `DEMO_EMAIL_LOGIN` (test/preview).
- `POST /api/auth/otp/request/`, `/otp/verify/`: phone OTP (Twilio; mock in tests).
- `POST /api/auth/password/reset/` `{email}` → always `{ok, detail}`; `POST /api/auth/password/reset/confirm/` `{uid, token, password}` → `{ok}` or `invalid_link` / field `password`.
- `GET /api/auth/me/`, `/auth/csrf/`, `/auth/config/`; `POST /api/auth/logout/`.

## Endpoints by audience

**Public:** `health/`, `plans/`, `search/suggest/`, `offers/`, `auth/config/`, `media/<path>`, plus the directory routes under `api/` (businesses, categories).

**Signed-in user:** `me/saved/`, `me/avatar/`, `me/activity/`, `me/profile/`,
`me/preferences/`, `me/notifications/`, `me/notifications/read/`, `me/notifications/realtime-token/`,
`support/tickets/` (+ detail, reply, attachment).

**Owner:** `owner/businesses/` (+ request-approval, hours, photos, photo order/role),
`owner/claimable/`, `owner/claims/`, `owner/posts/` (+ detail),
`owner/catalog/` (+ item), `owner/reviews/` (+ `<review_id>/reply/`), `owner/plans/`, `owner/invoices/`, `owner/payments/`,
`owner/stats/`, `owner/draft/`, `owner/suggestions/`, `owner/categories/`,
`invoices/<id>/checkout/`, `invoices/<id>/pdf/` (paid only).

**Payments:** `payments/razorpay/verify/`, `payments/razorpay/failed/`,
`payments/razorpay/webhook/` (signature-checked, no session).

**Super admin:** `admin/overview/`, `admin/dashboard/`, `admin/users/`,
`admin/catalog/`, `admin/tickets/`, `admin/invoices/` (+ pay), `admin/online-payments/`,
`admin/claims/`, `admin/businesses/` (+ import, verify), `admin/plan-requests/`,
`admin/plans/`, `admin/payments/`, `admin/posts/`, `admin/reports/`, `admin/audit/`,
`admin/settings/`, `admin/inbox/`, `admin/owner-categories/`.

**Cron:** `cron/billing/` (needs `CRON_SECRET`): renewals, overdue invoices, plan expiry, notification retention.

## Examples

Request a plan (owner):

```
POST /api/owner/plans/            {"business_id": "<uuid>", "plan": "pro"}
201 {"id": "<request id>", "status": "pending", "requested_plan": "pro", "invoice_id": "<uuid or null>"}
409 {"detail": "A plan request is already awaiting review.", "code": "conflict"}
```

`invoice_id` is set when online payment is on: the app then opens `/sobo/business-owner/invoices?invoice=<id>&pay=1`.

Start and verify a payment:

```
POST /api/invoices/<id>/checkout/      → {"order_id", "amount", "currency", "key_id", ...}   (key id only, never the secret)
POST /api/payments/razorpay/verify/    {"razorpay_order_id", "razorpay_payment_id", "razorpay_signature"}
                                       → {"outcome": "settled" | "already_settled" | ...}
POST /api/payments/razorpay/failed/    {"razorpay_order_id", "code", "description"} → {"status": "failed" | "paid"}
```

Update a business (owner), e.g. GST:

```
PATCH /api/businesses/<id>/            {"gst_number": "24 abcde-1234 f1z5"}
200 {... "gst_number": "24ABCDE1234F1Z5" ...}     (spaces and dashes removed, capitals)
400 {"gst_number": ["Enter a valid 15-character GST number, like 24ABCDE1234F1Z5."]}
```

## Errors

JSON `{"detail": "...", "code": "...", "field": "..."}`. The frontend's
`ApiError` exposes `status`, `code` and `field`. A database outage returns a
JSON 503 with `code: "unavailable"`.

## Notifications

See [NOTIFICATION_SYSTEM.md](NOTIFICATION_SYSTEM.md).

## Management commands

`grant_superadmin`, `revoke_superadmin`, `run_billing`, `seed_mysobo`,
`seed_demo_users`, `seed_demo_listings`, `seed_dashboard_demo` (demo data:
local/test only), `verify_postgres_storage`.
