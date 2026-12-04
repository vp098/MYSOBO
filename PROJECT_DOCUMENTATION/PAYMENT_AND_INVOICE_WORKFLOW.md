# Payment and invoice workflow

## Lifecycle

1. **Owner chooses Pro or Premium** (Plans & billing, or the add-listing
   wizard) → `SubscriptionRequest` pending, and **admins are notified at once**
   (`plan_requested`). **Nothing is billed yet.** Owner status:
   *Pending admin approval*.
2. **Admin approves**, either under *Plan & subscription requests*, or by
   approving the listing itself (a pending plan request is approved with it).
   `open_payment_for()` (`directory/portal_views.py`) opens a private payment
   request with `create_invoice(..., notify_owner=False)`: number
   `REQ-YYYYMMDD-XXXXXX`, no tax sequence, no PDF, GST 18% on top. It is **not
   an invoice** and is never sent as one. The owner gets one notification,
   `plan_approved` ("Approved: Premium for …, amount to pay …, proceed to
   payment"), a pop-up, and a **Proceed to payment** card on the dashboard home
   and on Plans & billing. Owner status: *Approved – payment pending*. The plan
   does **not** change yet.
3. **Owner pays**, either:
   - **Online (Razorpay Checkout):** `POST /api/invoices/<id>/checkout/` creates
     or reuses a Razorpay order. Checkout opens in the browser; Razorpay shows
     the methods enabled in the Razorpay Dashboard (cards, UPI, netbanking…)
     and runs bank authentication / OTP itself. MySobo never sees card numbers
     or OTPs.
   - **UPI or cash to the team:** an admin records it and must type the exact
     amount received (`amount_required` / `amount_mismatch` otherwise).
4. **Verification (online):** `POST /api/payments/razorpay/verify/` checks the
   signature with the key secret, fetches the payment from Razorpay, requires
   it to be captured and the amount to match, then settles. The webhook does
   the same independently and is idempotent by event id. The browser shows
   success only after this server answer.
5. **Settle** (`settle_invoice`): invoice paid, `Payment` stored, gap-free tax
   number `MS-YYYY-NNNNN` and issue date assigned, PDF stored, subscription
   activated, the upgrade request marked approved, owner (`invoice_paid`) and
   admins (`plan_paid`) notified.
6. **Tax invoice PDF:** `GET /api/invoices/<id>/pdf/`. Owners get 403
   (`not_paid`) before payment; admins can see the payment-request PDF.
7. **Email the invoice:** *Email invoice* on a paid row calls
   `POST /api/invoices/<id>/email/`, which sends the PDF to the owner's own
   address. Only for paid invoices, only for the business's members, at most
   once per 2 minutes per person (double taps send once). Needs `EMAIL_HOST`;
   without it the button is hidden (`can_email: false`) and the endpoint
   answers 503 `email_off`.

## Statuses the owner sees

Computed on the server (`payment_stage()` in `billing/views.py`, and per
request in `GET /api/owner/plans/` as `stage`), never guessed in the browser:

| Stage | Meaning |
|---|---|
| `pending_admin_approval` | Plan requested; the team has not decided |
| `payment_pending` | Approved – payment pending; Proceed to payment |
| `payment_processing` | Razorpay took the payment; the server is confirming it |
| `payment_failed` | Last attempt failed or was cancelled; nothing charged, no invoice; try again |
| `payment_successful` | Payment settled (brief: the tax number is given in the same step) |
| `invoice_generated` | Tax invoice `MS-YYYY-NNNNN` issued; PDF and email available |
| `rejected` / `cancelled` | Request not approved / bill withdrawn |

## Same-day upgrades

Bills are unique per **listing + plan + start date** (constraint
`one_open_invoice_per_business_plan_period`, migration `billing/0009`). An owner
who paid for Pro today and asks for Premium today gets a separate Premium bill;
the paid Pro bill is never reopened and Pro stays on until Premium is paid.
Before this, both plans shared one bill per start date, so the Premium request
found the paid Pro bill and checkout never opened.

## When online payment is off

`razorpay.enabled()` is false when the keys are missing **or** when they are test
keys (`rzp_test_`) and `RAZORPAY_ALLOW_TEST_MODE=false` (test keys are allowed by
default while MySobo takes test payments). Then:

- `GET /api/owner/plans/` returns `online_payments: false`;
- the Plans page says "Request {plan}" and the team bills by hand;
- Invoices show **no** Pay now / Try again button, only "pay the SOBO team by UPI
  or cash" (`inv.payNoteOffline`);
- Admin → Payments shows *Not configured* or *Test keys blocked on the live site*.

This stops owners from reaching Razorpay's demo "succeed or fail?" screen, where
bills only ever stayed Pending.

## Messages on screen

Payment results (cancelled, failed, checking, paid) are shown with the sliding
`Flash` message (`frontend/src/flash.tsx`) through `PayNoteBanner`. Success is
shown only after the server's verify answer, never from the browser callback.

## Failure handling

| Case | Behaviour |
|---|---|
| Checkout closed | "Payment cancelled" note, nothing charged, can retry |
| Payment failed | Razorpay's reason shown; server told (`razorpay/failed/`), owner notified once per attempt, "Try again" |
| "Order already paid" | Server checks Razorpay and settles; screen shows the truth |
| Verify call fails (network) | "Checking…" note; webhook settles later |
| Duplicate payment | Recorded on the order; team refunds; owner told |
| Refund | Webhook records refund status on the order |

## Configuration

`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (server
only; the key id is the only value sent to the browser), and
`RAZORPAY_ALLOW_TEST_MODE` (default true; `false` turns test keys off). Without usable keys the checkout
endpoint returns 503 and the page says online payment is not set up.
Webhook URL in the Razorpay Dashboard: `https://<domain>/api/payments/razorpay/webhook/`.

Owner GST numbers (on the listing) are optional. Spaces, dashes and other
symbols are dropped and the format is checked the same way in the browser and
on the server: `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$`.

Test mode: card `4100 2800 0000 1007` (any future expiry, any CVV; on the mock
bank page an OTP of 4–10 digits succeeds), UPI `success@razorpay` /
`failure@razorpay`. Source: razorpay.com/docs/payments/payments/test-card-details/.

## Guarantees

- No tax invoice number or PDF before a verified payment.
- No paid plan before a verified payment (`settle_invoice` is the only place that changes `business.plan` upward).
- The browser's "success" callback is never trusted on its own: the signature, the payment's
  status, amount and currency are checked with Razorpay from the server.
- Idempotent: one open order per invoice and amount, webhook events stored by id, a paid order is never downgraded,
  and a second verify answers `already_settled`. So no double charge records and no duplicate invoices.
- MySobo never sees or stores card numbers, CVV or OTPs.
- History: every attempt is a `billing_razorpayorder` row (Owner: Invoices → Payment history; Admin: Payments).
