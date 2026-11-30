# SOBO — Production Launch Report

Date: 30 Nov 2026 · Release: PR [#17](https://github.com/vp098/MYSOBO/pull/17), merge commit `3b2e1bf` on `main`
Commit: `f2f1710` — `feat: launch SOBO production application with responsive PWA`

This report covers only what was actually built and checked. Anything not tested is marked as not tested.

---

## 0. Initial audit (summary)

| Question | Answer |
|---|---|
| What exists | A single repository holding a React SPA (`frontend/`) and a Django REST API (`backend/`) on one Supabase Postgres database, deployed as two Vercel projects. There are three role dashboards (resident, business owner, Super Admin) plus public pages for discovery, search, categories, services, products and business details. |
| Working | The public site, every route on refresh, the API, the database, image storage, search, the PWA assets, billing (invoices and manual UPI/cash) and support tickets. |
| Incomplete before this release | There was no online payment: Razorpay was missing. The PWA started at `/sobo/app`, not `/sobo`. The frontend sent no security headers, and `/` redirected client-side only. |
| Broken | Nothing in the code. In production, **sign-in is impossible** until `GOOGLE_CLIENT_ID` is set on the backend (section O). |
| Missing (by design or later work) | Push/email notifications, an in-app enquiry inbox (residents contact businesses by call or WhatsApp, and SOBO tracks those taps), external uptime monitoring, and native widgets. |
| Technologies | React 19, TypeScript 5.9, Vite 7, React Router 7, TanStack Query 5. Django 6.1.3, DRF 3.18 and Python on Vercel serverless (`@vercel/python`, region `icn1` Seoul). Supabase Postgres 17 and Supabase Storage (S3 API). Razorpay. Google Identity Services. |
| Credentials needed from you | Google OAuth Client ID, your Super Admin email, Razorpay keys and webhook secret on Vercel, and a regenerated Razorpay secret (section O). |

**Why the backend stays Django instead of a new Node/Express server:** the existing Django API already implements every module. That is 71 `/api` routes, server-side permissions, row-level security, throttling, billing, search and 139 automated tests, and it runs in production. A Node rewrite would duplicate all of it, re-introduce bugs that are already fixed, and add a second server to host and pay for, with no gain for users. Everything the brief asks of "the server" is provided by the existing Django app: health check, rate limits, security headers, CORS, logging and error handling. So no Node.js server was added and there is no Node.js version to report for the backend.

---

## Architecture

```
 Resident ─┐                                  ┌──────────────── Google Identity Services
 Owner ────┼─► Browser / installed PWA ───────┤   (Sign in with Google → ID token)
 Admin ────┘   https://mysobo.vercel.app      └──────────────── Razorpay Checkout (iframe)
                    │
                    │ static files (React SPA, sw.js, manifest, icons)
                    ▼
        Vercel project "mysobo"  (frontend/, Vite build → dist/)
          ├─ "/"        → 307 → /sobo
          ├─ "/api/*"   → rewrite (same-origin proxy) ─────────────┐
          └─ "/*"       → index.html (SPA routing, refresh-safe)   │
                                                                   ▼
        Vercel project "mysobo-u467"  (backend/, Django 6 serverless, icn1 Seoul)
          ├─ middleware: security headers, CORS, CSRF, session, RLS context, JSON 503 on DB loss
          ├─ DRF views: auth · directory · owner · admin · billing · payments · support · search
          ├─ cron  /api/cron/billing/ (daily 00:30 UTC)
          ├─ → Razorpay REST API (orders, payments, capture)  ← signed webhooks
          └─ → Google tokeninfo (verify ID token)
                    │
                    ▼
        Supabase (project feyuptbciaqfiadxxdfr, Seoul)
          ├─ Postgres 17 via transaction pooler :6543 — 44 tables, RLS on all, 57 policies
          └─ Storage buckets: publicimages (photos), invoices (PDF copies)
```

In plain words, the phone or browser loads the SOBO app from Vercel. Every data request goes to `/api` on the same domain. Vercel forwards it to the Django server, which checks who you are and what you may do, then reads or writes the Supabase database. Photos live in Supabase Storage. Google confirms identities and Razorpay takes payments.

---

## A. Production URL
https://mysobo.vercel.app (`/` redirects with a 307 to `/sobo`)

## B. Landing page
https://mysobo.vercel.app/sobo

## C. My SOBO
https://mysobo.vercel.app/mysobo (holds the install widget)

## D. Mobile installation

**Android (Chrome):**
1. Open https://mysobo.vercel.app/mysobo.
2. Tap **Install SOBO** in the install card. If the button doesn't appear, open Chrome ⋮ → *Install app* (or *Add to Home screen*).
3. Confirm. The green SOBO leaf icon appears with your other apps.
4. Tap it. SOBO opens full screen at `/sobo` and talks to the live server.

**iPhone (Safari):**
1. Open https://mysobo.vercel.app/mysobo in **Safari** (other iOS browsers cannot install).
2. Tap the **Share** button (square with an arrow), then **Add to Home Screen**, then **Add**.
3. The SOBO leaf icon appears on the home screen and opens SOBO full screen.

iOS limits: there is no automatic install prompt, so the widget shows these steps instead. Web push needs iOS 16.4+ (SOBO does not send push yet). Storage may be cleared if the app goes unused for weeks; signing in again restores everything, because all data lives on the server.

The widget never claims success. It reports "installed" only when the browser fires `appinstalled` or the app is running standalone.

**PWA vs. icon vs. widgets:**
- **PWA:** the SOBO website installed as an app. It has its own icon and window, works offline for pages already visited, and needs no store. *This is what SOBO ships.*
- **Home-screen icon:** what a PWA install (or iOS "Add to Home Screen") creates. Tapping it opens the full SOBO app.
- **Android widget:** a live tile drawn by a native Android app (Kotlin + Glance/AppWidget), installed from Play Store or an APK.
- **iOS widget:** a WidgetKit extension inside a native iOS app, distributed through the App Store and an Apple Developer account (US$99/year).

Real widgets would need a native wrapper (for example Capacitor or React Native) with a widget extension per platform, store listings, review, signing keys and ongoing OS-update maintenance. They are not needed for launch.

## E. Admin access
- Route: https://mysobo.vercel.app/sobo/admin
- How your first admin account works: set `SUPERADMIN_EMAILS=you@gmail.com` on the backend project (section O). When that Google account signs in with a Google-verified email, the server grants it the `super_admin` role. Nothing is hard-coded in the frontend and no password exists.
- More admins: Super Admin → People → **Make admin**, or `python manage.py grant_superadmin <email>`. `revoke_superadmin` removes the role, and an admin cannot remove or deactivate themselves.
- Protection: every `/api/admin/*` view checks `IsSuperAdmin` on the server. Unauthenticated calls answer 401 and non-admins get 403, as tested in production (section N). The database adds row-level security as a second layer.

## F. Git
| | |
|---|---|
| Repository | https://github.com/vp098/MYSOBO |
| Branch | `main` (work branch `sobo-platform`) |
| Commit | `f2f1710` — `feat: launch SOBO production application with responsive PWA` |
| Merge | `3b2e1bf` (PR #17) |
| Push | Pushed and merged. CI is green: backend (Postgres) and frontend. |

## G. Vercel
| Project | Root | Build | Status |
|---|---|---|---|
| `mysobo` (frontend) | `frontend/` | `npm run build` → `dist/`, Vite preset | Deployed from `3b2e1bf` and verified (section N) |
| `mysobo-u467` (backend) | `backend/` | `@vercel/python` on `mysobo/wsgi.py`, region `icn1`, daily cron | Deployed and verified: `/api/health/` returns 200 |

Production domain: `mysobo.vercel.app`. No custom domain has been configured.

## H. Server
| | |
|---|---|
| Technology | Django 6.1.3 + Django REST Framework 3.18 (Python, WSGI) |
| Hosting | Vercel Serverless Functions (project `mysobo-u467`, Seoul `icn1`, next to the database) |
| Server URL | https://mysobo-u467.vercel.app |
| API base | `https://mysobo.vercel.app/api` (same-origin proxy, so the session cookie is first-party) |
| Health | `GET /api/health/` → `{"status":"ok","database":"ok","media_uploads":true,"google_sign_in":false,"payments":"off"}`. It shows no secrets and no connection details. |
| Start: local | `cd backend; .venv\Scripts\python manage.py runserver` (dev: `DJANGO_DEBUG=true`). Frontend: `cd frontend; npm run dev` (proxies `/api` to :8000). |
| Start: production | Vercel builds `wsgi.py` on every push to `main`. Each request runs in a short-lived function. There is no long-running process, so "graceful shutdown" and restarts are handled by the platform. A crashed invocation affects one request only. |
| Recovery | Startup errors answer JSON 503 with the reason (setting names only). Loss of the database connection answers 503 `database_unavailable`. To roll back, use Vercel → Deployments → *Promote* on the previous build. |
| Security | HSTS, nosniff, Referrer-Policy, X-Frame-Options DENY, secure httpOnly session cookie, CSRF, CORS allow-list, DRF throttles (login 20/min, uploads 60/h, support 20/h, payments 30/h). |
| Logging / monitoring | Python logging goes to Vercel function logs, and payment events log to `mysobo.payments` with no secrets. *No external uptime monitor is configured* (section O). |

## I. Database
| | |
|---|---|
| Technology / provider | PostgreSQL 17 on Supabase (Seoul, ap-northeast-2) |
| Connection | Transaction pooler, port 6543 (switched automatically in production). The URL exists only in server env. |
| Schema | 44 tables across these apps: `accounts` (users, profiles, admin roles, Google identities), `directory` (businesses, members, categories, custom fields, services, products, photos, offers, saved, reviews, reports, events, audit log), `billing` (plan prices, subscriptions, requests, invoices, payments, **razorpay orders, webhook events**), `support` (tickets, events) |
| Migrations | Django migrations, all applied live through `billing.0007_razorpay_rls`. This release only added tables, with no data changes. |
| Permissions | RLS enabled on **all 44 tables**, with 57 policies. Django's role bypasses RLS and enforces permissions in views, while RLS blocks direct Supabase REST access. |
| Live data | 3 users, 2 businesses, 55 categories. Preserved. |
| Backups | Managed by Supabase on its plan. I could not see the plan or backup settings (no dashboard access), so check them yourself: Supabase → Database → Backups. |

## J. Frontend
React 19 + TypeScript 5.9, built with Vite 7 and React Router 7. Server state uses TanStack Query (no global store). Styling is hand-written CSS in SOBO brand tokens, with lucide icons and framer-motion. There are three languages (Gujarati by default, English, Hindi).

Code splitting: the owner, admin, resident, listing and browse sections are lazy-loaded chunks. The main bundle is 499 KB (140 KB gzip).

Key routes: `/sobo`, `/mysobo`, `/services`, `/products`, `/categories/:slug/:sub`, `/business/:slug`, `/search`, `/login`, `/signup`, `/sobo/resident/*`, `/sobo/business-owner/*`, `/sobo/admin/*`.

The build passes and typecheck passes. `npm run lint` has no ESLint config in the repo; this is a pre-existing gap and CI does not lint.

## K. Backend
- **Django apps:** `accounts` (Google sign-in, sessions, profile, admin bootstrap), `directory` (listings, catalog, search, owner and admin portals, insights), `billing` (plans, invoices, PDF, manual payments, **Razorpay**), `support`.
- **Size:** 71 API routes.
- **Auth:** session cookie after Google ID-token verification.
- **Authorization:** DRF permission classes (`IsSuperAdmin`, membership checks per business), plus RLS.
- **Validation and errors:** DRF serializers return JSON errors.
- **Health:** `/api/health/`.

## L. Module inventory (51 modules)

Status key: ✅ complete, 🟡 partial, ⛔ blocked in production by configuration, ❌ missing.
Test key: **A** = automated tests · **L** = tested locally in the browser · **P** = tested on production · **—** = not tested.

**Resident (13)**
| Module | Status | Tested |
|---|---|---|
| Google sign-up / sign-in | ⛔ needs `GOOGLE_CLIENT_ID` | A (mocked Google); real Google flow — |
| Profile and account | ✅ | A, L |
| Resident dashboard | ✅ | L |
| Landing and local discovery | ✅ | P |
| Smart search and suggestions | ✅ | A, P |
| Categories | ✅ | P |
| Services | ✅ | P |
| Products | ✅ | P |
| Business details | ✅ | P |
| Favourites (saved) | ✅ | A, L |
| Enquiries | 🟡 call/WhatsApp tap tracking only; no in-app inbox | A |
| Support tickets | ✅ | A, L |
| Notifications | ❌ in-app status only | — |

**Business owner (12)**
| Module | Status | Tested |
|---|---|---|
| Registration (onboarding wizard) | ✅ | A, L |
| Business profile | ✅ | A, L |
| Owner dashboard | ✅ | L |
| Approval / verification requests | ✅ | A, L |
| Services management (add, edit, hide, delete) | ✅ | A, L |
| Products management | ✅ | A, L |
| Photos, cover and logo | ✅ | A, L |
| Offers | ✅ | A, L |
| Plans and invoices (GST, PDF) | ✅ | A, L |
| **Online payment (Razorpay)** | ✅ code · ⛔ production needs keys | A, L (real test-mode payment) |
| Support tickets | ✅ | A, L |
| Analytics | 🟡 contact counts and daily stats | A |

**Super Admin (13)**
| Module | Status | Tested |
|---|---|---|
| Admin sign-in (`SUPERADMIN_EMAILS`) | ⛔ needs env | A |
| Overview | ✅ | A, L |
| People (residents and owners; type, deactivate, make admin) | ✅ | A, L |
| Businesses (verify, approve, reject, hide) | ✅ | A, L |
| Categories and custom fields | ✅ | A, L |
| Products and services moderation | ✅ | A, L |
| Plan requests | ✅ | A |
| Invoices and manual payments | ✅ | A, L |
| **Online payments (Razorpay)** | ✅ | A, L |
| Support tickets | ✅ | A, L |
| Reports and complaints | ✅ | A |
| Audit log | ✅ | A |
| Settings and pricing | ✅ | A |

**Platform (13)**
| Module | Status | Tested |
|---|---|---|
| API | ✅ | A, P |
| Server (serverless Django) | ✅ | P |
| Database and RLS | ✅ | P |
| File storage | ✅ | P (health) |
| Search indexes (pg_trgm) | ✅ | P |
| Error handling | ✅ | A |
| Security headers, throttles, CSRF, CORS | ✅ | P |
| Logging | 🟡 Vercel logs only | — |
| Monitoring | 🟡 health endpoint, no external monitor | P |
| Deployment / CI | ✅ | P |
| PWA | ✅ | P (assets); real device — |
| Responsive layouts | ✅ | L (9 widths) |
| Billing cron | ✅ code · ⛔ needs `CRON_SECRET` | A |

## M. Integration
Every module follows the same path: a React Query call to `/api/...` → Django view → permission check → serializer validation → ORM → Postgres → JSON → UI. No screen pretends to save data.

The Razorpay flow:
1. The owner taps **Pay**.
2. `POST /api/invoices/<id>/checkout/` checks the caller is a member of the business and creates a Razorpay order for the invoice total (returning only the public Key ID).
3. Razorpay Checkout runs.
4. `POST /api/payments/razorpay/verify/` checks the HMAC signature, then fetches the payment from Razorpay and checks the order, amount, currency and that it is captured (capturing it if it is only authorised).
5. The invoice is marked paid and the plan switches on.

The signed webhook (`/api/payments/razorpay/webhook/`) repeats the same checks, so a payment is still recorded if the browser closes. Retries are ignored by event id. A payment that arrives for an invoice already paid by cash is kept and flagged as needing a refund.

Incomplete connections are listed under section O.

## N. Testing (what was actually run)
| Area | Result |
|---|---|
| Backend tests | **139 passed** locally (SQLite) and in CI (Postgres). This includes 15 new Razorpay tests: signatures, amount/order/currency mismatch, retries, refunds, access scoping. |
| Frontend | `tsc -b` and `vite build` pass. No lint (see J). |
| Razorpay test mode, live API | Order creation against `api.razorpay.com` with your test keys: OK. **Full checkout locally**: a test card payment of ₹588.82 succeeded, the server verified it with Razorpay, the invoice became `paid` (method `razorpay`, payment `pay_U6GO831HH2Zb88`) and the history and admin panels showed it. **Cancel**: the "window closed, nothing paid" message appeared and the invoice stayed pending. **Failure**: recorded as failed with nothing unlocked. **Webhook**: covered by automated tests only, because no webhook can reach localhost. |
| Production routes | `/`→307→`/sobo`. `/sobo`, `/mysobo`, `/signup`, `/login`, `/services`, `/products`, `/sobo/resident`, `/sobo/business-owner/invoices` and `/sobo/admin/payments` all return 200 on direct load or refresh. |
| Production PWA assets | Manifest (`start_url` `/sobo`), `sw.js` (`sobo-v6`), icons 192/512/maskable, apple-touch icon and favicon all return 200. The service worker is controlling the page. |
| Production security | With no session, the checkout, verify, owner payments, admin online payments, admin users and admin payments endpoints all return **401**. The webhook returns 503 "not configured" until its secret is set. Security headers are present. |
| Production API | Health 200. Categories, business lists and search answer in 0.46–1.5 s. |
| Responsive | 9 pages × 9 widths (375, 390, 430, 768, 1024, 1280, 1366, 1440, 1920) measured for horizontal overflow in the browser: 80/81 clean. `/mysobo` at 768 showed +40 px once while loading; re-measured it is clean. |
| Performance | Production, phone size, cold load: TTFB 1.41 s, DOMContentLoaded 2.59 s, 225 KB JS transferred, CLS 0.04, 15 requests. **Lighthouse scores could not be obtained**: the PageSpeed Insights API returned "quota exceeded" and Lighthouse is not installed here. Paint timings (FCP/LCP) from the browser pane are invalid because the pane was in the background. |
| Not done | Real Google sign-in (blocked), any role in production (needs sign-in), a real Android or iPhone install, production Razorpay (keys not on Vercel), webhook delivery from Razorpay. |

## O. What you need to do (exact steps)

**1. Google sign-in (required: nobody can sign in in production without it)**
1. Go to https://console.cloud.google.com → choose or create the project (for example "SOBO").
2. Open *APIs & Services → OAuth consent screen*: External, app name SOBO, your support email, then publish.
3. Open *Credentials → Create credentials → OAuth client ID → Web application*.
4. Add **Authorized JavaScript origins**: `https://mysobo.vercel.app` and, for development, `http://localhost:5173` and `http://localhost:4173`.
5. **Redirect URIs: none needed.** SOBO uses the Google Identity Services ID-token (pop-up/One Tap) flow, which has no callback URL.
6. Copy the **Client ID** (not a secret). Then in Vercel → project **mysobo-u467** → Settings → Environment Variables (Production), add `GOOGLE_CLIENT_ID=<client id>`.
7. For development, put the same value in `backend/.env`.

**2. Your Super Admin**
On **mysobo-u467**, add `SUPERADMIN_EMAILS=<your Gmail address>`. Sign in at `/login` with that Google account and open `/sobo/admin`.

**3. Razorpay**
1. **Regenerate the secret first.** The test secret was pasted in chat, so treat it as exposed: Razorpay Dashboard (Test mode) → Account & Settings → API Keys → *Regenerate*.
2. On **mysobo-u467**, add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` with the new test keys.
3. Webhook: Dashboard → Webhooks → *Add*. URL `https://mysobo.vercel.app/api/payments/razorpay/webhook/`. Events `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`. Choose a secret, then add it as `RAZORPAY_WEBHOOK_SECRET` on mysobo-u467.
4. Redeploy mysobo-u467 (Deployments → ⋮ → Redeploy). `/api/health/` should then show `"payments":"test"`.
5. Going live:
   - Complete Razorpay KYC and account activation, including website/business details.
   - Generate **Live** keys (`rzp_live_…`) and create a live-mode webhook with its own secret.
   - Replace the three env values and redeploy. Health will show `"live"`.
   - Make one small real payment and refund it from the dashboard.

   SOBO does not switch to live by itself.
6. Refunds are issued from the Razorpay dashboard. The webhook records the refund status in SOBO, and there is no in-app refund button.

**4. Recommended**
- **`CRON_SECRET`:** set it on mysobo-u467 (any long random string). Without it the daily billing job answers 503.
- **`INVOICE_SELLER_GSTIN` (with name and address):** set it so invoices print as "TAX INVOICE".
- **`DATABASE_URL`:** change the port to `6543`. Production already switches automatically.
- **Uptime monitor:** a free UptimeRobot or Better Stack check on `https://mysobo.vercel.app/api/health/`.
- **Backups:** Supabase → Database → Backups. Confirm daily backups exist; point-in-time recovery needs the Pro plan.
- **Custom domain:** Vercel → mysobo → Domains. Then add that origin to the Google client and set `FRONTEND_URL` on mysobo-u467.

## Launch strategy and checklist
- **How residents find and use SOBO:** QR posters at South Bopal shops and society notice boards, WhatsApp society groups and a share link (`/sobo`). People browse with no account: search, categories, services, products and business pages. They sign in with Google only to save favourites or raise tickets. *Install SOBO* on `/mysobo` adds the icon. Installed or not, it is the same live app and data.
- **Businesses:** sign up as an owner, then the wizard runs: details, photos, services and products, verification request. The admin approves, and the listing goes live. Paid plans are invoiced; owners pay online (Razorpay) or by UPI/cash.
- **Admin:** daily checks of verification queue, support, reports and payments.
- **Checklist:**
  - ✅ Production site, frontend, backend, database, SSL (Vercel), PWA assets, security, deployment, responsive.
  - ⛔ Google sign-in, admin access and Razorpay in production (env above).
  - ☐ Backups confirmed, uptime monitor, real-phone install test, Lighthouse run (PageSpeed Insights at https://pagespeed.web.dev), first 10 real businesses onboarded before public announcement.
