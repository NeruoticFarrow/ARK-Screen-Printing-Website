import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { createBoardSyncHandler } from "../../../../netlify/functions/rmpc-board-sync.mjs";
import { createStripeWebhookHandler } from "../../../../netlify/functions/stripe-webhook.mjs";
import { CART_FROM, RMPC_BOARD, boardRow, finalOrderDetails, phoneValue, startingStatus, stripeLink, syncBoard } from "../../../../netlify/lib/rmpc-board.mjs";
import { encodeItems } from "../catalog.mjs";

const C = RMPC_BOARD.columns;
const AFTER = Math.floor(Date.parse(CART_FROM) / 1000) + 3600;
const BEFORE = Math.floor(Date.parse(CART_FROM) / 1000) - 3600;
/** The sync's clock: a day after the orders, so none counts as just paid. */
const LATER_MS = (AFTER + 86_400) * 1000;

const LINES = [
  { productId: "wordmark-tee", variant: "gildan-youth", size: "M", quantity: 2, unitCents: 2999 },
  { productId: "athlete-tee", variant: "gildan-youth", size: "M", quantity: 1, unitCents: 2999 },
  { productId: "athlete-tee", variant: "gildan-youth", size: "XS", quantity: 1, unitCents: 2999 },
  { productId: "athlete-crew", variant: "independent-adult", size: "2XL", quantity: 1, unitCents: 5999 },
  { productId: "wordmark-tee", variant: "next-level-adult", size: "L", quantity: 1, unitCents: 2999 },
];

let serial = 0;
/** A paid RMPC Checkout session as Stripe lists it (payment expanded), or as a webhook sends it (`expanded: false`). */
function rmpcSession({ id, created = AFTER, delivery = "ship", lines = LINES, refunded = 0, note = {}, expanded = true, ...overrides } = {}) {
  serial += 1;
  const sessionId = id ?? `cs_live_${"a".repeat(12)}${String(serial).padStart(8, "0")}`;
  const total = 21353;
  return {
    id: sessionId,
    object: "checkout.session",
    livemode: true,
    created,
    status: "complete",
    payment_status: "paid",
    payment_intent: expanded ? { id: `pi_${serial}`, object: "payment_intent", metadata: { channel: "rmpc-store", ...note }, latest_charge: { amount_refunded: refunded } } : `pi_${serial}`,
    metadata: { channel: "rmpc-store", delivery, ...encodeItems(lines) },
    customer_details: { name: "Sam Taylor", email: "sam@example.com", phone: "+17195550100" },
    collected_information: delivery === "ship" ? { shipping_details: { name: "Sam Taylor", address: { line1: "1 Main St", line2: "Apt 2", city: "Colorado Springs", state: "CO", postal_code: "80903", country: "US" } } } : null,
    amount_subtotal: 17994,
    amount_total: total,
    total_details: { amount_shipping: 1900, amount_tax: 1459, amount_discount: 0 },
    ...overrides,
  };
}

const ref = (session) => session.id.slice(-8).toUpperCase();

/** A stand-in for monday's API: rows by id, found by their Order column. */
function fakeMonday({ refuse } = {}) {
  const rows = new Map();
  const calls = [];
  let nextId = 1000;
  const ok = (data) => ({ status: 200, body: { data } });
  function answer({ query, variables }) {
    calls.push({ query, variables });
    const refused = refuse?.({ query, variables }, calls.length);
    if (refused) return refused;
    if (query.includes("items_page_by_column_values")) {
      const hits = [...rows.values()].filter((r) => !r.deleted && r.values[variables.column] === variables.value);
      return ok({ items_page_by_column_values: { items: hits.map(({ id, name }) => ({ id, name })) } });
    }
    if (query.includes("create_item")) {
      const id = String(nextId++);
      rows.set(id, { id, name: variables.name, group: variables.group, values: JSON.parse(variables.values) });
      return ok({ create_item: { id } });
    }
    if (query.includes("change_multiple_column_values")) {
      const row = rows.get(String(variables.item));
      if (!row || row.deleted) return { status: 200, body: { errors: [{ message: "Cannot change column value for inactive items", extensions: { code: "ColumnValueException" } }] } };
      Object.assign(row.values, JSON.parse(variables.values));
      return ok({ change_multiple_column_values: { id: row.id } });
    }
    if (query.includes("items_page(limit: 500)")) {
      const items = [...rows.values()].filter((r) => !r.deleted).map((r) => ({ id: r.id, name: r.name, column_values: variables.columns.map((c) => ({ id: c, text: typeof r.values[c] === "string" ? r.values[c] : "" })) }));
      return ok({ boards: [{ items_page: { cursor: null, items } }] });
    }
    throw new Error(`the fake monday doesn't know ${query}`);
  }
  /** A row someone made by hand, or deleted. */
  const put = (id, values, extra = {}) => rows.set(String(id), { id: String(id), name: "by hand", group: "topics", values, ...extra });
  return { rows, calls, answer, put, writes: () => calls.filter((c) => !c.query.trimStart().startsWith("query")) };
}

