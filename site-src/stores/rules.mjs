// Rules every client store ARK builds follows (site-src/stores/<store>/).
// A store's catalog.mjs takes these numbers from here rather than keeping its
// own copy, so each new store starts with them. See README.md beside this file.
//
// Shipped orders (Alex, 2026-11-18): a $4.50 handling fee, then shipping. The
// fee is "rolled into the shipping fee" (Alex, 2026-12-01): one "Shipping &
// handling" line. Shipping is what the labels cost (Alex, 2026-12-01: "more
// accurate to ShipStation"), with the order packed and weighed the way it
// ships ("the weight of the garment plus the weight of the mailer … alongside
// the dimensions of the mailer and with garments packed in"):
//
//   - Each garment has an estimated weight and a folded thickness: the weights
//     the ARK designer sends ShipStation, and how much of the mailer each
//     garment takes up.
//   - Garments go into the 14.5 × 19 in poly mailer, bulkiest first, until it's
//     4 in thick: about 6 tees or 2 hoodies. A bigger order ships in more
//     mailers, each with its own label.
//   - Each mailer weighs its garments plus 5.4 oz and measures 19 × 14.5 in by
//     its packed thickness. It pays USPS Ground Advantage postage for the
//     greater of its weight and its dimensional weight (postage.mjs). A mailer
//     is never big enough for dimensional weight (it starts over 1 cubic foot,
//     about 7 in thick), so in practice the weight sets the price and the
//     thickness sets how many mailers it takes.
//
// It replaced $8 for the first item and $3 for each additional one, which
// overcharged tee bundles and undercharged fleece. Pickup orders pay neither.
//
// Stripe's checkout page fixes the shipping charge before the buyer types an
// address, so every order is priced at one distance, USPS zone 5 (the middle
// of the country from Colorado Springs). Nearby orders pay a little more than
// the label and the East Coast a little less.
//
// The ARK designer's checkout (shared/const.ts, "Shipping") packs and prices
// the same way; change both together.

import { POSTAGE, POSTAGE_MAX_OZ, billableOz, postageCents } from "./postage.mjs";

/** Added once to every order that ships, as part of shipping. */
export const HANDLING_CENTS = 450;

/** How a shipped order is packed and priced. */
export const SHIPPING_RULE = {
  /** The USPS zone every order is priced at. */
  zone: 5,
  /** One 14.5 × 19 in poly mailer (Alex, 2026-11-28), and its weight. */
  mailerLengthIn: 19,
  mailerWidthIn: 14.5,
  mailerOz: 5.4,
  /** How thick one mailer packs: about 6 tees or 2 hoodies. */
  mailerHoldsIn: 4,
  /** The most an order pays for postage, before handling. */
  maxCents: 3500,
};

/** What one garment weighs, in ounces, at sizes up to XL. The same estimates
 *  the ARK designer sends ShipStation (server/creator/shipstation/weights.ts):
 *  rounded up, because a label that's light gets a USPS charge later. */
export const GARMENT_OZ = {
  tee: 6.5,
  youthTee: 4.5,
  crew: 18,
  hoodie: 22,
  youthFleece: 14,
  tote: 9,
};

/** How thick one garment is folded, in inches, at sizes up to XL: how much
 *  of the mailer it takes up. The same estimates as the ARK designer's
 *  (GARMENT_PACKED_IN). Measure a packed mailer and correct these. */
export const GARMENT_IN = {
  tee: 0.65,
  youthTee: 0.45,
  crew: 1.6,
  hoodie: 2,
  youthFleece: 1.3,
  tote: 0.5,
};

/** Big sizes use more fabric. Smaller sizes keep the M–XL weight. */
export function sizeFactor(size) {
  const s = String(size ?? "").trim().toUpperCase().replace(/[\s-]+/g, "");
  if (/^(2XL|XXL|2X)$/.test(s)) return 1.12;
  if (/^(3XL|XXXL|3X)$/.test(s)) return 1.25;
  if (/^([4-6]XL|[4-6]X)$/.test(s)) return 1.35;
  return 1;
}

function garmentKey(kind, fit) {
  const youth = fit === "youth";
  if (kind === "tee") return youth ? "youthTee" : "tee";
  if (kind === "crew") return youth ? "youthFleece" : "crew";
  if (kind === "hoodie") return youth ? "youthFleece" : "hoodie";
  if (kind === "tote") return "tote";
  throw new Error(`no shipping weight for a ${kind}`);
}

const factorFor = (kind, size) => (kind === "tote" ? 1 : sizeFactor(size));

/** One garment's shipping weight in ounces, to 0.1 oz rounded up. `kind` is
 *  "tee", "crew", "hoodie" or "tote"; youth tees and fleece are lighter. */
export function garmentOz(kind, size, fit = "adult") {
  return Math.ceil(GARMENT_OZ[garmentKey(kind, fit)] * factorFor(kind, size) * 10 - 1e-9) / 10;
}

/** One garment's folded thickness in inches, to 0.05 in rounded up. Bigger
 *  sizes are thicker by the same factor as they are heavier. */
export function garmentIn(kind, size, fit = "adult") {
  return Math.ceil(GARMENT_IN[garmentKey(kind, fit)] * factorFor(kind, size) * 20 - 1e-9) / 20;
}

