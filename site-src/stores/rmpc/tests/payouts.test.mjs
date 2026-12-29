import assert from "node:assert/strict";
import test from "node:test";
import { createPayoutsHandler } from "../../../../netlify/functions/rmpc-payouts.mjs";
import { DEFAULT_MAX_CENTS, orderShare, parseCosts, payoutDetails, payoutOrder, payoutSettings } from "../../../../netlify/lib/rmpc-payouts.mjs";
import { stripeRequest } from "../../../../netlify/lib/stripe.mjs";
import { encodeItems } from "../catalog.mjs";

// Made-up prices: ARK's real quote to RMPC never goes in this repository.
const SHEET = {
  store: "rmpc",
  groups: {
    athlete: {
      "gildan-adult": { 25: "20.00", 50: "18.00", 100: "15.00", upcharge: "2.00" },
      "independent-adult": { 25: "40.00", 50: "38.00", 100: "35.00", upcharge: "3.00" },
    },
    wordmark: {
      "next-level-adult": { 25: "$18.00", 50: "16.00", 100: "14.00", upcharge: "1.50" },
      "next-level-youth": { 25: 17, 50: 15, 100: 13 },
      "independent-adult": { 25: "35.00", 50: "33.00", 100: "30.00", upcharge: "3.00" },
    },
  },
};
const FROM_ISO = "2026-12-11T00:00:00-07:00";
const FROM = Date.parse(FROM_ISO) / 1000;
const ACCOUNT = "acct_1TestRmpcAccount";
const ENV = {
  STRIPE_SECRET_KEY: "sk_test_unit",
  RMPC_PAYOUTS: "on",
  RMPC_PAYOUT_ACCOUNT: ACCOUNT,
  RMPC_PAYOUTS_FROM: FROM_ISO,
  RMPC_PAYOUT_COSTS: JSON.stringify(SHEET),
};
const COSTS = parseCosts(ENV.RMPC_PAYOUT_COSTS).costs;

let count = 0;
/** A Checkout session as Stripe lists it, payment_intent.latest_charge expanded. */
function session(items, { created = FROM + 3600, refunded = 0, shipping = 0, channel = "rmpc-store", paid = true, disputed = false, charge = true } = {}) {
  count += 1;
  const n = String(count).padStart(8, "0");
  const lines = items.map(([productId, variant, size, quantity, unitCents]) => ({ productId, variant, size, quantity, unitCents }));
  const subtotal = lines.reduce((sum, l) => sum + l.quantity * l.unitCents, 0);
  return {
    id: `cs_test_a1b2c3d4e5${n}`,
    object: "checkout.session",
    created,
    status: "complete",
    payment_status: paid ? "paid" : "unpaid",
    amount_subtotal: subtotal,
    amount_total: subtotal + shipping,
    metadata: { channel, delivery: "pickup", garments: String(lines.reduce((s, l) => s + l.quantity, 0)), ...encodeItems(lines) },
    payment_intent: { id: `pi_test_${n}`, latest_charge: charge ? { id: `ch_test_${n}`, amount_refunded: refunded, disputed } : null },
  };
}

/** Stripe with sessions and transfers to list; POST /v1/transfers answers a
 *  new transfer, or an error for a charge in `failFor`; POST /v1/charges/py_…
 *  labels the payment the transfer made in RMPC's account (or, with
 *  `labelFails`, answers that Stripe can't find it). */
