# 3. Backend and API

Django 6.1, Django REST Framework, drf-spectacular (schema at `/api/schema/`,
Swagger at `/api/docs/`). Session auth with CSRF for the web app.

## Apps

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
- `GET /api/auth/me/`, `/auth/csrf/`, `/auth/config/`; `POST /api/auth/logout/`.

## Endpoints by audience

**Public:** `health/`, `plans/`, `search/suggest/`, `offers/`, `auth/config/`, `media/<path>`, plus the directory routes under `api/` (businesses, categories).

**Signed-in user:** `me/saved/`, `me/avatar/`, `me/activity/`, `me/profile/`,
`me/preferences/`, `me/notifications/`, `me/notifications/read/`,
`support/tickets/` (+ detail, reply, attachment).

**Owner:** `owner/businesses/` (+ request-approval, hours, photos, photo order/role),
`owner/claimable/`, `owner/claims/`, `owner/posts/` (+ detail),
`owner/catalog/` (+ item), `owner/plans/`, `owner/invoices/`, `owner/payments/`,
`owner/stats/`, `owner/draft/`, `owner/suggestions/`, `owner/categories/`,
`invoices/<id>/checkout/`, `invoices/<id>/pdf/` (paid only).

**Payments:** `payments/razorpay/verify/`, `payments/razorpay/failed/`,
`payments/razorpay/webhook/` (signature-checked, no session).

**Super admin:** `admin/overview/`, `admin/dashboard/`, `admin/users/`,
`admin/catalog/`, `admin/tickets/`, `admin/invoices/` (+ pay), `admin/online-payments/`,
`admin/claims/`, `admin/businesses/` (+ import, verify), `admin/plan-requests/`,
`admin/plans/`, `admin/payments/`, `admin/posts/`, `admin/reports/`, `admin/audit/`,
`admin/settings/`, `admin/inbox/`, `admin/owner-categories/`.

**Cron:** `cron/billing/` (needs `CRON_SECRET`): overdue invoices and renewals.

## Errors

JSON `{"detail": "...", "code": "...", "field": "..."}`. The frontend's
`ApiError` exposes `status`, `code` and `field`. A database outage returns a
JSON 503 with `code: "unavailable"`.

## Notifications

`accounts.notify.notify(users, kind, key, title, body, link)` creates one
`Notification` per user per `key` (unique), so an event never notifies twice.
Kinds include `application_submitted`, `application_received`,
`application_approved`, `application_changes`, `invoice_created`,
`payment_received`, `ticket_*`, `category_added`.

## Management commands

`grant_superadmin`, `revoke_superadmin`, `run_billing`, `seed_mysobo`,
`seed_demo_users`, `seed_demo_listings`, `seed_dashboard_demo` (demo data:
local/test only), `verify_postgres_storage`.
