# Business owner dashboard: gaps, hot fixes and future work

Written 4 Dec 2026. Compared with Google Business Profile, Justdial and Yelp for Business.
"Have" means it's in `main` today.

## What owners have today

- Listing: name, category, description, phone, WhatsApp, email, GST, address (can be hidden), home or on-site visits, opening hours, logo, photos.
- Services and products, each with a price, photo and availability.
- Offers with start and end dates, checked by the MYSOBO team.
- Plans and Razorpay payment, with invoices and PDF.
- Stats: views, calls and WhatsApp taps for the last 14 days, and profile completeness.
- Notifications through the bell, live through Supabase Realtime when it's configured.
- **New in this change:** a website or online-shop link (`feat/live-refresh`).

## 1. Hot fixes (do first)

| # | Problem | Why it matters | Effort |
|---|---|---|---|
| H1 | **Live Razorpay keys** are not set on the live site; test keys now turn online payment off. | Owners can't pay. | You: 5 min in Vercel |
| H2 | **Run migrations on Supabase** (`billing.0008`, `billing.0009`, `accounts.0011`). | Without them, plan requests and live notifications fail. | You: 1 command |
| H3 | **Realtime env vars**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET` on the backend. | Without them the bell checks only every 30 seconds. | You: 5 min |
| H4 | **Duplicate listings**: one owner has three "Teaching coding (Free)" listings. | Confusing in the plan and offer pickers; looks broken. | **Done:** the add-listing steps warn when the name matches a listing you already have and link to it; My businesses marks same-name listings. Merging or deleting the extra copies is still up to the owner or an admin. |
| H5 | **Listing pickers** show only the name. | Owners with similar listings can't tell them apart. | **Done:** every owner picker shows a second line: category · status · plan. |
| H6 | **Reviews were invisible to owners.** | Owners didn't know about bad reviews. | **Done:** a Reviews page (sidebar and More) with a rating per listing and a public reply. Owners get a notification for each new review, and the reply shows under the review on the listing. |
| H7 | **Native select pickers** on Android used the phone's font and looked plain. | Looked unfinished next to the new fonts. | **Done** for owner screens (listing, plan, filters, offers, catalog, photos, support): a bottom sheet on phones and a dropdown on wider screens. Admin screens keep native selects. |
| H8 | **Cover photo**: owners already can, in **Photos → Set as cover / logo**, but it was hard to find. | The listing header stayed plain. | **Done:** the listing editor links straight to Photos. |

## 2. Make the listing feel complete (next)

| Feature | Seen on | Notes |
|---|---|---|
| **Website / online shop link** | Google, Justdial, Yelp | **Done in this change.** |
| **Social links**: Instagram, Facebook, YouTube, Google Maps | Google, Justdial | One small "links" list on the listing. |
| **Map pin**: exact location and a "Directions" button | Google | `lat` and `lng` fields exist; needs a picker and the button. |
| **Highlights / attributes**: "Women-owned", "Parking", "Card / UPI accepted", "Home delivery", "Wheelchair access" | Google attributes, Yelp highlights | Per category, as checkboxes. |
| **FAQ**: owner writes questions and answers | Google Q&A, Justdial | Cuts repeat calls. |
| **Reply to reviews** and a rating summary on the dashboard | Google, Yelp, Justdial | **Done** (H6). |
| **Portfolio / past work**: before-and-after photos with captions | Yelp portfolio | For salons, interiors, tutors and repairs. |
| **Certificates and licences**: upload proof such as a FSSAI, medical or trade licence for a "Licence checked" badge | Yelp verified licence | Admin checks it, like a claim. |
| **Year started, team size, languages spoken** | Justdial, Google | Builds trust and helps with Gujarati, Hindi and English customers. |
| **Price list / menu PDF** | Justdial catalogue | One file per listing. |
| **Holiday hours / "Closed today"** | Google special hours | A one-tap temporary close. |

## 3. Get owners leads, not just views

| Feature | Seen on | Notes |
|---|---|---|
| **Request a quote / enquiry form** | Yelp, Google | Residents send their need, area and time; it arrives in the owner's dashboard and on WhatsApp. |
| **Lead inbox** with status (new, called, won, lost) | Justdial, Yelp | Today calls and WhatsApp taps are only counted. |
| **Booking / appointment slots** | Google bookings | For clinics, salons and tutors. Later: pay a deposit with Razorpay. |
| **Weekly report on WhatsApp or email** | Google performance | "You had 42 views, 6 calls; your offer ends Sunday." |
| **Search terms that found you** | Google performance | From the search logs already stored. |
| **Compare with similar listings nearby** | Yelp | Completeness and photos relative to the area average. |

## 4. App-wide smoothness

| Item | Status |
|---|---|
| Live notifications (Supabase Realtime, Django token bridge) | Built; needs H2 and H3 on the live site. |
| **Live refresh of the open page** when a notification arrives (approval, payment, new request) | **Done in this change.** |
| **Phone push when the app is closed** (Web Push with VAPID keys) | Not built. Needs: VAPID keys (free, generated once), the `pywebpush` library (new dependency, needs your OK), a subscriptions table and a push handler in the service worker. Works on Android Chrome and on iPhone once the app is installed to the home screen. |
| Main JavaScript bundle is 563 kB | Split the admin and owner areas into lazy-loaded parts. |
| `backend/mysobo_backup.dump` is in git | It may contain personal data; move it out. |

## 5. Future ideas

- Verified resident reviews (only after a call or WhatsApp tap was logged).
- A "Near me now" open-now filter and a society-level directory ("businesses in my society").
- Owner team accounts (staff can reply to leads, but billing stays with the owner).
- Multi-branch businesses under one owner, with one plan.
- Festival campaigns: Diwali or Navratri offer templates, sent to followers.
- Follow a business: residents get its new offers.
- Gujarati voice search.
- Owner referral credit: invite another business and get a month of Pro.
- Public business mini-site: `mysobo.in/b/<name>`, shareable on WhatsApp, with a QR poster for the shop counter.
- GST invoice download for residents who book or pay through MYSOBO.

## Sources

- Google Business Profile: [services and bookings](https://support.google.com/business/answer/10515606?hl=en-GB), [features overview](https://wordstream.com/blog/google-business-profile-features), [FAQ](https://www.google.ca/business/faq/)
- Justdial: [listing basics](https://knowledgebase.bison.co.in/view_article.php?id=484), [free listing sites in India](https://www.henryharvin.com/blog/free-business-listing-sites-india/)
- Yelp for Business: [Highlights and Portfolio](https://techcrunch.com/2019/06/25/yelp-business-highlights/), [Verified License](https://searchengineland.com/?p=313473), [owner guide](https://www.brightlocal.com/learn/yelp-for-local-business-owners-a-guide-for-2022/)