function fakeStripe({ sessions = [], transfers = [], failFor = [], labelFails = false } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const u = new URL(url);
    const form = new URLSearchParams(init.body ?? u.search);
    calls.push({ path: u.pathname, method: init.method, form, headers: init.headers });
    const answer = (body, status = 200) => new Response(JSON.stringify(body), { status });
    if (u.pathname === "/v1/checkout/sessions") return answer({ object: "list", data: sessions, has_more: false });
    if (u.pathname === "/v1/transfers" && init.method === "GET") return answer({ object: "list", data: transfers, has_more: false });
    if (u.pathname === "/v1/transfers" && init.method === "POST") {
      const source = form.get("source_transaction");
      if (failFor.includes(source)) return answer({ error: { message: "Your destination account needs the transfers capability." } }, 400);
      return answer({ id: `tr_for_${source}`, object: "transfer", amount: Number(form.get("amount")), destination_payment: `py_for_${source}` });
    }
    if (u.pathname.startsWith("/v1/charges/py_for_") && init.method === "POST") {
      if (labelFails) return answer({ error: { message: "No such charge: 'py_for_…'" } }, 404);
      return answer({ id: u.pathname.slice("/v1/charges/".length), object: "charge" });
    }
    return answer({ error: { message: "unexpected call" } }, 404);
  };
  return {
    calls,
    fetchImpl,
    posts: () => calls.filter((c) => c.method === "POST"),
    transfers: () => calls.filter((c) => c.method === "POST" && c.path === "/v1/transfers"),
    labels: () => calls.filter((c) => c.method === "POST" && c.path.startsWith("/v1/charges/")),
  };
}

test("the cost sheet reads in cents, with or without the dashboard's \"groups\" wrapper", () => {
  const wrapped = parseCosts(JSON.stringify(SHEET));
  const bare = parseCosts(JSON.stringify(SHEET.groups));
  assert.equal(wrapped.ok, true);
  assert.deepEqual(wrapped, bare);
  assert.deepEqual(wrapped.costs.athlete["gildan-adult"], { base: 2000, upcharge: 200 });
  assert.deepEqual(wrapped.costs.wordmark["next-level-adult"], { base: 1800, upcharge: 150 }, "a $ sign is fine");
  assert.deepEqual(wrapped.costs.wordmark["next-level-youth"], { base: 1700, upcharge: 0 }, "numbers are dollars too; youth has no upcharge");
});

