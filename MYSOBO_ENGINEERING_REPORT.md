# MYSOBO engineering report (1 December 2026)

Scope: the "Master engineering task" brief. Everything marked **Done** was implemented and tested as described; anything not tested says so.

---

## 1. Existing application (verified from the code and the live deployment)

| Question | Answer |
|---|---|
| Frontend technology | **React 19 + TypeScript 5.9**, built with **Vite 7**, React Router 7, TanStack Query 5. It is already a component-based React app, not plain HTML/CSS/JS. |
| Backend technology | **Python / Django 6.1 + Django REST Framework 3.18** (`backend/`). |
| Which server runs the app | No Nginx/Apache/VM. Both parts run on **Vercel**: the frontend as static files on Vercel's CDN (project `mysobo`), the backend as a **Vercel Python serverless function** (`@vercel/python`, project `mysobo-u467`, region `icn1` Seoul) built from `backend/mysobo/wsgi.py`. |
| Where the frontend is hosted | Vercel project `mysobo` → https://mysobo.vercel.app |
| Where the backend is hosted | Vercel project `mysobo-u467` → https://mysobo-u467.vercel.app |
| Database | **Supabase Postgres 17** (project in Seoul), reached through Supabase's transaction pooler (port 6543). Row-level security on every table. |
| How frontend talks to backend | Same-origin `/api/*`: `frontend/vercel.json` rewrites `/api/*` to the backend project. Auth is an httpOnly `mysobo_session` cookie + CSRF token. |
| File / image storage | **Supabase Storage** (S3 API). The bucket is private (it also holds invoice PDFs); public images are served through `/api/media/<path>`, which only allows image folders. |
| Payments | **Razorpay** Checkout + server-side order creation, signature verification, payment fetch/capture and signed webhooks (`backend/billing/razorpay.py`, `payments.py`). Currently **test mode**. |
| Authentication | Google Identity Services (ID-token popup) → `POST /api/auth/google/` → session cookie. Strict sign-up-before-login. |
| SSL / HTTPS | Managed by Vercel (automatic certificates, HSTS header set in `frontend/vercel.json`). |
| Domain / DNS | `mysobo.vercel.app` is live. `southbopal.com` currently shows the registrar's parking page: its DNS is **not** pointed at Vercel yet. |
| Background jobs | One Vercel Cron: `/api/cron/billing/` daily at 00:30 UTC (renewal invoices, overdue marking, plan expiry). |
| Logs / monitoring | Vercel function logs; `/api/health/` reports database, storage, Google and payment mode. No external uptime/error alerting is configured. |
| Backups | Supabase manages Postgres backups according to the project's plan. **Not verified** from here: check Supabase → Database → Backups, and do one test restore. |
| Environment variables | Set in the Vercel dashboards (names only, no values here): `DATABASE_URL`, `DJANGO_SECRET_KEY`, `GOOGLE_CLIENT_ID`, `SUPERADMIN_EMAILS`, `SUPABASE_*` (storage), `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FRONTEND_URL`, `CRON_SECRET`. Template: `backend/.env.example`. |

### Node.js migration: recommendation
The brief asks to migrate to Node.js "where necessary" and "if compatible", and not to assume a rewrite is best. A rewrite of the Django backend (175 automated tests, payments, webhooks, RLS, invoices) into Node/Express would bring **no user-visible benefit**, would put payments and live data at risk, and would duplicate work the current backend already does correctly. Vercel runs Python and Node equally well, so hosting is not a reason either. **Recommendation: keep Django.** The frontend is already React. I did not start a Node rewrite; that decision is yours.

---

## 2. Architecture (current, after this work)

```
Browser / installed PWA
   │  https://mysobo.vercel.app  (React SPA on Vercel CDN, service worker)
   │  /api/*  ── same-origin rewrite ──►  Django REST API (Vercel serverless, Seoul)
   │                                            │
   │                                            ├─ Supabase Postgres 17 (RLS)
   │                                            ├─ Supabase Storage (private bucket, /api/media proxy)
   │                                            ├─ Razorpay (orders, verify, webhooks)
   │                                            └─ Google ID-token verification
   └─ Vercel Cron → /api/cron/billing/ (daily)
```

