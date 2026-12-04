# Notification system

## Storage first

Every notification is a row in `accounts_notification`
(`user`, `kind`, `key`, `title`, `body`, `link`, `read_at`, `created_at`).
They are created only through `accounts.notify.notify(users, kind, key, title, body, link)`.

- `key` is unique per user (`notification_user_key_unique`), so the same event
  never notifies a person twice, even if the code runs again (webhook retries,
  double clicks, concurrent requests).
- Because it is stored, nothing is lost when someone is offline: they see it
  next time they open the app.

## Who gets what

| Event | Kind | Who | Where it is sent from |
|---|---|---|---|
| Listing sent for approval | `application_submitted` / `application_received` | Admins / owner | `directory/portal_views.py` |
| Listing approved or needs changes | `application_approved` / `application_changes` | Owner | `directory/portal_views.py` |
| Owner asks for Pro or Premium | `plan_requested` | Admins, immediately | `OwnerPlansView.post` |
| Plan request approved (amount, Proceed to payment) | `plan_approved` | Owner (pop-up too) | `billing.services.notify_plan_approved` |
| Renewal payment request issued | `invoice_created` | Owner | `billing/services.py` |
| Payment attempt failed | `payment_failed` | Owner (once per attempt) | `billing/payments.py` |
| Payment verified, plan on | `invoice_paid` / `plan_paid` | Owner / admins | `billing.services.settle_invoice` |
| Owner adds a category | `category_added` | Admins | `directory/category_views.py` |
| New review on a listing | `review` | Owner (links to Reviews) | `directory/views.py` |
| Support ticket opened, replied, in progress, resolved | `ticket_*` | Admins / the person | `support/notify.py` |

**Resolving a ticket without a new reply.** Admin → Support → *Mark resolved*
works with an empty reply box. The person's notification then carries the team's
latest answer on that ticket (`latest_team_answer`), or, if the team never
answered, says plainly that the request is resolved (`resolved_body_plain`).
With text in the box the button reads *Send & mark resolved* and that text is the answer.

## Reading them

- `GET /api/me/notifications/`: newest 50 and the unread count.
- `POST /api/me/notifications/read/` with `{"ids": [...]}` or `{"all": true}`.
- The bell (`frontend/src/notifications.tsx`) shows unread counts, the list and actions
  (Pay now, Open ticket).

## Popups and sound

- **Approval / payment popup** (`ApprovalPopup`): for `application_approved` and
  `invoice_created`, with Pay now. Pops once per device (remembered in `localStorage`), not
  when the page is already opening checkout.
- **New-notification popup** (`NewNoteToast`): anything else that arrives while
  the app is open pops for 8 seconds. Notes already there when the page loaded never pop.
- A short chime plays with both, best effort: browsers can block sound until the
  person has interacted with the page.

## Page messages (`Flash`)

Not stored notifications, but short on-screen messages from the page itself
("Saved", errors, payment status): `frontend/src/flash.tsx`.

- Slides in under the top bar, hides after 4.5 s (ok), 6 s (info) or 7 s (error),
  or at once with ×. Then it calls `onDone` so the page clears its text.
- Rendered into `<body>` with a portal, so no card can cover it.
- Errors are `role="alert"`; others `role="status"`.
- Reduced-motion settings turn the slide off (`.flash` in `styles.css`).
- The new-notification pop-up also slides out instead of vanishing.

## Live delivery

1. **Regular check:** the bell refetches every 30 seconds and when the tab regains focus.
2. **Supabase Realtime (instant):** when `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
   `SUPABASE_JWT_SECRET` are set, `GET /api/me/notifications/realtime-token/`
   returns a 1-hour token signed by Django. The app (lazy-loading `@supabase/supabase-js`)
   subscribes to `INSERT`s on `accounts_notification` for that user and refetches at once.
   The RLS policy `notification_realtime_own` (migration `accounts/0011`) means a token only
   ever receives its own rows. After a reconnect the app refetches to catch up.
   Without those settings the endpoint answers `{"enabled": false}` and only the regular check runs.
3. **Whole page refresh:** a live notification refreshes every query on screen, not only
   the bell, so an approval or payment shows up on the open page at once.

## Retention

The daily cron deletes **read** notifications older than 90 days and **all**
notifications older than 365 days (`NOTIFICATION_KEEP_READ_DAYS`,
`NOTIFICATION_KEEP_DAYS` in settings).
