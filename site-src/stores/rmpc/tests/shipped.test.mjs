import assert from "node:assert/strict";
import test from "node:test";
import { createShippedEmailsHandler } from "../../../../netlify/functions/shipped-emails.mjs";
import { STORES, destination, emailTiming, greeting, isScan, labelOrder, shippedEmail } from "../../../../netlify/lib/shipped-emails.mjs";
import { encodeItems } from "../catalog.mjs";

const RMPC = STORES.find((s) => s.prefix === "RMPC");
const ENV = { SHIPSTATION_API_KEY: "ss_test_unit", STRIPE_SECRET_KEY: "sk_test_unit", RESEND_API_KEY: "re_test_unit" };
const NOW = Date.parse("2027-01-05T18:07:00Z");
const HOUR = 60 * 60 * 1000;
const at = (ms) => new Date(ms).toISOString();

/** A paid order as Stripe lists it, with its payment expanded. The order number is the id's last eight characters. */
function order(ref, { delivery = "ship", metadata = {}, ...overrides } = {}) {
  const lines = [{ productId: "wordmark-tee", variant: "next-level-youth", size: "L", quantity: 1, unitCents: 2999 }];
  return {
    id: `cs_live_aaaaaaaaaaaa${ref.toLowerCase()}`,
    object: "checkout.session",
    created: Date.parse("2026-12-03T17:00:00Z") / 1000,
    status: "complete",
    payment_status: "paid",
    payment_intent: { id: `pi_${ref}`, metadata: { channel: "rmpc-store", ...metadata }, latest_charge: { id: `ch_${ref}`, amount_refunded: 0 } },
    metadata: { channel: "rmpc-store", delivery, garments: "1", ...encodeItems(lines) },
    customer_details: { name: "Sam Taylor", email: "sam@example.com", phone: "+17195550100" },
    collected_information: delivery === "ship" ? { shipping_details: { name: "Sam Taylor", address: { line1: "PO Box 12", line2: null, city: "Denver", state: "CO", postal_code: "80201", country: "US" } } } : null,
    amount_subtotal: 2999,
    amount_total: 4249,
    ...overrides,
  };
}

/** A label as ShipStation lists it, with its address cleaned the way ShipStation does. */
function label(external, overrides = {}) {
  return {
    label_id: `se-${external}`,
    status: "completed",
    external_shipment_id: external,
    tracking_number: `94001000${external.replace(/\D/g, "").padStart(14, "0")}`,
    tracking_url: null,
    carrier_code: "usps",
    voided: false,
    is_return_label: false,
    created_at: at(NOW - 24 * HOUR),
    ship_to: { name: "SAM TAYLOR", address_line1: "PO BOX 12", address_line2: "", city_locality: "DENVER", state_province: "CO", postal_code: "80201-0012", country_code: "US" },
    ...overrides,
  };
}

const LABEL_CREATED = { occurred_at: at(NOW - 20 * HOUR), event_code: "GX", status_code: "NY", description: "Shipping Label Created, USPS Awaiting Item" };
const ACCEPTED = { occurred_at: at(NOW - HOUR), event_code: "03", status_code: "AC", description: "USPS in possession of item" };
const NOT_SCANNED = { status_code: "NY", events: [LABEL_CREATED] };
const SCANNED = { status_code: "AC", events: [ACCEPTED, LABEL_CREATED] };