Frontend modules (`frontend/src`): `App.tsx` (shell, routes, shared forms), `owner.tsx` / `ownerFlows.tsx` (business owner), `superadmin.tsx` / `adminOverview.tsx` / `adminInbox.tsx` / `adminBilling.tsx` (admin), `resident.tsx`, `browse.tsx`, `listing.tsx`, `support.tsx`, `payments.tsx`, `notifications.tsx`, `categoryPicker.tsx`, `pwa.tsx`, `services/api.ts` (one API client). Backend apps: `accounts`, `directory`, `billing`, `support`.

---

## 3. Completed work (this change)

| Brief item | Status | What changed |
|---|---|---|
| Remove "Import from CSV" | **Done** | UI card removed from All businesses. The admin-only API endpoint is left in place (unused) so the change is reversible. |
| Merge Reports & Complaints + Support Tickets | **Done** | One "Support & complaints" module (`adminInbox.tsx`, `GET /api/admin/inbox/`): support requests, complaints and reported listings in one list with type tabs, search, status/priority/assignee filters, detail view with reply/resolve (tickets) or reason, history, resolution note (reports). New: ticket **priority** and **assigned admin**; report priority, assignee, resolution note and time. Old `/sobo/admin/reports` links land on the new module. |
| Products & Services dashboard | **Done** | Summary tiles, compact header, filter bar, proportional columns, type tag under the name (it used to run into the name), card rows on phones. |
| Reports / Admin activity | **Done** | Activity is one aligned grid (When / Admin / Action / Details) that becomes stacked cards on phones. Admin page headers made compact. |
| "Operations Control" → "Admin Control" | **Done** | |
| Owner edits own name | **Done** | Profile → name field with validation, Save, saving state, success/error. Uses the existing `PATCH /api/me/profile/`; account and businesses unchanged. |
| My Business redesign | **Done** | Balanced card: thumbnail + name/category/badges, then address, business type, how it serves customers, status, 2-line description, actions. |
| Bottom navigation hiding content | **Done** | Root cause: on full-screen pages the resident tab bar was fixed over the scroll area whose bottom padding was forced to 0. It is now part of the layout; other pages reserve its height **plus the iPhone safe-area inset**. |
| Browse Categories redesign, no fixed list | **Done** | Cards from the database, 12 at a time with **Explore more categories**; search shows all matches. Note: I could not find a literal 18-item dropdown in the code; 18 is the live number of service categories, which were all listed at once. |
| "Types" → "Department" | **Done** | Category cards ("8 departments"), category-page navigation ("Departments in …"), and the form field ("Department (optional)"). |
| Remove "Police" | **Done** | It was a subcategory under Civic essentials (0 listings). Migration `directory.0017` **deactivates** it (no delete); removed from the seed script. |
| Dynamic categories | Already in place + kept | Admins add/edit/(de)activate/order categories in Categories & subcategories; owners can add missing ones (shared, de-duplicated). No category list is hard-coded in the app. |
| Address-suggestion privacy | **Done** | There was no server endpoint leaking addresses: the suggestions came from the **browser's own autofill** on a shared device. The business form now turns autofill off and offers only the signed-in owner's own earlier details from `GET /api/owner/suggestions/` (server-side filtered to businesses the user is a member of; tested that another account's data never appears). |
| Registration progress after refresh | **Done** | Server-side draft per account (`/api/owner/draft/`, RLS-protected table): step, type, plan, all typed details. Photos are kept on the device (IndexedDB), never uploaded until submit. "Continue / Start over" banner; draft cleared after submit. Owners must be signed in to register, so there is no anonymous draft. |
| One ticket form everywhere | **Done** | The chat's separate step-by-step form was removed; Help page, resident "New request", ticket buttons and the floating Help chat all use the same `TicketForm` (larger message box, same validation and API). |
| Plan & Billing spacing | **Done** | Plan request history, Invoices and Online payments share one card style, proportional column widths, aligned headers, and become labelled cards on phones. |
| Choose a plan on iOS | **Done** | Plan cards reflow by available width; readable price; full-width buttons. Current-plan card overlap fixed. |
| Logo / splash without square | **Done** | Launch splash already uses your transparent leaf. The **PWA icons** had a filled square background, which Android shows on its launch screen: regular icons are now transparent leaf-only (Android launcher and iPhone home-screen icons keep a background because those platforms require it). |
| Back / Next stuck mid-screen on iOS | **Done** | They were `position: sticky`; with the iOS keyboard open Safari kept them floating mid-screen. They are now in normal flow at the end of each step. |
| Tell us about your business | **Done** | Larger 16px inputs (no iOS zoom), consistent spacing, single column, restored values, own-account suggestions. |
| Add Photos on iOS | **Done** | Responsive grid with fixed aspect ratio (no overflow), cover tag, 40px remove buttons over each photo. |
| Check & Submit | Verified working | The full flow (validate → create → upload one photo per request → plan request → approval request with reference → success screen) was tested in the previous round; this round adds draft clearing after submit. Duplicate creation on retry is prevented. |
| Remove "What happens next" | **Done** | The side panel in Add business (it was decorative; no dependencies). |
| Dark-mode leaf animation | **Done** | The category orbit used white glow/labels/centre. Dark mode now uses dark surfaces and a soft green glow; colours transition smoothly. |
| Razorpay / invoices branded MYSOBO | **Done** | Checkout name "MYSOBO", order description "MYSOBO Pro plan · MS-…", invoice PDF header/wordmark, line item, footer and metadata. The legal seller name setting (`INVOICE_SELLER_NAME`) was not changed. |
| Stale code after a deploy | **Done (found while testing)** | A page left open across a deploy failed to open other screens. It now reloads itself once to pick up the new version. |

---

## 4. Payment report

- **Configuration:** test keys on Vercel (`/api/health/` → `"payments": "test"`); webhook secret set; webhook URL `https://mysobo-u467.vercel.app/api/payments/razorpay/webhook/` (or the frontend domain, which forwards `/api/*`).
- **OTP findings:** the app never decides whether an OTP is needed: Razorpay Checkout runs the issuer's authentication (3-D Secure/OTP) inside its own window whenever the card, bank or method requires it. In **test mode**, Razorpay shows a simulated OTP page for cards (any OTP works) and **does not ask for an OTP for test UPI IDs** (`success@razorpay`), so "no OTP" in test mode is expected behaviour, not a bug. No real OTP SMS is ever sent in test mode. In live mode, OTP appears when the issuer requires it.
- **Verification:** success is only recorded after the server checks the Razorpay signature, fetches the payment from Razorpay, matches amount/currency/order, and captures if needed; webhooks are signature-checked and de-duplicated by event id; duplicate payments are flagged for refund; plans switch on only after this. The browser never marks anything paid.
- **Pro and Premium:** a real test-mode Pro payment was completed and verified on production on 30 Nov 2026 (order paid, invoice paid, plan Pro, webhooks processed once). **A Premium test payment has not been made**; the code path is identical apart from the amount (₹2,358.82).
- **Before going live:** finish Razorpay KYC, create live keys and a live webhook, replace the three `RAZORPAY_*` values, redeploy, make one small real payment and refund it.

---

## 5. PWA / "widget" report

- **What the "widget" is:** it is not a home-screen widget. MYSOBO has an **Install App** button (top bar) and an install card on `/mysobo` (`frontend/src/pwa.tsx`). They use the browser's install prompt (Chrome/Edge/Samsung/Android) or show Safari's Add-to-Home-Screen steps on iPhone/iPad.
- **Technology:** a **Progressive Web App**: web app manifest (`public/manifest.webmanifest`, name MYSOBO, standalone, icons incl. maskable) + service worker (`public/sw.js`: network-first pages with offline fallback, cache-first assets/icons/splash) + HTTPS.
- **Does it avoid the Play Store?** Yes. Users open https://mysobo.vercel.app in a browser, or install it from the browser to the home screen; it then opens full-screen like an app, with the MYSOBO icon and splash. No Play Store download is needed.
- **Android:** install prompt + standalone + maskable icon. **iOS:** Safari → Share → Add to Home Screen (iOS has no install prompt); launch images for 15 iPhone/iPad sizes; standalone mode.
- **Differences:** a *website* runs in a browser tab; a *PWA* is a website with a manifest + service worker that browsers can install; an *installed web app* is that PWA on the home screen (own window, icon, splash); an *Android app* is native code (APK/AAB); a *Play Store app* is an Android app distributed through Google Play; a *home-screen widget* is a live tile on the home screen, which this project does not have. A native/Play Store app is not needed for your goal.

---

## 6. Server and production report

- **Server:** Vercel serverless (no servers to patch, scale or restart; each request runs in a managed function; static files on Vercel's CDN). It supports the current app; a Node backend would also run there, but is not recommended (section 1).
- **Required configuration still open:** point `southbopal.com` DNS to Vercel (then add it to Google's authorised origins and the Razorpay webhook); set `CRON_SECRET`; confirm Supabase backups and run one test restore; add an uptime monitor on `/api/health/` (e.g. UptimeRobot, free) and Vercel error alerts.
- **Deployment procedure used:** branch → PR → CI (backend tests + frontend build) → Vercel preview deployments for both projects → apply additive migrations to Supabase → merge → Vercel production deploy → production smoke checks (`/api/health/`, auth config, key pages).
- **Staging:** every PR gets Vercel preview URLs for both projects. Note: previews currently use the **production database**, so they are for UI checks, not destructive tests. A true staging needs a second Supabase project (or a Supabase branch) and its own Vercel environment variables. This is recommended before larger data changes; I did not create it (it needs your Supabase plan/billing decision).
- **Backups / rollback:** Vercel keeps every deployment: **Instant Rollback** in the Vercel dashboard restores the previous frontend/backend in seconds. Database migrations in this change only **add** columns/tables, so an older deployment keeps working with the new schema. Data rollback relies on Supabase backups (verify them, above).
- **Monitoring:** `/api/health/`, Vercel logs. Recommended additions: uptime monitor + Vercel alerting (free tiers).

---

## 7. Testing report

| Area | How tested | Result |
|---|---|---|
| Backend | 175 automated tests (`manage.py test billing support directory accounts`), incl. 8 new (inbox, triage, report resolution, drafts, own-data suggestions, Police) | Pass |
| Frontend | TypeScript check + production build | Pass |
| Unified inbox | Browser: filters, open report, set priority/assignee, add note, resolve; open ticket thread | Pass |
| Help chat ticket | Browser, regular owner: created T-00004 through the shared form | Pass |
| Draft resume | Browser: fill details, refresh, Continue restores step and values | Pass |
| Name edit | Browser: save, invalid input message, restore | Pass |
| Categories | Browser: Explore more loads next 12; "departments" wording | Pass |
| Dark mode orbit | Browser screenshot + colour measurement | Pass |
| Responsive | 34 routes (public, owner, admin as a real admin) at 320, 390, 768, 1060, 1280 px; earlier rounds also 360–1920 | No horizontal overflow or off-screen controls after fixes |
| Stale build | Simulated a deploy while a page was open | Page reloads once and shows the new version |

Browsers/devices: Chromium in the Claude desktop app's browser pane with phone/tablet/desktop viewport emulation. **Not tested on a physical iPhone, iPad or Android phone, nor in Safari or Firefox**, so iOS-specific behaviour (keyboard, safe areas, Add to Home Screen) is implemented to spec but unverified on a device.

Remaining limitations: Premium test payment not made; no physical-device testing; no separate staging database; Supabase backups not verified; `southbopal.com` not connected.

Production readiness: the application is stable in testing and deployable. Before a public launch: device testing on iPhone and Android, confirm backups, connect the domain, add monitoring, and switch Razorpay to live keys.

---

## 8. Source and database changes in this PR

- Migrations (additive only): `support.0003_ticket_priority_assignee`, `directory.0016_report_triage_business_draft` (report triage fields + `BusinessDraft` table), `directory.0017_draft_rls_hide_police` (RLS on the draft table; deactivates "Police").
- New files: `backend/directory/workflow_views.py`, `backend/directory/test_overhaul.py`, `frontend/src/adminInbox.tsx`, `frontend/src/draftPhotos.ts`.
- Environment: no new variables.
