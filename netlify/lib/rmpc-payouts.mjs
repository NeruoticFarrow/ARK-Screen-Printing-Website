// Pays the RMPC Season Store its share of each paid order through Stripe
// Connect: one Transfer per order, from ARK's Stripe account to RMPC's
// connected account (the Express account RMPC set up in December 2026).
//
// RMPC's share of an order is what each garment sold for minus ARK's price for
// it, from ARK's quote to RMPC: Quote A for the Athlete graphic, Quote B for
// the Team wordmark, at the 25-piece price, plus the blank's upcharge on adult
// 2XL. The order's shipping & handling and sales tax stay with ARK, and ARK
// pays Stripe's fees. A partial refund comes off the share, at most the
// order's garment money; a fully refunded order earns nothing. That is the
// client dashboard's profit rule (netlify/lib/dashboard/report.mjs, PR #29),
// order by order and always at the 25-piece price. When a print run passes 50
// or 100 garments ARK's price drops for the whole run; that difference, and
// any refund made after an order was paid, is settled once when orders close.
//
// Each transfer names the order's charge as its source_transaction, so it is
// paid out of that payment: it doesn't depend on ARK's Stripe balance, and
// RMPC's money becomes available when the buyer's does. The transfer's
// metadata names the Checkout session (rmpc_session), which is how a later
// run knows the order is paid. A transfer sent by hand with the same metadata
// counts too.
//
// Each transfer is itemized (payoutDetails): its description names the order
// and RMPC's share, and its metadata has one line per garment (item_1, item_2,
// …: the sale price, ARK's price, any 2XL upcharge and the share), plus any
// refund taken off. Stripe doesn't copy a transfer's description to the
// payment it makes in RMPC's account, so the same description and lines are
// put on that payment too: it's what RMPC sees in its own Stripe dashboard.
//
// ARK's prices are ARK's quote to RMPC, so they come from a Netlify
// environment variable (RMPC_PAYOUT_COSTS), never this repository: it's
// public. Tests use made-up prices.

import { GARMENTS, PRODUCTS, STORE, decodeItems, orderRef, usd } from "../../site-src/stores/rmpc/catalog.mjs";
import { stripeRequest } from "./stripe.mjs";

/** The front print decides which quote, and which print run, a garment is in. */
export const GROUP_BY_ARTWORK = { "Athlete graphic": "athlete", "Team wordmark": "wordmark" };
/** The run size whose price each order is paid at. */
export const PAYOUT_TIER = "25";
/** Sizes that add the blank's upcharge to ARK's price, on adult garments. */
export const UPCHARGE_SIZES = ["2XL"];
/** The most one order's transfer can be when RMPC_PAYOUT_MAX isn't set. */
export const DEFAULT_MAX_CENTS = 50_000;

const ACCOUNT_ID = /^acct_[A-Za-z0-9]{8,}$/;
// Stripe takes 50 metadata keys; the fixed ones leave room for 40 garment lines.
const MAX_ITEM_LINES = 40;
const DOLLARS = /^\$?\s*(\d{1,5})(?:\.(\d{1,2}))?$/;
const MAX_PAGES = 20;
// Netlify stops a scheduled function after 30 seconds, so a run starts no new
// transfer after 20; the rest wait for the next run.
const TIME_BUDGET_MS = 20_000;

/** "$12.34", "12.34", 12.34 or "12" → 1234; "", "—" or nothing → null; else NaN. */
export function toCents(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 && value < 100_000 ? Math.round(value * 100) : NaN;
  const s = String(value).trim().replace(/^\+/, "");
  if (s === "" || s === "—" || s === "–" || s === "-") return null;
  const m = DOLLARS.exec(s);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0")) : NaN;
}

/**
 * RMPC_PAYOUT_COSTS: ARK's cost sheet for the store as JSON, in dollars,
 *   { "athlete":  { "gildan-adult": { "25": "…", "50": "…", "100": "…", "upcharge": "…" }, … },
 *     "wordmark": { … } }
 * or that object under "groups" (the client dashboard's paste format). Only
 * the 25-piece price and the upcharge are read. Answers `{ ok: true, costs }`
 * in cents, `{ group: { garment: { base, upcharge } } }`, or `{ ok: false, error }`.
 */
