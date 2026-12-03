# Broken functionality

1. **GST number field errors.** The field rewrote the value to capitals on every
   keystroke, which duplicates or scrambles letters on Android keyboards; it showed
   the error from the first character; a pasted number with spaces was cut at 15
   characters and then rejected; the server's 15-character limit ran before the
   clean-up. **Status:** Done (value kept as typed, capitals by CSS, spaces and dashes
   removed on save in the app and on the server, error only when complete or on leaving the field).
2. **Admins heard about upgrade requests late or never.** `POST /api/owner/plans/`
   created the request without notifying anyone; admins only saw it if they opened Plans.
   **Status:** Done (immediate `plan_requested` notification to every super admin).
3. **Owners could not pay for an upgrade until an admin approved it.** **Status:** Done
   (with Razorpay on, choosing Pro/Premium opens checkout at once; the plan still starts only after verified payment).
4. **Failed payments were silent outside the checkout screen.** **Status:** Done (`payment_failed` notification with Try again link).
5. **Website nav linked to Doctor / Home Services / Real Estate / Offers searches** and had no
   Settings or Log out. **Status:** Done (MyBusiness only; Dashboard, Settings, Log out when signed in).
6. **Forms lost typed text on refresh** (offers, support). **Status:** Done in PR #37 (sessionStorage drafts).
