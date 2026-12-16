# Expedition Discovery Foundation store (sample)

`https://arkscreenprinting.com/expeds`: a sample fundraising store for Expedition Discovery Foundation (Dillon, Colorado; expeds.org), built after their President said yes to seeing one (2026-12-15). It's a **sample**: the bag works and adds up shipping, but there's no checkout, and the page makes no requests at all. It's unlisted (`noindex`).

It's copied from the Colorado Farm to Table sample (`../cftt`, itself from `../medwheel` and `../suesgift`), so the files have the same jobs:

| What | File |
|---|---|
| Products, colours, prices, print placements, delivery | `catalog.mjs` |
| The handling fee and shipping rule every store uses | `../rules.mjs` |
| The page (React) | `app.jsx`, `icons.jsx`, `styles.css` |
| Draws a garment in any colour, with its prints | `render.js` |
| Garment templates (copied from cftt) | `images/garments/` |
| The foundation's own logo, from the header of expeds.org (500 × 279 px, pulled 2026-12-16), in the page header, hero and footer, plus the same shapes in white for the dark mission panel | `images/brand/expeds-logo.webp`, `images/brand/expeds-logo-white.webp` |
| Topography-lines backdrop from the Zephyr Atlas design system, tinted to the foundation's blue | `images/brand/topography.webp` |
| Print artwork | `images/art/`, made by `tools/art.py` |
| Fonts: Instrument Serif, Inter Tight and JetBrains Mono (SIL OFL), from the Zephyr Atlas design system | `fonts/` |
| Bundles everything into `ark-site-review/expeds.html` | `build.mjs` (run by `npm run build`) |
| Tests | `tests/` (`npm test`) |

## The look

