// Every hour at :17 (UTC; a Netlify scheduled function, so it runs on the
// published deploy only): the RMPC Orders board in monday catches up with
// Stripe (netlify/lib/rmpc-board.mjs, syncBoard).
//
//   - A paid order without a row gets one. That's an order the webhook couldn't
//     put on the board, or one paid before the board existed. An order paid in
//     the last ten minutes is left to the webhook.
//   - An order refunded in full is set to Cancelled, once, and the board's
//     automation moves it to the Cancelled group.
//
// When every order already has its row and nothing new was refunded, monday
// isn't asked at all, so the hourly run costs nothing from monday's daily API
// limit. Netlify stops a scheduled function after 30 seconds, so a run starts
// no new order after 20; the rest wait for the next run.
//
// Environment: MONDAY_API_TOKEN and STRIPE_SECRET_KEY. Without both, the run
// does nothing.

import { syncBoard } from "../lib/rmpc-board.mjs";

export const config = { schedule: "17 * * * *" };

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export function createBoardSyncHandler({ env = process.env, fetchImpl = fetch, now = () => Date.now() } = {}) {
  return async function handler() {
    const missing = [!env.MONDAY_API_TOKEN && "MONDAY_API_TOKEN", !env.STRIPE_SECRET_KEY && "STRIPE_SECRET_KEY"].filter(Boolean);
    if (missing.length) {
      console.log(`[rmpc-board-sync] Skipped: ${missing.join(" and ")} ${missing.length > 1 ? "aren't" : "isn't"} set.`);
      return json(200, { skipped: missing });
    }
    let report;
    try {
      report = await syncBoard({ token: env.MONDAY_API_TOKEN, secretKey: env.STRIPE_SECRET_KEY, fetchImpl, now });
    } catch (err) {
      console.error(`[rmpc-board-sync] Failed: ${err?.message ?? err}`);
      return json(500, { error: err?.message ?? String(err) });
    }
    const parts = [
      `${report.orders} paid orders`,
      report.added.length && `added ${report.added.join(", ")}`,
      report.found.length && `already on the board ${report.found.join(", ")}`,
      report.cancelled.length && `cancelled ${report.cancelled.join(", ")}`,
      report.skipped.length && `refunded before a row ${report.skipped.join(", ")}`,
      report.waiting && `${report.waiting} left for the next run`,
      report.recent && `${report.recent} paid in the last 10 minutes, left to the webhook`,
    ].filter(Boolean);
    console.log(`[rmpc-board-sync] ${parts.join("; ")}.`);
    for (const f of report.failed) console.error(`[rmpc-board-sync] Order ${f.order}: ${f.error}`);
    return json(report.failed.length ? 500 : 200, report);
  };
}

export default createBoardSyncHandler();