/** ShipStation, Stripe and Resend in one stand-in. Notes put on a payment stay on it, so a second run sees them. */
function fakeServices({ labels = [], sessions = [], tracking = () => SCANNED, resend = () => ({ status: 200 }), stripeNote = () => ({ status: 200 }) } = {}) {
  const calls = [];
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const fetchImpl = async (url, init) => {
    const u = new URL(url);
    const call = { host: u.hostname, path: u.pathname, method: init.method, query: u.searchParams, headers: init.headers };
    calls.push(call);
    if (u.hostname === "api.shipstation.com") {
      if (u.pathname === "/v2/labels") return reply({ labels, total: labels.length, page: 1, pages: labels.length ? 1 : 0 });
      const id = /^\/v2\/labels\/([^/]+)\/track$/.exec(u.pathname)?.[1];
      const answer = tracking(id);
      return answer.error ? reply({ errors: [{ message: answer.error }] }, 500) : reply(answer);
    }
    if (u.hostname === "api.stripe.com") {
      if (init.method === "GET") return reply({ object: "list", data: sessions, has_more: false });
      call.form = Object.fromEntries(new URLSearchParams(init.body));
      const { status } = stripeNote(call);
      if (status !== 200) return reply({ error: { message: "This key can't write PaymentIntents." } }, status);
      const payment = sessions.map((s) => s.payment_intent).find((p) => u.pathname === `/v1/payment_intents/${p.id}`);
      for (const [key, value] of Object.entries(call.form)) payment.metadata[/^metadata\[(.+)\]$/.exec(key)[1]] = value;
      return reply(payment);
    }
    assert.equal(String(url), "https://api.resend.com/emails");
    call.body = JSON.parse(init.body);
    const { status, body } = resend(call);
    return reply(body ?? (status < 300 ? { id: `email_${calls.length}` } : { name: "validation_error", message: "The domain is not verified." }), status);
  };
  return {
    calls,
    fetchImpl,
    emails: () => calls.filter((c) => c.host === "api.resend.com"),
    notes: () => calls.filter((c) => c.host === "api.stripe.com" && c.method === "POST").map((c) => c.form),
    tracked: () => calls.filter((c) => c.path.endsWith("/track")).length,
  };
}

/** One run, with what it logged. */
async function run(services, { env = ENV, now = () => NOW } = {}) {
  const { log, warn, error } = console;
  const lines = [];
  console.log = console.warn = console.error = (line) => lines.push(line);
  try {
    const res = await createShippedEmailsHandler({ env, fetchImpl: services.fetchImpl, now, sleep: async () => {} })();
    const text = await res.text();
    return { status: res.status, text, report: text ? JSON.parse(text) : null, logged: lines.join("\n") };
  } finally {
    Object.assign(console, { log, warn, error });
  }
}

test("a scanned package emails its buyer once: from ARK's sender, with the order and the tracking link", async () => {
  const services = fakeServices({ labels: [label("RMPC-AAAA1111")], sessions: [order("AAAA1111"), order("BBBB2222")] });
  const first = await run(services);
  assert.equal(first.status, 200);
  const number = label("RMPC-AAAA1111").tracking_number;
  assert.deepEqual(first.report.sent, [{ order: "AAAA1111", tracking: number, resendId: first.report.sent[0].resendId }]);

  const [email, ...others] = services.emails();
  assert.equal(others.length, 0);
  assert.equal(email.headers.Authorization, "Bearer re_test_unit");
  assert.equal(email.headers["Idempotency-Key"], `rmpc-store/shipped/cs_live_aaaaaaaaaaaaaaaa1111/${number}`);
  assert.equal(email.body.from, "ARK Screen Printing <orders@arkscreenprinting.com>");
  assert.deepEqual(email.body.to, ["sam@example.com"]);
  assert.equal(email.body.reply_to, "alex@arkscreenprinting.com");
  assert.equal(email.body.subject, "Your RMPC order has shipped");
  assert.equal(email.body.text, [
    "Hi Sam,", "",
    "Your RMPC Season Store order has shipped to PO Box 12, Denver, CO 80201.", "",
    "Order AAAA1111",
    "1 RMPC Team Tee, black, youth L", "",
    `Track your package: https://tools.usps.com/go/TrackConfirmAction?tLabels=${number}`,
    `USPS tracking number: ${number}`, "",
    "USPS updates tracking each time it scans the package, so it can go a day or two without a change.", "",
    "Questions? Reply to this email or call (719) 280-2638.", "",
    "Thank you for supporting RMPC,",
    "Alexander R. Kinnaman | Founder",
    "ARK Screen Printing",
    "(719) 280-2638 | alex@arkscreenprinting.com",
  ].join("\n"));
  assert.match(email.body.html, new RegExp(`<a href="https://tools\\.usps\\.com/go/TrackConfirmAction\\?tLabels=${number}"[^>]*>Track your package</a>`));

  assert.deepEqual(services.notes(), [{ "metadata[tracking_number]": number }, { "metadata[tracking_emailed]": number }]);
  const order_ = services.calls.map((c) => (c.host === "api.resend.com" ? "email" : c.form ? Object.keys(c.form)[0] : null)).filter(Boolean);
  assert.deepEqual(order_, ["metadata[tracking_number]", "email", "metadata[tracking_emailed]"], "Stripe takes a note before anything is sent");

  const second = await run(services);
  assert.equal(second.status, 200);
  assert.deepEqual(second.report.already, ["AAAA1111"]);
  assert.equal(services.emails().length, 1, "the next run doesn't email again");
  assert.equal(services.tracked(), 1, "or ask where the package is");
});

