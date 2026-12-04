# Recent changes, explained

The features added in November and December 2026, one by one. For each, there is
what you see, why it was needed, how it works inside, the files involved and how
to check it yourself. The module documents in this folder are updated to match;
this page is the story in one place.

---

## 0. Pay after approval, with clear statuses (December 2026)

**What you see.** An owner asks for Pro or Premium and sees *Pending admin
approval*; nothing is billed. When the team approves (the plan request, or
the listing it came with), the owner gets "Your plan request is approved" with
the amount and a **Proceed to payment** button (pop-up, bell, dashboard home,
Plans & billing). Razorpay Checkout opens; the server verifies the payment
(signature + Razorpay API + webhook), and only then is the tax invoice issued,
ready to download or **Email invoice**. A failed or closed payment creates no
invoice and the button reads *Try again*.

**Why.** Owners were sent to pay before anyone had approved the request, and
the bill looked like an invoice before it was paid.

**How it works.** See PAYMENT_AND_INVOICE_WORKFLOW.md → Lifecycle and
"Statuses the owner sees". Key code: `open_payment_for()` and
`OwnerPlansView` (`directory/portal_views.py`), `notify_plan_approved()`
(`billing/services.py`), `payment_stage()` and `InvoiceEmailView`
(`billing/views.py`), `PaymentDue` (`frontend/src/owner.tsx`),
`EmailInvoiceButton` (`frontend/src/ownerFlows.tsx`).
**Tests.** `billing/test_razorpay.py` (approval-first flow, failed attempt,
listing approval, email).

---

## 1. Support: "Mark resolved" no longer needs a typed answer

**What you see.** In Admin → Support, opening a ticket shows a reply box and a
button. With text in the box the button says **Send & mark resolved**; with an
empty box it says **Mark resolved**. Both work. Errors (for example the network
dropping) slide in at the top and hide by themselves.

**Why.** The button used to refuse with "Write the solution for the user first.
They receive it in their notification." Often the answer was already given in
an earlier reply, or the problem fixed itself, so the admin had to type filler
text just to close the ticket. The block was only in the browser: the server
always accepted a resolve without a reply.

**How it works.**
1. The button sends `POST /api/admin/tickets/<id>/` with `{"status": "resolved"}`,
   plus `"body"` only if something was typed.
2. `support/views.py` saves the status and, if there is a body, stores it as a
   team reply.
3. `support/notify.py → notify_ticket_update(..., resolved=True)` builds the
   person's notification:
   - with a new reply, that reply is the answer;
   - without one, it uses the **team's latest answer** on the ticket
     (`latest_team_answer`);
   - with no team answer at all, it says plainly that the request is resolved
     (`resolved_body_plain`).
   The text is in the person's language (gu/en/hi).

**Files.** `frontend/src/support.tsx` (`sendAndResolve`, button label, `Flash`),
`backend/support/notify.py`, `backend/support/views.py`.
**Test.** `backend/support/tests.py` covers resolving without a body.

---

## 2. Page messages slide in and hide by themselves (`Flash`)

**What you see.** "Saved", "Could not save", payment status and similar
messages appear just under the top bar, slide in, and disappear after a few
seconds. A close (×) button hides them at once.

**Why.** Messages used to sit in the page forever, pushing content down, and
some were covered by cards.

**How it works.** `frontend/src/flash.tsx` exports one component:

```tsx
<Flash message={error} tone="bad" onDone={() => setError("")} />
```

- The page keeps the text in its own state, as before. When `message` becomes
  non-empty the flash shows.
- It hides after **4.5 s** (`ok`), **6 s** (`info`) or **7 s** (`bad`), plays a
  short exit animation (220 ms), then calls `onDone` so the page clears its
  state. Setting the same text again later shows it again.
- It is rendered with a React *portal* straight into `<body>`, so no card,
  sheet or panel can draw over it.
- Errors use `role="alert"` (screen readers read them at once); others use
  `role="status"`.
- With *reduce motion* switched on in the phone or computer settings the slide
  is turned off (`prefers-reduced-motion` in `styles.css`, `.flash`).

**Where it is used.** Owner portal, add-business wizard, resident profile,
super-admin, admin overview, invoices (`PayNoteBanner`) and support.
The new-notification pop-up in `notifications.tsx` also slides out now
instead of vanishing.

---

## 3. GST number on the add-business wizard

**What you see.** GST is optional. If you type one, the field tells you exactly
what is wrong ("14 characters; it needs 15", or that the shape is not a GST
number) and the wizard scrolls to the field. Spaces, dashes, dots and slashes
are ignored.

**Why.** Owners could not get past the step: a GST typed with spaces, or one
whose 14th character is not `Z`, was rejected with no clear reason.

**How it works.**
- Format (front and back are the same):
  `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$`: state code (2 digits), PAN
  (5 letters, 4 digits, 1 letter), entity number, and two more characters.
- Before checking, everything except letters and digits is removed and the
  text is upper-cased (`normalizeGst` in `ownerFlows.tsx`,
  `validate_gst_number` in `backend/directory/serializers.py`). That includes
  the odd invisible spaces some phone keyboards insert.
- `gstProblem()` returns the specific message; texts are the i18n keys
  `ob.gstLength`, `ob.gstFormat`, `ob.gstOptional`.

**Test.** `backend/directory/tests.py` (spaced and non-Z GST numbers accepted).

---

## 4. Payments: what happens with test keys, and when online payment is off

