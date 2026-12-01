# Ninjaleesa store (sample)

`https://arkscreenprinting.com/ninjaleesa`: a print-on-demand merch store for Jaleesa Himka ("Ninjaleesa"), the Colorado Springs ninja athlete (American Ninja Warrior 15–17; at 15, the youngest woman to clear the Jumping Spider, per KRDO, 2023-08-29). It replaces her current Jotform order form (form.jotform.com/savageoutlawcustoms/ninjaleesa-order-form, read 2026-12-01), which lists 40 items: every logo color on every blank as its own line. Here each product is one design on one blank, and the buyer picks the garment color, the logo color and the size.

It's a **sample**: the bag works and adds up shipping, but there's no checkout, and the page makes no requests at all. It's unlisted (`noindex`). When Jaleesa OKs it, the checkout follows the RMPC store's (`../rmpc/README.md`), and the go-live steps are in `../README.md`.

Built on the Sue's Gift store (`../suesgift`, itself from `../bots`), so the files have the same jobs:

| What | File |
|---|---|
| Products, colours, logo inks, prices, print placements, delivery | `catalog.mjs` |
| The handling fee and shipping rule every store uses | `../rules.mjs` |
| The page (React) | `app.jsx`, `icons.jsx`, `styles.css` |
| Draws a garment in any colour, with its prints tinted in any ink | `render.js` |
| Garment templates: tee and Stencil Hood copied from suesgift; Wo's Maple Tee 4001, Wo's Mali Racerback 4013 (front only: AS Colour shoots its back in black only), Youth Staple Tee 3006 and Youth Relax Hood 3037 (grey marle as the light photo; it only comes in Athletic Heather and Black) made by `tools/garment-maps.mjs <photos>` from AS Colour's 1280 px photos (the cdn11.bigcommerce.com URLs in ark-designer's `products.ts`), scaled to 1000 | `images/garments/` |
| Her logo as two white masks, the wordmark and the hanging figure, made by `tools/art.py` from the silver-on-black mockup on her form | `images/art/` |
| Fonts: Bricolage Grotesque, Inter and JetBrains Mono (SIL OFL) | `fonts/` |
| Bundles everything into `ark-site-review/ninjaleesa.html` | `build.mjs` (run by `npm run build`) |
| Tests | `tests/` (`npm test`) |

The look is Boldcase from ARK's design library: warm paper surfaces, hairline ink borders on every tile, tight Bricolage Grotesque display type over Inter, JetBrains Mono for the small uppercase labels, and flat tiles in one pop color, with Boldcase's accents swapped for her logo colors (teal as the main pop, neon pink as the spark, yellow as the highlighter). The top of the page is just her logo, stepping through every logo color that reads on paper. Under it, the showcase (`Burst` in app.jsx) starts with the gear tucked behind her ninja and bursts eight pieces out from the centre once the stage is on screen; it gathers again when scrolled away so it replays, tapping the ninja replays it, and afterwards the cards drift, lean toward the pointer, and each opens its product. Sections fade in as they scroll into view. All of it holds still for `prefers-reduced-motion`.

## Logo colors

Her form sells the logo in silver, gold, pink, yellow, lime green and teal, plus teal & black and white & black (a black figure). The store has those and plain white and black, ten in all (`INKS` in `catalog.mjs`, colors sampled from her form's mockups). The logo is drawn as two masks, so every ink is the same art tinted (`render.js`), and the bag line records the ink. An ink is offered on a garment color only when it stands out from it (`MIN_INK_CONTRAST` 1.6 for the wordmark, 1.4 for a black figure, so her own Teal & Black on Coal works); a color change moves an ink that no longer reads to the product's own, or the first that does.

## The products

| Product | Garment | Default | Print |
|---|---|---|---|
| Ninjaleesa Logo Tee | AS Colour Staple Tee 5001 (75 colors) | Black, Silver | Center chest, 10″ |
| Ninjaleesa Back Print Tee | Staple Tee 5001 | Carolina Blue, White & Black | Left chest 4.3″ + upper back 13.5″ |
| Women's Logo Tee | AS Colour Wo's Maple Tee 4001 (33) | Coal, Teal & Black | Center chest, 9″ |
| Women's Racerback Tank | AS Colour Wo's Mali Racerback 4013 (Black, White) | Black, Gold | Center chest, 7.5″ |
| Ninjaleesa Hoodie | AS Colour Stencil Hood 5102 (15) | Black, Pink | Center chest, 10.6″ |
| Youth Logo Tee | AS Colour Youth Staple Tee 3006 (15), sizes 8–16 | Black, Lime Green | Center chest, 8″ |
| Youth Hoodie | AS Colour Youth Relax Hood 3037 (Athletic Heather, Black), sizes 8–12 | Black, Teal | Center chest, 8″ |

The only art is her own logo. No slogans or event names were added.

## Prices

Tees $29.99 and hoodies $79.99 are ARK's flat sample prices (Alex, 2026-11-28); the two-print Back Print Tee is $34.99, since at $29.99 she'd keep under $6 on a shirt printed to order. The women's tee is $29.99, the tank $24.99, the youth tee $21.99 and the youth hoodie $49.99 (Claude's first pass, 2026-12-01). Adult 2XL–3XL are $3 more and 4XL–5XL $5 more; youth sizes have no upcharge. Her current form charges $18 tanks, $24 tees, $45 hoodies, $15 youth tees and $30 youth hoodies, on Next Level, Bella+Canvas, Gildan and A4 blanks.