test("ShipStation is asked for the last 45 days' completed labels, with its key", async () => {
  const services = fakeServices();
  assert.equal((await run(services)).status, 200);
  const [call, ...rest] = services.calls;
  assert.equal(call.headers["API-Key"], "ss_test_unit");
  assert.equal(call.query.get("label_status"), "completed");
  assert.equal(call.query.get("created_at_start"), at(NOW - 45 * 24 * HOUR));
  assert.equal(rest.length, 0, "with no store label, Stripe isn't asked at all");
});

test("a label is matched to its order by number; other labels, voided ones and returns are left alone", async () => {
  assert.equal(labelOrder(label("RMPC-AAAA1111")).ref, "AAAA1111");
  assert.equal(labelOrder(label("rmpc-aaaa1111-2")).ref, "AAAA1111", "a second package for the same order");
  for (const other of ["RMPC-AAAA11112", "RMPC-AAAA111", "RMPCAAAA1111", "BOS-AAAA1111", "AAAA1111", "", null]) assert.equal(labelOrder({ external_shipment_id: other }), null, String(other));
  const services = fakeServices({
    labels: [label("AAAA1111"), label("RMPC-AAAA1111", { voided: true }), label("RMPC-AAAA1111", { is_return_label: true }), label("RMPC-AAAA1111", { tracking_number: "" })],
    sessions: [order("AAAA1111")],
  });
  assert.equal((await run(services)).report.labels, 0);
  assert.equal(services.calls.length, 1);
});

test("nobody is emailed until the carrier has scanned the package", async () => {
  const services = fakeServices({ labels: [label("RMPC-AAAA1111")], sessions: [order("AAAA1111")], tracking: () => NOT_SCANNED });
  const { status, report, logged } = await run(services);
  assert.equal(status, 200);
  assert.deepEqual(report.waiting, ["AAAA1111"]);
  assert.match(logged, /waiting for the first scan AAAA1111/);
  assert.equal(services.emails().length + services.notes().length, 0);
});

test("a label that only exists on paper isn't a scan, whatever code the carrier gives it", () => {
  for (const description of [
    "Shipping Label Created, USPS Awaiting Item",
    "Pre-Shipment Info Sent to USPS, USPS Awaiting Item",
    "Shipper created a label, UPS has not received the package yet.",
    "Order Processed: Ready for UPS",
    "Shipment information sent to FedEx",
    "Electronic Shipping Info Received",
    "USPS Currently Awaiting Package",
  ]) {
    assert.equal(isScan({ status_code: "IT", description }), false, description);
    assert.equal(emailTiming({ status_code: "IT", events: [{ ...ACCEPTED, status_code: "IT", description }] }, NOW), "wait", description);
  }
  assert.equal(isScan({ status_code: "AC", status_detail_code: "ELEC_ADVICE_RECD_BY_CARRIER", description: "" }), false);
  for (const description of ["USPS in possession of item", "Accepted at USPS Origin Facility", "Shipment Received, Package Acceptance Pending", "Arrived at USPS Regional Facility", "Picked up", "Delivered, PO Box"]) {
    assert.equal(isScan({ status_code: "IT", description }), true, description);
    assert.equal(isScan({ description }), true, `${description}, without a code`);
  }
});

