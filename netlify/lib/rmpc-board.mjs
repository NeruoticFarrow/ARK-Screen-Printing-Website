// The RMPC store's board in monday, "RMPC Orders": one row per paid order, so
// ARK can track each order from paid to shipped (or picked up), and so the
// twice-a-day S&S cart check can read each new order's blanks from its Final
// Order Details. Each store gets its own board (Alex, 2026-12-01); this is
// the first.
//
// Two things write here:
//   - The Stripe webhook (netlify/functions/stripe-webhook.mjs) adds a row the
//     moment an order is paid: addOrderToBoard().
//   - Every hour, the board sync (netlify/functions/rmpc-board-sync.mjs)
//     catches up: an order whose row couldn't be made then is added, and an
//     order refunded in full is set to Cancelled: syncBoard().
//
// After a row is made, the order's Stripe payment is noted with its item id
// (metadata.monday_item), so the sync never makes a second row for it, even
// if the row is deleted in monday later. Nothing else in monday is ARK's to
// change: Alex moves the Status along, and the board's own automations move a
// row to the Shipped group (Status Packed, Shipped or Picked Up) or to the
// Cancelled group (Status Cancelled).

import { COLOUR, GARMENTS, deliveryKey, orderRef } from "../../site-src/stores/rmpc/catalog.mjs";
import { describeItem, paidSessions, shippingDetails, toOrder } from "../functions/rmpc-orders.mjs";
import { MondayError, changeItem, createItem, findItems, listItems } from "./monday.mjs";
import { stripeRequest } from "./stripe.mjs";

/** The board's ids. If the board is ever rebuilt, these change with it. */
export const RMPC_BOARD = {
  id: "18442149274",
  /** Open Orders, where every new row starts. */
  openGroup: "topics",
  columns: {
    status: "color_mm9mxfw4",
    delivery: "color_mm9mqa41",
    finalOrderDetails: "text_mm9mra1z",
    items: "long_text_mm9mb9q8",
    pieces: "numeric_mm9mfwmk",
    total: "numeric_mm9mxnj4",
    paidOn: "date_mm9mmstg",
    order: "text_mm9m9g9y",
    email: "email_mm9mehfp",
    phone: "phone_mm9msavc",
    shipTo: "long_text_mm9mdz6y",
    tracking: "link_mm9mbn1k",
    stripe: "link_mm9me1nz",
  },
  /** Status labels by index, so renaming or recolouring a label in monday
   *  changes nothing here. ARK writes only Paid, Garments Ordered (orders from
   *  before CART_FROM) and Cancelled (refunds); the rest are Alex's. */
  status: { paid: 0, garmentsOrdered: 7, printing: 4, packed: 9, shipped: 1, pickedUp: 6, cancelled: 2 },
  /** Delivery labels by index, keyed like a session's metadata.delivery. */
  delivery: { ship: 16, store: 152, pickup: 101 },
};

/** Orders paid before this go on the board as Garments Ordered, so they stay
 *  out of the S&S cart: their blanks were bought before the board existed.
 *  null puts every order on as Paid. */
export const CART_FROM = "2026-12-01T00:00:00-07:00";

/** A monday long text column holds 2,000 characters. */
const LONG_TEXT_MAX = 2000;
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];

function rank(list, value) {
  const i = list.indexOf(value);
  return i < 0 ? list.length : i;
}

const dollars = (cents) => `$${(cents / 100).toFixed(2)}`;

/** The blanks an order needs, in the S&S cart's order format: one part per
 *  garment, sizes in order, e.g. "Gildan 5000B Black: M2; Independent SS3000
 *  Black: 2XL1". Two designs on the same garment are one part, because the
 *  cart buys blank garments. */