export function parseCosts(text) {
  if (typeof text !== "string" || !text.trim()) return { ok: false, error: "RMPC_PAYOUT_COSTS isn't set." };
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "RMPC_PAYOUT_COSTS isn't valid JSON." };
  }
  const source = json?.groups && typeof json.groups === "object" ? json.groups : json;
  if (!source || typeof source !== "object" || Array.isArray(source)) return { ok: false, error: "RMPC_PAYOUT_COSTS isn't a cost sheet." };
  const groups = Object.values(GROUP_BY_ARTWORK);
  const costs = {};
  for (const [group, garments] of Object.entries(source)) {
    if (!groups.includes(group)) return { ok: false, error: `RMPC_PAYOUT_COSTS has a design group "${group}"; the store's are ${groups.join(" and ")}.` };
    if (!garments || typeof garments !== "object" || Array.isArray(garments)) return { ok: false, error: `RMPC_PAYOUT_COSTS: ${group} has no prices.` };
    costs[group] = {};
    for (const [variant, prices] of Object.entries(garments)) {
      if (!Object.hasOwn(GARMENTS, variant)) return { ok: false, error: `RMPC_PAYOUT_COSTS: ${group} names a garment the store doesn't sell, "${variant}".` };
      const base = toCents(prices?.[PAYOUT_TIER]);
      if (Number.isNaN(base)) return { ok: false, error: `RMPC_PAYOUT_COSTS: ${group} ${variant}: the ${PAYOUT_TIER}-piece price isn't a dollar amount.` };
      const upcharge = toCents(prices?.upcharge ?? prices?.["2XL"]);
      if (Number.isNaN(upcharge)) return { ok: false, error: `RMPC_PAYOUT_COSTS: ${group} ${variant}: the upcharge isn't a dollar amount.` };
      if (base !== null) costs[group][variant] = { base, upcharge: upcharge ?? 0 };
    }
  }
  return { ok: true, costs };
}

/**
 * The run's settings, from the environment:
 *   RMPC_PAYOUTS         "on" sends transfers; "dry-run" works them out and
 *                        only logs them. Anything else, or unset, is off.
 *   RMPC_PAYOUT_ACCOUNT  RMPC's connected account id (acct_…).
 *   RMPC_PAYOUTS_FROM    Orders paid from this date and time on are paid
 *                        automatically, e.g. 2026-12-11T00:00:00-07:00.
 *                        Earlier ones are paid by hand.
 *   RMPC_PAYOUT_COSTS    ARK's cost sheet, see parseCosts.
 *   RMPC_PAYOUT_MAX      optional. The most one order's transfer can be, in
 *                        dollars (default $500). A bigger one is left for a
 *                        person to check and send.
 *   STRIPE_SECRET_KEY    ARK's key, shared with the checkout.
 * Answers `{ off: true }`, `{ ok: false, problems }` or the settings.
 */
export function payoutSettings(env) {
  const mode = String(env.RMPC_PAYOUTS ?? "").trim().toLowerCase();
  if (mode !== "on" && mode !== "dry-run") return { off: true };
  const problems = [];
  if (!env.STRIPE_SECRET_KEY) problems.push("STRIPE_SECRET_KEY isn't set.");
  const destination = String(env.RMPC_PAYOUT_ACCOUNT ?? "").trim();
  if (!ACCOUNT_ID.test(destination)) problems.push("RMPC_PAYOUT_ACCOUNT isn't a Stripe account id (acct_…).");
  const fromMs = Date.parse(String(env.RMPC_PAYOUTS_FROM ?? "").trim());
  if (!Number.isFinite(fromMs)) problems.push("RMPC_PAYOUTS_FROM isn't a date and time, e.g. 2026-12-11T00:00:00-07:00.");
  const costs = parseCosts(env.RMPC_PAYOUT_COSTS);
  if (!costs.ok) problems.push(costs.error);
  const rawMax = String(env.RMPC_PAYOUT_MAX ?? "").trim();
  const maxCents = rawMax ? toCents(rawMax) : DEFAULT_MAX_CENTS;
  if (!Number.isInteger(maxCents) || maxCents <= 0) problems.push("RMPC_PAYOUT_MAX isn't a dollar amount.");
  if (problems.length) return { off: false, ok: false, problems };
  return {
    off: false,
    ok: true,
    dryRun: mode === "dry-run",
    secretKey: env.STRIPE_SECRET_KEY,
    destination,
    fromSeconds: Math.floor(fromMs / 1000),
    costs: costs.costs,
    maxCents,
  };
}

/** A paid Checkout session of this store (payment_intent.latest_charge expanded), as a payout reads it. */
export function payoutOrder(session) {
  const intent = session.payment_intent && typeof session.payment_intent === "object" ? session.payment_intent : null;
  const charge = intent?.latest_charge && typeof intent.latest_charge === "object" ? intent.latest_charge : null;
  return {
    session: session.id,
    ref: orderRef(session.id),
    created: session.created,
    items: decodeItems(session.metadata),
    subtotal: session.amount_subtotal ?? 0,
    total: session.amount_total ?? 0,
    charge: charge?.id ?? null,
    refunded: charge?.amount_refunded ?? 0,
    disputed: Boolean(charge?.disputed),
  };
}

