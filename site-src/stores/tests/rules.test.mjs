import assert from "node:assert/strict";
import test from "node:test";
import { POSTAGE, POSTAGE_MAX_OZ, billableOz, postageCents } from "../postage.mjs";
import {
  GARMENT_IN, GARMENT_OZ, HANDLING_CENTS, SHIPPING_RULE, garmentIn, garmentOz, packOrder, packedGarment, postageForCents,
  shippingAndHandlingCents, shippingRuleShort, shippingRuleText, sizeFactor,
} from "../rules.mjs";

const tee = { oz: 6.5, inches: 0.65 };
const hoodie = { oz: 22, inches: 2 };
const n = (garment, qty) => ({ ...garment, qty });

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

test("a parcel over 1 cubic foot pays for its size when that's more than its weight (DMM 283.1.4)", () => {
  assert.equal(billableOz(49.4, 19, 14.5, 4), 49.4, "a full mailer: 19 x 15 x 4 = 1,140 cu in");
  assert.equal(billableOz(49.4, 19, 14.5, 6), 49.4, "1,710 cu in: still under");
  assert.equal(billableOz(20, 19, 14.5, 7), 240, "1,995 cu in ÷ 139 = 14.4, so 15 lb");
  assert.equal(billableOz(300, 19, 14.5, 7), 300, "heavier than its size: its weight");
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

test("garments fold to a thickness, thicker for big sizes, the same estimates as ark-designer's", () => {
  assert.deepEqual(GARMENT_IN, { tee: 0.65, youthTee: 0.45, crew: 1.6, hoodie: 2, youthFleece: 1.3, tote: 0.5 });
  assert.equal(garmentIn("tee", "L"), 0.65);
  assert.equal(garmentIn("tee", "2XL"), 0.75, "0.65 × 1.12, rounded up to 0.05 in");
  assert.equal(garmentIn("tee", "M", "youth"), 0.45);
  assert.equal(garmentIn("crew", "2XL"), 1.8);
  assert.equal(garmentIn("hoodie", "3XL"), 2.5);
  assert.equal(garmentIn("tote", "One size"), 0.5);
  assert.deepEqual(packedGarment("hoodie", "L"), { oz: 22, inches: 2 });
  assert.throws(() => garmentIn("blanket", "L"), /no shipping weight/);
});

test("an order packs into 14.5 x 19 in mailers up to 4 in thick, each with the 5.4 oz mailer", () => {
  assert.deepEqual(
    [SHIPPING_RULE.mailerLengthIn, SHIPPING_RULE.mailerWidthIn, SHIPPING_RULE.mailerOz, SHIPPING_RULE.mailerHoldsIn],
    [19, 14.5, 5.4, 4],
  );
  assert.deepEqual(packOrder([]), { mailers: 0, parcels: [] });
  assert.deepEqual(packOrder([tee]).parcels, [{ oz: 11.9, lengthIn: 19, widthIn: 14.5, heightIn: 0.65, garments: 1 }]);
  assert.deepEqual(packOrder([n(tee, 6)]).parcels.map((p) => [p.garments, p.oz, p.heightIn]), [[6, 44.4, 3.9]], "6 tees fill one");
  assert.deepEqual(packOrder([n(tee, 7)]).parcels.map((p) => [p.garments, p.oz]), [[6, 44.4], [1, 11.9]], "a 7th takes another");
  assert.deepEqual(packOrder([n(hoodie, 2)]).parcels.map((p) => [p.garments, p.oz]), [[2, 49.4]], "2 hoodies fill one");
  assert.deepEqual(packOrder([n(tee, 3), hoodie]).parcels.map((p) => p.garments), [4], "a hoodie and 3 tees share one (3.95 in)");
  assert.deepEqual(packOrder([n(tee, 4), hoodie]).parcels.map((p) => [p.garments, p.oz]), [[4, 46.9], [1, 11.9]], "bulkiest first");
  assert.deepEqual(packOrder([{ oz: 30, inches: 5 }, tee]).parcels.map((p) => p.garments), [1, 1], "too thick for a mailer: ships alone");
  assert.deepEqual(packOrder([{ oz: 0, inches: 1 }, { oz: 5, inches: -1 }, n(tee, 0), n(tee, Number.NaN)]), { mailers: 0, parcels: [] });
  assert.deepEqual(packOrder([n(hoodie, 100)]), { mailers: 50, parcels: [] }, "past 12 mailers it pays the cap, so it isn't packed");
});

test("every store's rule: shipped orders pay $4.50 handling plus postage for each mailer at zone 5, postage at most $35", () => {
  assert.equal(HANDLING_CENTS, 450);
  assert.equal(SHIPPING_RULE.zone, 5);
  assert.equal(SHIPPING_RULE.maxCents, 3500);
  assert.equal(shippingAndHandlingCents([]), 0, "nothing ships for an empty bag");
  assert.equal(shippingAndHandlingCents([tee]), 450 + 824, "one tee: under 1 lb");
  assert.equal(shippingAndHandlingCents([n(tee, 4)]), 450 + 1050, "four tees: 2 lb");
  assert.equal(shippingAndHandlingCents([n(tee, 6)]), 450 + 1212, "six tees: 3 lb");
  assert.equal(shippingAndHandlingCents([hoodie]), 450 + 1050, "one hoodie: 2 lb");
  assert.equal(shippingAndHandlingCents([n(hoodie, 2)]), 450 + 1389, "two hoodies: 4 lb");
  assert.equal(shippingAndHandlingCents([n(tee, 7)]), 450 + 1212 + 824, "seven tees: a 3 lb mailer and one under 1 lb");
  assert.equal(shippingAndHandlingCents([n(hoodie, 3)]), 450 + 1389 + 1050, "handling once, however many mailers");
  assert.equal(postageForCents([n(tee, 60)]), 3500, "postage stops at $35");
  assert.equal(shippingAndHandlingCents([n(tee, 60)]), 3950);
  assert.equal(shippingAndHandlingCents([n(tee, 1e12)]), 3950, "a nonsense quantity costs nothing to price");
  assert.equal(shippingAndHandlingCents([{ oz: 200, inches: 1 }]), 3950, "a mailer the table can't price pays the most there is");
  assert.equal(shippingAndHandlingCents([tee], { handlingCents: 0, zone: 1 }), 733, "a store can change the fee or the zone");
  for (let tees = 0; tees <= 40; tees += 1) {
    for (let hoods = 0; hoods <= 12; hoods += 1) {
      if (tees + hoods === 0) continue;
      const cents = shippingAndHandlingCents([n(tee, tees), n(hoodie, hoods)]);
      assert.ok(Number.isInteger(cents) && cents > 450 && cents <= 3950, `${tees} tees and ${hoods} hoodies: ${cents}`);
    }
  }
});

test("the rule in words", () => {
  assert.equal(shippingRuleText(), "a $4.50 handling fee plus USPS Ground Advantage postage for the order's weight, up to $39.50 an order");
  assert.equal(shippingRuleShort(), "$4.50 handling + USPS postage by weight · max $39.50");
});
