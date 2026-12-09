# Colorado Farm to Table store (sample)

`https://arkscreenprinting.com/cftt`: a sample fundraising store for Colorado Farm to Table (CFTT, Salida; coloradofarmtotable.org), built after their Executive Director said yes to seeing one (2026-12-09). It's a **sample**: the bag works and adds up shipping, but there's no checkout, and the page makes no requests at all. It's unlisted (`noindex`).

It's copied from the MedWheel sample (`../medwheel`, itself from `../suesgift`), so the files have the same jobs:

| What | File |
|---|---|
| Products, colours, prices, print placements, delivery | `catalog.mjs` |
| The handling fee and shipping rule every store uses | `../rules.mjs` |
| The page (React) | `app.jsx`, `icons.jsx`, `styles.css` |
| Draws a garment in any colour, with its prints | `render.js` |
| Garment templates (copied from medwheel) | `images/garments/` |
| Print artwork | `images/art/`, made by `tools/art.py` |
| Fonts: Literata and Mona Sans (SIL OFL) | `fonts/` |
| Bundles everything into `ark-site-review/cftt.html` | `build.mjs` (run by `npm run build`) |
| Tests | `tests/` (`npm test`) |

## The products

| Product | Garment | Front | Back |
|---|---|---|---|
| Farm to Table Wordmark Tee | Staple Tee 5001, Natural | Wordmark, center chest | Round mark, back of neck |
| Grow More. Give More. Feed More. Tee (volunteer wear) | Staple Tee 5001, Kelly Green | Round mark, left chest | The motto |
| Harvest Tee | Staple Tee 5001, Sage | The motto, left chest | The crops they grow |
| Farm to Table Wordmark Hoodie | AS Colour Stencil Hood 5102, Ecru | Wordmark | Round mark, below the hood |
| Grow More. Give More. Feed More. Hoodie (volunteer wear) | 5102, Pine Green | Round mark, left chest | The motto |
| Harvest Hoodie | 5102, Army | The motto, left chest | The crops they grow |
| Farm to Table Carrie Tote | Carrie Tote 1001, Cream | Round mark, name and motto | None |

Every product comes in every colour its garment does. On light garments the print is field green and harvest gold; on dark ones it switches to the one-colour white version (`<name>-white.webp`).

The artwork is typographic: the farm's seal logo couldn't be fetched when this was built (the build environment can't reach their Wix site or its image CDN), so nothing here copies it, and the round sunrise-over-the-rows mark is ARK's own draft. Every phrase comes from coloradofarmtotable.org (2026-12-09): the name, the motto "Grow More. Give More. Feed More.", "Since 1996", Salida, "Help feed Coloradans who are in need" (their Colorado Gives Day page) and the crops on their About page (cabbage, broccoli, sweet corn, acorn squash, zucchini). No event is named: Colorado Gives Day 2026 has passed and their site lists no other dated event. Swap in their real logo when they send it.

## Indexing and the footer credit

`STORE.indexable` is `false` (sample, noindex). `STORE.credit` is the footer credit every store carries. See `../README.md` for going live.

## Prices

Flat sample retail (Alex, 2026-11-28): tees $29.99, hoodies $79.99 (2XL–3XL +$3, 4XL–5XL +$5), totes $24.99 (front print only).

ARK's price behind each item by order quantity, from `node site-src/stores/tools/cost-table.mjs <ark-designer> site-src/stores/cftt site-src/stores/cftt/pricing` (2026-12-09). This repo is public, so the table leaves out ARK's margin and blank costs; the internal `pricing/pricing.csv`/`.pdf` are git-ignored and go to Alex only. The client's copy is `pricing/client-pricing.pdf` and `.csv`. Ink colors count the light-garment version (green + gold).

| Product | Ink colors | Qty | Premium: method | ARK price | Org keeps | Standard: method | ARK price | Org keeps |
|---|---|---|---|---|---|---|---|---|
| Farm to Table Wordmark Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 2 + 2 | 1–23 | digital | $22.29 | $7.70 | digital | $19.19 | $7.80 |
|  | 2 + 2 | 24–49 | screen | $18.54 | $11.45 | screen | $15.64 | $11.35 |
|  | 2 + 2 | 50–100 | screen | $16.80 | $13.19 | screen | $13.90 | $13.09 |
| Grow More. Give More. Feed More. Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 + 1 | 1–23 | digital | $26.97 | $3.02 | digital | $23.87 | $3.12 |
|  | 1 + 1 | 24–49 | screen | $15.45 | $14.54 | screen | $12.55 | $14.44 |
|  | 1 + 1 | 50–100 | screen | $14.44 | $15.55 | screen | $11.54 | $15.45 |
| Harvest Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 + 1 | 1–23 | digital | $25.70 | $4.29 | digital | $22.60 | $4.39 |
|  | 1 + 1 | 24–49 | screen | $15.45 | $14.54 | screen | $12.55 | $14.44 |
|  | 1 + 1 | 50–100 | screen | $14.44 | $15.55 | screen | $11.54 | $15.45 |
| Farm to Table Wordmark Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 2 + 2 | 1–23 | digital | $57.00 | $22.99 | digital | $46.00 | $22.99 |
|  | 2 + 2 | 24–49 | screen | $53.24 | $26.75 | screen | $41.94 | $27.05 |
|  | 2 + 2 | 50–100 | screen | $51.50 | $28.49 | screen | $40.20 | $28.79 |
| Grow More. Give More. Feed More. Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $61.80 | $18.19 | digital | $50.80 | $18.19 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Harvest Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $61.54 | $18.45 | digital | $50.54 | $18.45 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Farm to Table Carrie Tote<br>Premium AS Colour Carrie Tote, retail $24.99<br>Standard Liberty Bags 8501 Katelyn, retail $17.99 | 2 | 1–23 | digital | $18.49 | $6.50 | digital | $11.11 | $6.88 |
|  | 2 | 24–49 | screen | $17.95 | $7.04 | screen | $10.57 | $7.42 |
|  | 2 | 50–100 | screen | $16.94 | $8.05 | screen | $9.56 | $8.43 |

## Delivery

Ship-to-door only (Alex, 2026-11-27). Add store or event pickup only for a real store that wants to hand garments out.

## Remaking the artwork

```
python3 site-src/stores/cftt/tools/art.py <folder of TTFs>
```

The folder needs `Oswald[wght].ttf` and `Bitter-Italic[wght].ttf` (Google Fonts, SIL OFL, variable).

## Going live

Merging this to main deploys the page through Netlify at `/cftt` (unlisted). Only share the link once Alex has OK'd it.