/**
 * RMPC's share of an order, in cents, with the garment lines it adds up:
 * `{ ok: true, cents, lines, refundOff }`, or `{ ok: false, missing }` when the
 * cost sheet has no price for one of its garments (that order is left for a
 * person). A line is `{ product, garment, size, quantity, unitCents,
 * baseCents, upchargeCents, cents }`; refundOff is what a refund took off.
 */
export function orderShare(order, costs) {
  let cents = 0;
  const lines = [];
  for (const item of order.items) {
    const product = PRODUCTS.find((p) => p.id === item.productId);
    const group = product ? GROUP_BY_ARTWORK[product.artwork] : undefined;
    const row = group ? costs?.[group]?.[item.variant] : undefined;
    if (!row) return { ok: false, missing: `${group ?? item.productId} ${item.variant}` };
    if (!Number.isInteger(item.quantity) || !Number.isInteger(item.unitCents)) return { ok: false, missing: `a line it can't read (${item.productId})` };
    const garment = GARMENTS[item.variant];
    const upchargeCents = garment.fit === "adult" && UPCHARGE_SIZES.includes(item.size) ? row.upcharge : 0;
    const lineCents = (item.unitCents - row.base - upchargeCents) * item.quantity;
    lines.push({
      product: product.name,
      garment: `${garment.label} ${garment.fit}`,
      size: item.size,
      quantity: item.quantity,
      unitCents: item.unitCents,
      baseCents: row.base,
      upchargeCents,
      cents: lineCents,
    });
    cents += lineCents;
  }
  const refundOff = order.refunded > 0 ? Math.min(order.refunded, order.subtotal) : 0;
  return { ok: true, cents: Math.max(0, cents - refundOff), lines, refundOff };
}