**What you see.**
- If the live site has Razorpay **test** keys (`rzp_test_…`), online payment is
  switched **off**, the admin Payments page says *Test keys blocked on the live site*, and owners
  see "pay the SOBO team by UPI or cash" with **no** Pay button.
- With live keys, owners see **Pay now**, Razorpay Checkout opens, and a line
  reminds them to enter the bank OTP.

**Why.** With test keys customers saw Razorpay's demo "make this payment succeed
or fail?" page, and bills stayed *Pending*. A Pay button that can only fail is
worse than none.

**How it works.**
- `backend/billing/razorpay.py`: `enabled()` is true only when both keys are set
  **and** `test_keys_blocked()` is false. Test keys are blocked unless
  `RAZORPAY_ALLOW_TEST_MODE=true` (default: on with `DJANGO_DEBUG`, off in
  production).
- `GET /api/owner/plans/` returns `online_payments` (= `razorpay.enabled()`).
  The plans page and the owner's invoices show Pay now / Try again only when it
  is true (`owner.tsx`, `OwnerInvoices` in `ownerFlows.tsx`); otherwise the
  owner reads `inv.payNoteOffline` (pay the team by UPI or cash).
- **To turn online payment on for real:** put the *live* key id, key secret and
  webhook secret in the backend's environment (Vercel → backend project →
  Settings → Environment Variables), then redeploy. For a staging site that
  should accept test cards, set `RAZORPAY_ALLOW_TEST_MODE=true` there only.

---

## 5. Same-day upgrade gets its own bill

**What you see.** An owner who paid for Pro today and then asks for Premium the
same day gets a new Premium bill to pay. Pro stays active until Premium is paid.

**Why.** Bills were unique per *listing + start date*. The Premium request found
the already-paid Pro bill, "approval" succeeded but there was nothing to pay,
and checkout never opened.

**How it works.**
- Database rule `one_open_invoice_per_business_plan_period` (migration
  `billing/0009_invoice_one_bill_per_plan_period`): one bill per
  **listing + plan + start date**. The migration only swaps the constraint for
  a looser one; no data is changed.
- `billing/services.py → create_invoice` looks up an existing bill by plan too,
  so a paid Pro bill is never reopened.
- The plan only changes in `settle_invoice`, after the payment is verified.

**Tests.** `backend/billing/tests.py`, `backend/billing/test_razorpay.py`.

---

## 6. Owner reviews with public replies

**What you see.** Owners have a **Reviews** page (sidebar, and More on phones):
average rating per listing, a *Needs a reply* filter, and a reply box. The reply
shows under the review on the public listing. A new review notifies the owner.

**How it works.**
- `Review.reply` and `Review.replied_at` (migration `directory/0018_review_owner_reply`, additive).
- `GET /api/owner/reviews/`: newest 300 reviews on your listings plus a summary
  per listing (`average`, `count`, `unanswered`).
- `POST /api/owner/reviews/<review_id>/reply/` with `{"reply": "..."}`. An empty
  reply removes it. Only a member of that business may reply; anyone else gets
  404.
- Frontend: `frontend/src/ownerReviews.tsx`.

---

## 7. Smaller owner improvements

| Change | Where |
|---|---|
| Optional **website** on the listing form and the wizard; a bare domain gets `https://`; shown in the listing's details | `ownerFlows.tsx`, `owner.tsx`, `listing.tsx` |
| Listing pickers show category, status and plan under the name | `owner.tsx` |
| Adding a listing whose name already exists warns and links to it | `ownerFlows.tsx` |
| **SheetSelect**: bottom sheet on phones, dropdown on wider screens, instead of the phone's system picker. A real `<select>` stays in the form so saving and drafts work | `sheetSelect.tsx` |
| The listing editor links to Photos for cover and logo | `photos.tsx`, `owner.tsx` |
| Avatar menu opens Profile & settings (photo, name, language, theme) | `accountMenu.tsx` |
| Pay now after adding a listing with Pro or Premium; "Upgrade to … and pay" wording | `ownerFlows.tsx`, `owner.tsx` |
| A live notification refreshes everything on screen, not only the bell | `notifications.tsx` |

---

## 8. Fonts: one mapping per language, everywhere

Chosen by `<html lang>` for the website, app, dashboards and admin:

| Language | Headings | Text |
|---|---|---|
| English | Newsreader | Hanken Grotesk |
| Gujarati | Rasa | Hind Vadodara |
| Hindi | Martel | Hind |

Use `var(--font-display)` and `var(--font-body)`; no other fonts. DM Mono,
Manrope, Baloo and Georgia were removed, and form fields inherit the page font.

---

## 9. Database migrations are applied by hand

Vercel deploys code but **never runs migrations**. After a PR with a migration
is merged, run from `backend/` with the production `DATABASE_URL`:

```
python manage.py showmigrations     # what is missing
python manage.py sqlmigrate <app> <number>   # read the SQL first
python manage.py migrate
```

If a deploy goes out without its migration, the API fails on the new columns
(this is what broke payments once). Applied in this period: `accounts.0011`,
`billing.0008`, `billing.0009`, `directory.0018`.

---

## 10. Environment variables and running without Vercel

- `backend/.env.example` lists **every** variable the backend reads, grouped,
  with what each does, where to get it and which are secret.
- `frontend/.env.example`: the frontend needs none by default; anything there is
  public.
- `docs/SELF_HOSTING.md`: how to run the whole site on your own Linux server
  (gunicorn, nginx, HTTPS, the daily job, Google and Razorpay settings) and
  where to keep the real values (a password manager, never the public repo).
