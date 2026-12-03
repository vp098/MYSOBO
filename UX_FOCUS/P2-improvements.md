# P2: improvements

## 1. Dropdowns
Native `<select>` elements use the browser's default font, arrow and height, so they
look different from inputs next to them.
**Change:** the same font, 44px height, 8px corners, 1px border and a quiet chevron
as text inputs, in every theme.

## 2. One type system everywhere
Admin tables, listings and offers still mix weights 700/800 and a few hard-coded sizes.
**Change:** use the type tokens (sans for UI, serif only for page headings), cap dashboard text at 600.

## 3. Offer cards
Offer cards stack the business, title, badge, dates and actions without a clear order.
**Change:** title, then the status chip, then the business, then "Valid till 12 Dec"
on one line, with the actions at the bottom.

## 4. More section (mobile)
Approved requests, services and products, photos, plans and bills, invoices, profile
and help each use slightly different headings and spacing.
**Change:** one page header (title + optional single-line note) and one card style.

## 5. Speed
The app shows a splash screen even when the session is already cached, and some pages
load data one request after another.
**Change:** skip the splash when cached data exists. Load route code on demand.
Remove unused packages.
