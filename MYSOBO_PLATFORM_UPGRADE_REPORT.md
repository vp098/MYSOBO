# MYSOBO platform upgrade: final report

Branch `feat/platform-upgrade` (PR #37's work merged with `main`, plus the fixes below).
Checked on 3 Dec 2026 against a throwaway SQLite database, never the live one.

## 1. What changed

| Area | Change |
|---|---|
| Docs | `PROJECT_DOCUMENTATION/` (14 files), `UX_FOCUS/` (8 files), `WEBSITE_REFERENCES/` (Anedya, LocalForge, Stripe, Calendly + 6 more). Fonts in the references were read from each live page's computed styles. |
| Website font | Manrope (Anedya's heading and nav font) on `/sobo` only, loaded by the website itself. Gujarati and Hindi fall back to Hind Vadodara / Hind. The app keeps its own fonts (Hanken Grotesk, Newsreader, Hind Vadodara, Hind). |
| Website nav | Doctor, Home Services, Real Estate and Offers removed; only **MyBusiness** stays. Signed-in users see Dashboard, **Settings** and **Log out** (desktop and mobile sheet). |
| Owner app nav | Bottom bar: Home, Listing, Add, Offers, More. More: Approved requests, Services & products, Photos, Plans & bills, Invoices, Profile, Settings, Help & support. Settings scrolls to the language and theme section. |
| Admin home | 10 sections in a 4-column grid, no graph icon, no payouts. |
| Sign-in | Forgot-password flow: emailed one-time link (1 hour), new-password page, other sessions signed out. Same response whether or not the email exists. |
| GST input | Accepts spaces and dashes from phone keyboards, shows capitals, only flags an error after 15 characters or on leaving the field. The server normalises and validates. |
| Plan upgrade | Owner request creates a payment request (not a tax invoice) and alerts every super admin at once. With Razorpay on, the owner goes straight to checkout. The plan starts only in `settle_invoice` after the server verifies the payment; the tax invoice number is assigned there. Admins are told when it is paid. A failed payment sends one notice per order. |
| Notifications | Live via Supabase Realtime (Django signs a 1-hour token; RLS lets each user read only their own rows). Popup and chime for new notes; 30-second polling stays as the fallback. Read notes are pruned after 90 days, all notes after 365 (daily cron). |
| Refresh | Session cookie lasts 30 days; route state lives in the URL, so a refresh keeps the page. |

## 2. Tests run

| Check | Result |
|---|---|
| `npx tsc -b --noEmit` | Pass |
| `npm run build` | Pass (warning: main chunk 563 kB, see §5) |
| `python manage.py check` | Pass |
| `makemigrations --check --dry-run` | Pass, no missing migrations |
| Backend test suite (SQLite) | 185 tests, all pass. CI runs them on Postgres; not run on Postgres locally. |

New backend tests: password reset (3), realtime token and retention (3), GST with spaces/dashes and clearing it (2), request → admin alert → verified payment activates plan (1).

### Checked in the browser (scratch database)

- Website: Manrope on headings and body; nav shows only MyBusiness; Gujarati heading line-height 1.25+ with no negative tracking; dark and light themes.
- No sideways scroll on the website at 320, 375, 768, 1024 and 1440px, or on the admin home at 320, 768, 1024 and 1440px.
- App pages use no Manrope.
- Forgot password: email printed to the console with a working link; reset worked; signing in with the new password opened the owner dashboard.
- Owner: 5-item bottom bar, 8-item More menu, Settings scrolls into view.
- GST: typed `24 abcde 1234 f1z5`, saved as `24ABCDE1234F1Z5`, server confirmed.
- Upgrade: owner requested Pro → notice "request sent, plan starts after payment"; plan stayed Free; the admin then had 1 unread notification "Upgrade request: PU Bakery wants Pro" linking to Plans.

### Not verified

- **Real Razorpay checkout** with test keys (no keys locally). The flow is covered by backend tests with signed fake payloads only.
- **Live Supabase Realtime delivery** (needs the env vars below and migration `accounts.0011` on Supabase). Without them the bell falls back to polling.
- **SMTP email in production** (only the console backend was tested).
- **Google "Access blocked"**: the Google popup is blocked in the test browser, so it could not be reproduced. See §4.
- The owner screens were checked at 375px and 1440px only, not 320/768/1024.

## 3. Environment and database steps before merging

Backend (Vercel project `mysobo-u467`):

| Variable | Why |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET` | Live notifications. Without them the realtime endpoint returns `enabled: false`. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS`, `DEFAULT_FROM_EMAIL` | Password-reset emails. Setting `EMAIL_HOST` turns the reset flow on. |
| `ALLOW_PASSWORD_LOGIN=true` | Only if email + password sign-in should be offered in production (today it is Google-only). The reset flow also needs this. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Already used; confirm they are set. |

Migrations to apply: `accounts.0011_notification_realtime` and `billing.0008`. Both are additive.

## 4. Google "Access blocked"

Most likely a Google Cloud Console setting, not code:

1. OAuth consent screen: publish the app (move it from Testing to In production), or add the users as test users.
2. OAuth client → Authorized JavaScript origins: add `https://mysobo.vercel.app` and any custom domain.
3. Make sure `GOOGLE_CLIENT_ID` on the backend matches that client.

## 5. Cleanup and performance

Removed in PR #37 after checking nothing imports them: `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tabs`, `clsx`, `react-hook-form`, `recharts`, `sonner`, `tailwind-merge`, `zod`, and an empty `backend/package-lock.json`.
Added: `@supabase/supabase-js` (approved for Realtime), loaded lazily in its own 233 kB chunk.

Needs a decision, not deleted:

- `backend/mysobo_backup.dump` (173 kB database dump in git). It may contain personal data. Suggest moving it out of the repository.
- `design-exports/` (24 images, including mascot stickers that the style rules no longer allow in the UI).

Open: the main JavaScript chunk is 563 kB. Splitting the admin and owner areas into lazy routes would cut first load for residents.

## 6. Remaining issues

1. Razorpay, Realtime, SMTP and Google sign-in need checking on the deployed site after the env vars are set.
2. Main bundle size (above).
3. `backend/mysobo_backup.dump` in git.
4. `design-concepts/` in the main checkout is untracked and was not committed.
