// The Expedition Discovery Foundation sample store's products, colours,
// prices and delivery, in one place. The page (app.jsx) shows these and the
// tests check them.
//
// It's a sample ARK made for Expedition Discovery Foundation (Dillon,
// Colorado; expeds.org) after their President asked to see one: the bag works and adds up, but nothing can be bought
// (STORE.sample). Samples ship to the door only (Alex, 2026-11-27); store or
// event pickup is added when a real store needs it. When the designs and
// prices are approved, the checkout follows the RMPC store's
// (../rmpc/README.md).
//
// Amounts are in cents. The handling fee and the shipping rule are every
// store's (../rules.mjs).

import { HANDLING_CENTS, SHIPPING_RULE, shippingAndHandlingCents } from "../rules.mjs";

export const STORE = {
  name: "Expedition Discovery Foundation Store",
  client: "Expedition Discovery Foundation",
  path: "/expeds",
  /** A sample: the page says so, and the bag has no checkout. */
  sample: true,
  /** Whether search engines may index the page. Samples never are: they
   *  carry the nonprofit's logo before it has agreed to a store, and can't
   *  sell anything. Flip to true when the store goes live. */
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
// AS Colour's own names and swatch colours (ascolour.com, 2026-11-19), in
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

/** Carrie Tote 1001: all 23 colours. */
export const CARRIE_COLOURS = colours([
  ["Cream", "#FAF4E8"], ["Pink", "#F0D2D4"], ["Charity Pink", "#D56793"], ["Sunset", "#F7C46C"], ["Mustard", "#E7AD52"],
  ["Orange", "#E56929"], ["Red", "#BB1016"], ["Burgundy", "#512024"], ["Bone", "#D1CDCA"], ["Mushroom", "#B2A795"],
  ["Khaki", "#AD8F69"], ["Camel", "#A67A3F"], ["Walnut", "#6B5A4A"], ["Dark Chocolate", "#3C2D26"], ["Kelly Green", "#027D4F"],
  ["Forest Green", "#355138"], ["Pine Green", "#1D342A"], ["Army", "#4E4A36"], ["Liberty", "#253668"], ["Petrol Blue", "#404A53"],
  ["Navy", "#1E202C"], ["Coal", "#323031"], ["Black", "#000000"],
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

const relativeLuminance = (hex) => {
  const channel = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
};

/** White ink needs a garment it stands out on. Below this contrast (white,
 *  cream, pastels, light greys and yellows) a print uses its blue-and-ink
 *  version; above it, its one-colour white version. */
export const LIGHT_GARMENT_CONTRAST = 2.3;

export function isLightGarment(hex) {
  return 1.05 / (relativeLuminance(hex) + 0.05) < LIGHT_GARMENT_CONTRAST;
}

// ── Garments and products ──────────────────────────────────────────────────

export const TEE_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
export const HOOD_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
export const ONE_SIZE = "One size";

export const GARMENTS = {
  tee: {
    label: "AS Colour Staple Tee",
    style: "5001",
    kind: "tee",
    facts: ["Regular fit", "5.3 oz, 100% combed cotton", "Double-needle hems"],
    sizes: TEE_SIZES,
    colours: TEE_COLOURS,
    views: { front: "tee-front", back: "tee-back" },
  },
  hood: {
    label: "AS Colour Stencil Hood",
    style: "5102",
    kind: "hoodie",
    facts: ["Regular fit, cotton-rich anti-pill fleece", "Lined hood, kangaroo pocket", "Ribbed cuffs and hem, preshrunk"],
    sizes: HOOD_SIZES,
    colours: HOOD_COLOURS,
    views: { front: "hood-front", back: "hood-back" },
  },
  carrie: {
    label: "AS Colour Carrie Tote",
    style: "1001",
    kind: "tote",
    facts: ["Heavyweight 9.4 oz cotton canvas", "16.5″ × 16.5″, 3.7″ gusset", "Reinforced shoulder straps"],
    sizes: [ONE_SIZE],
    colours: CARRIE_COLOURS,
    views: { front: "carrie", back: "carrie" },
  },
};

/** What a buyer pays, before sales tax. Samples use flat retail prices that
 *  stand in for the nonprofit's own markup (Alex, 2026-11-28): tees $29.99,
 *  hoodies $79.99, totes $24.99. The tote prints on the front only: a second
 *  print would leave the nonprofit about 39¢ an item. ARK's price behind each is in
 *  the README. */
export const PRICE_CENTS = { tee: 2999, hood: 7999, carrie: 2499 };

/** Added to a tee's or hoodie's price for its size (the bigger blanks cost
 *  more). */
export const SIZE_UPCHARGE_CENTS = { "2XL": 300, "3XL": 300, "4XL": 500, "5XL": 500 };

/** Where each print sits. `box` is [left, top, width] on the garment's
 *  1000px canvas (its height follows the artwork); the tee is about 26px to
 *  the inch, the Stencil Hood about 18.4, the tote about 33. `size` is the print size that works out to.
 *  `spotColours` is a full-color print's count if redrawn in flat spot colors
 *  (for the internal pricing table's screen-print prices only).
 *  `art` names a design in images/art/ (tools/art.py); each has a white
 *  version for dark garments. Designs use only words Expedition Discovery
 *  Foundation publishes (expeds.org, 2026-12-15). */
export const PRODUCTS = [
  {
    id: "logo-tee",
    /** Left chest + full back at one location's fee, as on the CFTT logo tee. */
    waiveExtraLocationFee: true,
    name: "Expedition Discovery Foundation Logo Tee",
    garment: "tee",
    collection: "everyday",
    colour: "white",
    cardView: "back",
    blurb: "The foundation\u2019s own logo: small on the left chest and large across the back.",
    prints: {
      front: { art: "logo", box: [556, 230, 100], place: "Left chest", size: "3.8\u2033 \u00d7 2.1\u2033", spotColours: 2 },
      back: { art: "logo", box: [330, 200, 340], place: "Full back", size: "13.1\u2033 \u00d7 7.3\u2033", spotColours: 2 },
    },
  },
  {
    id: "logo-hoodie",
    waiveExtraLocationFee: true,
    name: "Expedition Discovery Foundation Logo Hoodie",
    garment: "hood",
    collection: "everyday",
    colour: "white",
    cardView: "back",
    blurb: "The foundation\u2019s logo on cotton-rich fleece: small on the left chest and large across the back.",
    prints: {
      front: { art: "logo", box: [566, 425, 80], place: "Left chest", size: "4.3\u2033 \u00d7 2.4\u2033", spotColours: 2 },
      back: { art: "logo", box: [370, 370, 260], place: "Full back", size: "14.1\u2033 \u00d7 7.9\u2033", spotColours: 2 },
    },
  },
  {
    id: "logo-tote",
    name: "Expedition Discovery Foundation Logo Tote",
    garment: "carrie",
    collection: "everyday",
    colour: "cream",
    cardView: "front",
    blurb: "Heavyweight canvas with the foundation\u2019s logo on the front.",
    prints: {
      front: { art: "logo", box: [340, 500, 320], place: "Front", size: "9.7\u2033 \u00d7 5.4\u2033", spotColours: 2 },
    },
  },
  {
    id: "wordmark-tee",
    name: "Expedition Discovery Foundation Tee",
    garment: "tee",
    collection: "everyday",
    colour: "white",
    cardView: "front",
    blurb: "The name across the chest with Dillon, Colorado, and the name again at the back of the neck.",
    prints: {
      front: { art: "wordmark", box: [350, 236, 300], place: "Center chest", size: "11.5\u2033 \u00d7 3.9\u2033" },
      back: { art: "neck", box: [410, 150, 180], place: "Back neck", size: "6.9\u2033 \u00d7 0.4\u2033" },
    },
  },
  {
    id: "mission-tee",
    name: "First Responders & Wounded Veterans Tee",
    garment: "tee",
    collection: "mission",
    colour: "navy",
    cardView: "back",
    blurb: "\u201cEnriching the lives of first responders & wounded veterans through adventure and conservation.\u201d across the back, and the name on the left chest.",
    prints: {
      front: { art: "chest-name", box: [548, 238, 130], place: "Left chest", size: "5\u2033 \u00d7 1.3\u2033" },
      back: { art: "mission-back", box: [330, 200, 340], place: "Full back", size: "13.1\u2033 \u00d7 6.5\u2033" },
    },
  },
  {
    id: "programs-tee",
    name: "Expeditions Tee",
    garment: "tee",
    collection: "mission",
    colour: "bone",
    cardView: "back",
    blurb: "The foundation\u2019s three programs down the back (Whitewater Expedition Training, Fly Fishing Expedition Program and Family Expeditions), and the name on the left chest.",
    prints: {
      front: { art: "chest-name", box: [548, 238, 130], place: "Left chest", size: "5\u2033 \u00d7 1.3\u2033" },
      back: { art: "programs-back", box: [350, 200, 300], place: "Full back", size: "11.5\u2033 \u00d7 10.2\u2033" },
    },
  },
  {
    id: "wordmark-hoodie",
    name: "Expedition Discovery Foundation Hoodie",
    garment: "hood",
    collection: "everyday",
    colour: "bone",
    cardView: "front",
    blurb: "Cotton-rich fleece with the name across the chest and again below the hood.",
    prints: {
      front: { art: "wordmark", box: [395, 400, 210], place: "Center chest", size: "11.4\u2033 \u00d7 3.9\u2033" },
      back: { art: "neck", box: [420, 330, 160], place: "Below the hood", size: "8.7\u2033 \u00d7 0.5\u2033" },
    },
  },
  {
    id: "mission-hoodie",
    name: "First Responders & Wounded Veterans Hoodie",
    garment: "hood",
    collection: "mission",
    colour: "navy",
    cardView: "back",
    blurb: "\u201cEnriching the lives of first responders & wounded veterans through adventure and conservation.\u201d across the back and the name on the left chest, on cotton-rich fleece.",
    prints: {
      front: { art: "chest-name", box: [560, 430, 96], place: "Left chest", size: "5.2\u2033 \u00d7 1.4\u2033" },
      back: { art: "mission-back", box: [370, 370, 260], place: "Upper back", size: "14.1\u2033 \u00d7 7\u2033" },
    },
  },
  {
    id: "programs-hoodie",
    name: "Expeditions Hoodie",
    garment: "hood",
    collection: "mission",
    colour: "petrol-blue",
    cardView: "back",
    blurb: "The foundation\u2019s three programs down the back and the name on the left chest, on cotton-rich fleece.",
    prints: {
      front: { art: "chest-name", box: [560, 430, 96], place: "Left chest", size: "5.2\u2033 \u00d7 1.4\u2033" },
      back: { art: "programs-back", box: [384, 370, 232], place: "Full back", size: "12.6\u2033 \u00d7 11.1\u2033" },
    },
  },
  {
    id: "carrie-tote",
    name: "Expedition Discovery Foundation Tote",
    garment: "carrie",
    collection: "everyday",
    colour: "cream",
    cardView: "front",
    blurb: "Heavyweight canvas with the name and Dillon, Colorado on the front.",
    prints: {
      front: { art: "wordmark", box: [340, 560, 320], place: "Front", size: "9.7\u2033 \u00d7 3.3\u2033" },
    },
  },
];

/** What one side of a product looks like in a colour: the garment template,
 *  its colours, and the print with the artwork that colour takes. */
export function garmentLook(product, colourId, side) {
  const garment = garmentOf(product);
  const colour = colourOf(product, colourId) ?? garment.colours[0];
  const print = product.prints[side];
  const light = isLightGarment(colour.hex);
  return {
    template: garment.views[side],
    body: colour.hex,
    trim: colour.trim ?? null,
    heather: Boolean(colour.heather),
    prints: print ? [{ art: light ? print.art : `${print.art}-white`, box: print.box }] : [],
  };
}

export const COLLECTIONS = {
  all: "Everything",
  mission: "The mission",
  tees: "Tees",
  hoodies: "Hoodies",
  totes: "Totes",
};

export function productsIn(collection) {
  if (collection === "tees") return PRODUCTS.filter((p) => GARMENTS[p.garment].kind === "tee");
  if (collection === "hoodies") return PRODUCTS.filter((p) => GARMENTS[p.garment].kind === "hoodie");
  if (collection === "totes") return PRODUCTS.filter((p) => GARMENTS[p.garment].kind === "tote");
  if (collection === "mission") return PRODUCTS.filter((p) => p.collection === "mission");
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
  const base = PRICE_CENTS[product.garment];
  if (base === undefined) throw new Error(`no price for ${product.garment}`);
  return base + (["tee", "hoodie"].includes(garmentOf(product).kind) ? SIZE_UPCHARGE_CENTS[size] ?? 0 : 0);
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

/** How an order reaches the buyer. A sample ships to the door only (Alex,
 *  2026-11-27): store or event pickup is added for a real store when the
 *  nonprofit wants to hand garments out itself. */
export const DELIVERY = {
  ship: {
    label: "Ship to my door",
    short: SHIPPING_RULE_SHORT,
    sentence: `Every order ships straight to your door. Shipping is ${SHIPPING_RULE_TEXT}, to U.S. addresses.`,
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

export function lineKey(productId, colourId, size) {
  return `${productId}:${colourId}:${size}`;
}

/** A bag line as the page stores it, or null when it isn't one this store
 *  sells: an unknown product, a colour or size its garment doesn't come in,
 *  or a quantity outside 1–99. */
export function normaliseLine(line) {
  if (!line || typeof line !== "object") return null;
  const { productId, colour, size, quantity } = line;
  const product = productById(productId);
  if (!product) return null;
  if (typeof colour !== "string" || !colourOf(product, colour)) return null;
  if (typeof size !== "string" || !garmentOf(product).sizes.includes(size)) return null;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;
  return { key: lineKey(productId, colour, size), productId, colour, size, quantity };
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