/** One garment as it's packed: `{ oz, inches }`. */
export function packedGarment(kind, size, fit = "adult") {
  return { oz: garmentOz(kind, size, fit), inches: garmentIn(kind, size, fit) };
}

/** Past this many mailers every order pays the most postage there is however
 *  it's packed (each mailer costs at least $8.24, and five already pass $35),
 *  so a bigger order isn't packed: only the fewest mailers it could fit in is
 *  worked out, and its `parcels` is left empty. */
const PACKED_UP_TO_MAILERS = 12;

const round2 = (n) => Math.round(n * 100) / 100;

/** Packs an order's garments (`{ oz, inches, qty }`, qty 1 if left out) into
 *  mailers, fullest first: the bulkiest garments go first, each into the first
 *  mailer with room, each mailer up to `mailerHoldsIn` thick. A garment thicker
 *  than that ships on its own. Returns how many mailers it takes and each one
 *  as it ships, `{ oz, lengthIn, widthIn, heightIn, garments }`. Nothing ships
 *  for an empty bag; a garment whose weight or thickness isn't a positive
 *  number is left out. */
export function packOrder(garments, rule = SHIPPING_RULE) {
  const items = (Array.isArray(garments) ? garments : [])
    .map((g) => ({ oz: g?.oz, inches: g?.inches, qty: g?.qty === undefined ? 1 : Math.floor(g.qty) }))
    .filter((g) => Number.isFinite(g.oz) && g.oz > 0 && Number.isFinite(g.inches) && g.inches > 0 && Number.isFinite(g.qty) && g.qty > 0)
    .sort((a, b) => b.inches - a.inches || b.oz - a.oz);
  if (items.length === 0) return { mailers: 0, parcels: [] };
  const totalIn = items.reduce((n, g) => n + g.inches * g.qty, 0);
  const atLeast = Math.ceil(totalIn / rule.mailerHoldsIn - 1e-9);
  if (!(atLeast <= PACKED_UP_TO_MAILERS)) return { mailers: atLeast, parcels: [] };
  const mailers = [];
  // First fit, a garment at a time; identical garments are placed together,
  // as many as fit in each mailer, which puts each where first fit would.
  const fits = (room, g) => Math.floor((room + 1e-9) / g.inches);
  for (const g of items) {
    let left = g.qty;
    for (const m of mailers) {
      const n = Math.min(left, fits(rule.mailerHoldsIn - m.inches, g));
      if (n <= 0) continue;
      m.oz += n * g.oz;
      m.inches += n * g.inches;
      m.garments += n;
      left -= n;
      if (left === 0) break;
    }
    while (left > 0) {
      const n = Math.min(left, Math.max(1, fits(rule.mailerHoldsIn, g)));
      mailers.push({ oz: n * g.oz, inches: n * g.inches, garments: n });
      left -= n;
    }
  }
  const parcels = mailers.map((m) => ({
    oz: round2(m.oz + rule.mailerOz),
    lengthIn: rule.mailerLengthIn,
    widthIn: rule.mailerWidthIn,
    heightIn: round2(m.inches),
    garments: m.garments,
  }));
  return { mailers: parcels.length, parcels };
}

/** How many mailers an order takes, and their postage in cents: each mailer
 *  pays for its weight or its dimensional weight, whichever is more, and the
 *  order pays at most `maxCents`. A mailer heavier than the postage table pays
 *  the most there is. */
function postageFor(garments, rule) {
  const { mailers, parcels } = packOrder(garments, rule);
  if (mailers === 0) return { mailers, cents: 0 };
  if (parcels.length !== mailers) return { mailers, cents: rule.maxCents };
  const total = parcels.reduce((sum, p) => {
    const oz = billableOz(p.oz, p.lengthIn, p.widthIn, p.heightIn);
    return sum + (oz > POSTAGE_MAX_OZ ? rule.maxCents : postageCents(oz, rule.zone));
  }, 0);
  return { mailers, cents: Math.min(rule.maxCents, total) };
}

/** Postage for an order's garments, before handling, in cents. */
export function postageForCents(garments, rule = SHIPPING_RULE) {
  return postageFor(garments, { ...SHIPPING_RULE, ...rule }).cents;
}

/** What a shipped order of these garments pays for shipping and handling, in
 *  cents. Nothing ships for an empty bag. */
export function shippingAndHandlingCents(garments, { handlingCents = HANDLING_CENTS, ...rule } = {}) {
  const { mailers, cents } = postageFor(garments, { ...SHIPPING_RULE, ...rule });
  return mailers === 0 ? 0 : handlingCents + cents;
}

const usd = (cents) => (cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`);

/** The rule in words for a store's shipping rule (STORE.shipping). "Shipping is …" */
export function shippingRuleText({ handlingCents = HANDLING_CENTS, maxCents = SHIPPING_RULE.maxCents } = {}) {
  return `a ${usd(handlingCents)} handling fee plus ${POSTAGE.service} postage for the order's weight, up to ${usd(handlingCents + maxCents)} an order`;
}

/** The same rule for a delivery option's one-line subtitle. */
export function shippingRuleShort({ handlingCents = HANDLING_CENTS, maxCents = SHIPPING_RULE.maxCents } = {}) {
  return `${usd(handlingCents)} handling + USPS postage by weight · max ${usd(handlingCents + maxCents)}`;
}
