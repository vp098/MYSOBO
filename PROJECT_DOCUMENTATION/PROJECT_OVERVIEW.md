# Project overview

## Product

| Area | Address | Who | Purpose |
|---|---|---|---|
| Website | `/sobo` | Everyone | Public home page: search, categories, sample listings and news (labelled Sample), SEO copy for South Bopal |
| Explore | `/mysobo` | Everyone | Search and browse verified businesses, offers, categories |
| Listing page | `/business/:slug` | Everyone | One business: details, hours, photos, services/products, offers |
| Category pages | `/services`, `/products`, `/categories/:slug` | Everyone | Browse by category and subcategory |
| Sign up / log in | `/signup`, `/login`, `/forgot-password`, `/reset-password` | Everyone | Google sign-in (production). Email + password and password reset only where `ALLOW_PASSWORD_LOGIN` is on |
| Resident dashboard | `/sobo/resident/*` | Signed-in residents | Home, search, saved businesses, offers, activity, profile, support |
| Owner dashboard | `/sobo/business-owner/*` | Business owners | Listings, approvals, services & products, photos, verify page, offers, plans, invoices, profile, help |
| Super-admin | `/sobo/admin/*` | MySobo team | Verification, businesses, people, categories, catalog, offers, plan requests, pricing, payments & invoices, support, audit, settings |

Old addresses (`/mysobo/owner`, `/mysobo/superadmin`, `/mysobo/saved`, `/sobo/app`) redirect to the new ones.
`/sobo/classic` keeps the previous homepage for rollback.

## People and roles

- **Resident**: browses, saves businesses, sees offers, raises support tickets.
- **Business owner**: a `BusinessMember` of one or more businesses. Creates
  listings (drafts → request approval → live), posts offers, requests plans, pays.
- **Super admin**: email in `SUPERADMIN_EMAILS` or granted with
  `manage.py grant_superadmin`. Admin accounts sign in with a password.

## Languages

Gujarati first, then English and Hindi. Every UI string is a key in
`frontend/src/i18n.tsx`, shaped `"key": [en, gu, hi]`, read with `useT()`.
Website copy lives in `frontend/src/site/copy.ts` and `seo.ts`.
Server notifications are written in English (some support notices are localised in `support/notify.py`).

## Hosting

- Frontend and backend are two Vercel projects (`frontend/`, `backend/` as roots).
- Database: Supabase Postgres (transaction pooler in production). Media: Supabase Storage (S3 API).
- Production: `https://mysobo.vercel.app`. Every PR gets Vercel previews.

## Technologies and why

| Part | Technology | Why |
|---|---|---|
| Website and app | React 19, TypeScript, Vite, TanStack Query, React Router | One codebase for the public site and three dashboards; typed API calls; fast builds; cached server data |
| API | Django 6 + Django REST Framework | Built-in auth, sessions, CSRF, ORM and migrations; mature and well understood |
| Database | Supabase Postgres | Managed Postgres with row-level security and backups we control (free plan) |
| Files | Supabase Storage (private bucket, S3 API) | Same provider as the database, private by default |
| Payments | Razorpay Checkout + server verification + webhooks | Indian cards, UPI, netbanking; bank OTP handled by Razorpay |
| Live notifications | Supabase Realtime (optional) | Works on Vercel's free plan, which cannot hold WebSocket connections |
| Hosting | Vercel (two projects: `frontend/`, `backend/`) | Free tier, preview deploys for every PR |

Folder-by-folder layout: [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md).
