# 1. Overview

## Product

| Area | Address | Who | Purpose |
|---|---|---|---|
| Website | `/sobo` | Everyone | Public home page: search, categories, sample listings and news (labelled Sample), SEO copy for South Bopal |
| Explore | `/mysobo` | Everyone | Search and browse verified businesses, offers, categories |
| Listing page | `/business/:slug` | Everyone | One business: details, hours, photos, services/products, offers |
| Category pages | `/services`, `/products`, `/categories/:slug` | Everyone | Browse by category and subcategory |
| Sign up / log in | `/signup`, `/login` | Everyone | Google sign-in (production). Email + password only where `ALLOW_PASSWORD_LOGIN` is on (test/preview) |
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

## Repository layout

```
AGENTS.md / CLAUDE.md     rules for contributors and agents
backend/                  Django 6 + DRF
  accounts/               users, profiles, OTP, Google login, notifications, admin roles
  directory/              categories, businesses, members, claims, photos, posts (offers), events, audit
  billing/                plans, subscriptions, invoices, payments, Razorpay
  support/                tickets and ticket events
  mysobo/                 settings, urls, middleware
frontend/                 React 19 + TypeScript + Vite
  src/App.tsx             routes, shell, Explore, listing cards
  src/owner.tsx           owner dashboard
  src/ownerFlows.tsx      onboarding wizard, approvals, offers, invoices, catalog
  src/superadmin.tsx      admin dashboard
  src/site/               public website
  public/                 icons, splash, service worker, offline page
docs/                     reports, roadmaps, this documentation
design-exports/           design mock-ups and sticker art (not used by the app)
```
