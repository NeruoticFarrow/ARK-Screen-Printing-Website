// Emails a store's buyer their tracking link once the carrier has their package.
//
// ARK buys its postage in ShipStation. The label for a website order carries
// the order's number as its external_shipment_id: the store's prefix and the
// number the buyer sees, e.g. RMPC-ZZZZ1234 (a second package for the same
// order can add to it: RMPC-ZZZZ1234-2). A run reads the labels of the last 45
// days, finds each one's order in Stripe and asks ShipStation where the package
// is. The buyer is emailed once the carrier has scanned it, not when the label
// is bought: a label can be bought days before the package is dropped off, and
// until that first scan the tracking page has nothing to show.
//
// Each tracking number is emailed once. What was done is noted on the order's
// payment in Stripe, where a person can look it up too:
//   tracking_number   the order's tracking number (commas between several)
//   tracking_emailed  the ones its buyer has been emailed
// The first note is written before the email goes out. So a Stripe key that
// can't write notes stops the email, instead of sending it again every hour. A
// run cut short before the second note is repeated by the next one, and Resend
// drops the repeat (its Idempotency-Key, which it keeps for 24 hours).
// Someone who emails a buyer by hand puts the tracking number in
// tracking_emailed, and the buyer isn't emailed again.

import { COLOUR, STORE, orderRef } from "../../site-src/stores/rmpc/catalog.mjs";
import { describeItem, escapeHtml, shippingDetails, toOrder } from "../functions/rmpc-orders.mjs";
import { sendTo } from "../functions/stripe-webhook.mjs";
import { paidSessions } from "./rmpc-payouts.mjs";
import { stripeRequest } from "./stripe.mjs";

/** The stores whose buyers are emailed. A new store adds its entry here, and
 *  its labels carry its prefix. */
export const STORES = [
  {
    prefix: "RMPC",
    /** "Your RMPC order has shipped". */
    short: "RMPC",
    name: STORE.name,
    channel: STORE.channel,
    contact: STORE.contact,
    thanks: "Thank you for supporting RMPC,",
    /** The store's paid Checkout sessions, each with its payment expanded. */
    sessions: (secretKey, fetchImpl) => paidSessions(secretKey, fetchImpl, Math.floor(Date.parse(STORE.ordersSince) / 1000)),
    toOrder,
    /** "1 RMPC Team Tee, black, youth L" */
    itemText: (item) => {
      const d = describeItem(item);
      return `${item.quantity} ${d.product}, ${COLOUR.toLowerCase()}, ${d.fit.toLowerCase()} ${item.size}`;
    },
  },
];

const SHIPSTATION_API = "https://api.shipstation.com";
const DAY_MS = 24 * 60 * 60 * 1000;
const LABEL_DAYS = 45;
const PAGE_SIZE = 200;
const MAX_PAGES = 20;
// A package delivered this long ago isn't news. It happens when the job was
// off, or a store was added, while packages were already on their way.
const LATE_MS = 2 * DAY_MS;
// Netlify stops a scheduled function after 30 seconds, so a run starts no new
// label after 20; the rest wait for the next run.
const TIME_BUDGET_MS = 20_000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** One read from ShipStation's API (v2). Throws with ShipStation's own message. */
async function shipstation(apiKey, path, params, fetchImpl) {
  const url = new URL(path, SHIPSTATION_API);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const res = await fetchImpl(url, { method: "GET", headers: { "API-Key": apiKey } });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`ShipStation answered ${res.status}: ${data?.errors?.[0]?.message ?? "no message"}`);
  return data;
}

/** The store and order number a label is for, or null when it isn't a store's. */
export function labelOrder(label) {
  const [, prefix, ref] = /^([a-z0-9]+)-([a-z0-9]{8})(?:-|$)/i.exec(label.external_shipment_id ?? "") ?? [];
  const store = STORES.find((s) => s.prefix === prefix?.toUpperCase());
  return store ? { store, ref: ref.toUpperCase() } : null;
}

/** The stores' usable labels of the last LABEL_DAYS days, newest first. */
async function storeLabels(apiKey, fetchImpl, nowMs) {
  const since = new Date(nowMs - LABEL_DAYS * DAY_MS).toISOString();
  const found = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const list = await shipstation(apiKey, "/v2/labels", { label_status: "completed", created_at_start: since, page_size: PAGE_SIZE, page }, fetchImpl);
    for (const label of list?.labels ?? []) {
      const order = labelOrder(label);
      if (order && label.tracking_number && !label.voided && !label.is_return_label) found.push({ label, ...order });
    }
    if (page >= (list?.pages ?? 1)) break;
  }
  return found.sort((a, b) => Date.parse(b.label.created_at) - Date.parse(a.label.created_at));
}

