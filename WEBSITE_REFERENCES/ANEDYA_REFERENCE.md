# anedya.io

IoT cloud platform. Checked in a browser on 3 Dec 2026 (computed styles).

## Measured

| Property | Value |
|---|---|
| Fonts | Manrope (headings and text), Urbanist (base) — two geometric sans faces |
| Section heading | Manrope 500, about 37px, line-height 1.1 |
| Body text | Manrope 300, 18px, line-height 1.5, +0.3px tracking |
| Colours | Deep navy ink `#0B081D`, white, one bright accent blue `#1FA2FF` |
| Buttons | 5px corners, 15 × 20px padding, 600 weight; filled blue for "Get Started", outlined for the second action |
| Content width | 1024px |
| Hero | Dark full-width band, centred headline with a rotating word, short sub-line, two buttons, a code panel below |

## Structure

Logo left · Resource / Use Cases / Pricing / Contact · Sign in link + Get Started
button right. Then: customer logos → three feature blocks with one line icon
each → numbered 01/02/03 steps → three big numbers → numbered FAQ → closing
call to action → footer.

## Ideas for MYSOBO

1. Numbered 01/02/03 steps for "how it works" (search, check the verified badge, call).
2. A light text weight (300) for long lead sentences under headings, at 17–18px.
3. One accent colour used only on the primary button and links (ours: green).
4. "Sign in" as a text link next to one filled button in the top bar.
5. FAQ numbered and left-aligned, each answer two lines.

## Avoid

The dark hero with glowing gradients, the rotating headline word and the code
panel. They suit a developer product, not a neighbourhood directory.

## Re-checked on 3 Dec 2026 and applied

Re-checked with the browser's computed styles: headings (h2/h3) and the nav use
**Manrope** (weights 300–800 loaded); `body` and some small paragraphs use
**Urbanist**. Manrope is the face that gives Anedya its look, so the MySobo
**website only** (`/sobo`, `frontend/src/site/`) now uses Manrope for Latin text
and headings, with Hind Vadodara / Hind for Gujarati and Hindi letters. The app
keeps its own fonts (Hanken Grotesk, Newsreader, Hind Vadodara). Manrope is free (SIL Open Font License, Google Fonts).