/** A stand-in for Stripe: lists the sessions, and keeps payment notes. */
function fakeStripe(sessions = [], { refuseNotes = false } = {}) {
  const calls = [];
  const notes = new Map();
  function answer(url, init) {
    const u = new URL(url);
    calls.push({ method: init.method, path: u.pathname, form: new URLSearchParams(init.body ?? u.search) });
    if (init.method === "GET" && u.pathname === "/v1/checkout/sessions") {
      return { status: 200, body: { object: "list", data: [...sessions].sort((a, b) => b.created - a.created), has_more: false } };
    }
    const pi = /^\/v1\/payment_intents\/(.+)$/.exec(u.pathname)?.[1];
    if (init.method === "POST" && pi) {
      if (refuseNotes) return { status: 403, body: { error: { message: "The provided key does not have the required permissions for this endpoint." } } };
      const fields = Object.fromEntries([...new URLSearchParams(init.body)].map(([k, v]) => [k.replace(/^metadata\[(.+)\]$/, "$1"), v]));
      notes.set(pi, { ...notes.get(pi), ...fields });
      for (const s of sessions) if (typeof s.payment_intent === "object" && s.payment_intent.id === pi) Object.assign(s.payment_intent.metadata, fields);
      return { status: 200, body: { id: pi, object: "payment_intent" } };
    }
    throw new Error(`the fake Stripe doesn't know ${init.method} ${u.pathname}`);
  }
  return { calls, notes, answer, posts: () => calls.filter((c) => c.method === "POST") };
}

/** One fetch for every service, as Netlify gives a function. */
function services({ monday = fakeMonday(), stripe = fakeStripe(), resend } = {}) {
  const resendCalls = [];
  const fetchImpl = async (url, init) => {
    const where = String(url);
    let reply;
    if (where.startsWith("https://api.monday.com/")) reply = monday.answer(JSON.parse(init.body));
    else if (where.startsWith("https://api.stripe.com/")) reply = stripe.answer(where, init);
    else if (where.startsWith("https://api.resend.com/")) {
      resendCalls.push(JSON.parse(init.body));
      reply = resend?.(init) ?? { status: 200, body: { id: `email_${resendCalls.length}` } };
    } else throw new Error(`unexpected request to ${where}`);
    if (reply.throws) throw reply.throws;
    return new Response(typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body), { status: reply.status });
  };
  return { monday, stripe, resendCalls, fetchImpl };
}

async function quietly(fn) {
  const { error, warn, log } = console;
  console.error = () => {};
  console.warn = () => {};
  console.log = () => {};
  try {
    return await fn();
  } finally {
    Object.assign(console, { error, warn, log });
  }
}

// ── The row ────────────────────────────────────────────────────────────────

