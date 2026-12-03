# 2. Frontend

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
| `accountMenu.tsx` | Avatar menu in the top bar (dashboard, sign out) |
| `notifications.tsx` | Bell with inbox, approval popup with Pay now |

## Pages

| Route | Component | File |
|---|---|---|
| `/sobo` | `SiteHome` | `site/SiteHome.tsx` |
| `/sobo/classic` | `Landing` | `landing.tsx` |
| `/signup`, `/login` | `AuthPage` | `auth.tsx` (+ `google.tsx` for the Google button) |
| `/mysobo` | `Residents` (Explore) | `App.tsx` |
| `/business/:slug` | `ListingPage` | `listing.tsx` |
| `/services`, `/products`, `/categories/:slug` | `BrowseKind`, `CategoryPage` | `browse.tsx`, `App.tsx` |
| `/sobo/resident/*` | `ResidentDashboard` | `resident.tsx` |
| `/sobo/business-owner/*` | `OwnerDashboard` | `owner.tsx`, `ownerFlows.tsx`, `photos.tsx`, `payments.tsx` |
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

## Styling

- One stylesheet for the app, `styles.css`, built up in layers; later layers
  override earlier ones (the "editorial" layer from Dec 2026 is near the end).
- Fonts (loaded in `index.html`): Newsreader / Rasa / Martel for serif headings,
  Hanken Grotesk + Hind Vadodara + Hind for text, DM Mono for small labels and codes.
- Rules: see `AGENTS.md` (ink on white, one green for actions, 1px borders,
  8–12px corners, no gradients, no emoji, every theme, 320–1440px).

## State that survives a refresh (today)

- Route and query string (section, `?invoice=`, `?ticket=`, `?edit=`).
- Language, theme, dismissed hints in `localStorage`.
- The add-business wizard keeps a server draft (`/api/owner/draft/`) and photo drafts in IndexedDB (`draftPhotos.ts`).
- Other forms (offers, catalog, tickets, profile) lose typed text on refresh.
