# Features and page structure

## Public

| Address | Page | Main features |
|---|---|---|
| `/sobo` | Website (`site/SiteHome.tsx`) | Search hero, categories, offer carousel, sample listings and news (labelled Sample), FAQ, footer. Nav: MyBusiness; Dashboard, Settings, Log out when signed in |
| `/mysobo` | Explore (`App.tsx`) | Search, categories, "Trusted nearby" cards (name, verification, one line) |
| `/business/:slug` | Listing page (`listing.tsx`) | Cover, logo, gallery, hours, services/products, offers, call/WhatsApp (masked for guests) |
| `/services`, `/products`, `/categories/:slug` | Browse (`browse.tsx`) | By category and subcategory |
| `/signup`, `/login` | Sign-in (`auth.tsx`) | Account type, Google, email form when enabled, Forgot password |
| `/forgot-password`, `/reset-password` | `passwordReset.tsx` | Email a reset link; set a new password |

## Resident dashboard (`/sobo/resident/*`, `resident.tsx`)

Home, search, saved businesses, offers, activity, profile (language, theme), help & support.

## Business owner dashboard (`/sobo/business-owner/*`, `owner.tsx`)

Desktop: grouped side navigation. Phones: bottom bar with exactly five items:
**Home, Listing, Add, Offers, More**. More opens: Approval requests, Services &
products, Photos, Plans & billing, Invoices, Profile & settings, Settings
(jumps to language and theme), Help & support.

| Section | What it does |
|---|---|
| Overview | KPIs with trends, performance chart, listing status, get-started checklist |
| My businesses | Edit listings (incl. GST number), request approval |
| Approval requests | Review status per listing |
| Services & products | Catalog with prices |
| Add business | Five-step wizard with a server-side draft |
| Photos | Multi-upload with progress, reorder, cover and logo, replace, delete (plan limits) |
| Offers & promotions | Create offers; statuses Pending, Active, Expired, Rejected |
| Plans & billing | Compare Free / Pro / Premium; choosing a paid plan opens Razorpay checkout |
| Invoices | Payment requests and tax invoices, Pay now / Try again, payment history, PDFs |
| Profile & settings | Name, avatar, alerts, language, theme |
| Help & support | FAQ, ticket form, ticket history |

## Admin portal (`/sobo/admin/*`, `superadmin.tsx`)

Home is a 4-column grid of ten sections (two full rows of four, then two):
Businesses, Verification queue, People, Categories & offers, Plans, Invoices,
Support, Engagement, Reports, Admin activity. Each opens its own screen
(approvals, plan requests, pricing, payments, tickets, audit log, settings).

## Account menu (app top bar)

Avatar → Dashboard, Settings, Log out.