export function finalOrderDetails(items) {
  const byGarment = new Map();
  for (const item of items) {
    const sizes = byGarment.get(item.variant) ?? new Map();
    sizes.set(item.size, (sizes.get(item.size) ?? 0) + item.quantity);
    byGarment.set(item.variant, sizes);
  }
  const garments = Object.keys(GARMENTS);
  return [...byGarment.entries()]
    .sort(([a], [b]) => rank(garments, a) - rank(garments, b))
    .map(([variant, sizes]) => {
      const list = [...sizes.entries()].sort(([a], [b]) => rank(SIZE_ORDER, a) - rank(SIZE_ORDER, b)).map(([size, qty]) => `${size}${qty}`);
      return `${GARMENTS[variant]?.label ?? variant} ${COLOUR}: ${list.join(" ")}`;
    })
    .join("; ");
}

function clip(text) {
  return text.length <= LONG_TEXT_MAX ? text : `${text.slice(0, LONG_TEXT_MAX - 20).trimEnd()}\n… (more in Stripe)`;
}

/** What to print, one line per bag line: "2 × RMPC Team Tee (Team wordmark), Gildan 5000B Youth Black, M". */
export function itemsText(order) {
  const lines = order.items.map((item) => {
    const d = describeItem(item);
    return `${item.quantity} × ${d.product}${d.front ? ` (${d.front})` : ""}, ${[d.garment, d.fit, COLOUR].filter(Boolean).join(" ")}, ${item.size}`;
  });
  if (order.refunded > 0 && order.refunded < order.total) lines.push(`Partly refunded: ${dollars(order.refunded)}`);
  return clip(lines.join("\n"));
}

