# 5. Billing and payments

## Lifecycle

1. **Owner requests a plan** (Plans & billing) → `SubscriptionRequest` pending.
2. **Admin approves** → `create_invoice` makes a **payment request**: number
   `REQ-YYYYMMDD-XXXXXX`, no tax sequence, no PDF, notification "Payment due…".
   The owner gets the approval popup with Pay now.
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
   activated, owner notified.
6. **Tax invoice PDF:** `GET /api/invoices/<id>/pdf/`. Owners get 403
   (`not_paid`) before payment; admins can see the payment-request PDF.

## Failure handling

| Case | Behaviour |
|---|---|
| Checkout closed | "Payment cancelled" note, nothing charged, can retry |
| Payment failed | Razorpay's reason shown; server told (`razorpay/failed/`), can retry |
| "Order already paid" | Server checks Razorpay and settles; screen shows the truth |
| Verify call fails (network) | "Checking…" note; webhook settles later |
| Duplicate payment | Recorded on the order; team refunds; owner told |
| Refund | Webhook records refund status on the order |

## Configuration

`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (server
only; the key id is the only value sent to the browser). Without keys the
checkout endpoint returns 503 and the page says online payment is not set up.

Test mode: card `4100 2800 0000 1007` (any future expiry, any CVV; on the mock
bank page an OTP of 4–10 digits succeeds), UPI `success@razorpay` /
`failure@razorpay`. Source: razorpay.com/docs/payments/payments/test-card-details/.
