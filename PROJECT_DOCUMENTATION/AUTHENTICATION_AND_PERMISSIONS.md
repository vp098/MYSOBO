# Authentication and permissions

## Sign-in methods

| Method | Endpoint | When it is on |
|---|---|---|
| Google | `POST /api/auth/google/` (Google ID token) | Always, when `GOOGLE_CLIENT_ID` is set |
| Email + password | `POST /api/auth/email/register/`, `/api/auth/email/login/` | Only with `ALLOW_PASSWORD_LOGIN=true` (off in production today) |
| Forgot password | `POST /api/auth/password/reset/`, `/api/auth/password/reset/confirm/` | Password sign-in on **and** `EMAIL_HOST` set (or DEBUG) |
| Phone OTP | `POST /api/auth/otp/request/`, `/api/auth/otp/verify/` | Only with password sign-in on; SMS via Twilio |
| Demo email | `POST /api/auth/demo-email/` | `DEMO_EMAIL_LOGIN=true`, test previews only |

`GET /api/auth/config/` tells the app which of these to show:
`{google_client_id, google_enabled, password_login, password_reset}`.

- Google: `accounts/google.py` checks audience, issuer, expiry and a verified
  email. Log-in (`intent: "login"`) never creates an account (`code: "no_account"`).
- Passwords are hashed by Django (PBKDF2). Wrong password → `wrong_password`.

## Sessions

- After any successful sign-in, `accounts.sessions.signed_in()` starts a Django
  session: httpOnly cookie `mysobo_session`, 30 days, renewed whenever the app
  calls `/api/auth/me/`. No token is stored in browser storage.
- Unsafe requests need the `csrftoken` cookie echoed as `X-CSRFToken`
  (`frontend/src/services/api.ts` does this; `GET /api/auth/csrf/` sets the cookie).
- `POST /api/auth/logout/` ends the session.
- Changing the password (reset) changes the password hash, which ends the
  person's other sessions; old API tokens are deleted too.

## Password reset

1. `/forgot-password`: the person enters their email. The server always answers
   the same way, so it never reveals whether an account exists.
2. For each active account with that email **and a password**, an email with
   `FRONTEND_URL/reset-password?uid=…&token=…` is sent (Django's token
   generator: valid 1 hour, `PASSWORD_RESET_TIMEOUT`, and invalid once the password changes).
3. `/reset-password` posts the new password; Django's password validators apply.
4. Google-only accounts get no email (they have no password); the page tells them to use Google.

## Roles

| Role | How it is decided | Home |
|---|---|---|
| Resident | Default | `/sobo/resident` |
| Business owner | `Profile.account_type = business_owner`, or a `BusinessMember` row | `/sobo/business-owner` |
| Super admin | An `AdminRole(role=super_admin)` row; granted by `SUPERADMIN_EMAILS` on Google sign-in or `manage.py grant_superadmin` | `/sobo/admin` |

`accounts.sessions.home_for()` picks the home; `/api/auth/me/` returns it.

## Permission checks

- `permissions.IsAuthenticated` on every `/api/me/*` and `/api/owner/*` view.
- Owner data is always filtered by membership (`members__user=request.user`),
  so one owner cannot see or change another's business, photos, invoices or payments.
- `directory.permissions.IsSuperAdmin` on every `/api/admin/*` view.
- Razorpay webhooks have no session; they are accepted only with a valid HMAC signature.
- Throttles: `email_auth` (20/min) for sign-in and password reset, plus scoped
  throttles for OTP, uploads and payments (`REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]` in settings).

## "Access blocked" on Google sign-in

If Google shows "Access blocked" or "Error 400: origin_mismatch", the fix is
in Google Cloud Console, not in code:

- **APIs & Services → OAuth consent screen:** publishing status must be
  **In production** (in "Testing", only listed test users can sign in).
- **Credentials → the Web client (`GOOGLE_CLIENT_ID`) → Authorized JavaScript
  origins:** must include `https://mysobo.vercel.app` (and any custom domain).
