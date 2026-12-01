// The Ninjaleesa store's products, colours, inks, prices and delivery, in one
// place. The page (app.jsx) shows these and the tests check them.
//
// A print-on-demand store for Jaleesa Himka ("Ninjaleesa"), the Colorado
// Springs ninja athlete (American Ninja Warrior 15–17). It replaces her
// current Jotform order form (form.jotform.com/savageoutlawcustoms/
// ninjaleesa-order-form, read 2026-12-01), which lists every logo color on
// every blank as its own item. Here a product is one design on one blank, and
// the buyer picks the garment color and the logo color, the way the form's
// list adds up: silver, gold, pink, yellow, lime green and teal one-color, or
// teal & black and white & black two-color.
//
// Each order is printed on its own (digital, no minimums), so nothing is held
// in stock, and it ships straight to the buyer. It's built as a sample first:
// the bag works and adds up, but nothing can be bought (STORE.sample). When
// Jaleesa OKs the designs and prices, the checkout follows the RMPC store's
// (../rmpc/README.md).
//
// Amounts are in cents. The handling fee and the shipping rule are every
// store's (../rules.mjs).

import { HANDLING_CENTS, SHIPPING_RULE, shippingAndHandlingCents } from "../rules.mjs";

export const STORE = {
  name: "Ninjaleesa Merch",
  client: "Jaleesa Himka",
  path: "/ninjaleesa",
  /** A sample: the page says so, and the bag has no checkout. */
  sample: true,
  /** Whether search engines may index the page. Samples never are: they
   *  carry her logo before she has agreed to a store, and can't sell
   *  anything. Flip to true when the store goes live. */
  indexable: false,
  /** The footer credit every store carries, linking to ARK's homepage. */
  credit: { text: "Fundraising store by ARK Screen Printing", href: "https://arkscreenprinting.com" },
  currency: "usd",
  /** Shipped orders: every store's handling fee and shipping rule
   *  (../rules.mjs): $4.50 handling, plus $8 for the first item and $3 for
   *  each additional one, at most $35. */
  shipping: { handlingCents: HANDLING_CENTS, ...SHIPPING_RULE, countries: ["US"] },
  contact: { phoneDisplay: "(719) 280-2638", phoneHref: "tel:+17192802638", email: "alex@arkscreenprinting.com" },
};

// ── Colours ────────────────────────────────────────────────────────────────
// AS Colour's own names and swatch colours (ascolour.com, 2026-11-19, and
// ARK's product catalogue, ark-designer client/src/lib/products.ts), in
// their order.

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const colours = (list) => list.map(([name, hex, extra]) => ({ id: slug(name), name, hex, ...extra }));

