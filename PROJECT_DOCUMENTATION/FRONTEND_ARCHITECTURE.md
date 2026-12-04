# Frontend architecture

React 19, TypeScript, Vite 7. Data through TanStack Query; routing through
React Router 7; icons from lucide-react; framer-motion for a few transitions.
`npm run dev` serves on :5173 and proxies `/api` to the Django server on :8000.

## Entry and shell

| File | Role |
|---|---|
| `main.tsx` | Mounts the app: QueryClient, router, `LanguageProvider`, theme, splash hand-off |
| `App.tsx` | All routes (lazy-loaded pages), the shared `Shell` (top bar, bottom tab bar, help button), Explore (`Residents`), business cards, category pages |
| `session.ts` | `useMe()`, `ROUTES`, login result type |
| `services/api.ts` | `apiGet/apiPost/...`, CSRF, `ApiError` (status, code, field), shared types |
| `theme.tsx` | Themes on `<html data-theme>`: warm, neutral, light, dark. Stored as `mysobo-theme` |
| `i18n.tsx` | Messages `[en, gu, hi]`, `useT()`, `LanguageSwitch`. Language stored as `mysobo-lang` and synced to the profile (`langSync.tsx`) |
| `splash.ts`, `pwa.tsx` | Launch splash, install prompt, service worker registration |
| `accountMenu.tsx` | Avatar menu in the top bar: Dashboard, Profile & settings, Log out (`settingsPathFor`) |
| `flash.tsx` | `Flash`: on-screen message that slides in, hides itself (4.5/6/7 s by tone) and calls `onDone`; portal to `<body>`; reduced-motion aware |
| `sheetSelect.tsx` | `SheetSelect`: bottom-sheet picker on phones, dropdown on wider screens, with a hidden real `<select>` for forms and drafts |
| `notifications.tsx` | Bell with inbox, approval popup with Pay now, new-notification popup, Supabase Realtime subscription |
| `passwordReset.tsx` | Forgot-password and new-password pages |

## Pages

| Route | Component | File |
|---|---|---|
| `/sobo` | `SiteHome` | `site/SiteHome.tsx` |
| `/sobo/classic` | `Landing` | `landing.tsx` |
| `/signup`, `/login` | `AuthPage` | `auth.tsx` (+ `google.tsx` for the Google button) |
| `/forgot-password`, `/reset-password` | `ForgotPasswordPage`, `ResetPasswordPage` | `passwordReset.tsx` |
| `/mysobo` | `Residents` (Explore) | `App.tsx` |
| `/business/:slug` | `ListingPage` | `listing.tsx` |
| `/services`, `/products`, `/categories/:slug` | `BrowseKind`, `CategoryPage` | `browse.tsx`, `App.tsx` |
| `/sobo/resident/*` | `ResidentDashboard` | `resident.tsx` |
| `/sobo/business-owner/*` | `OwnerDashboard` | `owner.tsx`, `ownerFlows.tsx`, `ownerReviews.tsx`, `photos.tsx`, `payments.tsx` |
| `/sobo/admin/*` | `SuperAdminDashboard` | `superadmin.tsx`, `adminOverview.tsx`, `adminInbox.tsx`, `adminBilling.tsx` |

## Resident dashboard (`resident.tsx`)

Sections: home, search, saved, offers, activity, profile, support (ticket form + "My requests").

## Owner dashboard (`owner.tsx`)

Side navigation (desktop) and bottom tab bar (mobile: Home, Listings, Add, Offers, More).

| Group | Section | What it does |
|---|---|---|
| — | Overview | KPIs (views, calls, WhatsApp, completeness), performance chart, listing status, get-started checklist |
| Listings | My businesses | Edit listings, request approval |
| | Approval requests | Status of each listing's review |
| | Services & products | Catalog items with prices |
| | Add business | Onboarding wizard (`OnboardingWizard`), saves a server draft |
| | Photos | Upload, order, set cover/logo |
| | Verify listing page | Instructions and status for verification |
| Grow | Offers & promotions | Create offers; each needs admin approval |
| | Plans & billing | Compare Free/Pro/Premium, request a plan, plan history |
| | Invoices | Payment requests and tax invoices, pay online, payment history |
| Account | Profile & settings | Name, avatar, language, theme, notifications |
| | Help & support | FAQ, ticket form, ticket history |

## Super-admin (`superadmin.tsx`)

Sections: overview, verification (new listings and claims), all businesses,
people, categories & subcategories, products & services, offers, plan &
subscription requests, pricing, payments & invoices, support & complaints,
audit, settings.

## Website (`site/`)

`SiteHome.tsx` with `copy.ts` (gu/en/hi copy, sample listings and sample news,
each marked "Sample"), `seo.ts` (titles, descriptions, FAQPage JSON-LD) and its
own stylesheet `site.css`.

## How the frontend talks to the backend

- Every call goes through `services/api.ts` to the relative path `/api/...`.
  Locally Vite proxies it to `127.0.0.1:8000`; in production Vercel rewrites it to the backend.
- `credentials: "same-origin"` sends the `mysobo_session` cookie; unsafe methods add `X-CSRFToken`.
- Errors become `ApiError(message, status, code, field)` so forms can put a message under the right field.
- Server data is cached by TanStack Query (keys like `["me"]`, `["owner-plans"]`, `["notifications"]`);
  after a change the app invalidates the relevant keys. Payment, plan and permission data is
  always re-read from the server after a change, never assumed.
- Uploads use `apiUploadWithProgress` (XMLHttpRequest) to show progress.

## Styling and fonts (two separate systems)

- **App** (`styles.css`, everything under `/mysobo`, `/sobo/resident`, `/sobo/business-owner`, `/sobo/admin`, sign-in):
  Hanken Grotesk for text and Newsreader for headings (Latin), with Hind Vadodara / Rasa (Gujarati) and
  Hind / Martel (Hindi) as fallbacks; tokens `--font-body` / `--font-display` in the last "editorial" layer of
  `styles.css` (about line 3420), fonts loaded in `index.html`. Unchanged by the website work.
- **Website** (`site/site.css`, scoped to `.ms`, only `/sobo`): Manrope, the font anedya.io uses (checked on the live site),
  for Latin text and headings, falling back to Hind Vadodara / Hind for Gujarati and Hindi letters.
  Manrope is injected by `useSiteFont()` in `SiteHome.tsx` only while the website is open, so the app never loads it.
- Themes on `<html data-theme>`: warm, neutral, light, dark. Rules in `AGENTS.md`
  (ink on white, one green for actions, 1px borders, 8–12px corners, no gradients, 320–1440px).

## State that survives a refresh

- Route and query string (dashboard section, `?invoice=`, `?ticket=`, `?edit=`, `?pay=1`).
- The signed-in session (cookie, 30 days), so a refresh never logs anyone out.
- Language, theme, dismissed hints in `localStorage`.
- Add-business wizard: server draft (`/api/owner/draft/`) and photos in IndexedDB (`draftPhotos.ts`).
- New-offer and support-ticket drafts in `sessionStorage` (`formDraft.tsx`), this tab only,
  never passwords, OTPs, card data or files.
- Payment state is never restored from the browser: it is always re-read from the server.