// ShipStation's codes for a package the carrier has: accepted, in transit,
// delivery attempted, delivered, delivered to a collection point. The others
// are exception (EX), not in the carrier's system yet (NY) and unknown (UN).
const WITH_CARRIER = new Set(["AC", "IT", "AT", "DE", "SP"]);
// Some carriers' first event says only that a label exists, and it can come
// under one of the codes above. These are that event's detail codes and words.
const BEFORE_FIRST_SCAN = new Set([
  "ELEC_ADVICE_RECD_BY_CARRIER", "AWAITING_ELECTRONIC_ADVICE", "AWAITING_DESPATCH", "COLLECTION_REQUESTED",
  "COLLECTION_FAILED", "NOT_YET_RECEIVED_BY_CARRIER", "CANCELLED", "CANCELLED_BEFORE_DESPATCH",
]);
const LABEL_ONLY = /label created|created an? .*label|pre-?shipment|awaiting (?:item|package)|info(?:rmation)? (?:sent|received)|not (?:yet )?received|ready for ups/i;

/** Whether a tracking event means the carrier had the package in its hands. */
export function isScan(event) {
  if (event.status_code && !WITH_CARRIER.has(event.status_code)) return false;
  if (BEFORE_FIRST_SCAN.has(event.status_detail_code)) return false;
  return !LABEL_ONLY.test(`${event.description ?? ""} | ${event.carrier_status_description ?? ""}`);
}

/** What a label's tracking says about its email: "wait" for the first scan,
 *  "send", or "late" when the package was delivered over two days ago. A
 *  scanned package the carrier then had trouble with (EX) is sent: that buyer
 *  needs the link most. */
export function emailTiming(tracking, nowMs) {
  const scans = (tracking?.events ?? []).filter(isScan);
  const moving = WITH_CARRIER.has(tracking?.status_code) || tracking?.status_code === "EX";
  if (!moving || !scans.length) return "wait";
  const lastScan = Math.max(...scans.map((event) => Date.parse(event.occurred_at)));
  return tracking.status_code === "DE" && nowMs - lastScan > LATE_MS ? "late" : "send";
}

function carrierName(code = "") {
  if (/^(usps|stamps_com)/.test(code)) return "USPS";
  if (/^ups/.test(code)) return "UPS";
  if (/^fedex/.test(code)) return "FedEx";
  return null;
}

/** The carrier's own tracking page: USPS's by number, any other as ShipStation gives it. */
function trackingLink(label) {
  if (carrierName(label.carrier_code) === "USPS") return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(label.tracking_number)}`;
  return /^https:\/\//.test(label.tracking_url ?? "") ? label.tracking_url : null;
}

const NOT_A_FIRST_NAME = new Set(["mr", "mrs", "ms", "miss", "dr", "the"]);

/** "Hi Sam," from the name on the order, or "Hi," when it doesn't show a first
 *  name: one word only, an initial, a title. */
export function greeting(name) {
  const words = String(name ?? "").trim().split(/\s+/);
  const first = words[0];
  if (words.length < 2 || !/^\p{L}[\p{L}'’-]+$/u.test(first) || NOT_A_FIRST_NAME.has(first.toLowerCase())) return "Hi,";
  // SAM or sam reads as Sam; two capitals (AJ) stay as they are.
  const oneCase = first === first.toLowerCase() || (first === first.toUpperCase() && first.length > 2);
  return `Hi ${oneCase ? first[0].toUpperCase() + first.slice(1).toLowerCase() : first},`;
}

const digits = (...parts) => (parts.join(" ").match(/\d+/g) ?? []).join(" ");

/** Where the package is going, on one line. The label has the address in the
 *  post office's capitals (PO BOX 12, DENVER), so while its numbers are the
 *  ones the buyer gave, their own spelling is used. */
export function destination(label, session) {
  const to = label.ship_to ?? {};
  const asked = shippingDetails(session)?.address ?? {};
  const zip = String(to.postal_code ?? "").slice(0, 5);
  const same = digits(to.address_line1, to.address_line2, zip) === digits(asked.line1, asked.line2, String(asked.postal_code ?? "").slice(0, 5));
  const lines = same
    ? [asked.line1, asked.line2, asked.city, [asked.state, asked.postal_code].filter(Boolean).join(" ")]
    : [to.address_line1, to.address_line2, to.city_locality, [to.state_province, zip].filter(Boolean).join(" ")];
  return lines.filter(Boolean).join(", ");
}

/** The buyer's email for one package. `another` is true when they've already
 *  been emailed about a different package of the same order. */
export function shippedEmail({ store, session, label, another = false }) {
  const order = store.toOrder(session);
  const number = label.tracking_number;
  const carrier = carrierName(label.carrier_code);
  const link = trackingLink(label);
  const to = destination(label, session);

  const subject = `${another ? "Another package from your" : "Your"} ${store.short} order has shipped`;
  const hello = greeting(order.name);
  const lead = `${another ? "Another package from your" : "Your"} ${store.name} order has shipped${to ? ` to ${to}` : ""}.`;
  const items = order.items.map(store.itemText);
  const numberLabel = carrier ? `${carrier} tracking number` : "Tracking number";
  const scans = `${carrier ?? "The carrier"} updates tracking each time it scans the package, so it can go a day or two without a change.`;
  const help = `Questions? Reply to this email or call ${store.contact.phoneDisplay}.`;
  const signer = "Alexander R. Kinnaman | Founder";
  const contact = `${store.contact.phoneDisplay} | ${store.contact.email}`;

  const text = [
    hello, "", lead, "",
    `Order ${order.ref}`, ...items, "",
    ...(link ? [`Track your package: ${link}`] : []),
    `${numberLabel}: ${number}`, "",
    scans, "", help, "",
    store.thanks, signer, "ARK Screen Printing", contact,
  ].join("\n");

  // The look of ARK's other order emails (the designer's emailTemplates.ts).
  const p = (html) => `<p style="margin:0 0 16px">${html}</p>`;
  const html = `<div style="background:#f8f8f8;padding:24px 20px;font-family:sans-serif"><div style="max-width:480px;margin:0 auto">
