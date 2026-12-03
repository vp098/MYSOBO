# Project structure

```
AGENTS.md, CLAUDE.md        Rules for contributors and coding agents (commands that must pass, style rules)
PROJECT_DOCUMENTATION/      This documentation
UX_FOCUS/                   UX audit: what is wrong and what to change, by priority
WEBSITE_REFERENCES/         Design research for the public website
docs/                       Backups guide, roadmaps, older reports

backend/                    Django 6 + Django REST Framework (a Vercel Python project)
  manage.py
  requirements.txt          Runtime packages; requirements-dev.txt adds pytest
  vercel.json               Vercel build, routes everything to mysobo/wsgi.py, daily cron
  mysobo/                   Project package
    settings.py             All settings, read from environment variables
    urls.py                 Every API route (see API_DOCUMENTATION.md)
    storage.py              Private Supabase Storage backend
    media_views.py          /api/media/<path>: serves public images from the private bucket
    uploads.py              "Uploads unavailable" guard when storage is not configured
    exceptions.py           JSON errors, 503 when the database is down
  accounts/                 Users, profiles, sign-in, sessions, notifications, admin roles
    models.py               User, Profile, Society, OTPChallenge, AdminRole, SocialIdentity, Notification
    views.py                Google / email / OTP sign-in, me, logout, preferences, auth config
    sessions.py             signed_in(), home_for(), refresh_session(), sign_out()
    password_reset.py       Forgot-password email link and new-password step
    notify.py               notify(): the one way to create notifications
    notification_views.py   Inbox, mark read, retention (prune_notifications)
    realtime.py             Short Supabase token for live notifications
    middleware.py           PostgreSQLRLSContextMiddleware (sets mysobo.user_id per request)
    google.py, otp.py       Google token check; SMS one-time codes
  directory/                The directory itself
    models.py               Category, Subcategory, CategoryField, Business, products, services,
                            members, claims, hours, photos, posts (offers), reviews, reports, events, audit log
    views.py, urls.py       Public routes under /api/ (businesses, categories, products, services)
    portal_views.py         Owner and admin portal endpoints (plans, approvals, admin lists)
    photo_views.py          Owner photo library (upload, replace, reorder, cover/logo)
    workflow_views.py       Owner draft, suggestions, admin inbox
    serializers.py          Business serializer (incl. GST validation), contact masking
    permissions.py          IsSuperAdmin, is_super_admin()
  billing/                  Plans, invoices, payments
    models.py               PlanPrice, Subscription, SubscriptionRequest, Payment, Invoice,
                            AppSetting, RazorpayOrder, RazorpayWebhookEvent
    services.py             create_invoice, record_payment, settle_invoice, run_billing
    payments.py             Razorpay checkout, verification, failures, webhooks, reconciliation
    razorpay.py             Thin HTTP client and signature checks
    pdf.py                  Tax invoice PDF
    limits.py               Plan limits (photos, offers)
  support/                  Help & support tickets and their events

frontend/                   React 19 + TypeScript + Vite (a Vercel static project)
  index.html                Fonts for the app, splash screen
  vercel.json               /api rewrite to the backend, SPA fallback, security headers
  public/                   Icons, splash images, service worker, offline page
  src/
    main.tsx                Mount, QueryClient, router, language and theme providers
    App.tsx                 Routes, shared Shell (top bar, tab bar), Explore, listing cards
    session.ts              useMe(), ROUTES
    services/api.ts         apiGet/apiPost/..., CSRF, ApiError, upload with progress, shared types
    i18n.tsx                Every app string in en/gu/hi, useT()
    auth.tsx, google.tsx    Sign-up and log-in pages
    passwordReset.tsx       Forgot / reset password pages
    owner.tsx, ownerFlows.tsx, photos.tsx, payments.tsx   Business owner dashboard
    resident.tsx            Resident dashboard
    superadmin.tsx, adminOverview.tsx, adminInbox.tsx, adminBilling.tsx   Admin portal
    notifications.tsx       Bell, popups, live updates
    support.tsx             Help chat and ticket forms
    styles.css              App stylesheet (all themes)
    site/                   Public website: SiteHome.tsx, copy.ts, seo.ts, site.css

.github/workflows/          ci.yml (tests + build), backups.yml (encrypted DB and storage backups)
design-concepts/, design-exports/   Design mock-ups; not used by the running app
```