/** "$35.00": always with cents, for the itemized lines. */
function money(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

/** One garment line as a transfer lists it, e.g. (made-up prices) "RMPC Team
 *  Crewneck · Independent SS3000 adult · 2XL · 1 × ($59.99 − ARK $35.00 − 2XL
 *  upcharge $3.00) = $21.99". */
export function itemLine(line) {
  const upcharge = line.upchargeCents ? ` − ${line.size} upcharge ${money(line.upchargeCents)}` : "";
  return `${line.product} · ${line.garment} · ${line.size} · ${line.quantity} × (${money(line.unitCents)} − ARK ${money(line.baseCents)}${upcharge}) = ${money(line.cents)}`;
}

/**
 * What an order's transfer says: a description, and metadata with the order,
 * RMPC's share, one item_N line per garment line and refund_off when a refund
 * came off the share. `metadata` also names the Checkout session, which marks
 * the order paid; `rmpcMetadata` is the same without ARK's own ids, for the
 * payment the transfer makes in RMPC's account.
 */
export function payoutDetails(order, share) {
  const garments = order.items.reduce((n, item) => n + item.quantity, 0);
  const refund = share.refundOff ? `, less ${money(share.refundOff)} refunded` : "";
  const description = `${STORE.name} order ${order.ref}: ${garments} garment${garments === 1 ? "" : "s"}, RMPC's share ${money(share.cents)} at ARK's ${PAYOUT_TIER}-piece price${refund}`;
  const shown = share.lines.length > MAX_ITEM_LINES ? MAX_ITEM_LINES - 1 : share.lines.length;
  const items = Object.fromEntries(share.lines.slice(0, shown).map((line, i) => [`item_${i + 1}`, itemLine(line)]));
  if (shown < share.lines.length) {
    const rest = share.lines.slice(shown);
    items[`item_${shown + 1}`] = `and ${rest.length} more garment lines, ${money(rest.reduce((sum, line) => sum + line.cents, 0))} in all`;
  }
  const rmpcMetadata = {
    order: order.ref,
    garments: String(garments),
    priced_at: `${PAYOUT_TIER}-piece price`,
    share: money(share.cents),
    ...items,
    ...(share.refundOff ? { refund_off: money(share.refundOff) } : {}),
  };
  return { description, metadata: { channel: STORE.channel, rmpc_session: order.session, ...rmpcMetadata }, rmpcMetadata };
}

/** Every item of a Stripe list, page by page. */
async function listAll(secretKey, fetchImpl, path, params) {
  const items = [];
  let startingAfter;
  for (let page = 0; page < MAX_PAGES; page++) {
    const list = await stripeRequest(secretKey, "GET", path, { ...params, limit: 100, ...(startingAfter ? { starting_after: startingAfter } : {}) }, { fetchImpl });
    items.push(...(list?.data ?? []));
    if (!list?.has_more || !list.data?.length) break;
    startingAfter = list.data[list.data.length - 1].id;
  }
  return items;
}

/** This store's paid Checkout sessions created at or after `sinceSeconds`, oldest first. */
export async function paidSessions(secretKey, fetchImpl, sinceSeconds) {
  const sessions = await listAll(secretKey, fetchImpl, "/v1/checkout/sessions", {
    status: "complete",
    created: { gte: sinceSeconds },
    expand: ["data.payment_intent.latest_charge"],
  });
  return sessions
    .filter((s) => s.metadata?.channel === STORE.channel && s.payment_status === "paid")
    .sort((a, b) => a.created - b.created);
}

/** Sessions RMPC has already been paid for: session id → transfer id. */
export async function paidSessionIds(secretKey, fetchImpl, destination, sinceSeconds) {
  const transfers = await listAll(secretKey, fetchImpl, "/v1/transfers", { destination, created: { gte: sinceSeconds } });
  const paid = new Map();
  for (const t of transfers) if (t.metadata?.rmpc_session) paid.set(t.metadata.rmpc_session, t.id);
  return paid;
}

/**
 * One run: every paid order since RMPC_PAYOUTS_FROM that RMPC hasn't been
 * paid for gets a transfer of its share (or, in a dry run, a line in the log).
 * Answers what happened to each order.
 */
export async function payRmpc(settings, { fetchImpl = fetch, now = () => Date.now() } = {}) {
  const started = now();
  const { secretKey, destination, fromSeconds, costs, maxCents, dryRun } = settings;
  const sessions = await paidSessions(secretKey, fetchImpl, fromSeconds);
  const paid = await paidSessionIds(secretKey, fetchImpl, destination, fromSeconds);
  const report = { mode: dryRun ? "dry-run" : "on", orders: sessions.length, sent: [], wouldSend: [], already: [], skipped: [], failed: [], unlabelled: [], waiting: 0 };

  for (const session of sessions) {
    const order = payoutOrder(session);
    if (paid.has(order.session)) {
      report.already.push(order.ref);
      continue;
    }
    const skip = (reason) => report.skipped.push({ order: order.ref, reason });
    if (!order.charge) {
      skip("its payment has no charge to pay from yet");
      continue;
    }
    if (order.disputed) {
      skip("the buyer disputed the payment");
      continue;
    }
    const share = orderShare(order, costs);
    if (!share.ok) {
      skip(`the cost sheet has no price for ${share.missing}`);
      continue;
    }
    if (share.cents <= 0) {
      skip(order.total > 0 && order.refunded >= order.total ? "refunded" : "RMPC's share is $0");
      continue;
    }
    if (share.cents > maxCents) {
      skip(`its share, ${usd(share.cents)}, is over the ${usd(maxCents)} limit; check it and send it by hand`);
      continue;
    }
    if (dryRun) {
      report.wouldSend.push({ order: order.ref, cents: share.cents });
      continue;
    }
    if (now() - started > TIME_BUDGET_MS) {
      report.waiting += 1;
      continue;
    }
    const details = payoutDetails(order, share);
    let transfer;
    try {
      transfer = await stripeRequest(secretKey, "POST", "/v1/transfers", {
        amount: share.cents,
        currency: STORE.currency,
        destination,
        source_transaction: order.charge,
        description: details.description,
        metadata: details.metadata,
      }, { fetchImpl, idempotencyKey: `rmpc-payout-${order.session}-${share.cents}` });
    } catch (err) {
      report.failed.push({ order: order.ref, cents: share.cents, error: err?.message ?? String(err) });
      continue;
    }
    report.sent.push({ order: order.ref, cents: share.cents, transfer: transfer?.id ?? null });
    // The payment the transfer made in RMPC's account carries no description
    // of its own; label it so RMPC's dashboard shows the order and its lines.
    // RMPC is paid either way, so a failure here is only reported.
    const payment = typeof transfer?.destination_payment === "string" ? transfer.destination_payment : transfer?.destination_payment?.id;
    if (payment) {
      try {
        await stripeRequest(secretKey, "POST", `/v1/charges/${payment}`, { description: details.description, metadata: details.rmpcMetadata }, { fetchImpl, stripeAccount: destination });
      } catch (err) {
        report.unlabelled.push({ order: order.ref, payment, error: err?.message ?? String(err) });
      }
    }
  }
  return report;
}
