# MYSOBO project documentation

MYSOBO is the verified local directory for South Bopal (SOBO), Ahmedabad.
Residents find checked local businesses; owners list and grow theirs; the
MySobo team verifies listings, approves offers and plans, and handles billing
and support.

Everything here was checked against the code on `main` (December 2026, after
PR #46). **New features in plain words: [RECENT_CHANGES.md](RECENT_CHANGES.md).** File paths are relative to the repository root.

| File | What it covers |
|---|---|
| [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | Product, people, languages, hosting |
| [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) | Folders and the important files in each |
| [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) | React app: routes, pages, dashboards, styling, i18n, refresh behaviour |
| [BACKEND_ARCHITECTURE.md](BACKEND_ARCHITECTURE.md) | Django apps, request lifecycle, middleware, jobs |
| [DATABASE_ARCHITECTURE.md](DATABASE_ARCHITECTURE.md) | Supabase Postgres, pooling, row-level security, migrations |
| [DATABASE_TABLES_AND_RELATIONSHIPS.md](DATABASE_TABLES_AND_RELATIONSHIPS.md) | Every table, its key columns and links |
| [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | Every endpoint, requests and responses, errors |
| [AUTHENTICATION_AND_PERMISSIONS.md](AUTHENTICATION_AND_PERMISSIONS.md) | Sign-in methods, sessions, roles, password reset |
| [PAYMENT_AND_INVOICE_WORKFLOW.md](PAYMENT_AND_INVOICE_WORKFLOW.md) | Plans, upgrade requests, Razorpay, tax invoices, refunds |
| [NOTIFICATION_SYSTEM.md](NOTIFICATION_SYSTEM.md) | Stored notifications, popups, live delivery, retention |
| [FEATURES_AND_PAGE_STRUCTURE.md](FEATURES_AND_PAGE_STRUCTURE.md) | What each page and dashboard section does |
| [FILE_STORAGE_AND_UPLOADS.md](FILE_STORAGE_AND_UPLOADS.md) | Where images and documents live, upload checks |
| [DATA_STORAGE_AND_BACKUP_GUIDE.md](DATA_STORAGE_AND_BACKUP_GUIDE.md) | Where each kind of data is, inspecting, exporting, restoring, outages |
| [DEPLOYMENT_AND_ENVIRONMENT_CONFIGURATION.md](DEPLOYMENT_AND_ENVIRONMENT_CONFIGURATION.md) | Vercel, environment variables, CI, release steps |
| [RECENT_CHANGES.md](RECENT_CHANGES.md) | Every recent feature and fix explained: what you see, why, how it works, files, tests |
| [../docs/SELF_HOSTING.md](../docs/SELF_HOSTING.md) | Running the whole site on your own server if Vercel is down; where to keep the real settings |

Related: `AGENTS.md` (rules and commands), `docs/BACKUPS.md`, `UX_FOCUS/`, `WEBSITE_REFERENCES/`.
