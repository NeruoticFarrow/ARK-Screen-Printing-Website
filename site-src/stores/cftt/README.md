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
| The farm's own seal logo, from the header of coloradofarmtotable.org (file sent by Alex, 2026-12-09; white corners made transparent), shown in the page header and footer | `images/brand/cftt-logo.webp` |
| Print artwork | `images/art/`, made by `tools/art.py` |
| Fonts: Fraunces and Inter (SIL OFL), from the Verdara design system | `fonts/` |
| Bundles everything into `ark-site-review/cftt.html` | `build.mjs` (run by `npm run build`) |
| Tests | `tests/` (`npm test`) |

## The look

Styled on **Verdara** from ARK's UI design library (`/mnt/project-files/UI Design Library/verdara.zip`, chosen 2026-12-09): an editorial sustainability-journal system with a parchment canvas, Fraunces headlines, Inter text, moss-ink and ochre solid tiles and pill buttons. It's the library's closest match to the farm's own look (green and Georgia serif on coloradofarmtotable.org). Verdara's petal seal ornament is left out, since the store shows no mark that isn't the farm's own.

## The products

| Product | Garment | Front | Back |
|---|---|---|---|
| Colorado Farm to Table Logo Tee | Staple Tee 5001, Natural | Their seal logo, full color, left chest | Their seal logo, full back |
| Colorado Farm to Table Logo Hoodie | 5102, Pine Green | Their seal logo, full color, left chest | Their seal logo, full back |
| Colorado Farm to Table Logo Tote | Carrie Tote 1001, Cream | Their seal logo, full color | None |
| Colorado Farm to Table Tee | Staple Tee 5001, Natural | Wordmark, center chest | Name, back of neck |
| Grow More. Give More. Feed More. Tee (volunteer wear) | Staple Tee 5001, Kelly Green | Name, left chest | The motto |
| Crops Tee | Staple Tee 5001, Sage | The motto, left chest | The crops they grow |
| Colorado Farm to Table Hoodie | AS Colour Stencil Hood 5102, Ecru | Wordmark | Name, below the hood |
| Grow More. Give More. Feed More. Hoodie (volunteer wear) | 5102, Pine Green | Name, left chest | The motto |
| Crops Hoodie | 5102, Army | The motto, left chest | The crops they grow |
| Colorado Farm to Table Tote | Carrie Tote 1001, Cream | Name and motto | None |

Every product comes in every colour its garment does. On light garments the print is green and gold; on dark ones it switches to the one-colour white version (`<name>-white.webp`).

