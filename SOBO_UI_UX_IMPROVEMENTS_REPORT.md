# SOBO: UI/UX, functionality and branding improvements: implementation report

Date: 30 Nov 2026. Scope: the 12 requirements in "SOBO platform: complete UI/UX, functionality and branding improvement instructions".
Code changed: root `backend/` (Django) and `frontend/` (Vite + React). The older `mysobo/` copy was not touched.

## How this was tested, and what still needs a run on your machine

| Check | Result |
|---|---|
| Frontend TypeScript check of every file in `frontend/src` (real React and lucide-react types; router and query library stubbed) | **PASS**: 0 errors (same as before the changes) |
| Backend Python compile + `ruff` (pyflakes rules) on all apps, compared with the code before the changes | **PASS**: no new findings |
| Invoice PDF rendered to PNG and inspected (paid tax invoice and pending invoice) | **PASS** |
| Homepage orbit and the new login page rendered in headless Chrome (desktop 1440×900, phone 375/390 px, English and Gujarati) | **PASS** after one fix (see section 2) |
| **Django test suite** (`pytest` in `backend/`) | **NOT RUN HERE**: this workspace has no Django and cannot download packages. New and updated tests are included. Please run `cd backend && .venv\Scripts\python -m pytest` |
| **`npm run build`** and a click-through in a real browser and on a phone | **NOT RUN HERE** (no `node_modules` in this workspace). Please run `cd frontend && npm run build` and `npm run dev` |
| **Database migrations** | Two new migrations: `accounts/0010_profile_language`, `support/0002_ticket_attachment_pending_label`. Run `python manage.py migrate` locally and on Supabase |

---