<div style="font-weight:800;font-size:16px;margin-bottom:20px;color:#333333">ARK Screen Printing</div>
<div style="background:#ffffff;border:1px solid #eeeeee;padding:24px;color:#333333;font-size:15px;line-height:1.55">
${p(escapeHtml(hello))}
${p(escapeHtml(lead))}
<div style="margin:0 0 20px;padding:12px 0;border-top:1px solid #eeeeee;border-bottom:1px solid #eeeeee"><div style="font-size:12px;color:#666666">Order ${escapeHtml(order.ref)}</div>${items.map((item) => `<div style="font-weight:700">${escapeHtml(item)}</div>`).join("")}</div>
${link ? p(`<a href="${escapeHtml(link)}" style="display:inline-block;background:#3a7ca5;color:#ffffff;font-weight:800;padding:12px 20px;text-decoration:none">Track your package</a>`) : ""}
${p(`${numberLabel}:<br><strong>${escapeHtml(number)}</strong>`)}
${p(escapeHtml(scans))}
${p(escapeHtml(help))}
<div style="padding-top:4px;font-size:13px;color:#444444"><p style="margin:0 0 8px">${escapeHtml(store.thanks)}</p><p style="margin:0;font-weight:700;color:#333333">${escapeHtml(signer)}</p><p style="margin:0">ARK Screen Printing</p><p style="margin:0">${escapeHtml(contact)}</p></div>
</div></div></div>`;
  return { subject, html, text };
}

const listed = (value) => String(value ?? "").split(",").filter(Boolean);

/**
 * One run: every store label whose package the carrier has, and whose buyer
 * hasn't been emailed its tracking number, gets its email. Answers what
 * happened to each label, by order number and without the buyer's details.
 */
export async function emailShippedOrders({ shipstationKey, secretKey, resendKey }, { fetchImpl = fetch, now = () => Date.now(), sleep = wait } = {}) {
  const started = now();
  const report = { labels: 0, sent: [], already: [], waiting: [], late: [], failed: [], later: 0 };
  const labels = await storeLabels(shipstationKey, fetchImpl, started);
  report.labels = labels.length;

  // Stripe is asked only when there's a label to match.
  const sessions = new Map();
  for (const store of new Set(labels.map((l) => l.store))) {
    for (const session of await store.sessions(secretKey, fetchImpl)) sessions.set(`${store.prefix}-${orderRef(session.id)}`, session);
  }

  async function emailLabel({ label, store, ref }) {
    const number = label.tracking_number;
    const session = sessions.get(`${store.prefix}-${ref}`);
    if (!session) throw new Error("Stripe has no paid order with this number, so its label's buyer can't be emailed");
    const payment = session.payment_intent;
    const emailed = listed(payment?.metadata?.tracking_emailed);
    if (emailed.includes(number)) return report.already.push(ref);
    if (now() - started > TIME_BUDGET_MS) return (report.later += 1);

    const tracking = await shipstation(shipstationKey, `/v2/labels/${label.label_id}/track`, {}, fetchImpl);
    const timing = emailTiming(tracking, now());
    if (timing === "wait") return report.waiting.push(ref);
    if (timing === "late") return report.late.push(ref);
    const address = session.customer_details?.email;
    if (!address) throw new Error("the order has no email address");

    const note = async (key) => {
      const numbers = [...new Set([...listed(payment.metadata?.[key]), number])].join(",");
      await stripeRequest(secretKey, "POST", `/v1/payment_intents/${payment.id}`, { metadata: { [key]: numbers } }, { fetchImpl });
      payment.metadata = { ...payment.metadata, [key]: numbers };
    };
    await note("tracking_number");
    const result = await sendTo({
      apiKey: resendKey,
      address,
      email: shippedEmail({ store, session, label, another: emailed.length > 0 }),
      key: `${store.channel}/shipped/${session.id}/${number}`,
      fetchImpl,
      sleep,
    });
    if (result.result === "failed") throw new Error(result.error);
    report.sent.push({ order: ref, tracking: number, resendId: result.id ?? null });
    try {
      await note("tracking_emailed");
    } catch (err) {
      throw new Error(`emailed, but its payment couldn't be noted, so the next run repeats it and Resend drops the repeat: ${err?.message ?? err}`);
    }
  }

  for (const entry of labels) {
    try {
      await emailLabel(entry);
    } catch (err) {
      report.failed.push({ order: entry.ref, error: err?.message ?? String(err) });
    }
  }
  return report;
}
