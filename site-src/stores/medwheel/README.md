# MedWheel store (sample)

`https://arkscreenprinting.com/medwheel`: a sample fundraising store for Medicine Wheel Trail Advocates (MedWheel, Colorado Springs; medwheel.org), built after their Executive Director said yes to seeing one (2026-12-09). It's a **sample**: the bag works and adds up shipping, but there's no checkout, and the page makes no requests at all. It's unlisted (`noindex`).

It's copied from the Sue's Gift sample (`../suesgift`), so the files have the same jobs:

| What | File |
|---|---|
| Products, colours, prices, print placements, delivery | `catalog.mjs` |
| The handling fee and shipping rule every store uses | `../rules.mjs` |
| The page (React) | `app.jsx`, `icons.jsx`, `styles.css` |
| Draws a garment in any colour, with its prints | `render.js` |
| Garment templates (copied from suesgift) | `images/garments/` |
| Print artwork | `images/art/`, made by `tools/art.py` |
| Fonts: Literata and Mona Sans (SIL OFL) | `fonts/` |
| Bundles everything into `ark-site-review/medwheel.html` | `build.mjs` (run by `npm run build`) |
| Tests | `tests/` (`npm test`) |

## The products

| Product | Garment | Front | Back |
|---|---|---|---|
| MedWheel Wordmark Tee | Staple Tee 5001, Natural | Wordmark, center chest | Round mark, back of neck |
| Trail Love Tee (event) | Staple Tee 5001, Forest Green | "Trail Love", left chest | Trail Love graphic |
| Build. Share. Protect. Tee | Staple Tee 5001, Army | Round mark, left chest | "Build. Share. Protect." |
| MedWheel Wordmark Hoodie | AS Colour Stencil Hood 5102, Black | Wordmark | Round mark, below the hood |
| Trail Love Hoodie (event) | 5102, Pine Green | "Trail Love", left chest | Trail Love graphic |
| Build. Share. Protect. Hoodie | 5102, Sand | Round mark, left chest | "Build. Share. Protect." |
| MedWheel Carrie Tote | Carrie Tote 1001, Cream | Round mark and wordmark | None |

Every product comes in every colour its garment does. On light garments the print is forest green and trail orange; on dark ones it switches to the one-colour white version (`<name>-white.webp`).

The artwork is typographic: medwheel.org's logo couldn't be fetched when this was built (the build environment can't reach the site), so nothing here copies their logo, and the round mark is ARK's own draft. Every phrase comes from medwheel.org (2026-12-09): the name, "Trail Love" (their recurring volunteer trail work days; the next one, at Stratton Open Space, is Dec 12), the mission "build, share and protect inspiring trail experiences", "Pikes Peak Region", "since 1991", and the values "Stewardship, Conservation, and Community". Swap in their real logo when they send it.

## Indexing and the footer credit

`STORE.indexable` is `false` (sample, noindex). `STORE.credit` is the footer credit every store carries. See `../README.md` for going live.

## Prices

Flat sample retail (Alex, 2026-11-28): tees $29.99, hoodies $79.99 (2XL–3XL +$3, 4XL–5XL +$5), totes $24.99 (front print only).

ARK's price behind each item by order quantity, from `node site-src/stores/tools/cost-table.mjs <ark-designer> site-src/stores/medwheel site-src/stores/medwheel/pricing` (2026-12-09). This repo is public, so the table leaves out ARK's margin and blank costs; the internal `pricing/pricing.csv`/`.pdf` are git-ignored and go to Alex only. The client's copy is `pricing/client-pricing.pdf` and `.csv`. Ink colors count the light-garment version (green + orange).

| Product | Ink colors | Qty | Premium: method | ARK price | Org keeps | Standard: method | ARK price | Org keeps |
|---|---|---|---|---|---|---|---|---|
| MedWheel Wordmark Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 2 + 2 | 1–23 | digital | $21.59 | $8.40 | digital | $18.49 | $8.50 |
|  | 2 + 2 | 24–49 | screen | $18.54 | $11.45 | screen | $15.64 | $11.35 |
|  | 2 + 2 | 50–100 | screen | $16.80 | $13.19 | screen | $13.90 | $13.09 |
| Trail Love Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 + 1 | 1–23 | digital | $24.02 | $5.97 | digital | $20.92 | $6.07 |
|  | 1 + 1 | 24–49 | screen | $15.45 | $14.54 | screen | $12.55 | $14.44 |
|  | 1 + 1 | 50–100 | screen | $14.44 | $15.55 | screen | $11.54 | $15.45 |
| Build. Share. Protect. Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 + 1 | 1–23 | digital | $26.19 | $3.80 | digital | $23.09 | $3.90 |
|  | 1 + 1 | 24–49 | screen | $15.45 | $14.54 | screen | $12.55 | $14.44 |
|  | 1 + 1 | 50–100 | screen | $14.44 | $15.55 | screen | $11.54 | $15.45 |
| MedWheel Wordmark Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $56.33 | $23.66 | digital | $45.33 | $23.66 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Trail Love Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $58.74 | $21.25 | digital | $47.74 | $21.25 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Build. Share. Protect. Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 2 + 2 | 1–23 | digital | $61.02 | $18.97 | digital | $50.02 | $18.97 |
|  | 2 + 2 | 24–49 | screen | $53.24 | $26.75 | screen | $41.94 | $27.05 |
|  | 2 + 2 | 50–100 | screen | $51.50 | $28.49 | screen | $40.20 | $28.79 |
| MedWheel Carrie Tote<br>Premium AS Colour Carrie Tote, retail $24.99<br>Standard Liberty Bags 8501 Katelyn, retail $17.99 | 2 | 1–23 | digital | $19.39 | $5.60 | digital | $12.01 | $5.98 |
|  | 2 | 24–49 | screen | $17.95 | $7.04 | screen | $10.57 | $7.42 |
|  | 2 | 50–100 | screen | $16.94 | $8.05 | screen | $9.56 | $8.43 |

## Delivery

Ship-to-door only (Alex, 2026-11-27). Add store or event pickup only for a real store that wants to hand garments out.

## Remaking the artwork

```
python3 site-src/stores/medwheel/tools/art.py <folder of TTFs>
```

The folder needs `Oswald[wght].ttf` and `Bitter-Italic[wght].ttf` (Google Fonts, SIL OFL, variable).

## Going live

Merging this to main deploys the page through Netlify at `/medwheel` (unlisted).
