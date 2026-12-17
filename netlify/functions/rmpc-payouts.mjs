// Every hour at :37 (UTC; a Netlify scheduled function, so it runs on the
// published deploy only): RMPC is paid its share of each new paid order, as a
// Stripe Connect transfer to its connected account (netlify/lib/rmpc-payouts.mjs,
// payRmpc). Each transfer comes out of that order's own payment, so it never
// waits on ARK's Stripe balance, and an order is paid once: the transfer names
// its Checkout session, and a later run skips any session that already has one.
//
// Off unless RMPC_PAYOUTS is "on" (send) or "dry-run" (log what it would send,
// send nothing). Also set RMPC_PAYOUT_ACCOUNT, RMPC_PAYOUTS_FROM and
// RMPC_PAYOUT_COSTS, and optionally RMPC_PAYOUT_MAX; payoutSettings explains
// each. STRIPE_SECRET_KEY is the checkout's. If it's a restricted key, it also
// needs Transfers: Write, besides the Checkout Sessions, PaymentIntents and
// Charges read access the order export already uses.
//
// Each transfer is itemized: its description names the order and RMPC's share,
// its metadata lists each garment with its price, ARK's price, any 2XL
// upcharge and the share, and the same label goes on the payment it makes in
// RMPC's account, so RMPC's own Stripe dashboard shows it (payoutDetails).
//
// Each run logs one line: what it sent (or would send), what was already paid
// and what it left for a person, with the reason. A run that couldn't send a
// transfer answers 500 and tries again an hour later.

import { payRmpc, payoutSettings } from "../lib/rmpc-payouts.mjs";
import { usd } from "../../site-src/stores/rmpc/catalog.mjs";

export const config = { schedule: "37 * * * *" };

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export function createPayoutsHandler({ env = process.env, fetchImpl = fetch, now = () => Date.now() } = {}) {
  return async function handler() {
    const settings = payoutSettings(env);
    if (settings.off) {
      console.log("[rmpc-payouts] Off: RMPC_PAYOUTS isn't \"on\" or \"dry-run\".");
      return json(200, { off: true });
    }
    if (!settings.ok) {
      for (const problem of settings.problems) console.error(`[rmpc-payouts] Not run: ${problem}`);
      return json(500, { problems: settings.problems });
    }
    let report;
    try {
      report = await payRmpc(settings, { fetchImpl, now });
    } catch (err) {
      console.error(`[rmpc-payouts] Failed: ${err?.message ?? err}`);
      return json(500, { error: err?.message ?? String(err) });
    }
    const money = (list) => list.map((x) => `${x.order} ${usd(x.cents)}`).join(", ");
    const parts = [
      `${report.mode === "dry-run" ? "Dry run" : "On"}: ${report.orders} paid orders since RMPC_PAYOUTS_FROM`,
      report.sent.length && `sent ${money(report.sent)}`,
      report.wouldSend.length && `would send ${money(report.wouldSend)}`,
      report.already.length && `already paid ${report.already.join(", ")}`,
      report.waiting && `${report.waiting} left for the next run`,
    ].filter(Boolean);
    console.log(`[rmpc-payouts] ${parts.join("; ")}.`);
    for (const s of report.skipped) console.log(`[rmpc-payouts] Order ${s.order} not paid automatically: ${s.reason}.`);
    for (const f of report.failed) console.error(`[rmpc-payouts] Order ${f.order} (${usd(f.cents)}): ${f.error}`);
    for (const u of report.unlabelled) console.warn(`[rmpc-payouts] Order ${u.order} is paid, but its payment in RMPC's account (${u.payment}) couldn't be labelled: ${u.error}`);
    return json(report.failed.length ? 500 : 200, report);
  };
}

export default createPayoutsHandler();
