// Every hour at :07 (UTC; a Netlify scheduled function, so it runs on the
// published deploy only): each store order whose package the carrier has now
// scanned gets its buyer one email with the tracking link
// (netlify/lib/shipped-emails.mjs, emailShippedOrders).
//
// Off until SHIPSTATION_API_KEY is set: a key for ShipStation's API v2
// (ShipStation → Settings → Account → API Settings). STRIPE_SECRET_KEY is the
// checkout's; a restricted key also needs PaymentIntents: Write, to note what
// was emailed. RESEND_API_KEY is the order emails'.
//
// The answer's status says how a run went, which Netlify shows for each one:
//   204  off, no ShipStation key
//   200  checked, and nothing went wrong
//   500  a setting is missing, or something failed and is tried again next hour
// The log says which orders were emailed, which wait for the first scan and
// what failed, by order number.

import { emailShippedOrders } from "../lib/shipped-emails.mjs";

export const config = { schedule: "7 * * * *" };

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export function createShippedEmailsHandler({ env = process.env, fetchImpl = fetch, now = () => Date.now(), sleep } = {}) {
  return async function handler() {
    if (!env.SHIPSTATION_API_KEY) {
      console.log("[shipped-emails] Off: SHIPSTATION_API_KEY isn't set.");
      return new Response(null, { status: 204 });
    }
    const missing = ["STRIPE_SECRET_KEY", "RESEND_API_KEY"].filter((name) => !env[name]);
    if (missing.length) {
      console.error(`[shipped-emails] Not run: set ${missing.join(" and ")}.`);
      return json(500, { missing });
    }
    let report;
    try {
      report = await emailShippedOrders(
        { shipstationKey: env.SHIPSTATION_API_KEY, secretKey: env.STRIPE_SECRET_KEY, resendKey: env.RESEND_API_KEY },
        { fetchImpl, now, sleep },
      );
    } catch (err) {
      console.error(`[shipped-emails] Failed: ${err?.message ?? err}`);
      return json(500, { error: err?.message ?? String(err) });
    }
    const parts = [
      `${report.labels} store labels`,
      report.sent.length && `emailed ${report.sent.map((s) => `${s.order} (${s.tracking})`).join(", ")}`,
      report.already.length && `emailed before ${report.already.join(", ")}`,
      report.waiting.length && `waiting for the first scan ${report.waiting.join(", ")}`,
      report.late.length && `delivered over two days ago, not emailed ${report.late.join(", ")}`,
      report.later && `${report.later} left for the next run`,
    ].filter(Boolean);
    console.log(`[shipped-emails] ${parts.join("; ")}.`);
    for (const f of report.failed) console.error(`[shipped-emails] Order ${f.order}: ${f.error}`);
    return json(report.failed.length ? 500 : 200, report);
  };
}

export default createShippedEmailsHandler();
