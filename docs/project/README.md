# MYSOBO project documentation

MYSOBO is the verified local directory for South Bopal (SOBO), Ahmedabad.
Residents find checked local businesses; owners list and grow theirs; the
MySobo team verifies listings, approves offers and plans, and handles billing
and support.

This folder describes the project **as it is** (December 2026), before the
UX overhaul on `feat/ux-overhaul`. Read it before making large changes.

| File | What it covers |
|---|---|
| [01-overview.md](01-overview.md) | Product, people, languages, hosting, repo layout |
| [02-frontend.md](02-frontend.md) | React app: routes, pages, dashboards, shared modules, styling, i18n |
| [03-backend-api.md](03-backend-api.md) | Django apps, every API endpoint, auth, permissions |
| [04-data-model.md](04-data-model.md) | Database models and how they relate |
| [05-billing-and-payments.md](05-billing-and-payments.md) | Plans, payment requests, Razorpay, tax invoices, refunds |
| [06-operations.md](06-operations.md) | Environments, env vars (names only), CI, backups, testing, deploy |

Related, already in the repo:

- `AGENTS.md`: commands that must pass before a commit, and the styling rules.
- `docs/BACKUPS.md`, `docs/MYSOBO_FLOWS_AND_ROADMAP.md`, `docs/MONTHLY-ROADMAP.md`.
- `UX_FOCUS/`: what is wrong today and what to change, by priority.
- `WEBSITE_REFERENCES/`: design references for the website.