test("a paid order's row: its name, the blanks in the S&S cart's format, what to print, and where it ships", () => {
  const session = rmpcSession();
  const { name, values } = boardRow(session);
  assert.equal(name, `Sam Taylor · ${ref(session)}`);
  assert.deepEqual(values[C.status], { index: RMPC_BOARD.status.paid });
  assert.deepEqual(values[C.delivery], { index: RMPC_BOARD.delivery.ship });
  assert.equal(values[C.finalOrderDetails], "Gildan 5000B Black: XS1 M3; Next Level 3600 Black: L1; Independent SS3000 Black: 2XL1", "two designs on one garment are one part, sizes in order");
  assert.deepEqual(values[C.items], {
    text: [
      "2 × RMPC Team Tee (Team wordmark), Gildan 5000B Youth Black, M",
      "1 × RMPC Athlete Tee (Athlete graphic), Gildan 5000B Youth Black, M",
      "1 × RMPC Athlete Tee (Athlete graphic), Gildan 5000B Youth Black, XS",
      "1 × RMPC Athlete Crewneck (Athlete graphic), Independent SS3000 Adult Black, 2XL",
      "1 × RMPC Team Tee (Team wordmark), Next Level 3600 Adult Black, L",
    ].join("\n"),
  });
  assert.equal(values[C.pieces], "6");
  assert.equal(values[C.total], "213.53");
  assert.deepEqual(values[C.paidOn], { date: "2026-12-01" });
  assert.equal(values[C.order], ref(session));
  assert.deepEqual(values[C.email], { email: "sam@example.com", text: "sam@example.com" });
  assert.deepEqual(values[C.phone], { phone: "+17195550100", countryShortName: "US" });
  assert.deepEqual(values[C.shipTo], { text: "Sam Taylor\n1 Main St\nApt 2\nColorado Springs, CO 80903" });
  assert.deepEqual(values[C.stripe], { url: `https://dashboard.stripe.com/payments/${session.payment_intent.id}`, text: "Payment" });
  assert.equal(values[C.tracking], undefined, "tracking is Alex's");
});

test("the blanks read the way the S&S cart reads an order: brand, style, colour, then sizes", () => {
  const text = finalOrderDetails([
    { variant: "independent-youth", size: "XL", quantity: 1 },
    { variant: "gildan-adult", size: "2XL", quantity: 2 },
    { variant: "gildan-adult", size: "S", quantity: 1 },
    { variant: "next-level-youth", size: "XS", quantity: 4 },
  ]);
  assert.equal(text, "Gildan 5000 Black: S1 2XL2; Next Level 3310 Black: XS4; Independent SS3001Y Black: XL1");
  for (const part of text.split("; ")) assert.match(part, /^[A-Z][A-Za-z ]* [A-Z]*\d+[A-Z]* Black: (?:\d?X{0,2}[SML]\d+ ?)+$/);
});

test("an order paid before the cart start goes on as Garments Ordered, so the cart leaves its blanks alone", () => {
  assert.equal(startingStatus(rmpcSession({ created: BEFORE })), RMPC_BOARD.status.garmentsOrdered);
  assert.equal(startingStatus(rmpcSession({ created: AFTER })), RMPC_BOARD.status.paid);
  assert.equal(startingStatus(rmpcSession({ created: BEFORE }), null), RMPC_BOARD.status.paid, "with no cart start every order is Paid");
  assert.deepEqual(boardRow(rmpcSession({ created: BEFORE })).values[C.status], { index: RMPC_BOARD.status.garmentsOrdered });
});

test("pickups have no Ship To; a lean row leaves out the email, phone and Stripe link", () => {
  const store = boardRow(rmpcSession({ delivery: "store" })).values;
  assert.deepEqual(store[C.delivery], { index: RMPC_BOARD.delivery.store });
  assert.equal(store[C.shipTo], undefined);
  assert.deepEqual(boardRow(rmpcSession({ delivery: "pickup" })).values[C.delivery], { index: RMPC_BOARD.delivery.pickup });
  const lean = boardRow(rmpcSession(), { lean: true }).values;
  assert.equal(lean[C.email], undefined);
  assert.equal(lean[C.phone], undefined);
  assert.equal(lean[C.stripe], undefined);
  assert.ok(lean[C.finalOrderDetails] && lean[C.order] && lean[C.shipTo], "everything else stays");
});

test("phone numbers monday's phone column takes, and the rest left off", () => {
  assert.deepEqual(phoneValue("+17195550100"), { phone: "+17195550100", countryShortName: "US" });
  assert.deepEqual(phoneValue("(719) 555-0100"), { phone: "+17195550100", countryShortName: "US" });
  assert.equal(phoneValue("+447700900123"), null);
  assert.equal(phoneValue("+7 123 456 7890"), null);
  assert.equal(phoneValue(""), null);
  assert.equal(phoneValue(null), null);
});

