# P0: breaking

## 1. Payment failure leaves the user with nowhere to go
When Razorpay checkout fails or is closed, the user only sees an error line. They
can't see a clear "Try again" action, so many give up or pay twice from another screen.
**Change:** show the server's error and one "Try again" button that opens checkout
for the same payment request. Show success only after `/payments/verify/` confirms it.
Never keep card numbers or OTPs: Razorpay's own window collects them.
**Status:** see the final report.

## 2. Refreshing the page loses half-filled forms
Listing, offer and support forms keep their state in memory only. A refresh, a
phone call or the browser dropping the tab clears everything the owner typed.
**Change:** keep a local draft of long forms in `localStorage` with a "Draft restored,
Discard" line. Never store passwords, OTPs or card data.
**Status:** see the final report.

## 3. Production database migrations are not applied automatically
Migration `0008` (billing) has to be run against production by hand. If the backend
is deployed without it, invoice pages fail.
**Change:** run `python manage.py migrate` against production as part of every deploy.
**Status:** Needs decision (the deploy is the owner's step).

## 4. A database dump is tracked in git
`backend/mysobo_backup.dump` contains real data, and every clone of the repo includes it.
The repository is private, but the file stays in git history even after it is deleted.
**Change:** move it to private storage, delete it from the repo and add `*.dump` to
`.gitignore`. Rewriting history is a separate decision.
**Status:** Needs decision.