/** Staple Tee 5001: all 75 colours. */
export const TEE_COLOURS = colours([
  ["White", "#FFFFFF"], ["Natural", "#FBF7EE"], ["Ecru", "#E4E0D4"], ["Butter", "#F4F0D7"], ["Lemonade", "#EADE8C"],
  ["Yellow", "#E8C045"], ["Sunset", "#F7C46C"], ["Mustard", "#E7AD52"], ["Gold", "#F8AC32"], ["Orange", "#E56929"],
  ["Autumn", "#BE4228"], ["Fire", "#D2201C"], ["Pale Pink", "#F6D5C6"], ["Pink", "#F0D2D4"], ["Bubblegum", "#EBA3B1"],
  ["Charity Pink", "#D56793"], ["Berry", "#8B4354"], ["Clay", "#875632"], ["Copper", "#88472D"], ["Red", "#BB1016"],
  ["Cardinal", "#821822"], ["Burgundy", "#512024"], ["Plum", "#433238"], ["Purple", "#603E71"], ["Mauve", "#86727B"],
  ["Orchid", "#E3DDE3"], ["Pale Blue", "#B1C3C7"], ["Seafoam", "#E6F3F4"], ["Slate Blue", "#74929A"], ["Smoke", "#98A0A5"],
  ["Powder", "#989FB1"], ["Carolina Blue", "#A0BFE2"], ["Fog Blue", "#7488A9"], ["Arctic Blue", "#2C78AC"], ["Hydro", "#3D81AE"],
  ["Lapis", "#6772A8"], ["Bright Royal", "#395793"], ["Cobalt", "#212B51"], ["Petrol Blue", "#404A53"], ["Midnight Blue", "#35374C"],
  ["Navy", "#1E202C"], ["Citrus", "#BDEA73"], ["Lime", "#DDE0A7"], ["Pistachio", "#B2B799"], ["Safari", "#9F987B"],
  ["Eucalyptus", "#938E71"], ["Moss", "#8D8646"], ["Kiwi", "#849161"], ["Sage", "#768D7D"], ["Mineral", "#7E958D"],
  ["Topaz", "#58AE95"], ["Charlotte", "#007A8E"], ["Atlantic", "#10535B"], ["Kelly Green", "#027D4F"], ["Cypress", "#51594A"],
  ["Army", "#4E4A36"], ["Jade", "#084037"], ["Forest Green", "#355138"], ["Pine Green", "#1D342A"], ["Dark Chocolate", "#3C2D26"],
  ["Chestnut", "#4E332A"], ["Walnut", "#6B5A4A"], ["Camel", "#A67A3F"], ["Khaki", "#AD8F69"], ["Cocoa", "#865E49"],
  ["Mushroom", "#B2A795"], ["Sand", "#B7B09D"], ["Bone", "#D1CDCA"], ["Light Grey", "#B9B5AC"],
  ["Athletic Heather", "#A4A4A2", { heather: true }], ["Granite", "#A1A0A5", { heather: true }],
  ["Shadow", "#626367"], ["Charcoal", "#464646"], ["Coal", "#323031"], ["Black", "#000000"],
]);


/** AS Colour Stencil Hood 5102: all 15 colours, with the names and swatch
 *  colours in ARK's product catalogue (ark-designer client/src/lib/products.ts,
 *  2026-11-28). */
export const HOOD_COLOURS = colours([
  ["White", "#FFFFFF"], ["Ecru", "#E4E0D4"], ["Bone", "#D1CDCA"], ["White Heather", "#E4E4E6", { heather: true }],
  ["Sand", "#B7B09D"], ["Athletic Heather", "#A4A4A2", { heather: true }], ["Camel", "#A67A3F"], ["Walnut", "#6B5A4A"],
  ["Army", "#4E4A36"], ["Pine Green", "#1D342A"], ["Petrol Blue", "#404A53"], ["Cobalt", "#212B51"], ["Navy", "#1E202C"],
  ["Coal", "#323031"], ["Black", "#000000"],
]);


/** Wo's Maple Tee 4001: all 33 colours. */
export const MAPLE_COLOURS = colours([
  ["White", "#FFFFFF"], ["Natural", "#FBF7EE"], ["Ecru", "#E4E0D4"], ["Butter", "#F4F0D7"], ["Pale Pink", "#F6D5C6"],
  ["Pink", "#F0D2D4"], ["Bubblegum", "#EBA3B1"], ["Charity Pink", "#D56793"], ["Mustard", "#E7AD52"], ["Orchid", "#E3DDE3"],
  ["Mauve", "#86727B"], ["Purple", "#603E71"], ["Seafoam", "#E6F3F4"], ["Carolina Blue", "#A0BFE2"], ["Powder", "#989FB1"],
  ["Hydro", "#3D81AE"], ["Atlantic", "#10535B"], ["Petrol Blue", "#404A53"], ["Midnight Blue", "#35374C"], ["Navy", "#1E202C"],
  ["Lime", "#DDE0A7"], ["Pistachio", "#B2B799"], ["Eucalyptus", "#938E71"], ["Sage", "#768D7D"], ["Mineral", "#7E958D"],
  ["Forest Green", "#355138"], ["Walnut", "#6B5A4A"], ["Mushroom", "#B2A795"], ["Sand", "#B7B09D"], ["Bone", "#D1CDCA"],
  ["Athletic Heather", "#A4A4A2", { heather: true }], ["Coal", "#323031"], ["Black", "#000000"],
]);

/** Wo's Mali Racerback 4013: both colours. */
export const TANK_COLOURS = colours([["White", "#FFFFFF"], ["Black", "#000000"]]);