test("every state a scanned package can be in is emailed, except an old delivery", () => {
  const events = [ACCEPTED];
  for (const status_code of ["AC", "IT", "AT", "DE", "SP", "EX"]) assert.equal(emailTiming({ status_code, events }, NOW), "send", status_code);
  for (const status_code of ["NY", "UN", undefined]) assert.equal(emailTiming({ status_code, events }, NOW), "wait", String(status_code));
  assert.equal(emailTiming({ status_code: "EX", events: [LABEL_CREATED, { ...ACCEPTED, status_code: "EX", description: "Shipment exception" }] }, NOW), "wait", "trouble before any scan");
  assert.equal(emailTiming({ status_code: "IT", events: [] }, NOW), "wait", "no events yet");
  assert.equal(emailTiming(null, NOW), "wait");
  assert.equal(emailTiming({ status_code: "DE", events: [{ ...ACCEPTED, occurred_at: at(NOW - 47 * HOUR) }] }, NOW), "send");
  assert.equal(emailTiming({ status_code: "DE", events: [{ ...ACCEPTED, occurred_at: at(NOW - 49 * HOUR) }] }, NOW), "late");
  assert.equal(emailTiming({ status_code: "IT", events: [{ ...ACCEPTED, occurred_at: at(NOW - 200 * HOUR) }] }, NOW), "send", "still on its way");
});

test("a package that was delivered before the emails were on isn't emailed about", async () => {
  const services = fakeServices({
    labels: [label("RMPC-AAAA1111")],
    sessions: [order("AAAA1111")],
    tracking: () => ({ status_code: "DE", events: [{ ...ACCEPTED, occurred_at: at(NOW - 100 * HOUR), status_code: "DE", description: "Delivered, PO Box" }] }),
  });
  const { status, report, logged } = await run(services);
  assert.equal(status, 200);
  assert.deepEqual(report.late, ["AAAA1111"]);
  assert.match(logged, /delivered over two days ago, not emailed AAAA1111/);
  assert.equal(services.emails().length, 0);
});

test("if Stripe won't take the note, nothing is sent", async () => {
  const services = fakeServices({ labels: [label("RMPC-AAAA1111")], sessions: [order("AAAA1111")], stripeNote: () => ({ status: 403 }) });
  const { status, report } = await run(services);
  assert.equal(status, 500);
  assert.deepEqual(report.failed, [{ order: "AAAA1111", error: "This key can't write PaymentIntents." }]);
  assert.equal(services.emails().length, 0);
});

test("an email Resend refuses is tried again by the next run", async () => {
  let down = true;
  const services = fakeServices({ labels: [label("RMPC-AAAA1111")], sessions: [order("AAAA1111")], resend: () => ({ status: down ? 422 : 200 }) });
  const first = await run(services);
  assert.equal(first.status, 500);
  assert.deepEqual(first.report.failed, [{ order: "AAAA1111", error: "Resend answered 422: The domain is not verified." }]);
  assert.deepEqual(services.notes().map((n) => Object.keys(n)[0]), ["metadata[tracking_number]"], "not noted as emailed");
  down = false;
  const second = await run(services);
  assert.equal(second.status, 200);
  assert.equal(second.report.sent.length, 1);
  assert.equal(services.notes().at(-1)["metadata[tracking_emailed]"], label("RMPC-AAAA1111").tracking_number);
});