/** The shipping label's name and address, one part a line; empty for pickups. */
export function shipToText(session) {
  if (deliveryKey(session.metadata?.delivery) !== "ship") return "";
  const details = shippingDetails(session);
  const a = details?.address ?? {};
  const cityLine = [a.city, [a.state, a.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return clip([details?.name, a.line1, a.line2, cityLine, a.country && a.country !== "US" ? a.country : ""].filter(Boolean).join("\n"));
}

/** monday's phone column wants a whole number and its country. Stripe's are
 *  usually +1 numbers; any other is left off the row (Stripe still has it). */
export function phoneValue(phone) {
  const raw = String(phone ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  let national = null;
  if (digits.length === 11 && digits.startsWith("1")) national = digits.slice(1);
  else if (digits.length === 10 && !raw.startsWith("+")) national = digits;
  return national ? { phone: `+1${national}`, countryShortName: "US" } : null;
}

function paymentId(session) {
  return typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
}

/** The order's payment in the Stripe dashboard. */
export function stripeLink(session) {
  const id = paymentId(session);
  return id ? { url: `https://dashboard.stripe.com/${session.livemode === false ? "test/" : ""}payments/${id}`, text: "Payment" } : null;
}

/** Garments Ordered for an order paid before `cartFrom`, otherwise Paid. */
export function startingStatus(session, cartFrom = CART_FROM) {
  const from = cartFrom ? Date.parse(cartFrom) : NaN;
  return Number.isFinite(from) && session.created * 1000 < from ? RMPC_BOARD.status.garmentsOrdered : RMPC_BOARD.status.paid;
}

/** A paid order's new row: its name and column values. `lean` leaves out the
 *  buyer's email and phone and the Stripe link, the values monday may refuse. */
export function boardRow(session, { cartFrom = CART_FROM, lean = false } = {}) {
  const order = toOrder(session);
  const c = RMPC_BOARD.columns;
  const pieces = order.items.reduce((n, item) => n + item.quantity, 0);
  const values = {
    [c.status]: { index: startingStatus(session, cartFrom) },
    [c.delivery]: { index: RMPC_BOARD.delivery[deliveryKey(session.metadata?.delivery)] },
    [c.finalOrderDetails]: finalOrderDetails(order.items),
    [c.items]: { text: itemsText(order) },
    [c.pieces]: String(pieces),
    [c.total]: (order.total / 100).toFixed(2),
    [c.paidOn]: { date: order.date.slice(0, 10) },
    [c.order]: order.ref,
  };
  const shipTo = shipToText(session);
  if (shipTo) values[c.shipTo] = { text: shipTo };
  if (!lean) {
    if (order.email) values[c.email] = { email: order.email, text: order.email };
    const phone = phoneValue(order.phone);
    if (phone) values[c.phone] = phone;
    const link = stripeLink(session);
    if (link) values[c.stripe] = link;
  }
  const buyer = String(order.name ?? "").trim().slice(0, 120);
  return { name: buyer ? `${buyer} · ${order.ref}` : `Order ${order.ref}`, values };
}

/** Makes the row. If monday refuses a value (a phone number it doesn't take,
 *  say) or the Open Orders group is gone, it's made again with the lean row
 *  in the board's first group, so the order still gets on the board. */
async function createRow(token, session, { cartFrom, fetchImpl }) {
  const row = boardRow(session, { cartFrom });
  try {
    return await createItem(token, { boardId: RMPC_BOARD.id, groupId: RMPC_BOARD.openGroup, name: row.name, columnValues: row.values }, { fetchImpl });
  } catch (err) {
    if (!(err instanceof MondayError) || !["bad_value", "not_found"].includes(err.kind)) throw err;
    const lean = boardRow(session, { cartFrom, lean: true });
    return await createItem(token, { boardId: RMPC_BOARD.id, groupId: null, name: lean.name, columnValues: lean.values }, { fetchImpl });
  }
}

async function setCancelled(token, itemId, fetchImpl) {
  try {
    await changeItem(token, { boardId: RMPC_BOARD.id, itemId, columnValues: { [RMPC_BOARD.columns.status]: { index: RMPC_BOARD.status.cancelled } } }, { fetchImpl });
    return true;
  } catch (err) {
    // A row deleted in monday has nothing left to cancel.
    if (err instanceof MondayError && err.kind === "not_found") return false;
    throw err;
  }
}

/** Notes the board on the order's Stripe payment. Returns false when Stripe
 *  refuses (a restricted key without write access to payments, say). */
async function notePayment(secretKey, session, fields, fetchImpl) {
  const id = paymentId(session);
  if (!secretKey || !id) return false;
  try {
    await stripeRequest(secretKey, "POST", `/v1/payment_intents/${encodeURIComponent(id)}`, { metadata: fields }, { fetchImpl });
    return true;
  } catch (err) {
    console.warn(`[rmpc-board] Stripe refused the note on ${id}: ${err?.message ?? err}`);
    return false;
  }
}

/**
 * The webhook's part: puts one paid order on the board unless a row with its
 * order number is there already, then notes the row on the Stripe payment.
 * Never throws; says what happened: { result: "added" | "already on the
 * board" | "failed", item?, noted?, error? }.
 */
export async function addOrderToBoard({ token, secretKey, session, fetchImpl = fetch, cartFrom = CART_FROM }) {
  try {
    const found = await findItems(token, { boardId: RMPC_BOARD.id, columnId: RMPC_BOARD.columns.order, value: orderRef(session.id) }, { fetchImpl });
    const item = found[0]?.id ?? (await createRow(token, session, { cartFrom, fetchImpl }));
    const noted = await notePayment(secretKey, session, { monday_item: item }, fetchImpl);
    return { result: found.length ? "already on the board" : "added", item, noted };
  } catch (err) {
    return { result: "failed", error: err?.message ?? String(err) };
  }
}

/** monday failures that stop a sync run: nothing else would work until later. */
const STOPS_RUN = new Set(["auth", "rate_limited", "daily_limit"]);
/** A payment this recent is the webhook's to put on the board. */
const FRESH_SECONDS = 600;

/** When the order was paid: its charge's time, or the session's when there's no charge to read. */
function paidAt(session) {
  const charge = typeof session.payment_intent === "object" ? session.payment_intent?.latest_charge : null;
  return charge && typeof charge === "object" && Number.isFinite(charge.created) ? charge.created : session.created;
}

/**
 * The hourly catch-up. Reads every paid order from Stripe; monday is asked
 * only when an order has no board note yet, or was refunded in full since its
 * row was made. Then:
 *   - an order without a row gets one (refunded ones are only noted);
 *   - an order whose row is there already (the webhook made it, but its note
 *     didn't stick) is noted;
 *   - an order refunded in full is set to Cancelled, once.
 * An order paid in the last ten minutes is left to the webhook, so the two
 * can't both make its row. Stops starting new orders after `budgetMs`; the
 * rest wait for the next run.
 */
export async function syncBoard({ token, secretKey, fetchImpl = fetch, now = () => Date.now(), budgetMs = 20_000, cartFrom = CART_FROM }) {
  const started = now();
  const sessions = await paidSessions(secretKey, fetchImpl);
  const report = { orders: sessions.length, added: [], found: [], cancelled: [], skipped: [], failed: [], waiting: 0, recent: 0 };
  const unnoted = [];
  const toCancel = [];
  for (const session of sessions) {
    // An order with no payment (a free one) can't carry the note, so only the
    // webhook adds it; otherwise every run would read the board again.
    if (!paymentId(session)) continue;
    const note = (typeof session.payment_intent === "object" ? session.payment_intent.metadata : null) ?? {};
    const order = toOrder(session);
    if (!note.monday_item) {
      if (started / 1000 - paidAt(session) < FRESH_SECONDS) report.recent += 1;
      else unnoted.push({ session, order });
    } else if (order.status === "Refunded" && !note.monday_cancelled) toCancel.push({ session, order, item: note.monday_item });
  }
  if (!unnoted.length && !toCancel.length) return report;

  const note = (session, fields) => notePayment(secretKey, session, fields, fetchImpl);
  const work = [
    ...toCancel.map((entry) => async () => {
      if (entry.item !== "none" && (await setCancelled(token, entry.item, fetchImpl))) report.cancelled.push(entry.order.ref);
      await note(entry.session, { monday_cancelled: "1" });
    }),
  ];
  if (unnoted.length) {
    // One read of the board (500 rows a request) instead of one search per order.
    const rows = await listItems(token, { boardId: RMPC_BOARD.id, columnIds: [RMPC_BOARD.columns.order] }, { fetchImpl });
    const onBoard = new Map();
    for (const row of rows) {
      const ref = (row.text[RMPC_BOARD.columns.order] ?? "").trim().toUpperCase();
      if (ref && !onBoard.has(ref)) onBoard.set(ref, row.id);
    }
    for (const { session, order } of unnoted) {
      work.push(async () => {
        const existing = onBoard.get(order.ref);
        const refunded = order.status === "Refunded";
        if (existing && refunded) {
          if (await setCancelled(token, existing, fetchImpl)) report.cancelled.push(order.ref);
          await note(session, { monday_item: existing, monday_cancelled: "1" });
        } else if (existing) {
          await note(session, { monday_item: existing });
          report.found.push(order.ref);
        } else if (refunded) {
          // Refunded before it ever had a row: nothing to put on the board.
          await note(session, { monday_item: "none", monday_cancelled: "1" });
          report.skipped.push(order.ref);
        } else {
          const item = await createRow(token, session, { cartFrom, fetchImpl });
          onBoard.set(order.ref, item);
          await note(session, { monday_item: item });
          report.added.push(order.ref);
        }
      });
    }
  }
  const refs = [...toCancel, ...unnoted].map((entry) => entry.order.ref);
  for (let i = 0; i < work.length; i += 1) {
    if (now() - started > budgetMs) {
      report.waiting = work.length - i;
      break;
    }
    try {
      await work[i]();
    } catch (err) {
      report.failed.push({ order: refs[i], error: err?.message ?? String(err) });
      if (err instanceof MondayError && STOPS_RUN.has(err.kind)) {
        report.waiting = work.length - i - 1;
        break;
      }
    }
  }
  return report;
}