test("a test payment links to Stripe's test dashboard; a buyer with no name gets the order number", () => {
  const session = rmpcSession({ livemode: false, customer_details: { name: "  ", email: "", phone: "" } });
  assert.equal(stripeLink(session).url, `https://dashboard.stripe.com/test/payments/${session.payment_intent.id}`);
  const { name, values } = boardRow(session);
  assert.equal(name, `Order ${ref(session)}`);
  assert.equal(values[C.email], undefined);
  assert.equal(values[C.phone], undefined);
  const partly = boardRow(rmpcSession({ refunded: 2999 })).values[C.items].text;
  assert.match(partly, /\nPartly refunded: \$29\.99$/);
});

// ── The webhook ────────────────────────────────────────────────────────────

const SECRET = "whsec_test_unit";
const NOW = 1_799_000_100;
const sign = (payload) => `t=${NOW},v1=${crypto.createHmac("sha256", SECRET).update(`${NOW}.${payload}`).digest("hex")}`;
const ENV = { STRIPE_WEBHOOK_SECRET: SECRET, RESEND_API_KEY: "re_test_unit", RMPC_ORDER_NOTIFICATION_EMAIL: "client@rmpc.example", MONDAY_API_TOKEN: "monday_test", STRIPE_SECRET_KEY: "sk_test_unit" };

function deliver(svc, session, env = ENV) {
  const payload = JSON.stringify({ id: `evt_${session.id}`, type: "checkout.session.completed", data: { object: session } });
  const handler = createStripeWebhookHandler({ env, fetchImpl: svc.fetchImpl, now: () => NOW * 1000, sleep: async () => {} });
  return quietly(() => handler(new Request("https://arkscreenprinting.com/api/stripe-webhook", { method: "POST", headers: { "Stripe-Signature": sign(payload) }, body: payload })));
}

test("a paid order gets one row in Open Orders, noted on its Stripe payment; a resent event finds it instead of making another", async () => {
  const svc = services();
  const session = rmpcSession({ expanded: false });
  const first = await deliver(svc, session);
  assert.equal(first.status, 200);
  const body = await first.json();
  assert.equal(body.emailed, 1, "the email still goes");
  assert.deepEqual(body.board, { result: "added", item: "1000", noted: true });
  const row = svc.monday.rows.get("1000");
  assert.equal(row.group, RMPC_BOARD.openGroup);
  assert.equal(row.values[C.order], ref(session));
  assert.deepEqual(svc.stripe.notes.get(session.payment_intent), { monday_item: "1000" });

  const again = await deliver(svc, session);
  assert.deepEqual((await again.json()).board, { result: "already on the board", item: "1000", noted: true });
  assert.equal(svc.monday.rows.size, 1, "no second row");
  assert.equal(svc.monday.calls.filter((c) => c.query.includes("create_item")).length, 1);
});

test("a monday problem never changes the answer to Stripe, and missing email settings don't stop the row", async () => {
  const down = services({ monday: fakeMonday({ refuse: () => ({ status: 500, body: "<html>oops</html>" }) }) });
  const res = await deliver(down, rmpcSession({ expanded: false }));
  assert.equal(res.status, 200, "Stripe isn't asked to resend, which would email the order again");
  const body = await res.json();
  assert.equal(body.emailed, 1);
  assert.equal(body.board.result, "failed");
  assert.match(body.board.error, /monday answered 500/);

  const svc = services();
  const noEmail = await deliver(svc, rmpcSession({ expanded: false }), { ...ENV, RESEND_API_KEY: "" });
  assert.equal(noEmail.status, 503, "the email is still retried");
  assert.equal((await noEmail.json()).board.result, "added");
  assert.equal(svc.monday.rows.size, 1);
});

test("a value monday refuses: the row is made again without the email, phone and Stripe link", async () => {
  const monday = fakeMonday({
    refuse: ({ query, variables }) => (query.includes("create_item") && JSON.parse(variables.values)[C.phone] ? { status: 200, body: { errors: [{ message: "invalid value, please check our API documentation", extensions: { code: "ColumnValueException" } }] } } : null),
  });
  const svc = services({ monday });
  const res = await deliver(svc, rmpcSession({ expanded: false }));
  assert.equal((await res.json()).board.result, "added");
  const row = [...monday.rows.values()][0];
  assert.equal(row.values[C.phone], undefined);
  assert.equal(row.values[C.email], undefined);
  assert.ok(row.values[C.finalOrderDetails], "the blanks still go on");
  assert.equal(row.group, null, "the board's first group");
});