The artwork is text only. ARK never draws its own logo for an organization (Alex, 2026-12-09), and the farm's seal logo couldn't be fetched when this was built (the build environment can't reach their Wix site or its image CDN), The page header and footer show their real seal logo (`images/brand/cftt-logo.webp`), from their site's header, and the three Logo products print it in full color (`images/art/seal.webp`). That file is their 242 × 208 px header logo upscaled 4× (Lanczos, light sharpening, nothing redrawn; Alex, 2026-12-09); for production, ask for their original artwork. The pricing table counts it as 6 spot colors if redrawn for screen print, and the logo tee and hoodie waive the extra-location fee (`waiveExtraLocationFee`; Alex, 2026-12-09). Every phrase and fact comes from coloradofarmtotable.org (2026-12-09): the name, the motto "Grow More. Give More. Feed More.", "Since 1996", Salida, the mission sentence, "Help feed Coloradans who are in need" (their Colorado Gives Day page), "We grow and harvest over 100,000 pounds of healthy vegetables every year, with the help of volunteers." (their Impact page) and the crops on their About page (cabbage, broccoli, sweet corn, acorn squash, zucchini). No event is named: Colorado Gives Day 2026 has passed and their site lists no other dated event.

## Indexing and the footer credit

`STORE.indexable` is `false` (sample, noindex). `STORE.credit` is the footer credit every store carries. See `../README.md` for going live.

## Prices

Flat sample retail (Alex, 2026-11-28): tees $29.99, hoodies $79.99 (2XL–3XL +$3, 4XL–5XL +$5), totes $24.99 (front print only).

ARK's price behind each item by order quantity, from `node site-src/stores/tools/cost-table.mjs <ark-designer> site-src/stores/cftt site-src/stores/cftt/pricing` (2026-12-09). This repo is public, so the table leaves out ARK's margin and blank costs; the internal `pricing/pricing.csv`/`.pdf` are git-ignored and go to Alex only. The client's copy is `pricing/client-pricing.pdf` and `.csv`. Ink colors count the light-garment version (green + gold).

| Product | Ink colors | Qty | Premium: method | ARK price | Org keeps | Standard: method | ARK price | Org keeps |
|---|---|---|---|---|---|---|---|---|
| Colorado Farm to Table Logo Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 6 (redrawn) + 6 (redrawn) | 1–23 | digital | $23.04 | $6.95 | digital | $19.94 | $7.05 |
|  | 6 (redrawn) + 6 (redrawn) | 24–49 | digital | $23.04 | $6.95 | digital | $19.94 | $7.05 |
|  | 6 (redrawn) + 6 (redrawn) | 50–100 | digital | $23.04 | $6.95 | digital | $19.94 | $7.05 |
| Colorado Farm to Table Logo Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 6 (redrawn) + 6 (redrawn) | 1–23 | digital | $58.63 | $21.36 | digital | $47.63 | $21.36 |
|  | 6 (redrawn) + 6 (redrawn) | 24–49 | digital | $58.63 | $21.36 | digital | $47.63 | $21.36 |
|  | 6 (redrawn) + 6 (redrawn) | 50–100 | digital | $58.63 | $21.36 | digital | $47.63 | $21.36 |
| Colorado Farm to Table Logo Tote<br>Premium AS Colour Carrie Tote, retail $24.99<br>Standard Liberty Bags 8501 Katelyn, retail $17.99 | 6 (redrawn) | 1–23 | digital | $19.13 | $5.86 | digital | $11.75 | $6.24 |
|  | 6 (redrawn) | 24–49 | digital | $19.13 | $5.86 | digital | $11.75 | $6.24 |
|  | 6 (redrawn) | 50–100 | digital | $19.13 | $5.86 | digital | $11.75 | $6.24 |
| Colorado Farm to Table Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 2 + 2 | 1–23 | digital | $22.38 | $7.61 | digital | $19.28 | $7.71 |
|  | 2 + 2 | 24–49 | screen | $18.54 | $11.45 | screen | $15.64 | $11.35 |
|  | 2 + 2 | 50–100 | screen | $16.80 | $13.19 | screen | $13.90 | $13.09 |
| Grow More. Give More. Feed More. Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 + 1 | 1–23 | digital | $26.61 | $3.38 | digital | $23.51 | $3.48 |
|  | 1 + 1 | 24–49 | screen | $15.45 | $14.54 | screen | $12.55 | $14.44 |
|  | 1 + 1 | 50–100 | screen | $14.44 | $15.55 | screen | $11.54 | $15.45 |
| Crops Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 + 1 | 1–23 | digital | $24.41 | $5.58 | digital | $21.31 | $5.68 |
|  | 1 + 1 | 24–49 | screen | $15.45 | $14.54 | screen | $12.55 | $14.44 |
|  | 1 + 1 | 50–100 | screen | $14.44 | $15.55 | screen | $11.54 | $15.45 |
| Colorado Farm to Table Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 2 + 2 | 1–23 | digital | $57.04 | $22.95 | digital | $46.04 | $22.95 |
|  | 2 + 2 | 24–49 | screen | $53.24 | $26.75 | screen | $41.94 | $27.05 |
|  | 2 + 2 | 50–100 | screen | $51.50 | $28.49 | screen | $40.20 | $28.79 |
| Grow More. Give More. Feed More. Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $61.33 | $18.66 | digital | $50.33 | $18.66 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Crops Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 + 1 | 1–23 | digital | $60.76 | $19.23 | digital | $49.76 | $19.23 |
|  | 1 + 1 | 24–49 | screen | $50.15 | $29.84 | screen | $38.85 | $30.14 |
|  | 1 + 1 | 50–100 | screen | $49.14 | $30.85 | screen | $37.84 | $31.15 |
| Colorado Farm to Table Tote<br>Premium AS Colour Carrie Tote, retail $24.99<br>Standard Liberty Bags 8501 Katelyn, retail $17.99 | 2 | 1–23 | digital | $17.26 | $7.73 | digital | $9.88 | $8.11 |
|  | 2 | 24–49 | digital | $17.26 | $7.73 | digital | $9.88 | $8.11 |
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