test("a run cut off after the email repeats it under the same key, which Resend drops", async () => {
  let failing = true;
  const services = fakeServices({
    labels: [label("RMPC-AAAA1111")],
    sessions: [order("AAAA1111")],
    stripeNote: (call) => ({ status: failing && "metadata[tracking_emailed]" in call.form ? 500 : 200 }),
  });
  const first = await run(services);
  assert.equal(first.status, 500);
  assert.match(first.report.failed[0].error, /^emailed, but its payment couldn't be noted/);
  failing = false;
  assert.equal((await run(services)).status, 200);
  const [one, two] = services.emails();
  assert.equal(two.headers["Idempotency-Key"], one.headers["Idempotency-Key"]);
  assert.deepEqual(two.body, one.body, "word for word the same, so Resend answers with the first one");
  assert.deepEqual((await run(services)).report.already, ["AAAA1111"]);
});

test("a buyer someone already emailed by hand isn't emailed again", async () => {
  const services = fakeServices({ labels: [label("RMPC-AAAA1111")], sessions: [order("AAAA1111", { metadata: { tracking_emailed: label("RMPC-AAAA1111").tracking_number } })] });
  assert.deepEqual((await run(services)).report.already, ["AAAA1111"]);
  assert.equal(services.emails().length, 0);
});

test("a second package for an order gets its own email, and both numbers are noted", async () => {
  const one = label("RMPC-AAAA1111", { created_at: at(NOW - 30 * HOUR) });
  const two = label("RMPC-AAAA1111-2", { created_at: at(NOW - 29 * HOUR) });
  const services = fakeServices({ labels: [one, two], sessions: [order("AAAA1111")] });
  assert.equal((await run(services)).report.sent.length, 2);
  assert.deepEqual(services.emails().map((e) => e.body.subject), ["Your RMPC order has shipped", "Another package from your RMPC order has shipped"]);
  assert.match(services.emails()[1].body.text, /^Another package from your RMPC Season Store order has shipped to PO Box 12/m);
  assert.deepEqual(services.notes().at(-1), { "metadata[tracking_emailed]": `${two.tracking_number},${one.tracking_number}` });
  assert.equal((await run(services)).report.already.length, 2);
});

test("one label's trouble doesn't hold up the others, and the run says so", async () => {
  const services = fakeServices({
    labels: [label("RMPC-AAAA1111"), label("RMPC-BBBB2222"), label("RMPC-CCCC3333"), label("RMPC-DDDD4444")],
    sessions: [order("AAAA1111"), order("BBBB2222"), order("CCCC3333", { customer_details: { name: "Sam Taylor", email: null } })],
    tracking: (id) => (id === "se-RMPC-AAAA1111" ? { error: "Carrier is unavailable." } : SCANNED),
  });
  const { status, report } = await run(services);
  assert.equal(status, 500);
  assert.deepEqual(report.failed, [
    { order: "AAAA1111", error: "ShipStation answered 500: Carrier is unavailable." },
    { order: "CCCC3333", error: "the order has no email address" },
    { order: "DDDD4444", error: "Stripe has no paid order with this number, so its label's buyer can't be emailed" },
  ]);
  assert.deepEqual(report.sent.map((s) => s.order), ["BBBB2222"]);
});

test("a run stops starting new labels after 20 seconds; the next one takes the rest", async () => {
  const services = fakeServices({ labels: [label("RMPC-AAAA1111"), label("RMPC-BBBB2222")], sessions: [order("AAAA1111"), order("BBBB2222")] });
  let clock = NOW;
  const slow = { ...services, fetchImpl: async (url, init) => { if (String(url).endsWith("/track")) clock += 21_000; return services.fetchImpl(url, init); } };
  const { report } = await run(slow, { now: () => clock });
  assert.equal(report.sent.length, 1);
  assert.equal(report.later, 1);
});

test("off without a ShipStation key; a missing Stripe or Resend key is named; a refused key fails the run", async () => {
  const services = fakeServices({ labels: [label("RMPC-AAAA1111")], sessions: [order("AAAA1111")] });
  const off = await run(services, { env: { ...ENV, SHIPSTATION_API_KEY: "" } });
  assert.equal(off.status, 204);
  assert.match(off.logged, /Off: SHIPSTATION_API_KEY isn't set/);
  const unset = await run(services, { env: { SHIPSTATION_API_KEY: "ss_test_unit" } });
  assert.equal(unset.status, 500);
  assert.match(unset.logged, /set STRIPE_SECRET_KEY and RESEND_API_KEY/);
  assert.equal(services.calls.length, 0);
  const refused = await run({ fetchImpl: async () => new Response(JSON.stringify({ errors: [{ message: "Unauthorized" }] }), { status: 401 }) });
  assert.equal(refused.status, 500);
  assert.match(refused.logged, /ShipStation answered 401: Unauthorized/);
});

test("logs and answers name orders, never buyers", async () => {
  const services = fakeServices({ labels: [label("RMPC-AAAA1111")], sessions: [order("AAAA1111")] });
  const { text, logged } = await run(services);
  assert.match(logged, /emailed AAAA1111/);
  assert.doesNotMatch(`${text}\n${logged}`, /sam|taylor|denver|po box|@|_test_unit/i);
});

test("the greeting uses a first name only when the order shows one", () => {
  assert.equal(greeting("Sam Taylor"), "Hi Sam,");
  assert.equal(greeting("SAM TAYLOR"), "Hi Sam,");
  assert.equal(greeting("sam taylor"), "Hi Sam,");
  assert.equal(greeting("AJ Taylor"), "Hi AJ,");
  assert.equal(greeting("Zoë van der Berg"), "Hi Zoë,");
  assert.equal(greeting("Anne-Marie O'Neil"), "Hi Anne-Marie,");
  for (const name of ["Taylor", "S. Taylor", "S Taylor", "Dr. Taylor", "Mrs Taylor", "The Taylors", "", null]) assert.equal(greeting(name), "Hi,", String(name));
});

test("the address is in the buyer's own spelling while the label goes where they asked", () => {
  const session = order("AAAA1111");
  const to = (fields) => destination({ ship_to: { ...label("RMPC-AAAA1111").ship_to, ...fields } }, session);
  assert.equal(to({}), "PO Box 12, Denver, CO 80201");
  assert.equal(to({ address_line1: "PO BOX 14" }), "PO BOX 14, DENVER, CO 80201", "corrected since: the label's address");
  assert.equal(to({ postal_code: "80202" }), "PO BOX 12, DENVER, CO 80202");
  assert.equal(destination(label("RMPC-AAAA1111"), order("AAAA1111", { delivery: "store" })), "PO BOX 12, DENVER, CO 80201", "a pickup order that was shipped after all");
  assert.equal(destination({}, order("AAAA1111", { delivery: "store" })), "");
});

test("other carriers link to the page ShipStation gives, or show just the number", () => {
  const session = order("AAAA1111");
  const ups = shippedEmail({ store: RMPC, session, label: label("RMPC-AAAA1111", { carrier_code: "ups", tracking_number: "1Z999", tracking_url: "https://www.ups.com/track?tracknum=1Z999" }) });
  assert.match(ups.text, /Track your package: https:\/\/www\.ups\.com\/track\?tracknum=1Z999\nUPS tracking number: 1Z999/);
  assert.match(ups.text, /^UPS updates tracking/m);
  const plain = shippedEmail({ store: RMPC, session, label: label("RMPC-AAAA1111", { carrier_code: "globalpost", tracking_number: "GP123", tracking_url: "javascript:alert(1)" }) });
  assert.match(plain.text, /youth L\n\nTracking number: GP123\n\nThe carrier updates tracking/);
  assert.doesNotMatch(plain.html, /<a |javascript/);
});

test("what a buyer typed is escaped in the email", () => {
  const session = order("AAAA1111", { customer_details: { name: "Sam Taylor", email: "sam@example.com" } });
  session.collected_information.shipping_details.address.line1 = 'PO Box 12 <img src=x onerror="1">';
  const { html } = shippedEmail({ store: RMPC, session, label: label("RMPC-AAAA1111", { ship_to: { address_line1: "PO BOX 12", postal_code: "80201" } }) });
  assert.doesNotMatch(html, /<img/);
});
