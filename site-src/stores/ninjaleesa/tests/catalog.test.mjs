import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DELIVERY, GARMENTS, HOOD_COLOURS, INKS, MAPLE_COLOURS, PRICE_CENTS, PRODUCTS, ROBOTS, STORE, TANK_COLOURS, TEE_COLOURS, TEE_SIZES, YHOOD_COLOURS, YOUTH_COLOURS,
  YOUTH_SIZES, bagTotals, colourOf, contrast, deliveryKey, garmentLook, inkFor, inksFor, normaliseLine, productById, productsIn, sidesOf, unitPriceCents,
} from "../catalog.mjs";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const IMAGES = path.join(HERE, "..", "images");

test("it's a sample at /ninjaleesa", () => {
  assert.equal(STORE.sample, true);
  assert.equal(STORE.path, "/ninjaleesa");
});

test("a sample stays out of search and credits ARK in the footer", () => {
  assert.equal(STORE.indexable, false);
  assert.equal(ROBOTS, "noindex, nofollow");
  assert.equal(STORE.credit.href, "https://arkscreenprinting.com");
});

test("every colour each blank comes in", () => {
  const counts = [[TEE_COLOURS, 75], [MAPLE_COLOURS, 33], [TANK_COLOURS, 2], [HOOD_COLOURS, 15], [YOUTH_COLOURS, 15], [YHOOD_COLOURS, 2]];
  for (const [list, n] of counts) {
    assert.equal(list.length, n);
    assert.equal(new Set(list.map((c) => c.id)).size, list.length, "colour ids are unique");
    for (const c of list) assert.match(c.hex, /^#[0-9A-F]{6}$/, c.name);
  }
});

test("seven products, each in a colour and ink that reads on it, with prints inside the canvas", () => {
  assert.equal(PRODUCTS.length, 7);
  assert.equal(new Set(PRODUCTS.map((p) => p.id)).size, 7);
  for (const p of PRODUCTS) {
    assert.ok(GARMENTS[p.garment], p.id);
    assert.ok(colourOf(p, p.colour), `${p.id} default colour`);
    assert.equal(inkFor(p, p.colour, p.ink).id, p.ink, `${p.id} default ink reads on its default colour`);
    assert.ok(p.prints.front, `${p.id} front`);
    for (const side of Object.keys(p.prints)) {
      assert.ok(GARMENTS[p.garment].views[side], `${p.id} has a ${side} view for its ${side} print`);
      const [left, top, width] = p.prints[side].box;
      assert.ok(left >= 0 && top >= 0 && width > 0 && left + width <= 1000, `${p.id} ${side} box`);
    }
  }
  for (const name of ["word", "figure"]) assert.ok(fs.existsSync(path.join(IMAGES, "art", `${name}.webp`)), `${name}.webp`);
  assert.equal(productsIn("all").length, 7);
  assert.equal(productsIn("youth").length, 2);
  assert.equal(productsIn("womens").length, 2);
  assert.equal(productsIn("hoodies").length, 2);
});

test("every garment template the products use is there", () => {
  for (const garment of Object.values(GARMENTS)) {
    for (const view of Object.values(garment.views)) {
      for (const map of ["shade", "sheen"]) assert.ok(fs.existsSync(path.join(IMAGES, "garments", `${view}-${map}.webp`)), `${view}-${map}.webp`);
    }
  }
});

test("her ten logo colors, and only the ones that read on a garment", () => {
  assert.deepEqual(INKS.map((i) => i.name), ["Silver", "Gold", "Pink", "Yellow", "Lime Green", "Teal", "White", "Black", "Teal & Black", "White & Black"]);
  const black = inksFor("#000000").map((i) => i.id);
  assert.ok(!black.includes("black") && !black.includes("teal-black"), "nothing black on black");
  assert.ok(black.includes("silver") && black.includes("gold"));
  const white = inksFor("#FFFFFF").map((i) => i.id);
  assert.ok(!white.includes("white") && !white.includes("yellow"), "nothing white or yellow on white");
  // Her own Teal & Black on dark grey.
  assert.ok(inksFor("#323031").some((i) => i.id === "teal-black"));
  for (const hex of [...TEE_COLOURS, ...MAPLE_COLOURS, ...YOUTH_COLOURS].map((c) => c.hex)) {
    assert.ok(inksFor(hex).length >= 2, `${hex} has at least two inks`);
  }
});

test("a colour change moves the ink to one that reads, and the look tints both layers", () => {
  const tee = productById("logo-tee");
  assert.equal(inkFor(tee, "black", "silver").id, "silver");
  assert.equal(inkFor(tee, "black", "teal-black").id, "silver", "falls back to the product's own ink");
  assert.equal(inkFor(tee, "white", "white").id, "silver");
  const look = garmentLook(productById("womens-tee"), "coal", "front", "teal-black");
  assert.deepEqual(look.prints.map((p) => [p.art, p.tint]), [["word", "#4FE0CF"], ["figure", "#141414"]]);
  assert.equal(look.inkColours, 2);
  assert.ok(contrast("#FFFFFF", "#000000") > 20);
});

test("the tank is front-only: it can't be turned, and its back shows the front", () => {
  const tank = productById("racerback");
  assert.deepEqual(sidesOf(tank), ["front"]);
  assert.equal(garmentLook(tank, "black", "back", "gold").template, "tank-front");
});

test("prices: tees $29.99, hoodies $79.99, youth tees $21.99, with adult size upcharges only", () => {
  assert.deepEqual(PRICE_CENTS, { tee: 2999, maple: 2999, tank: 2499, hood: 7999, ytee: 2199, yhood: 4999 });
  const tee = productById("logo-tee");
  assert.deepEqual(TEE_SIZES.map((s) => unitPriceCents(tee, s)), [2999, 2999, 2999, 2999, 2999, 3299, 3299, 3499, 3499]);
  assert.equal(unitPriceCents(productById("back-tee"), "M"), 3499, "the two-print tee");
  const youth = productById("youth-tee");
  assert.deepEqual(YOUTH_SIZES.map((s) => unitPriceCents(youth, s)), [2199, 2199, 2199, 2199, 2199]);
});

test("print on demand ships to the door only", () => {
  assert.deepEqual(Object.keys(DELIVERY), ["ship"]);
  assert.equal(deliveryKey("store"), "ship");
  assert.equal(deliveryKey("__proto__"), "ship");
  assert.equal(deliveryKey(undefined), "ship");
});

test("a bag line must be something the store sells, and shipping is added", () => {
  const ok = { productId: "logo-tee", colour: "black", ink: "gold", size: "L", quantity: 2 };
  assert.deepEqual(normaliseLine(ok), { ...ok, key: "logo-tee:black:gold:L" });
  assert.equal(normaliseLine({ ...ok, productId: "nope" }), null);
  assert.equal(normaliseLine({ ...ok, size: "6XL" }), null);
  assert.equal(normaliseLine({ ...ok, ink: "black" }), null, "an ink that doesn't read on the colour");
  assert.equal(normaliseLine({ ...ok, ink: undefined }), null);
  assert.equal(normaliseLine({ ...ok, quantity: 0 }), null);
  const lines = [ok, { productId: "youth-hoodie", colour: "black", ink: "teal", size: "10", quantity: 1 }];
  assert.deepEqual(bagTotals(lines, "ship"), { count: 3, subtotal: 2 * 2999 + 4999, shipping: 450 + 800 + 2 * 300, total: 10997 + 1850 });
});
