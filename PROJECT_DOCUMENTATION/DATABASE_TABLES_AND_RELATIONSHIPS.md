# Database tables and relationships

Django model `App.Model` is stored in table `app_model` (e.g. `directory.Business` → `directory_business`). All ids are UUIDs unless noted.

## accounts

| Model | Key fields / notes |
|---|---|
| `User` | Django user (UUID id). Email is the main identity |
| `Society` | Housing society in South Bopal, used for search and addresses |
| `Profile` | One per user: account type (resident / business_owner), phone, language, theme, avatar, notification preferences |
| `OTPChallenge` | Hashed phone OTP with expiry and attempts |
| `AdminRole` | Super-admin grant |
| `SocialIdentity` | Google subject id linked to a user |
| `Notification` | user, kind, key (unique per user), title, body, link, read_at, created_at |

## directory

| Model | Key fields / notes |
|---|---|
| `Category` / `Subcategory` | Service or product kind, slug, priority, approved, active |
| `CategoryField` | Extra fields a category asks for |
| `Business` | name, slug, category, address, phone/WhatsApp, verification_level (0 draft, 1 submitted, 2 verified), hidden, approval_requested_at, soft delete |
| `BusinessProduct` / `BusinessService` | Catalog items with price or price range, availability |
| `BusinessMember` | user ↔ business (owners) |
| `Claim` | A user asking to own an existing listing |
| `BusinessHour`, `BusinessPhoto` | Opening hours; photos with order and role (cover, logo) |
| `BusinessPost` | Offers and updates; status pending/approved/rejected; validity dates |
| `CivicUpdate` | Neighbourhood updates |
| `SavedBusiness`, `Report` | Resident actions |
| `Review` | Resident rating and text; `reply` and `replied_at` hold the owner's public reply (migration `0018`) |
| `BusinessDraft` | The add-business wizard's saved progress |
| `Event`, `EventDaily` | Views, calls, WhatsApp clicks (raw and daily totals) for owner stats |
| `AuditLog` | actor, action, target, before/after JSON |

## billing

| Model | Key fields / notes |
|---|---|
| `PlanPrice` | free / pro / premium monthly price, limits (photos, active offers) |
| `Subscription` | business, plan, period, status |
| `SubscriptionRequest` | Owner asks for a plan (one pending per business). With online payment on, a payment request is opened at once; the request becomes approved when the payment is verified (or when an admin approves it) |
| `Invoice` | seq (null until paid), number (REQ-… unpaid, MS-YYYY-NNNNN paid), amounts in paise, GST, status pending/paid/overdue/cancelled, period, due_on, paid_on, payment. One bill per listing + plan + start date (`one_open_invoice_per_business_plan_period`, migration `0009`) |
| `Payment` | method (upi, cash, razorpay), reference, amount, admin who recorded it |
| `RazorpayOrder` | Razorpay order per invoice attempt, status, payment id, refund info |
| `RazorpayWebhookEvent` | Event id (idempotency), payload |
| `AppSetting` | Key/value settings managed by admins |

## support

| Model | Key fields / notes |
|---|---|
| `Ticket` | code (T-00001), user, business, plan, category, subject, description, status, attachment |
| `TicketEvent` | Replies and status changes, by user or team |

## How the tables connect

```
accounts_user ─1:1─ accounts_profile ──> accounts_society
      │  └─< accounts_adminrole, accounts_socialidentity, accounts_notification
      │
      └─< directory_businessmember >─ directory_business ──> directory_category ─< directory_subcategory
                                         │                                   └─< directory_categoryfield
                                         ├─< directory_businessphoto, directory_businesshour
                                         ├─< directory_businessproduct, directory_businessservice
                                         ├─< directory_businesspost (offers), directory_review, directory_report
                                         ├─< directory_claim, directory_savedbusiness (user ↔ business)
                                         ├─< directory_event, directory_eventdaily (stats)
                                         ├─< billing_subscriptionrequest
                                         ├─< billing_subscription ─< billing_payment ─1:1─ billing_invoice
                                         ├─< billing_invoice ─< billing_razorpayorder
                                         └─< support_ticket ─< support_ticketevent
```

- `─<` one-to-many, `─1:1─` one-to-one, `──>` many-to-one.
- Deleting a user cascades to their profile, notifications and memberships;
  businesses are soft-deleted (`deleted_at`) so invoices and history stay.
- Invoices keep a copy of the business's name, address, phone, email and GST
  at the time of billing (`business_*` columns), so later edits never change a tax invoice.
- `directory_auditlog` records who did what (actor, action, target, before/after) for admin actions and payments.
- `billing_razorpaywebhookevent.event_id` is the primary key, which makes webhook retries harmless.
