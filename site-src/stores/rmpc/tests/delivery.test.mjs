// Event pickup is switched off for now (catalog.mjs EVENT_PICKUP, Alex
// 2026-12-16). The bag and the checkout drop it, and the orders that chose it
// still read as event pickup.

import assert from "node:assert/strict";
import test from "node:test";
import { createCheckoutHandler } from "../../../../netlify/functions/rmpc-checkout.mjs";
import { toOrder } from "../../../../netlify/functions/rmpc-orders.mjs";
import { DELIVERY_OPTIONS, EVENT_PICKUP, deliveryKey, deliveryOptions, encodeItems, priceOrder } from "../catalog.mjs";

const ORIGIN = "https://arkscreenprinting.com";
const LINE = { productId: "wordmark-tee", variant: "gildan-adult", size: "L", quantity: 1 };

/** A checkout handler whose Stripe answers `answer`, and the calls it got. */
function withStripe(answer = {}) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify(answer), { status: 200 });
  };
  return { calls, handler: createCheckoutHandler({ env: { STRIPE_SECRET_KEY: "sk_test_unit" }, fetchImpl }) };
}

test("event pickup is off for now: the bag offers store pickup, then shipping", () => {
  assert.equal(EVENT_PICKUP, false);
  assert.deepEqual(DELIVERY_OPTIONS, ["store", "ship"]);
  assert.deepEqual(deliveryOptions(), DELIVERY_OPTIONS);
});

test("checkout refuses event pickup from a page loaded before the switch, and says what to choose", async () => {
  const error = "Event pickup isn't available right now. Choose store pickup or shipping.";
  assert.deepEqual(priceOrder({ delivery: "pickup", lines: [LINE] }), { ok: false, error });
  const stripe = withStripe();
  const res = await stripe.handler(new Request(`${ORIGIN}/api/rmpc/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ delivery: "pickup", lines: [LINE] }),
  }));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, error);
  assert.equal(stripe.calls.length, 0, "nothing reached Stripe");
});

test("switched back on, event pickup is offered first again, and free", () => {
  const offered = deliveryOptions(true);
  assert.deepEqual(offered, ["pickup", "store", "ship"]);
  const order = priceOrder({ delivery: "pickup", lines: [LINE] }, offered);
  assert.equal(order.ok, true);
  assert.equal(order.delivery, "pickup");
  assert.equal(order.shippingCents, 0);
  assert.equal(priceOrder({ delivery: "drone", lines: [LINE] }, offered).error, "Choose event pickup, store pickup or shipping.");
});

test("orders that chose event pickup still read as event pickup", async () => {
  const paid = {
    id: "cs_live_aaaaaaaaaaaaEVNT0001",
    created: 1_799_000_000,
    status: "complete",
    payment_status: "paid",
    metadata: { channel: "rmpc-store", delivery: "pickup", garments: "1", ...encodeItems([{ ...LINE, unitCents: 2999 }]) },
    customer_details: { name: "Sam Taylor", email: "sam@example.com", phone: "+17195550100" },
    amount_subtotal: 2999,
    amount_total: 3216,
    total_details: { amount_shipping: 0, amount_tax: 217, amount_discount: 0 },
    payment_intent: { id: "pi_1", latest_charge: { id: "ch_1", amount_refunded: 0 } },
  };
  assert.equal(deliveryKey("pickup"), "pickup", "what the order board and the dashboard read");
  const order = toOrder(paid);
  assert.equal(order.delivery, "Event pickup", "the export");
  assert.equal(order.shipTo, "");
  // The page's lookup, for a buyer who comes back after paying.
  const res = await withStripe(paid).handler(new Request(`${ORIGIN}/api/rmpc/checkout?session_id=${paid.id}`));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).delivery, "pickup");
});
