// POST /api/emailchaser-reply?key=… — EmailChaser's "EmailReply" webhook for
// the nonprofit cold email campaign. Each reply that comes in starts Claude's
// reply-handling scheduled task right away, instead of waiting for the hourly
// check (which stays on as a backup).
//
// EmailChaser can't add headers to a webhook, so this endpoint is the relay:
// it checks the ?key= shared secret, then calls the scheduled task's API
// trigger ("fire" URL) with the bearer token that only this server knows.
// Only ids are passed on (reply, lead, campaign). Claude reads the reply itself
// from EmailChaser, so nothing the prospect wrote travels through here.
//
// GET /api/emailchaser-reply says whether this deploy has the settings below.
// It shows yes/no only, never a key or token.
//
// Environment (Netlify → Site configuration → Environment variables):
//   EMAILCHASER_WEBHOOK_KEY   required. A long random string; the webhook URL
//                             registered in EmailChaser ends in ?key=<this>.
//   CLAUDE_ROUTINE_FIRE_URL   required. The task's Fire URL from
//                             claude.ai/code/routines (…/routines/trig_…/fire).
//   CLAUDE_ROUTINE_TOKEN      required. The API trigger's token from the same
//                             panel (shown once when generated).
//   EMAILCHASER_CAMPAIGN_IDS  optional. Comma-separated campaign ids to act on
//                             (default 8589952223). A reply that names another
//                             campaign gets a 200 and nothing else.

import crypto from "node:crypto";

export const config = { path: "/api/emailchaser-reply" };

const DEFAULT_CAMPAIGNS = "8589952223";
const BETA = "experimental-cc-routine-2026-04-01";
const VERSION = "2023-06-01";
const FIRE_URL = /^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/trig_[A-Za-z0-9]+\/fire$/;

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

export function keyMatches(given, expected) {
  if (!given || !expected) return false;
  const a = crypto.createHash("sha256").update(String(given)).digest();
  const b = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

// EmailChaser's payload shape isn't pinned down in its docs, so look for the
// ids by name anywhere in the first few levels of the body.
export function findIds(body) {
  const out = {};
  const want = { replyId: ["replyId", "reply_id", "emailId", "email_id", "inboundEmailId"], leadId: ["leadId", "lead_id"], campaignId: ["campaignId", "campaign_id"] };
  const visit = (node, depth) => {
    if (!node || typeof node !== "object" || depth > 4) return;
    for (const [field, names] of Object.entries(want)) {
      if (out[field] !== undefined) continue;
      for (const n of names) {
        const v = node[n];
        if ((typeof v === "number" || typeof v === "string") && /^\d{1,20}$/.test(String(v))) { out[field] = String(v); break; }
      }
    }
    for (const v of Object.values(node)) if (v && typeof v === "object") visit(v, depth + 1);
  };
  visit(body, 0);
  if (out.replyId === undefined && body && /^\d{1,20}$/.test(String(body.id ?? ""))) out.replyId = String(body.id);
  return out;
}

export function settingsStatus(env) {
  return {
    webhookKey: Boolean(env.EMAILCHASER_WEBHOOK_KEY),
    fireUrl: FIRE_URL.test(env.CLAUDE_ROUTINE_FIRE_URL || ""),
    token: Boolean(env.CLAUDE_ROUTINE_TOKEN),
  };
}

export function createEmailchaserReplyHandler({ env = process.env, fetchImpl = fetch } = {}) {
  return async function handler(req) {
    if (req.method === "GET") return json(200, settingsStatus(env));
    if (req.method !== "POST") return json(405, { error: "Use POST." });
    const status = settingsStatus(env);
    if (!status.webhookKey || !status.fireUrl || !status.token) {
      console.error("[emailchaser-reply] not configured", status);
      return json(503, { error: "Not configured." });
    }
    const key = new URL(req.url).searchParams.get("key");
    if (!keyMatches(key, env.EMAILCHASER_WEBHOOK_KEY)) return json(401, { error: "Bad key." });

    let body = {};
    try { body = JSON.parse(await req.text()); } catch { body = {}; }
    const ids = findIds(body);
    const campaigns = (env.EMAILCHASER_CAMPAIGN_IDS || DEFAULT_CAMPAIGNS).split(",").map((s) => s.trim()).filter(Boolean);
    if (ids.campaignId && !campaigns.includes(ids.campaignId)) return json(200, { fired: false, reason: "other campaign" });

    const text = `EmailChaser reply webhook: replyId=${ids.replyId ?? "unknown"} leadId=${ids.leadId ?? "unknown"} campaignId=${ids.campaignId ?? "unknown"}. Handle new replies now.`;
    let res;
    try {
      res = await fetchImpl(env.CLAUDE_ROUTINE_FIRE_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.CLAUDE_ROUTINE_TOKEN}`, "anthropic-beta": BETA, "anthropic-version": VERSION, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
    } catch (err) {
      console.error("[emailchaser-reply] fire failed", err?.message);
      return json(502, { fired: false, error: "Fire request failed." });
    }
    if (!res.ok) {
      console.error("[emailchaser-reply] fire refused", res.status);
      // 429 = the task's hourly fire limit; the hourly check still picks the reply up.
      return json(res.status === 429 ? 200 : 502, { fired: false, status: res.status });
    }
    return json(200, { fired: true, ...ids });
  };
}

export default createEmailchaserReplyHandler();