test("without a monday token the webhook leaves monday alone", async () => {
  const svc = services();
  const res = await deliver(svc, rmpcSession({ expanded: false }), { ...ENV, MONDAY_API_TOKEN: "" });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).board, undefined);
  assert.equal(svc.monday.calls.length, 0);
});

// ── The hourly sync ────────────────────────────────────────────────────────

function runSync(svc, opts = {}) {
  return quietly(() => syncBoard({ token: "monday_test", secretKey: "sk_test_unit", fetchImpl: svc.fetchImpl, now: () => LATER_MS, ...opts }));
}

test("with every order on the board and nothing refunded, monday isn't asked at all", async () => {
  const svc = services({ stripe: fakeStripe([rmpcSession({ note: { monday_item: "1" } }), rmpcSession({ refunded: 21353, note: { monday_item: "2", monday_cancelled: "1" } })]) });
  const report = await runSync(svc);
  assert.equal(report.orders, 2);
  assert.equal(svc.monday.calls.length, 0);
  assert.equal(svc.stripe.posts().length, 0);
});

test("the catch-up adds missing orders, notes ones already there, and skips orders refunded before a row", async () => {
  const early = rmpcSession({ created: BEFORE - 60 });
  const there = rmpcSession({ created: AFTER });
  const refunded = rmpcSession({ created: AFTER + 60, refunded: 21353 });
  const fresh = rmpcSession({ created: AFTER + 120, delivery: "pickup" });
  const svc = services({ stripe: fakeStripe([fresh, refunded, there, early]) });
  svc.monday.put(500, { [C.order]: ref(there) });

  const report = await runSync(svc);
  assert.deepEqual(report.added, [ref(early), ref(fresh)], "oldest first");
  assert.deepEqual(report.found, [ref(there)]);
  assert.deepEqual(report.skipped, [ref(refunded)]);
  assert.deepEqual(report.failed, []);
  assert.equal(svc.monday.calls.length, 3, "one read of the board and two new rows");
  const rows = [...svc.monday.rows.values()];
  assert.deepEqual(rows.find((r) => r.values[C.order] === ref(early)).values[C.status], { index: RMPC_BOARD.status.garmentsOrdered }, "from before the cart start");
  assert.deepEqual(rows.find((r) => r.values[C.order] === ref(fresh)).values[C.status], { index: RMPC_BOARD.status.paid });
  assert.equal(there.payment_intent.metadata.monday_item, "500");
  assert.deepEqual(refunded.payment_intent.metadata, { channel: "rmpc-store", monday_item: "none", monday_cancelled: "1" });

  svc.monday.calls.length = 0;
  const next = await runSync(svc);
  assert.deepEqual([next.added, next.found, next.skipped], [[], [], []]);
  assert.equal(svc.monday.calls.length, 0, "the next run has nothing to ask monday");
});

test("a full refund after the row was made sets Cancelled once; a deleted row is just noted", async () => {
  const kept = rmpcSession({ refunded: 21353, note: { monday_item: "700" } });
  const gone = rmpcSession({ refunded: 21353, note: { monday_item: "701" } });
  const partly = rmpcSession({ refunded: 2999, note: { monday_item: "702" } });
  const svc = services({ stripe: fakeStripe([kept, gone, partly]) });
  svc.monday.put(700, { [C.order]: ref(kept), [C.status]: { index: RMPC_BOARD.status.shipped } });
  svc.monday.put(701, { [C.order]: ref(gone) }, { deleted: true });

  const report = await runSync(svc);
  assert.deepEqual(report.cancelled, [ref(kept)]);
  assert.deepEqual(report.failed, []);
  assert.deepEqual(svc.monday.rows.get("700").values[C.status], { index: RMPC_BOARD.status.cancelled }, "the board's automation then moves it to Cancelled");
  assert.equal(kept.payment_intent.metadata.monday_cancelled, "1");
  assert.equal(gone.payment_intent.metadata.monday_cancelled, "1");
  assert.equal(partly.payment_intent.metadata.monday_cancelled, undefined, "a partial refund leaves the row alone");

  svc.monday.rows.get("700").values[C.status] = { index: RMPC_BOARD.status.shipped };
  svc.monday.calls.length = 0;
  await runSync(svc);
  assert.equal(svc.monday.calls.length, 0, "once only, so Alex can set it back");
});