## 1. Invoice design and SOBO branding: **Done**
`backend/billing/pdf.py` (still dependency-free, so nothing new to deploy)
- Every invoice now draws the **official SOBO leaf logo**, using the same vector path as `LeafMark` in `frontend/src/logo.tsx`. It stays sharp when zoomed or printed. The "MySobo." wordmark is shown with the marigold dot, in the brand colours (Leaf Green #2B7A4B, Marigold, Mint).
- New layout: header (logo, INVOICE / TAX INVOICE, number, status pill), From / Billed to / Invoice details columns, an item table (#, description, SAC, qty, rate, amount), Subtotal, GST (split into CGST and SGST when a seller GSTIN is set), Total, **amount in words** (Indian numbering), and a payment information card (paid by / reference, or amount due and how to pay). The footer carries the logo.
- Right-aligned numbers now use real Helvetica widths, so columns line up exactly. The PDF also has a document title.
- New optional settings: `INVOICE_SELLER_EMAIL`, `INVOICE_SELLER_PHONE`.
- Tests: `test_amount_in_words`, `test_invoice_pdf_carries_sobo_logo_and_totals`.

## 2. Homepage leaf animation replaced: **Done**
- The circulating-leaves animation is **removed**: its code and all `.lf*` CSS are gone. `frontend/src/leaves.tsx` is deleted in the PR (in your local folder it is an empty stub you can delete).
- New `frontend/src/categoryOrbit.tsx`: one fixed SOBO leaf in the centre, a dotted orbit, and exactly five stops: Shopping & Daily Needs, Food & Dining, Parks & Lifestyle, Health & Medical, Home Services (in Gujarati, Hindi and English). The ring turns one way and each stop turns back at the same speed, so icons and labels **stay upright**. The orbit pauses on hover or keyboard focus so a stop is easy to click, and it holds still for people who prefer reduced motion. Each stop opens a search for that category.
- Sizes are relative to the stage, with breakpoints at 900, 520 and 360 px. Checked at 1440 px and 375 px: no labels overlap.
- Found and fixed during testing: an older hidden `.orb` style in `styles.css` broke the rotation centre. The new component uses its own `sorb*` class names.

## 3. Search: **Done**
`backend/directory/search.py`, `views.py`
- **Gujarati and Hindi**: words are now split on spaces and punctuation only. The old split cut Gujarati words apart at vowel signs, so Gujarati queries never matched. About 100 everyday Gujarati and Hindi words map to English terms and back. For example "ડૉક્ટર", "डॉक्टर", "કરિયાણું" and "એસી" find English listings, and "dairy" finds "ગણેશ ડેરી".
- **Less noise**: 2–3 letter words must start a word, so "ac" finds "AC repair" but not every description containing "place".
- The homepage categories ("shopping", "health", "parks", "home services") return relevant listings. Filler words such as "service" and "near" are ignored.
- What already worked is kept: partial words, plurals, spelling correction (now also for Gujarati words), ranking, suggestions while typing (Gujarati words also suggest English categories).
- Tests: new `SearchLanguageTests` (5 tests). All existing search tests are unchanged.

## 4. Manual business listing: "It belongs under" is optional: **Done**
- Backend: `POST /api/owner/categories/` no longer requires `category_id`. When it is missing, the new category is saved under an internal **"Other"** main category (created automatically; admins can move or rename it later). An invalid id is still rejected.
- Frontend: the field is labelled "It belongs under (optional)" and has a "Not sure / skip" choice. The "choose a main category" error is removed.
- Tests: `test_main_category_is_optional`. One old assertion that expected a 400 error was updated.

## 5. Next and Help buttons: **Done**
- Cause: the round Help button is fixed at the bottom right, and on tablets and phones the wizard's Next button sat at the right edge of the same area.
- Fix: the onboarding Back/Next bar now sticks to the bottom of the scroll area, so Next is always visible. At ≤900 px it keeps a 76 px lane free on the right for the Help button, so the two sit side by side and never on top of each other. Dashboards also leave space under the last content.
- Step 3 used the form's own button, which ended up in a different place. It now uses the same Back/Next bar (`BusinessForm` gained `formId` / `hideSubmit`), so the buttons have the same size and position on every step.

## 6. Owner Portal and Add Business layout: **Partly done**
- Add Business on desktop (≥1100 px): the details step is now two columns (short fields side by side; category, description and option groups full width), with tighter headings. Nothing is hidden. Tablets and phones keep one column.
- The owner home dashboard already fits one desktop screen (its existing fit-to-height layout is kept) and was not restyled further.
- **Not verified visually**: I could not open the logged-in owner portal here. Please check `/sobo/business-owner` and `/sobo/business-owner/add` at 1366×768 and on a phone. A fuller premium-SaaS redesign of every owner page would be a separate, larger pass.

## 7. Image quality: **Partly done (root cause not confirmed)**
- The app's own art is already sharp: the logo and all category covers are vector SVG, and the PWA icons were regenerated at 8× supersampling.
- Uploaded photos (the likely source of blur) are now sharper. The server resamples with Lanczos and saves JPEG at quality 90 without colour subsampling (was 85), and WebP at 90. The browser leaves photos up to 2.5 MB untouched (was 1.5 MB) and tries quality 0.92 first.
- **Needs your input**: I could not see the blurry screens myself. If the blur is on a specific screen (or in an Android/iOS app wrapper rather than the website), send a screenshot and the device name.

## 8. Gujarati as the default language: **Done**
- New visitors already got Gujarati (`DEFAULT_LANG = "gu"`, `<html lang="gu">`, manifest `lang: gu`). That is kept.
- New: the choice is also saved **with the account** (`Profile.language`, `PATCH /api/me/preferences/ {language}`, returned by `/api/auth/me/`). `frontend/src/langSync.tsx` applies an account's saved language on every device, so an existing user's choice is never overridden. New accounts stay Gujarati until the person picks another language.
- Gujarati/Hindi fonts (Hind Vadodara, Baloo Bhai 2, Noto fallbacks) were already loaded. Orbit labels get +1 px in Gujarati and Hindi for legibility.
- Test: `test_language_preference_is_saved_per_account`.

## 9. Support ticket / Raise a Problem: **Done (end to end)**
Already in place and kept: database tickets with history and timestamps, user form and chat, admin queue, admin replies.
Added:
- **Optional screenshot or PDF attachment** (`Ticket.attachment`). Images are re-encoded on the server (removes GPS/EXIF data, rejects fake images); PDFs are checked by their header. The limit is 5 MB on the server and 3.5 MB for PDFs in the browser (hosting limit). Attachments are private: only the ticket owner and super admins can open them, through `/api/support/tickets/<id>/attachment/`.
- **Confirmation** with the ticket ID (e.g. `T-00012`) and a "Track status" button. Links like `?ticket=<id>` open that ticket directly.
- **Statuses** shown as **Pending / In progress / Resolved** (plus Waiting and Closed). The admin panel has a "Response to the user" box, one-click status chips, and **"Send & mark resolved"**.
- **Notifications** in the user's language:
  - Resolved: "Your support request has been resolved", followed by "Here is our response: [answer]". The full answer shows in the notification, and "Read full response" opens the ticket with its history.
  - New reply: the team's reply is shown in the notification.
  - In progress: the user is told work has started.
  - Admins are notified of every new ticket.
- Tests: new `TicketResolutionFlowTests` (4 tests: full resolve flow with the notification text and link, Gujarati notification by default, reply notification, private attachment and file-type check).

## 10. Signup and Login redesign: **Done**
`frontend/src/auth.tsx` (new `.au*` styles; old `.ga*` styles removed)
- Clean card with a Sign up / Log in switch (a clear difference between the two), role cards on sign-up, Google sign-in, a padlock privacy line, and a brand panel showing the category orbit. One column on phones.
- When the backend allows passwords (`ALLOW_PASSWORD_LOGIN`), an email form appears with labelled fields, show/hide password, checks in the browser, and clear errors from the server ("already registered, log in", wrong password, too many attempts).
- Gujarati first. Checked in Gujarati at 1440 px and 390 px.

## 11. Strict signup-before-login: **Done (enforced on the backend)**
- Every sign-in endpoint (Google, phone code, email, preview login) now creates an account **only** when the request says `intent: "signup"`. A missing or unknown intent counts as "login". So someone who never signed up cannot get in through any login form, even by calling the API directly.
- Login for an unknown person returns **404 `no_account`**: "No SOBO account was found. Please sign up first." The login page shows this with a "Sign up now" button. For phone codes the code is not used up, so the person can switch to sign up.
- After signing up, logging in works with the same account. Sessions (httpOnly cookie, 30 days, CSRF) and the private-page guards were already in place and are unchanged.
- Tests: `test_login_without_signup_is_refused_and_creates_nothing` (checks that no user, profile or identity is created), `test_signup_then_login_works`. Existing tests now send `intent: "signup"` where they create accounts.
- **Behaviour change**: email login for an unknown address now says "sign up first" (before, it gave the same "email or password is incorrect" message for both cases). This was required by point 11, but it lets someone check whether an email has an account. Rate limiting (`email_auth`) still applies.

## 12. Remaining items and next steps
1. Run the backend tests and the migrations; run `npm run build`; click through on a phone. None of these could run in this workspace.
2. Delete `frontend/src/leaves.tsx`.
3. Look over the owner portal and Add Business screens (section 6). Send a screenshot of any screen that still looks blurry (section 7).
4. Optional: set `INVOICE_SELLER_GSTIN`, `INVOICE_SELLER_EMAIL` and `INVOICE_SELLER_PHONE` so invoices show full seller details and the CGST/SGST split.

## Files changed
Backend: `accounts/{models,views,tests}.py`, `accounts/migrations/0010_profile_language.py`, `billing/{pdf,tests}.py`, `directory/{category_views,photo_views,portal_views,search,views,tests,test_polish}.py`, `mysobo/{settings,urls}.py`, `support/{models,views,tests,notify}.py`, `support/migrations/0002_ticket_attachment_pending_label.py`.
Frontend: `src/{App,auth,categoryOrbit (new),categoryPicker,google,i18n,landing,langSync (new),leaves (emptied),main,notifications,ownerFlows,support}.tsx`, `src/{imageUpload.ts,services/api.ts,styles.css}`.
