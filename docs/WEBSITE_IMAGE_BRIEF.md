# MYSOBO website: image brief

The website (`/sobo`) has **15 photo slots** and **1 optional mascot slot**. Until a photo is added, each slot shows a designed fallback (product UI, a typographic panel or a quiet tile), so nothing looks broken or "placeholder".

## How to add a photo (no code change)

1. Export the image as **WebP**, quality about 80, under **350 KB** (the hero and skyline images may go up to 500 KB).
2. Name it exactly as in the table, for example `hero-street.webp`.
3. Put it in `frontend/public/site/photos/`.
4. Add the name (without `.webp`) to `frontend/public/site/photos/photos.json`:
   ```json
   { "available": ["hero-street", "news-lead"] }
   ```
5. Commit and deploy. The slot switches from its fallback to the photo.

The mascot goes to `frontend/public/site/mascots/family.webp`, and you add `"mascot-family"` to the same `available` list.

## Art direction (applies to every image)

- **Real South Bopal / Bopal–Ghuma / Ahmedabad West.** Recognisable local texture: society gates, tree-lined internal roads, kirana counters, Gujarati signboards, scooters, neem and gulmohar trees. No generic "Indian city" stock.
- **Real people where possible, with written consent.** Do not show children's faces without parental consent; back views or hands are fine.
- **Light:** natural, warm and soft. Golden hour, open shade or overcast. No harsh flash and no HDR.
- **Grade:** slightly muted and warm, with true whites. Greens lean deep (towards the forest-green `#0F2E1E`). No oversaturated teal-orange looks or heavy filters.
- **Composition:** leave calm negative space; the site places UI cards over the hero and business images. Keep the main subject out of the "keep quiet" areas noted below.
- **Avoid:** posed thumbs-up shots, people smiling into the lens while holding a phone, visible brand logos (except a business's own signage, with permission), text overlays, watermarks, AI artefacts such as warped hands or gibberish signboards.
- **If you use AI generation:** use it only to *brief* a photographer or as a temporary reference. Before launch, replace it with real photography of real places. Every prompt below ends with the same style tail:
  > *documentary photograph, natural light, 35mm lens, shallow depth of field, muted warm colour grade, realistic skin and textures, no text, no logos, no watermark*

## Slots

| # | File name | Section on page | Aspect / export size | Where it shows |
|---|---|---|---|---|
| 1 | `hero-street` | Hero (first screen) | **4:5**, 1600 × 2000 | Right column on desktop, full width under the headline on mobile. Two small UI cards float over the top-right and bottom-left corners. |
| 2 | `explore-market` | 01 · Explore | **4:5**, 1200 × 1500 | Tall left panel beside the 12 category tiles (cropped landscape on mobile) |
| 3 | `news-lead` | 03 · What's new (lead story) | **16:10**, 1600 × 1000 | Large cover of the lead news card |
| 4 | `community-walk` | 04 · Community mosaic | **4:5**, 1200 × 1500 | Tile 1 |
| 5 | `community-kids` | 04 · Community mosaic | **4:5**, 1200 × 1500 | Tile 2 (offset lower) |
| 6 | `community-seniors` | 04 · Community mosaic | **4:5**, 1200 × 1500 | Tile 3 |
| 7 | `community-garba` | 04 · Community mosaic | **4:5**, 1200 × 1500 | Tile 4 (offset lower) |
| 8 | `trust-clinic` | 05 · Trust (sample profile cover) | **2:1**, 1600 × 800 | Cover strip of the sample business profile card |
| 9 | `business-owner` | 06 · For businesses (dark section) | **4:5**, 1200 × 1500 | Background behind the phone dashboard mock; the phone covers the right ~45 % |
| 10 | `life-morning` | 07 · A day in South Bopal | **3:4**, 1200 × 1600 | Carousel card 1 (morning) |
| 11 | `life-errands` | 07 | **3:4**, 1200 × 1600 | Card 2 (mid-morning) |
| 12 | `life-lunch` | 07 | **3:4**, 1200 × 1600 | Card 3 (afternoon) |
| 13 | `life-evening` | 07 | **3:4**, 1200 × 1600 | Card 4 (evening) |
| 14 | `life-night` | 07 | **3:4**, 1200 × 1600 | Card 5 (night) |
| 15 | `final-skyline` | Final call-to-action band | **21:9**, 2400 × 1030 | Full-width background, darkened by a forest-green overlay, with centred white text over it |
| M | `mascot-family` (`/site/mascots/family.webp`) | 04 · Community, above the quote | **1:1**, 1200 × 1200, **transparent** | Small (max 240 px wide). Used once on the whole site. |

## Brief per slot

### 1. `hero-street`: the neighbourhood, right now
- **Subject:** a calm, tree-lined internal road in a South Bopal society or a lane with shops at golden hour. One or two residents are naturally in frame (a woman on a scooter, a man carrying a vegetable bag), small in the frame, not posing.
- **Composition:** vertical. Eye-level or slightly elevated, with the road leading in from the bottom-centre. **Keep the top-right and bottom-left corners quiet** (sky, foliage or wall), because UI cards sit there.
- **Photography brief:** shoot 5:30–6:30 pm, facing away from the sun, 35 mm, f/2.8.
- **Prompt:** *Tree-lined residential lane in South Bopal, Ahmedabad at golden hour, low-rise apartment society gate and neem trees, a woman riding a scooter in the mid-distance, warm evening light filtering through leaves, quiet and safe neighbourhood feel, vertical composition, calm sky top-right* + style tail.

### 2. `explore-market`: everyday local commerce
- **Subject:** a well-kept kirana or fruit-and-vegetable stall, with the shopkeeper serving a customer. Produce is colourful but orderly.
- **Composition:** vertical, a three-quarter angle across the counter, with the hands and the exchange in the middle third.
- **Prompt:** *Neighbourhood kirana store counter in Ahmedabad, shopkeeper handing a paper bag to a customer, neatly stacked shelves, handwritten price board out of focus, warm daylight, vertical* + style tail.

### 3. `news-lead`: the lead story image
- **Subject:** matches the lead story. For launch, use a society Navratri garba practice: rows of residents mid-step in the courtyard, under string lights.
- **Composition:** landscape, wide, from slightly above (a first-floor balcony). Motion blur on the dancers' hands is welcome.
- **Prompt:** *Residents practising garba in an apartment society courtyard in Ahmedabad in the evening, string lights overhead, traditional chaniya choli and kurtas, slight motion blur, photographed from a first-floor balcony, wide landscape* + style tail.

### 4. `community-walk`
- **Subject:** 3–5 neighbours on a morning walk, mixed ages, seen from behind or side-on, in a park or on a society walking track.
- **Composition:** vertical, early soft light with haze, and the group in the middle third.
- **Prompt:** *Small group of neighbours on an early morning walk in a South Bopal garden, soft hazy sunrise light, seen from behind, walking shoes and shawls, vertical* + style tail.

### 5. `community-kids`
- **Subject:** a children's weekend art table with hands, crayons and paper. **No identifiable children's faces.**
- **Composition:** vertical, top-down or a close 45° angle on hands and artwork.
- **Prompt:** *Top-down view of children's hands painting at a weekend art table in a society clubhouse, watercolours and crayons, natural window light, no faces, vertical* + style tail.

### 6. `community-seniors`
- **Subject:** 2–3 seniors sharing chai on a bench or otla, mid-conversation and laughing.
- **Composition:** vertical, eye-level and intimate, with late-afternoon light and cutting-chai glasses visible.
- **Prompt:** *Elderly Gujarati neighbours sharing cutting chai on a bench outside an apartment building, mid-conversation and laughing, late afternoon light, candid, vertical* + style tail.

### 7. `community-garba`
- **Subject:** a detail of garba: feet and swirling chaniya hems, or dandiya sticks.
- **Composition:** vertical, low angle, with motion and night lights in the background.
- **Prompt:** *Low-angle close-up of dancers' feet and swirling colourful chaniya choli hems during garba at night, dandiya sticks, bokeh string lights, vertical* + style tail.

### 8. `trust-clinic`: sample business cover
- **Subject:** the reception or exterior of a clean neighbourhood clinic, with no readable nameplate.
- **Composition:** a wide 2:1 crop. A logo badge overlaps the **bottom-left**, so keep that area plain.
- **Prompt:** *Bright, clean reception of a small neighbourhood paediatric clinic in Ahmedabad, plants, soft daylight, no readable text, wide horizontal* + style tail.
- If the profile becomes a real business, use their own photo, with permission.

### 9. `business-owner`: For businesses
- **Subject:** a local shop owner (a boutique, a bakery or a salon) standing inside their shop, glancing at their phone.
- **Composition:** vertical. **Place the owner on the left 55 %**, because a phone mock covers the right side. Moody interior light suits the dark section.
- **Prompt:** *Small boutique owner in Ahmedabad standing inside the shop, checking a phone with a slight smile, warm interior lights, shelves softly out of focus, subject on the left side of the frame, moody evening interior, vertical* + style tail.

### 10–14. A day in South Bopal (`life-*`)
Shoot all five as one series, with the same lens and grade, so the carousel reads as one story.

| File | Subject | Prompt (+ style tail) |
|---|---|---|
| `life-morning` | Chai and a newspaper at a tea stall, or a jogger in the society garden | *Early morning tea stall in South Bopal, steam rising from chai, a resident reading a Gujarati newspaper, soft blue-gold dawn light, vertical* |
| `life-errands` | A parent walking a child to a tuition class (back view) | *Parent and child walking towards a tuition class entrance in the morning, seen from behind, school bag, quiet lane, vertical* |
| `life-lunch` | A tiffin being packed in a home kitchen or by a local tiffin service | *Hands packing a steel tiffin with Gujarati thali food in a home kitchen, overhead daylight, vertical* |
| `life-evening` | Families in a garden or by a lake at sunset | *Families relaxing in a South Bopal garden at sunset, children playing in the background, long shadows, vertical* |
| `life-night` | A lit-up food street or a shop with glowing signage | *Evening street food stalls lit up in Bopal, warm bulbs, people ordering, gentle bokeh, vertical* |

### 15. `final-skyline`: closing band
- **Subject:** a wide view of South Bopal from a high-rise terrace at dusk: rooftops, trees and lit windows.
- **Composition:** ultra-wide 21:9 with the horizon in the lower third. It is darkened by an overlay, so you need shape and lights, not detail. Keep the centre calm, because white text sits over it.
- **Prompt:** *Panoramic view over South Bopal, Ahmedabad from a high-rise terrace at blue hour, low-rise rooftops and trees, scattered warm window lights, calm sky, horizon in lower third, ultra-wide* + style tail.

### M. `mascot-family` (optional)
- **What is needed:** the final official **MySOBO family** character artwork from the brand team: the whole family in one friendly group pose, consistent with the logo greens.
- **Format:** transparent WebP or PNG, 1200 × 1200, with the characters filling about 85 % of the frame and no background plate.
- **Usage rule:** it appears once (the Community section), small. The rest of the site stays photographic. Only the old "Mithu" parrot exists in the repo history, so this needs new artwork.

## Priority if you can only do a few

1. `hero-street` (first impression)
2. `community-walk`, `community-seniors`, `community-garba`, `community-kids` (the mosaic looks emptiest without them)
3. `final-skyline`
4. `business-owner`
5. The rest
