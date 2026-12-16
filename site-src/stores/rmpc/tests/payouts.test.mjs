import assert from "node:assert/strict";
import test from "node:test";
import { createPayoutsHandler } from "../../../../netlify/functions/rmpc-payouts.mjs";
import { DEFAULT_MAX_CENTS, orderShare, parseCosts, payoutOrder, payoutSettings } from "../../../../netlify/lib/rmpc-payouts.mjs";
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
      "next-level-adult": { 25: "18.00", 50: "16.00", 100: "$14.00", upcharge: "1.50" },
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
 *  new transfer, or an error for a charge in `failFor`. */
function fakeStripe({ sessions = [], transfers = [], failFor = [] } = {}) {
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
      return answer({ id: `tr_for_${source}`, object: "transfer", amount: Number(form.get("amount")) });
    }
    return answer({ error: { message: "unexpected call" } }, 404);
  };
  return { calls, fetchImpl, posts: () => calls.filter((c) => c.method === "POST") };
}

test("the cost sheet reads in cents, with or without the dashboard's \"groups\" wrapper", () => {
  const wrapped = parseCosts(JSON.stringify(SHEET));
  const bare = parseCosts(JSON.stringify(SHEET.groups));
  assert.equal(wrapped.ok, true);
  assert.deepEqual(wrapped, bare);
  assert.deepEqual(wrapped.costs.athlete["gildan-adult"], { base: 1500, upcharge: 200 }, "ARK's cost is the 100-piece price");
  assert.deepEqual(wrapped.costs.wordmark["next-level-adult"], { base: 1400, upcharge: 150 }, "a $ sign is fine");
  assert.deepEqual(wrapped.costs.wordmark["next-level-youth"], { base: 1300, upcharge: 0 }, "numbers are dollars too; youth has no upcharge");
});

test("a cost sheet that isn't one is refused, naming what's wrong", () => {
  assert.match(parseCosts(undefined).error, /isn't set/);
  assert.match(parseCosts("{nope").error, /isn't valid JSON/);
  assert.match(parseCosts("[]").error, /isn't a cost sheet/);
  assert.match(parseCosts(JSON.stringify({ hoodie: {} })).error, /design group "hoodie"/);
  assert.match(parseCosts(JSON.stringify({ athlete: { "bella-adult": { 25: "1" } } })).error, /"bella-adult"/);
  assert.match(parseCosts(JSON.stringify({ athlete: { "gildan-adult": { 100: "twenty" } } })).error, /100-piece price isn't a dollar amount/);
  assert.match(parseCosts(JSON.stringify({ athlete: { "gildan-adult": { 100: "20", upcharge: "lots" } } })).error, /upcharge isn't a dollar amount/);
});

test("RMPC's share is each garment's price minus ARK's 100-piece price, with the upcharge on adult 2XL", () => {
  const order = payoutOrder(session([
    ["athlete-tee", "gildan-adult", "L", 2, 2999],
    ["wordmark-crew", "independent-adult", "2XL", 1, 5999],
    ["wordmark-tee", "next-level-adult", "2XL", 1, 2999],
    ["wordmark-tee", "next-level-youth", "XL", 1, 2999],
  ]));
  const expected = (2999 - 1500) * 2 + (5999 - 3000 - 300) + (2999 - 1400 - 150) + (2999 - 1300);
  assert.deepEqual(orderShare(order, COSTS), { ok: true, cents: expected });
});

test("ARK's cost is the 100-piece price whatever the run size, so a sheet without it prices nothing", () => {
  const big = payoutOrder(session([["athlete-tee", "gildan-adult", "M", 99, 2999]]));
  assert.deepEqual(orderShare(big, COSTS), { ok: true, cents: (2999 - 1500) * 99 }, "99 garments still pay the 100-piece price");
  const onlySmallRuns = parseCosts(JSON.stringify({ athlete: { "gildan-adult": { 25: "20.00", 50: "18.00" } } }));
  assert.equal(onlySmallRuns.ok, true);
  assert.deepEqual(orderShare(big, onlySmallRuns.costs), { ok: false, missing: "athlete gildan-adult" });
});

test("a partial refund comes off the share, at most the garment money; a full refund leaves nothing", () => {
  const items = [["athlete-crew", "independent-adult", "M", 1, 5999]];
  assert.deepEqual(orderShare(payoutOrder(session(items, { refunded: 500 })), COSTS), { ok: true, cents: 5999 - 3500 - 500 });
  assert.deepEqual(orderShare(payoutOrder(session(items, { refunded: 5999 + 1250, shipping: 1250 })), COSTS), { ok: true, cents: 0 });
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

  const posts = stripe.posts();
  assert.equal(posts.length, 1, "only this store's paid orders");
  const { form, headers } = posts[0];
  assert.equal(form.get("amount"), String((2999 - 1300) * 2), "shipping and tax stay with ARK");
  assert.equal(form.get("currency"), "usd");
  assert.equal(form.get("destination"), ACCOUNT);
  assert.equal(form.get("source_transaction"), order.payment_intent.latest_charge.id);
  assert.equal(form.get("metadata[rmpc_session]"), order.id);
  assert.equal(form.get("metadata[order]"), order.id.slice(-8).toUpperCase());
  assert.equal(form.get("metadata[garments]"), "2");
  assert.equal(form.get("description"), `RMPC Season Store order ${order.id.slice(-8).toUpperCase()}`);
  assert.equal(form.get("metadata[priced_at]"), "100-piece price");
  assert.equal(headers["Idempotency-Key"], `rmpc-payout-${order.id}-${(2999 - 1300) * 2}`);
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
  assert.deepEqual(body.wouldSend, [{ order: order.id.slice(-8).toUpperCase(), cents: 2999 - 1500 }]);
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
  assert.deepEqual(body.sent.map((s) => s.cents), [5999 - 3000]);
});

test("stripeRequest sends an Idempotency-Key only when asked", async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push(init.headers);
    return new Response("{}", { status: 200 });
  };
  await stripeRequest("sk_test_unit", "POST", "/v1/transfers", { amount: 1 }, { fetchImpl, idempotencyKey: "key-1" });
  await stripeRequest("sk_test_unit", "POST", "/v1/transfers", { amount: 1 }, { fetchImpl });
  assert.equal(seen[0]["Idempotency-Key"], "key-1");
  assert.equal("Idempotency-Key" in seen[1], false);
});