/** Youth Staple Tee 3006: all 15 colours. */
export const YOUTH_COLOURS = colours([
  ["White", "#FFFFFF"], ["Bone", "#D1CDCA"], ["Pink", "#F0D2D4"], ["Charity Pink", "#D56793"], ["Gold", "#F8AC32"],
  ["Red", "#BB1016"], ["Walnut", "#6B5A4A"], ["Kelly Green", "#027D4F"], ["Forest Green", "#355138"], ["Carolina Blue", "#A0BFE2"],
  ["Bright Royal", "#395793"], ["Cobalt", "#212B51"], ["Navy", "#1E202C"], ["Athletic Heather", "#A4A4A2", { heather: true }], ["Black", "#000000"],
]);

/** Youth Relax Hood 3037: both colours. */
export const YHOOD_COLOURS = colours([["Athletic Heather", "#A4A4A2", { heather: true }], ["Black", "#000000"]]);

const relativeLuminance = (hex) => {
  const channel = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
};


/** Contrast ratio between two colours (WCAG's formula). */
export function contrast(a, b) {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Light garments get a dark-edged swatch so white doesn't vanish. */
export function isLightGarment(hex) {
  return contrast(hex, "#FFFFFF") < 2.3;
}

// ── Inks ───────────────────────────────────────────────────────────────────
// The logo colors her current order form sells, matched to its mockups
// (sampled from the form's product images, 2026-12-01). The logo is two
// layers, the NINJALEESA wordmark and the hanging figure under it
// (images/art/word.webp and figure.webp, from tools/art.py); a one-color ink
// prints both, a two-color ink prints the figure black.

export const INKS = [
  { id: "silver", name: "Silver", word: "#C2C2C2", figure: "#C2C2C2" },
  { id: "gold", name: "Gold", word: "#B9A43A", figure: "#B9A43A" },
  { id: "pink", name: "Pink", word: "#F72BC6", figure: "#F72BC6" },
  { id: "yellow", name: "Yellow", word: "#EDF52A", figure: "#EDF52A" },
  { id: "lime", name: "Lime Green", word: "#3BF03A", figure: "#3BF03A" },
  { id: "teal", name: "Teal", word: "#4FE0CF", figure: "#4FE0CF" },
  { id: "white", name: "White", word: "#FFFFFF", figure: "#FFFFFF" },
  { id: "black", name: "Black", word: "#141414", figure: "#141414" },
  { id: "teal-black", name: "Teal & Black", word: "#4FE0CF", figure: "#141414" },
  { id: "white-black", name: "White & Black", word: "#FFFFFF", figure: "#141414" },
];

/** An ink needs every color in it to stand out from the garment: the
 *  wordmark clearly, the black figure at least as much as it does on her own
 *  dark grey (Teal & Black on Coal). */
export const MIN_INK_CONTRAST = 1.6;
export const MIN_FIGURE_CONTRAST = 1.4;

export function inkById(id) {
  return INKS.find((i) => i.id === id) ?? null;
}

/** The inks that read on a garment colour, in INKS order. */
export function inksFor(hex) {
  return INKS.filter((i) => contrast(i.word, hex) >= MIN_INK_CONTRAST && contrast(i.figure, hex) >= (i.figure === i.word ? MIN_INK_CONTRAST : MIN_FIGURE_CONTRAST));
}

/** The ink a product prints in on a colour: the one asked for when it reads
 *  there, otherwise the product's own, otherwise the first that reads. */
export function inkFor(product, colourId, inkId) {
  const colour = colourOf(product, colourId) ?? garmentOf(product).colours[0];
  const ok = inksFor(colour.hex);
  return ok.find((i) => i.id === inkId) ?? ok.find((i) => i.id === product.ink) ?? ok[0];
}

/** How many ink colors an ink prints (for the internal pricing table). */
export const inkColours = (ink) => (ink.word === ink.figure ? 1 : 2);

// ── Garments and products ──────────────────────────────────────────────────

export const TEE_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
export const HOOD_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
export const MAPLE_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
export const TANK_SIZES = ["XS", "S", "M", "L", "XL", "2XL"];
export const YOUTH_SIZES = ["8", "10", "12", "14", "16"];
export const YHOOD_SIZES = ["8", "10", "12"];
export const ONE_SIZE = "One size";

/** `kind` keys the garment tiers (../tiers.mjs) and the size upcharge. */
export const GARMENTS = {
  tee: {
    label: "AS Colour Staple Tee",
    style: "5001",
    kind: "tee",
    fit: "Unisex",
    facts: ["Unisex regular fit", "5.3 oz, 100% combed cotton", "Double-needle hems"],
    sizes: TEE_SIZES,
    colours: TEE_COLOURS,
    views: { front: "tee-front", back: "tee-back" },
  },
  maple: {
    label: "AS Colour Wo's Maple Tee",
    style: "4001",
    kind: "womens-tee",
    fit: "Women's",
    facts: ["Women's slim fit", "4.4 oz, 100% combed cotton", "Slightly longer length"],
    sizes: MAPLE_SIZES,
    colours: MAPLE_COLOURS,
    views: { front: "maple-front", back: "maple-back" },
  },
  tank: {
    label: "AS Colour Wo's Mali Racerback",
    style: "4013",
    kind: "tank",
    fit: "Women's",
    facts: ["Women's racerback tank", "Lightweight 100% combed cotton", "Curved hem"],
    sizes: TANK_SIZES,
    colours: TANK_COLOURS,
    views: { front: "tank-front" },
  },
  hood: {
    label: "AS Colour Stencil Hood",
    style: "5102",
    kind: "hoodie",
    fit: "Unisex",
    facts: ["Unisex regular fit, cotton-rich anti-pill fleece", "Lined hood, kangaroo pocket", "Ribbed cuffs and hem, preshrunk"],
    sizes: HOOD_SIZES,
    colours: HOOD_COLOURS,
    views: { front: "hood-front", back: "hood-back" },
  },
  ytee: {
    label: "AS Colour Youth Staple Tee",
    style: "3006",
    kind: "youth-tee",
    fit: "Youth",
    facts: ["Youth sizes 8–16", "5.3 oz, 100% combed cotton", "Regular fit"],
    sizes: YOUTH_SIZES,
    colours: YOUTH_COLOURS,
    views: { front: "youth-front", back: "youth-back" },
  },
  yhood: {
    label: "AS Colour Youth Relax Hood",
    style: "3037",
    kind: "youth-hoodie",
    fit: "Youth",
    facts: ["Youth sizes 8–12", "Relaxed fit brushed fleece", "Kangaroo pocket, no drawcords"],
    sizes: YHOOD_SIZES,
    colours: YHOOD_COLOURS,
    views: { front: "yhood-front", back: "yhood-back" },
  },
};

/** What a buyer pays, before sales tax, by garment (a product's own
 *  `priceCents` wins). Tees and hoodies use ARK's flat sample prices (Alex,
 *  2026-11-28); the tank and youth prices are Claude's first pass, set so
 *  Jaleesa keeps about $8-11 a piece at the print-on-demand (1–23, digital)
 *  price (the README has the numbers). Her
 *  current form charges $18 tanks, $24 tees, $45 hoodies, $15 youth tees and
 *  $30 youth hoodies, on cheaper blanks. */
export const PRICE_CENTS = { tee: 2999, maple: 2999, tank: 2499, hood: 7999, ytee: 2199, yhood: 4999 };

/** Added to an adult garment's price for its size (the bigger blanks cost
 *  more). Youth sizes don't have any. */
export const SIZE_UPCHARGE_CENTS = { "2XL": 300, "3XL": 300, "4XL": 500, "5XL": 500 };

// Where each print sits. `box` is [left, top, width] on the garment's 1000px
// canvas (its height follows the artwork, 877 × 466); `size` is the print
// size that works out to. Every print is her logo: the same two layers in
// whichever ink the buyer picks.
const LOGO = (box, place, size) => ({ box, place, size });

export const PRODUCTS = [
  {
    id: "logo-tee",
    name: "Ninjaleesa Logo Tee",
    garment: "tee",
    collection: "adult",
    colour: "black",
    ink: "silver",
    cardView: "front",
    blurb: "The NINJALEESA wordmark and hanging ninja across the chest.",
    prints: { front: LOGO([370, 236, 260], "Center chest", "10″ × 5.3″") },
  },
  {
    id: "back-tee",
    name: "Ninjaleesa Back Print Tee",
    garment: "tee",
    collection: "adult",
    colour: "carolina-blue",
    ink: "white-black",
    cardView: "back",
    /** Two prints: at $29.99 she'd keep under $6 a shirt printed to order. */
    priceCents: 3499,
    blurb: "A small logo on the chest and the full logo big across the back.",
    prints: {
      front: LOGO([548, 236, 112], "Left chest", "4.3″ × 2.3″"),
      back: LOGO([325, 205, 350], "Upper back", "13.5″ × 7.2″"),
    },
  },
  {
    id: "womens-tee",
    name: "Women's Logo Tee",
    garment: "maple",
    collection: "adult",
    colour: "coal",
    ink: "teal-black",
    cardView: "front",
    blurb: "The full logo on AS Colour's slim-fit Maple tee.",
    prints: { front: LOGO([385, 262, 230], "Center chest", "9″ × 4.8″") },
  },
  {
    id: "racerback",
    name: "Women's Racerback Tank",
    garment: "tank",
    collection: "adult",
    colour: "black",
    ink: "gold",
    cardView: "front",
    blurb: "Her logo on a lightweight racerback, made for the gym.",
    prints: { front: LOGO([405, 300, 210], "Center chest", "7.5″ × 4″") },
  },
  {
    id: "logo-hoodie",
    name: "Ninjaleesa Hoodie",
    garment: "hood",
    collection: "adult",
    colour: "black",
    ink: "pink",
    cardView: "front",
    blurb: "Cotton-rich fleece with the full logo across the chest.",
    prints: { front: LOGO([402, 400, 196], "Center chest", "10.6″ × 5.6″") },
  },
  {
    id: "youth-tee",
    name: "Youth Logo Tee",
    garment: "ytee",
    collection: "youth",
    colour: "black",
    ink: "lime",
    cardView: "front",
    blurb: "For the next generation on the warped wall: the full logo, sized for kids.",
    prints: { front: LOGO([380, 290, 240], "Center chest", "8″ × 4.3″") },
  },
  {
    id: "youth-hoodie",
    name: "Youth Hoodie",
    garment: "yhood",
    collection: "youth",
    colour: "black",
    ink: "teal",
    cardView: "front",
    blurb: "A relaxed-fit kids' hoodie with the full logo on the chest.",
    prints: { front: LOGO([390, 400, 220], "Center chest", "8″ × 4.3″") },
  },
];

/** What one side of a product looks like in a colour and ink: the garment
 *  template, its colours, and the logo's two layers tinted with the ink. A
 *  side the garment has no photo of (the tank's back) shows the front. */
export function garmentLook(product, colourId, side, inkId) {
  const garment = garmentOf(product);
  const colour = colourOf(product, colourId) ?? garment.colours[0];
  const view = garment.views[side] ? side : "front";
  const print = product.prints[view];
  const ink = inkFor(product, colour.id, inkId);
  return {
    template: garment.views[view],
    body: colour.hex,
    trim: colour.trim ?? null,
    heather: Boolean(colour.heather),
    prints: print
      ? [
          { art: "word", box: print.box, tint: ink.word },
          { art: "figure", box: print.box, tint: ink.figure },
        ]
      : [],
    inkColours: inkColours(ink),
  };
}

/** The sides a product can be turned to. */
export function sidesOf(product) {
  return Object.keys(garmentOf(product).views);
}

export const COLLECTIONS = {
  all: "Everything",
  adult: "Adult",
  womens: "Women's",
  youth: "Youth",
  hoodies: "Hoodies",
};

export function productsIn(collection) {
  if (collection === "adult") return PRODUCTS.filter((p) => p.collection === "adult");
  if (collection === "youth") return PRODUCTS.filter((p) => p.collection === "youth");
  if (collection === "womens") return PRODUCTS.filter((p) => garmentOf(p).fit === "Women's");
  if (collection === "hoodies") return PRODUCTS.filter((p) => ["hoodie", "youth-hoodie"].includes(garmentOf(p).kind));
  return PRODUCTS;
}

export function productById(id) {
  return PRODUCTS.find((p) => p.id === id) ?? null;
}

export function garmentOf(product) {
  return GARMENTS[product.garment];
}

export function colourOf(product, colourId) {
  const list = garmentOf(product).colours;
  return list.find((c) => c.id === colourId) ?? null;
}

export const MAX_QUANTITY = 99;
export const MAX_LINES = 30;

/** Price of one of `product` in `size`, in cents. */
export function unitPriceCents(product, size = "") {
  const base = product.priceCents ?? PRICE_CENTS[product.garment];
  if (base === undefined) throw new Error(`no price for ${product.garment}`);
  return base + (SIZE_UPCHARGE_CENTS[size] ?? 0);
}

/** Lowest and highest price a product sells at, across its sizes. */
export function priceRange(product) {
  const prices = garmentOf(product).sizes.map((size) => unitPriceCents(product, size));
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** "$8", or "$7.50" for an amount with cents. */
export function usd(cents) {
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}

// ── Delivery ───────────────────────────────────────────────────────────────

const { handlingCents: HANDLING, firstCents: FIRST, eachAdditionalCents: EACH, maxCents: MAX } = STORE.shipping;
export const SHIPPING_RULE_TEXT = `a ${usd(HANDLING)} handling fee plus ${usd(FIRST)} for the first item and ${usd(EACH)} for each additional item, up to ${usd(HANDLING + MAX)} an order`;
export const SHIPPING_RULE_SHORT = `${usd(HANDLING)} handling + ${usd(FIRST)} first item + ${usd(EACH)} each extra · max ${usd(HANDLING + MAX)}`;

/** How an order reaches the buyer: shipped to the door. A print-on-demand
 *  fan store has no table to hand things out from; add event pickup only if
 *  Jaleesa wants to sell at a competition or her gym. */
export const DELIVERY = {
  ship: {
    label: "Ship to my door",
    short: SHIPPING_RULE_SHORT,
    sentence: `Every order is printed for you and ships straight to your door. Shipping is ${SHIPPING_RULE_TEXT}, to U.S. addresses.`,
  },
};

/** A delivery the store offers, or shipping for anything else. */
export function deliveryKey(value) {
  return typeof value === "string" && Object.hasOwn(DELIVERY, value) ? value : "ship";
}

/** Shipping and handling for `count` items, in cents. Nothing ships for an
 *  empty bag. */
export function shippingCents(count) {
  return shippingAndHandlingCents(count, STORE.shipping);
}

// ── The bag ────────────────────────────────────────────────────────────────

export function lineKey(productId, colourId, inkId, size) {
  return `${productId}:${colourId}:${inkId}:${size}`;
}

/** A bag line as the page stores it, or null when it isn't one this store
 *  sells: an unknown product, a colour, ink or size its garment doesn't come
 *  in (an ink that doesn't read on the colour counts), or a quantity outside
 *  1–99. */
export function normaliseLine(line) {
  if (!line || typeof line !== "object") return null;
  const { productId, colour, ink, size, quantity } = line;
  const product = productById(productId);
  if (!product) return null;
  if (typeof colour !== "string" || !colourOf(product, colour)) return null;
  if (typeof ink !== "string" || !inksFor(colourOf(product, colour).hex).some((i) => i.id === ink)) return null;
  if (typeof size !== "string" || !garmentOf(product).sizes.includes(size)) return null;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;
  return { key: lineKey(productId, colour, ink, size), productId, colour, ink, size, quantity };
}

/** Totals for a bag, in cents. Invalid lines are skipped. */
export function bagTotals(lines, delivery) {
  const valid = (Array.isArray(lines) ? lines : []).map(normaliseLine).filter(Boolean);
  const count = valid.reduce((n, l) => n + l.quantity, 0);
  const subtotal = valid.reduce((n, l) => n + l.quantity * unitPriceCents(productById(l.productId), l.size), 0);
  const shipping = delivery === "ship" ? shippingCents(count) : 0;
  return { count, subtotal, shipping, total: subtotal + shipping };
}

/** The robots directive for the page and its headers. */
export const ROBOTS = STORE.indexable ? "index, follow" : "noindex, nofollow";
if (STORE.sample && STORE.indexable) throw new Error("a sample store must stay noindex");