test("a cost sheet that isn't one is refused, naming what's wrong", () => {
  assert.match(parseCosts(undefined).error, /isn't set/);
  assert.match(parseCosts("{nope").error, /isn't valid JSON/);
  assert.match(parseCosts("[]").error, /isn't a cost sheet/);
  assert.match(parseCosts(JSON.stringify({ hoodie: {} })).error, /design group "hoodie"/);
  assert.match(parseCosts(JSON.stringify({ athlete: { "bella-adult": { 25: "1" } } })).error, /"bella-adult"/);
  assert.match(parseCosts(JSON.stringify({ athlete: { "gildan-adult": { 25: "twenty" } } })).error, /25-piece price isn't a dollar amount/);
  assert.match(parseCosts(JSON.stringify({ athlete: { "gildan-adult": { 25: "20", upcharge: "lots" } } })).error, /upcharge isn't a dollar amount/);
});

test("RMPC's share is each garment's price minus ARK's 25-piece price, with the upcharge on adult 2XL", () => {
  const order = payoutOrder(session([
    ["athlete-tee", "gildan-adult", "L", 2, 2999],
    ["wordmark-crew", "independent-adult", "2XL", 1, 5999],
    ["wordmark-tee", "next-level-adult", "2XL", 1, 2999],
    ["wordmark-tee", "next-level-youth", "XL", 1, 2999],
  ]));
  const lines = [(2999 - 2000) * 2, 5999 - 3500 - 300, 2999 - 1800 - 150, 2999 - 1700];
  const share = orderShare(order, COSTS);
  assert.equal(share.ok, true);
  assert.equal(share.cents, lines.reduce((a, b) => a + b, 0));
  assert.equal(share.refundOff, 0);
  assert.deepEqual(share.lines.map((l) => l.cents), lines);
  assert.deepEqual(share.lines[1], {
    product: "RMPC Team Crewneck", garment: "Independent SS3000 adult", size: "2XL", quantity: 1,
    unitCents: 5999, baseCents: 3500, upchargeCents: 300, cents: 5999 - 3500 - 300,
  });
});

test("a partial refund comes off the share, at most the garment money; a full refund leaves nothing", () => {
  const items = [["athlete-crew", "independent-adult", "M", 1, 5999]];
  const partial = orderShare(payoutOrder(session(items, { refunded: 500 })), COSTS);
  assert.equal(partial.cents, 5999 - 4000 - 500);
  assert.equal(partial.refundOff, 500);
  const full = orderShare(payoutOrder(session(items, { refunded: 5999 + 1250, shipping: 1250 })), COSTS);
  assert.equal(full.cents, 0);
  assert.equal(full.refundOff, 5999, "at most the garment money");
});

test("a transfer is itemized: one line per garment with its price, ARK's price, any 2XL upcharge and the share", () => {
  const order = payoutOrder(session([
    ["wordmark-crew", "independent-adult", "2XL", 1, 5999],
    ["wordmark-tee", "next-level-youth", "M", 2, 2999],
  ], { refunded: 300 }));
  const details = payoutDetails(order, orderShare(order, COSTS));
  assert.equal(details.metadata.item_1, "RMPC Team Crewneck · Independent SS3000 adult · 2XL · 1 × ($59.99 − ARK $35.00 − 2XL upcharge $3.00) = $21.99");
  assert.equal(details.metadata.item_2, "RMPC Team Tee · Next Level 3310 youth · M · 2 × ($29.99 − ARK $17.00) = $25.98");
  assert.equal(details.metadata.refund_off, "$3.00");
  assert.equal(details.metadata.share, "$44.97");
  assert.equal(details.metadata.garments, "3");
  assert.equal(details.metadata.priced_at, "25-piece price");
  assert.equal(details.metadata.rmpc_session, order.session);
  assert.equal(details.description, `RMPC Season Store order ${order.ref}: 3 garments, RMPC's share $44.97 at ARK's 25-piece price, less $3.00 refunded`);
  const { channel, rmpc_session, ...forRmpc } = details.metadata;
  assert.deepEqual(details.rmpcMetadata, forRmpc, "RMPC's copy is the same lines without ARK's own ids");
});

test("past 40 garment lines, the last metadata line sums up the rest, inside Stripe's 50 keys", () => {
  const order = payoutOrder(session(Array.from({ length: 45 }, () => ["athlete-tee", "gildan-adult", "M", 1, 2999])));
  const { metadata } = payoutDetails(order, orderShare(order, COSTS));
  assert.ok(Object.keys(metadata).length <= 50);
  assert.match(metadata.item_39, /^RMPC Athlete Tee · Gildan 5000 adult · M · 1 × /);
  assert.equal(metadata.item_40, `and 6 more garment lines, $${((6 * (2999 - 2000)) / 100).toFixed(2)} in all`);
  assert.equal("item_41" in metadata, false);
});

test("an order with a garment the sheet doesn't price isn't paid automatically", () => {
  const order = payoutOrder(session([["athlete-tee", "next-level-adult", "M", 1, 2999]]));
  assert.deepEqual(orderShare(order, COSTS), { ok: false, missing: "athlete next-level-adult" });
});

test("payouts are off unless RMPC_PAYOUTS says on or dry-run, and a bad setting is named", () => {
  assert.deepEqual(payoutSettings({}), { off: true });
  assert.deepEqual(payoutSettings({ ...ENV, RMPC_PAYOUTS: "yes" }), { off: true });
  const on = payoutSettings(ENV);
  assert.equal(on.ok, true);
  assert.equal(on.dryRun, false);
  assert.equal(on.fromSeconds, FROM);
  assert.equal(on.maxCents, DEFAULT_MAX_CENTS);
  assert.equal(payoutSettings({ ...ENV, RMPC_PAYOUTS: " Dry-Run " }).dryRun, true);
  assert.equal(payoutSettings({ ...ENV, RMPC_PAYOUT_MAX: "$120" }).maxCents, 12000);
  const bad = payoutSettings({ RMPC_PAYOUTS: "on", RMPC_PAYOUT_ACCOUNT: "rmpc", RMPC_PAYOUTS_FROM: "soon", RMPC_PAYOUT_MAX: "-1" });
  assert.equal(bad.ok, false);
  assert.equal(bad.problems.length, 5, bad.problems.join(" | "));
});

test("each new paid order gets one transfer of RMPC's share, out of its own payment", async () => {
  const order = session([["wordmark-tee", "next-level-youth", "M", 2, 2999]], { shipping: 1250 });
  const other = { ...session([["athlete-tee", "gildan-adult", "S", 1, 2999]]), metadata: { channel: "designer" } };
  const unpaid = session([["athlete-tee", "gildan-adult", "S", 1, 2999]], { paid: false });
  const stripe = fakeStripe({ sessions: [order, other, unpaid] });
  const res = await createPayoutsHandler({ env: ENV, fetchImpl: stripe.fetchImpl })();
  assert.equal(res.status, 200);

  const list = stripe.calls.find((c) => c.path === "/v1/checkout/sessions");
  assert.equal(list.form.get("created[gte]"), String(FROM), "orders before RMPC_PAYOUTS_FROM are left alone");
  assert.equal(list.form.get("status"), "complete");
  assert.equal(list.form.get("expand[0]"), "data.payment_intent.latest_charge");
  assert.equal(stripe.calls.find((c) => c.path === "/v1/transfers" && c.method === "GET").form.get("destination"), ACCOUNT);

  const posts = stripe.transfers();
  assert.equal(posts.length, 1, "only this store's paid orders");
  const { form, headers } = posts[0];
  assert.equal(form.get("amount"), String((2999 - 1700) * 2), "shipping and tax stay with ARK");
  assert.equal(form.get("currency"), "usd");
  assert.equal(form.get("destination"), ACCOUNT);
  assert.equal(form.get("source_transaction"), order.payment_intent.latest_charge.id);
  assert.equal(form.get("metadata[rmpc_session]"), order.id);
  assert.equal(form.get("metadata[order]"), order.id.slice(-8).toUpperCase());
  assert.equal(form.get("metadata[garments]"), "2");
  assert.equal(form.get("metadata[item_1]"), "RMPC Team Tee · Next Level 3310 youth · M · 2 × ($29.99 − ARK $17.00) = $25.98");
  assert.equal(form.get("description"), `RMPC Season Store order ${order.id.slice(-8).toUpperCase()}: 2 garments, RMPC's share $25.98 at ARK's 25-piece price`);
  assert.equal(headers["Idempotency-Key"], `rmpc-payout-${order.id}-${(2999 - 1700) * 2}`);

  const labels = stripe.labels();
  assert.equal(labels.length, 1, "the payment in RMPC's account gets the same label");
  assert.equal(labels[0].path, `/v1/charges/py_for_${order.payment_intent.latest_charge.id}`);
  assert.equal(labels[0].headers["Stripe-Account"], ACCOUNT);
  assert.equal(labels[0].form.get("description"), form.get("description"));
  assert.equal(labels[0].form.get("metadata[item_1]"), form.get("metadata[item_1]"));
  assert.equal(labels[0].form.get("metadata[rmpc_session]"), null, "ARK's ids stay on ARK's side");
});

test("if RMPC's payment can't be labelled, the order still counts as paid and the problem is reported", async () => {
  const order = session([["athlete-crew", "independent-adult", "L", 1, 5999]]);
  const stripe = fakeStripe({ sessions: [order], labelFails: true });
  const res = await createPayoutsHandler({ env: ENV, fetchImpl: stripe.fetchImpl })();
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.sent.map((s) => s.cents), [5999 - 4000]);
  assert.equal(body.unlabelled.length, 1);
  assert.match(body.unlabelled[0].error, /No such charge/);
});

test("an order RMPC was already paid for isn't paid again", async () => {
  const order = session([["athlete-crew", "independent-adult", "L", 1, 5999]]);
  const stripe = fakeStripe({ sessions: [order], transfers: [{ id: "tr_earlier", metadata: { rmpc_session: order.id } }] });
  const body = await (await createPayoutsHandler({ env: ENV, fetchImpl: stripe.fetchImpl })()).json();
  assert.equal(stripe.posts().length, 0);
  assert.deepEqual(body.already, [order.id.slice(-8).toUpperCase()]);
});

test("refunded, disputed, unpriced, chargeless and over-limit orders are left for a person, with the reason", async () => {
  const refunded = session([["athlete-tee", "gildan-adult", "M", 1, 2999]], { refunded: 2999 });
  const disputed = session([["athlete-tee", "gildan-adult", "M", 1, 2999]], { disputed: true });
  const unpriced = session([["athlete-tee", "next-level-adult", "M", 1, 2999]]);
  const chargeless = session([["athlete-tee", "gildan-adult", "M", 1, 2999]], { charge: false });
  const big = session([["athlete-crew", "independent-adult", "M", 30, 5999]]);
  const stripe = fakeStripe({ sessions: [refunded, disputed, unpriced, chargeless, big] });
  const res = await createPayoutsHandler({ env: { ...ENV, RMPC_PAYOUT_MAX: "200" }, fetchImpl: stripe.fetchImpl })();
  assert.equal(res.status, 200);
  assert.equal(stripe.posts().length, 0);
  const reasons = (await res.json()).skipped.map((s) => s.reason);
  assert.equal(reasons.length, 5);
  assert.match(reasons[0], /^refunded$/);
  assert.match(reasons[1], /disputed/);
  assert.match(reasons[2], /no price for athlete next-level-adult/);
  assert.match(reasons[3], /no charge/);
  assert.match(reasons[4], /over the \$200 limit/);
});

test("a dry run works the shares out and sends nothing", async () => {
  const order = session([["athlete-tee", "gildan-adult", "XL", 1, 2999]]);
  const stripe = fakeStripe({ sessions: [order] });
  const body = await (await createPayoutsHandler({ env: { ...ENV, RMPC_PAYOUTS: "dry-run" }, fetchImpl: stripe.fetchImpl })()).json();
  assert.equal(stripe.posts().length, 0);
  assert.deepEqual(body.wouldSend, [{ order: order.id.slice(-8).toUpperCase(), cents: 999 }]);
});

test("off or misconfigured, the job doesn't call Stripe at all", async () => {
  const stripe = fakeStripe();
  assert.equal((await createPayoutsHandler({ env: { STRIPE_SECRET_KEY: "sk_test_unit" }, fetchImpl: stripe.fetchImpl })()).status, 200);
  const res = await createPayoutsHandler({ env: { ...ENV, RMPC_PAYOUT_ACCOUNT: "" }, fetchImpl: stripe.fetchImpl })();
  assert.equal(res.status, 500);
  assert.match((await res.json()).problems[0], /RMPC_PAYOUT_ACCOUNT/);
  assert.equal(stripe.calls.length, 0);
});

test("a transfer Stripe refuses is reported and retried next run; the others still go", async () => {
  const first = session([["athlete-tee", "gildan-adult", "S", 1, 2999]]);
  const second = session([["wordmark-crew", "independent-adult", "S", 1, 5999]]);
  const stripe = fakeStripe({ sessions: [first, second], failFor: [first.payment_intent.latest_charge.id] });
  const res = await createPayoutsHandler({ env: ENV, fetchImpl: stripe.fetchImpl })();
  assert.equal(res.status, 500);
  const body = await res.json();
  assert.equal(body.failed.length, 1);
  assert.match(body.failed[0].error, /transfers capability/);
  assert.deepEqual(body.sent.map((s) => s.cents), [5999 - 3500]);
});

test("stripeRequest sends an Idempotency-Key and a Stripe-Account only when asked", async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push(init.headers);
    return new Response("{}", { status: 200 });
  };
  await stripeRequest("sk_test_unit", "POST", "/v1/transfers", { amount: 1 }, { fetchImpl, idempotencyKey: "key-1" });
  await stripeRequest("sk_test_unit", "POST", "/v1/transfers", { amount: 1 }, { fetchImpl });
  await stripeRequest("sk_test_unit", "POST", "/v1/charges/py_1", { description: "x" }, { fetchImpl, stripeAccount: ACCOUNT });
  assert.equal(seen[0]["Idempotency-Key"], "key-1");
  assert.equal("Idempotency-Key" in seen[1], false);
  assert.equal("Stripe-Account" in seen[0], false);
  assert.equal(seen[2]["Stripe-Account"], ACCOUNT);
});
