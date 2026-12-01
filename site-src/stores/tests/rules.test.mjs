import assert from "node:assert/strict";
import test from "node:test";
import { POSTAGE, POSTAGE_MAX_OZ, postageCents } from "../postage.mjs";
import {
  GARMENT_OZ, HANDLING_CENTS, SHIPPING_RULE, garmentOz, parcelsOz, postageForCents, shippingAndHandlingCents, shippingRuleShort,
  shippingRuleText, sizeFactor,
} from "../rules.mjs";

test("the postage table: USPS Ground Advantage from 80922, every row priced for zones 1–8", () => {
  assert.equal(POSTAGE.service, "USPS Ground Advantage");
  assert.equal(POSTAGE.from, "80922");
  assert.deepEqual(POSTAGE.zones, [1, 2, 3, 4, 5, 6, 7, 8]);
  let previous = null;
  for (const [limit, prices] of POSTAGE.rows) {
    assert.equal(prices.length, 8, `${limit} oz`);
    for (const cents of prices) assert.ok(Number.isInteger(cents) && cents > 0, `${limit} oz: ${cents}`);
    for (let z = 1; z < prices.length; z += 1) assert.ok(prices[z] >= prices[z - 1], `${limit} oz costs more farther away`);
    if (previous) {
      assert.ok(limit > previous[0], "rows go up in weight");
      previous[1].forEach((cents, z) => assert.ok(prices[z] >= cents, `${limit} oz costs at least ${previous[0]} oz in zone ${z + 1}`));
    }
    previous = [limit, prices];
  }
  assert.equal(POSTAGE_MAX_OZ, 160, "up to 10 lb");
});

test("a parcel pays the first row its weight fits under, the way USPS rounds", () => {
  assert.equal(postageCents(11.9, 5), 824, "a tee in its mailer");
  assert.equal(postageCents(15.999, 5), 824);
  assert.equal(postageCents(16, 5), 929, "exactly 1 lb");
  assert.equal(postageCents(16.01, 5), 1050, "over 1 lb rounds up to 2 lb");
  assert.equal(postageCents(32, 1), 839);
  assert.equal(postageCents(160, 8), 2639);
  assert.throws(() => postageCents(160.5, 5), /heavier than the postage table/);
  assert.throws(() => postageCents(0, 5), /weighs something/);
  assert.throws(() => postageCents(10, 9), /zone 9/);
});

test("garment weights are the ones ShipStation is sent, bigger for big sizes", () => {
  assert.deepEqual(GARMENT_OZ, { tee: 6.5, youthTee: 4.5, crew: 18, hoodie: 22, youthFleece: 14, tote: 9 });
  assert.equal(garmentOz("tee", "L"), 6.5);
  assert.equal(garmentOz("tee", "XS"), 6.5, "small sizes keep the M–XL weight");
  assert.equal(garmentOz("tee", "2XL"), 7.3, "6.5 × 1.12, rounded up");
  assert.equal(garmentOz("tee", "5XL"), 8.8, "6.5 × 1.35, rounded up");
  assert.equal(garmentOz("tee", "M", "youth"), 4.5);
  assert.equal(garmentOz("crew", "L"), 18);
  assert.equal(garmentOz("crew", "L", "youth"), 14);
  assert.equal(garmentOz("hoodie", "3XL"), 27.5);
  assert.equal(garmentOz("tote", "One size"), 9);
  assert.equal(sizeFactor(" 2xl "), 1.12);
  assert.throws(() => garmentOz("blanket", "L"), /no shipping weight/);
});

test("an order ships in as few mailers as hold it, each with the 5.4 oz mailer", () => {
  assert.equal(SHIPPING_RULE.mailerOz, 5.4);
  assert.equal(SHIPPING_RULE.mailerHoldsOz, 44);
  assert.deepEqual(parcelsOz(0), []);
  assert.deepEqual(parcelsOz(6.5), [11.9]);
  assert.deepEqual(parcelsOz(44), [49.4], "2 hoodies fill one mailer");
  assert.deepEqual(parcelsOz(45.5), [28.15, 28.15], "7 tees take two");
});

test("every store's rule: shipped orders pay $4.50 handling plus postage for their weight at zone 5, at most $35", () => {
  assert.equal(HANDLING_CENTS, 450);
  assert.equal(SHIPPING_RULE.zone, 5);
  assert.equal(SHIPPING_RULE.maxCents, 3500);
  assert.equal(shippingAndHandlingCents(0), 0, "nothing ships for an empty bag");
  assert.equal(shippingAndHandlingCents(6.5), 450 + 824, "one tee: under 1 lb");
  assert.equal(shippingAndHandlingCents(4 * 6.5), 450 + 1050, "four tees: 2 lb");
  assert.equal(shippingAndHandlingCents(6 * 6.5), 450 + 1212, "six tees: 3 lb");
  assert.equal(shippingAndHandlingCents(22), 450 + 1050, "one hoodie: 2 lb");
  assert.equal(shippingAndHandlingCents(44), 450 + 1389, "two hoodies: 4 lb");
  assert.equal(shippingAndHandlingCents(7 * 6.5), 450 + 2 * 1050, "seven tees: two 2 lb mailers");
  assert.equal(postageForCents(60 * 6.5), 3500, "postage stops at $35");
  assert.equal(shippingAndHandlingCents(60 * 6.5), 3950);
  assert.equal(shippingAndHandlingCents(6.5, { handlingCents: 0, zone: 1 }), 733, "a store can change the fee or the zone");
});

test("the rule in words", () => {
  assert.equal(shippingRuleText(), "a $4.50 handling fee plus USPS Ground Advantage postage for the order's weight, up to $39.50 an order");
  assert.equal(shippingRuleShort(), "$4.50 handling + USPS postage by weight · max $39.50");
});
