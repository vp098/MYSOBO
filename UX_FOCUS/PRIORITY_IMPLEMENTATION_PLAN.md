# Priority implementation plan

| # | Priority | Item | Status |
|---|---|---|---|
| 1 | Critical | Google "Access blocked": publish consent screen, add origins | Needs your setup |
| 2 | Critical | Password reset | Done |
| 3 | Critical | Remove `mysobo_backup.dump` from git; rotate DB password | Needs decision |
| 4 | Critical | Migration step in every release | Needs decision |
| 5 | Payments | Upgrade request → admin alert at once | Done |
| 6 | Payments | Pay right after choosing a plan (Razorpay), plan only after verified payment | Done |
| 7 | Payments | Failed payment notice and Try again | Done |
| 8 | Payments | Webhook, idempotency, reconciliation | Done (existing, re-tested) |
| 9 | Business | GST number input | Done |
| 10 | Business | Offer statuses and cards; Trusted nearby cards | Done (PR #37) |
| 11 | Notifications | Live delivery (Supabase Realtime) | Done in code; needs `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET` and the migration |
| 12 | Notifications | Popup + sound, retention (90 / 365 days) | Done |
| 13 | Navigation | Website nav, account menu, owner More menu | Done |
| 14 | Design | Website font from Anedya; app font unchanged | Done |
| 15 | Design | Admin 4-column home | Done (PR #37) |
| 16 | Language | Gujarati-English wording | Done (PR #37) |
| 17 | Performance | Split the main bundle | Open |
| 18 | Minor | `.msSloganBig` letter-spacing for Gujarati | Done |