Styled on **Zephyr Atlas** (`norwind.zip` in ARK's UI design library, chosen 2026-12-15): an editorial cartographic system with warm parchment, hairline ink rules, Instrument Serif headlines, Inter Tight text and uppercase JetBrains Mono labels. Its topographic map lines suit a foundation built around expeditions. Its prism accents are swapped for the foundation's own blue, `#1a5e95` (the theme colour of expeds.org).

## The products

| Product | Garment | Front | Back |
|---|---|---|---|
| Expedition Discovery Foundation Logo Tee | Staple Tee 5001, White | Their logo, left chest | Their logo, full back |
| Expedition Discovery Foundation Logo Hoodie | Stencil Hood 5102, White | Their logo, left chest | Their logo, full back |
| Expedition Discovery Foundation Logo Tote | Carrie Tote 1001, Cream | Their logo | None |
| Expedition Discovery Foundation Tee | Staple Tee 5001, White | Wordmark with Dillon, Colorado, center chest | Name, back of neck |
| First Responders & Wounded Veterans Tee (mission) | Staple Tee 5001, Navy | Name, left chest | Their line "Enriching the lives of first responders & wounded veterans through adventure and conservation." |
| Expeditions Tee (mission) | Staple Tee 5001, Bone | Name, left chest | Their three programs |
| Expedition Discovery Foundation Hoodie | Stencil Hood 5102, Bone | Wordmark, center chest | Name, below the hood |
| First Responders & Wounded Veterans Hoodie (mission) | 5102, Navy | Name, left chest | Their line |
| Expeditions Hoodie (mission) | 5102, Petrol Blue | Name, left chest | Their three programs |
| Expedition Discovery Foundation Tote | Carrie Tote 1001, Cream | Wordmark | None |

Every product comes in every colour its garment does. On light garments the print is the foundation's blue and near-black; on dark ones it switches to the one-colour white version (`<name>-white.webp`).

The three Logo products print the foundation's own logo from the header of expeds.org (Alex, 2026-12-16): its two colours (navy and blue) on light garments, and the same shapes in one-colour white on dark ones (`images/art/logo.webp`, `logo-white.webp`). The site's file is only 500 × 279 px, so the print art is upscaled (Lanczos, light sharpening, nothing redrawn); for production, ask for their original artwork. The pricing table counts it as 2 spot colors (`spotColours: 2`), and the logo tee and hoodie waive the extra-location fee (`waiveExtraLocationFee`). The other designs are text only: ARK never draws its own logo for an organization (Alex, 2026-12-09). Every phrase and fact comes from expeds.org (2026-12-15): the name, Dillon, Colorado, the line at the top of their home page, their three programs (Whitewater Expedition Training, Fly Fishing Expedition Program, Family Expeditions), the mission (nature-based whitewater expeditions for veterans and first responders with PTSD, with the skills and certifications to work at a whitewater outfitter), their registered 501(c)(3) status and "fully funded educational expedition" (their Donate page). No event is named: their site lists no dated event.

## Indexing and the footer credit

`STORE.indexable` is `false` (sample, noindex). `STORE.credit` is the footer credit every store carries. See `../README.md` for going live.

## Prices

Flat sample retail (Alex, 2026-11-28): tees $29.99, hoodies $79.99 (2XL–3XL +$3, 4XL–5XL +$5), totes $24.99 (front print only).

ARK's price behind each item by order quantity, from `node site-src/stores/tools/cost-table.mjs <ark-designer> site-src/stores/expeds site-src/stores/expeds/pricing` (2026-12-16). Each tier shows the cheaper of digital and screen print. This repo is public, so the table leaves out ARK's margin and blank costs; the internal `pricing/pricing.csv`/`.pdf` are git-ignored and go to Alex only. The client's copy is `pricing/client-pricing.pdf` and `.csv`. Ink colors count each product's default garment colour.

| Product | Ink colors | Qty | Premium: method | ARK price | Org keeps | Standard: method | ARK price | Org keeps |
|---|---|---|---|---|---|---|---|---|
| Expedition Discovery Foundation Logo Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 2 (redrawn) + 2 (redrawn) | 1–23 | digital | $20.93 | $9.06 | digital | $17.83 | $9.16 |
|  | 2 (redrawn) + 2 (redrawn) | 24–49 | screen | $18.54 | $11.45 | screen | $15.64 | $11.35 |
|  | 2 (redrawn) + 2 (redrawn) | 50–100 | screen | $16.80 | $13.19 | screen | $13.90 | $13.09 |
| Expedition Discovery Foundation Logo Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 2 (redrawn) + 2 (redrawn) | 1–23 | digital | $58.34 | $21.65 | digital | $47.34 | $21.65 |
|  | 2 (redrawn) + 2 (redrawn) | 24–49 | screen | $53.24 | $26.75 | screen | $41.94 | $27.05 |
|  | 2 (redrawn) + 2 (redrawn) | 50–100 | screen | $51.50 | $28.49 | screen | $40.20 | $28.79 |
| Expedition Discovery Foundation Logo Tote<br>Premium AS Colour Carrie Tote, retail $24.99<br>Standard Liberty Bags 8501 Katelyn, retail $17.99 | 2 (redrawn) | 1–23 | digital | $18.72 | $6.27 | digital | $11.34 | $6.65 |
|  | 2 (redrawn) | 24–49 | screen | $17.95 | $7.04 | screen | $10.57 | $7.42 |
|  | 2 (redrawn) | 50–100 | screen | $16.94 | $8.05 | screen | $9.56 | $8.43 |
| Expedition Discovery Foundation Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 2 + 1 | 1–23 | digital | $21.85 | $8.14 | digital | $18.75 | $8.24 |
|  | 2 + 1 | 24–49 | screen | $16.99 | $13.00 | screen | $14.09 | $12.90 |
|  | 2 + 1 | 50–100 | screen | $15.62 | $14.37 | screen | $12.72 | $14.27 |
| First Responders & Wounded Veterans Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 + 1 | 1–23 | digital | $24.02 | $5.97 | digital | $20.92 | $6.07 |
|  | 1 + 1 | 24–49 | screen | $15.45 | $14.54 | screen | $12.55 | $14.44 |
|  | 1 + 1 | 50–100 | screen | $14.44 | $15.55 | screen | $11.54 | $15.45 |
| Expeditions Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 2 + 2 | 1–23 | digital | $25.83 | $4.16 | digital | $22.73 | $4.26 |
|  | 2 + 2 | 24–49 | screen | $18.54 | $11.45 | screen | $15.64 | $11.35 |
|  | 2 + 2 | 50–100 | screen | $16.80 | $13.19 | screen | $13.90 | $13.09 |
| Expedition Discovery Foundation Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 2 + 1 | 1–23 | digital | $56.61 | $23.38 | digital | $45.61 | $23.38 |
|  | 2 + 1 | 24–49 | screen | $51.69 | $28.30 | screen | $40.39 | $28.60 |
|  | 2 + 1 | 50–100 | screen | $50.32 | $29.67 | screen | $39.02 | $29.97 |
| First Responders & Wounded Veterans Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $58.74 | $21.25 | digital | $47.74 | $21.25 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Expeditions Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $61.33 | $18.66 | digital | $50.33 | $18.66 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Expedition Discovery Foundation Tote<br>Premium AS Colour Carrie Tote, retail $24.99<br>Standard Liberty Bags 8501 Katelyn, retail $17.99 | 2 | 1–23 | digital | $17.74 | $7.25 | digital | $10.36 | $7.63 |
|  | 2 | 24–49 | digital | $17.74 | $7.25 | digital | $10.36 | $7.63 |
|  | 2 | 50–100 | screen | $16.94 | $8.05 | screen | $9.56 | $8.43 |

## Delivery

Ship-to-door only (Alex, 2026-11-27). Add store or event pickup only for a real store that wants to hand garments out.

## Remaking the artwork

```
python3 site-src/stores/expeds/tools/art.py <folder of TTFs>
```

The folder needs `Oswald[wght].ttf` (Google Fonts, SIL OFL, variable).

## Going live

Merging this to main deploys the page through Netlify at `/expeds` (unlisted). Only share the link once Alex has OK'd it.