test("a run starts no new order after its time budget, and the next run finishes", async () => {
  const sessions = [rmpcSession({ created: AFTER }), rmpcSession({ created: AFTER + 1 }), rmpcSession({ created: AFTER + 2 })];
  const svc = services({ stripe: fakeStripe(sessions) });
  let clock = LATER_MS;
  const now = () => (clock += 400);
  const first = await runSync(svc, { now, budgetMs: 1000 });
  assert.equal(first.added.length + first.waiting, 3);
  assert.ok(first.waiting > 0);
  const second = await runSync(svc);
  assert.equal(second.added.length, first.waiting);
  assert.equal(svc.monday.rows.size, 3, "no order twice");
});

test("monday's daily limit stops the run; the rest wait for the next one", async () => {
  const monday = fakeMonday({ refuse: ({ query }) => (query.includes("create_item") ? { status: 200, body: { errors: [{ message: "Daily limit exceeded", extensions: { code: "DAILY_LIMIT_EXCEEDED" } }] } } : null) });
  const svc = services({ monday, stripe: fakeStripe([rmpcSession(), rmpcSession(), rmpcSession()]) });
  const report = await runSync(svc);
  assert.equal(report.failed.length, 1);
  assert.match(report.failed[0].error, /Daily limit/);
  assert.equal(report.waiting, 2);
  assert.equal(monday.calls.filter((c) => c.query.includes("create_item")).length, 1);
});

test("an order paid in the last ten minutes is left to the webhook, so the two can't both make its row", async () => {
  const session = rmpcSession({ created: AFTER });
  session.payment_intent.latest_charge.created = AFTER + 1800;
  const svc = services({ stripe: fakeStripe([session]) });
  const early = await runSync(svc, { now: () => (AFTER + 1800 + 300) * 1000 });
  assert.equal(early.recent, 1, "paid five minutes ago, by its charge, though checkout began earlier");
  assert.equal(svc.monday.calls.length, 0);
  const later = await runSync(svc, { now: () => (AFTER + 1800 + 660) * 1000 });
  assert.deepEqual([later.recent, later.added], [0, [ref(session)]]);
});

test("when Stripe won't take the note, the row is still made and the next run finds it on the board", async () => {
  const session = rmpcSession();
  const svc = services({ stripe: fakeStripe([session], { refuseNotes: true }) });
  assert.deepEqual((await runSync(svc)).added, [ref(session)]);
  const next = await runSync(svc);
  assert.deepEqual(next.added, []);
  assert.deepEqual(next.found, [ref(session)], "found by its order number, not made twice");
  assert.equal(svc.monday.rows.size, 1);
});

test("the scheduled function does nothing without its settings, and reports a failed run", async () => {
  const svc = services({ stripe: fakeStripe([rmpcSession()]) });
  const skipped = await quietly(() => createBoardSyncHandler({ env: { STRIPE_SECRET_KEY: "sk_test_unit" }, fetchImpl: svc.fetchImpl, now: () => LATER_MS })());
  assert.deepEqual(await skipped.json(), { skipped: ["MONDAY_API_TOKEN"] });
  assert.equal(svc.stripe.calls.length, 0);

  const refused = services({ monday: fakeMonday({ refuse: () => ({ status: 401, body: { errors: [{ message: "Not Authenticated" }] } }) }), stripe: fakeStripe([rmpcSession()]) });
  const res = await quietly(() => createBoardSyncHandler({ env: { MONDAY_API_TOKEN: "old", STRIPE_SECRET_KEY: "sk_test_unit" }, fetchImpl: refused.fetchImpl, now: () => LATER_MS })());
  assert.equal(res.status, 500);
  assert.match((await res.json()).error, /401/);

  const fine = await quietly(() => createBoardSyncHandler({ env: { MONDAY_API_TOKEN: "monday_test", STRIPE_SECRET_KEY: "sk_test_unit" }, fetchImpl: svc.fetchImpl, now: () => LATER_MS })());
  assert.equal(fine.status, 200);
  assert.equal((await fine.json()).added.length, 1);
});
