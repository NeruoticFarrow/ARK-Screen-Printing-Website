// Rules every client store ARK builds follows (site-src/stores/<store>/).
// A store's catalog.mjs takes these numbers from here rather than keeping its
// own copy, so each new store starts with them. See README.md beside this file.
//
// Shipped orders (Alex, 2026-11-18): a $4.50 handling fee, then shipping.
// Shipping is what the label costs (Alex, 2026-12-01: "more accurate to
// ShipStation"): the order is weighed the way ShipStation weighs it, the
// garments plus the 5.4 oz poly mailer each parcel ships in, and pays USPS
// Ground Advantage postage for that weight (postage.mjs). It replaced $8 for
// the first item and $3 for each additional one, which overcharged tee
// bundles and undercharged fleece. Pickup orders pay neither.
//
// Stripe's checkout page fixes the shipping charge before the buyer types an
// address, so every order is priced at one distance, USPS zone 5 (the middle
// of the country from Colorado Springs). Nearby orders pay a little more than
// the label and the East Coast a little less.

import { POSTAGE, POSTAGE_MAX_OZ, postageCents } from "./postage.mjs";

/** Added once to every order that ships. */
export const HANDLING_CENTS = 450;

/** How a shipped order is packed and priced. */
export const SHIPPING_RULE = {
  /** The USPS zone every order is priced at. */
  zone: 5,
  /** One 14.5 × 19 in poly mailer (Alex, 2026-11-28). */
  mailerOz: 5.4,
  /** Garments one mailer holds, by weight: about 6 tees or 2 hoodies. A
   *  heavier order ships in more mailers, each with its own label. */
  mailerHoldsOz: 44,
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

/** Big sizes use more fabric. Smaller sizes keep the M–XL weight. */
export function sizeFactor(size) {
  const s = String(size ?? "").trim().toUpperCase().replace(/[\s-]+/g, "");
  if (/^(2XL|XXL|2X)$/.test(s)) return 1.12;
  if (/^(3XL|XXXL|3X)$/.test(s)) return 1.25;
  if (/^([4-6]XL|[4-6]X)$/.test(s)) return 1.35;
  return 1;
}

/** One garment's shipping weight in ounces, to 0.1 oz rounded up. `kind` is
 *  "tee", "crew", "hoodie" or "tote"; youth tees and fleece are lighter. */
export function garmentOz(kind, size, fit = "adult") {
  const youth = fit === "youth";
  const base = kind === "tee" ? (youth ? GARMENT_OZ.youthTee : GARMENT_OZ.tee)
    : kind === "crew" ? (youth ? GARMENT_OZ.youthFleece : GARMENT_OZ.crew)
      : kind === "hoodie" ? (youth ? GARMENT_OZ.youthFleece : GARMENT_OZ.hoodie)
        : kind === "tote" ? GARMENT_OZ.tote
          : null;
  if (base === null) throw new Error(`no shipping weight for a ${kind}`);
  return Math.ceil(base * (kind === "tote" ? 1 : sizeFactor(size)) * 10 - 1e-9) / 10;
}

/** The parcels `garmentsOz` ounces of garments ship in: as few mailers as
 *  hold them, the garments shared evenly, each weighing its share plus the
 *  mailer. Nothing ships for an empty bag. */
export function parcelsOz(garmentsOz, rule = SHIPPING_RULE) {
  if (!(garmentsOz > 0)) return [];
  const mailers = Math.ceil(garmentsOz / rule.mailerHoldsOz - 1e-9);
  const each = garmentsOz / mailers + rule.mailerOz;
  if (each > POSTAGE_MAX_OZ) throw new Error(`a ${each.toFixed(1)} oz mailer is heavier than the postage table`);
  return Array.from({ length: mailers }, () => Math.round(each * 100) / 100);
}

/** Postage for `garmentsOz` ounces of garments, before handling, in cents. */
export function postageForCents(garmentsOz, rule = SHIPPING_RULE) {
  const total = parcelsOz(garmentsOz, rule).reduce((sum, oz) => sum + postageCents(oz, rule.zone), 0);
  return Math.min(rule.maxCents, total);
}

/** What a shipped order with `garmentsOz` ounces of garments pays for
 *  shipping and handling, in cents. Nothing ships for an empty bag. */
export function shippingAndHandlingCents(garmentsOz, { handlingCents = HANDLING_CENTS, ...rule } = { handlingCents: HANDLING_CENTS, ...SHIPPING_RULE }) {
  if (!(garmentsOz > 0)) return 0;
  return handlingCents + postageForCents(garmentsOz, { ...SHIPPING_RULE, ...rule });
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