Print on demand means every order is one piece, so the **1–23 (digital) row is what she keeps per sale**; the 24+ rows apply if she runs a bulk drop. ARK's price behind each item, from `node site-src/stores/tools/cost-table.mjs <ark-designer> site-src/stores/ninjaleesa site-src/stores/ninjaleesa/pricing` (2026-12-01). This repo is public, so the table leaves out ARK's margin and the blanks' costs; the internal `pricing/pricing.csv`/`.pdf` are git-ignored. The client's copy is `pricing/client-pricing.pdf` and `.csv`. Ink colors come from the product's default ink (`inkColours` on the look), since the masks are one color each. Standard blanks for the women's tee, tank and youth garments are the closest ARK's catalogue carries (Gildan, Port & Company) until Next Level's women's and youth blanks are added (`../tiers.mjs`).

| Product | Ink colors | Qty | Premium: method | ARK price | Org keeps | Standard: method | ARK price | Org keeps |
|---|---|---|---|---|---|---|---|---|
| Ninjaleesa Logo Tee<br>Premium AS Colour Staple Tee, retail $29.99<br>Standard Next Level 3600, retail $26.99 | 1 | 1–23 | digital | $16.22 | $13.77 | digital | $13.12 | $13.87 |
|  | 1 | 24–49 | screen | $13.90 | $16.09 | screen | $11.00 | $15.99 |
|  | 1 | 50–100 | screen | $13.25 | $16.74 | screen | $10.35 | $16.64 |
| Ninjaleesa Back Print Tee<br>Premium AS Colour Staple Tee, retail $34.99<br>Standard Next Level 3600, retail $26.99 | 2 + 2 | 1–23 | digital | $24.02 | $10.97 | digital | $20.92 | $6.07 |
|  | 2 + 2 | 24–49 | screen | $18.54 | $16.45 | screen | $15.64 | $11.35 |
|  | 2 + 2 | 50–100 | screen | $16.80 | $18.19 | screen | $13.90 | $13.09 |
| Women's Logo Tee<br>Premium AS Colour Wo's Maple Tee, retail $29.99<br>Standard Gildan 64000L Ladies' Softstyle, retail $24.99 | 2 | 1–23 | digital | $15.93 | $14.06 | digital | $11.18 | $13.81 |
|  | 2 | 24–49 | screen | $15.45 | $14.54 | screen | $10.71 | $14.28 |
|  | 2 | 50–100 | screen | $14.44 | $15.55 | screen | $9.70 | $15.29 |
| Women's Racerback Tank<br>Premium AS Colour Wo's Mali Racerback, retail $24.99<br>Standard Gildan 64200L Softstyle Junior Fit Tank, retail $21.99 | 1 | 1–23 | digital | $14.96 | $10.03 | digital | $12.22 | $9.77 |
|  | 1 | 24–49 | screen | $14.00 | $10.99 | screen | $11.26 | $10.73 |
|  | 1 | 50–100 | screen | $13.35 | $11.64 | screen | $10.61 | $11.38 |
| Ninjaleesa Hoodie<br>Premium AS Colour Stencil Hood, retail $79.99<br>Standard Independent Trading IND4000, retail $68.99 | 1 | 1–23 | digital | $51.18 | $28.81 | digital | $40.18 | $28.81 |
|  | 1 | 24–49 | screen | $48.60 | $31.39 | screen | $37.30 | $31.69 |
|  | 1 | 50–100 | screen | $47.95 | $32.04 | screen | $36.65 | $32.34 |
| Youth Logo Tee<br>Premium AS Colour Youth Staple Tee, retail $21.99<br>Standard Gildan 5000B Heavy Cotton Youth, retail $16.99 | 1 | 1–23 | digital | $14.27 | $7.72 | digital | $9.07 | $7.92 |
|  | 1 | 24–49 | screen | $13.00 | $8.99 | screen | $7.80 | $9.19 |
|  | 1 | 50–100 | screen | $12.35 | $9.64 | screen | $7.15 | $9.84 |
| Youth Hoodie<br>Premium AS Colour Youth Relax Hood, retail $49.99<br>Standard Port & Company PC78YH Youth Core Fleece, retail $34.99 | 1 | 1–23 | digital | $39.37 | $10.62 | digital | $23.87 | $11.12 |
|  | 1 | 24–49 | screen | $38.10 | $11.89 | screen | $22.60 | $12.39 |
|  | 1 | 50–100 | screen | $37.45 | $12.54 | screen | $21.95 | $13.04 |

## Delivery

Ship-to-door only: a print-on-demand fan store has nothing to hand out. Add pickup only if Jaleesa wants to sell at a competition or her gym. Her form charges a flat $7 shipping; this store uses every ARK store's rule ($4.50 handling + $8 first item + $3 each extra, $39.50 at most).

## Remaking the artwork and garments

```
python3 site-src/stores/ninjaleesa/tools/art.py
node site-src/stores/ninjaleesa/tools/garment-maps.mjs <folder of AS Colour photos, 1000 px> maple-front,maple-back,youth-front,youth-back,tank-front,yhood-front,yhood-back
```

## Going live

Merging this to main deploys the page through Netlify at `/ninjaleesa` (unlisted). Only share the link once Alex has OK'd it.
