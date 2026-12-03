# 4. Data model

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
| `SavedBusiness`, `Review`, `Report` | Resident actions |
| `BusinessDraft` | The add-business wizard's saved progress |
| `Event`, `EventDaily` | Views, calls, WhatsApp clicks (raw and daily totals) for owner stats |
| `AuditLog` | actor, action, target, before/after JSON |

## billing

| Model | Key fields / notes |
|---|---|
| `PlanPrice` | free / pro / premium monthly price, limits (photos, active offers) |
| `Subscription` | business, plan, period, status |
| `SubscriptionRequest` | Owner asks for a plan; admin approves → payment request |
| `Invoice` | seq (null until paid), number (REQ-… unpaid, MS-YYYY-NNNNN paid), amounts in paise, GST, status pending/paid/overdue/cancelled, period, due_on, paid_on, payment |
| `Payment` | method (upi, cash, razorpay), reference, amount, admin who recorded it |
| `RazorpayOrder` | Razorpay order per invoice attempt, status, payment id, refund info |
| `RazorpayWebhookEvent` | Event id (idempotency), payload |
| `AppSetting` | Key/value settings managed by admins |

## support

| Model | Key fields / notes |
|---|---|
| `Ticket` | code (T-00001), user, business, plan, category, subject, description, status, attachment |
| `TicketEvent` | Replies and status changes, by user or team |
