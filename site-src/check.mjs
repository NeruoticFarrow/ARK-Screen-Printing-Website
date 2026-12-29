// Checks the built pages: one H1; every internal link, image, script and
// stylesheet resolves to a file (exact case — Netlify serves case-sensitively);
// no duplicate ids; structured data parses; analytics on every page; the
// paid pages stay noindex; thank-you keeps both conversion tags; each page
// kept its migrated title, description, canonical and H1; every page
// describes the one business (one name, one address) and has its robots,
// social and share-image tags; the sitemap lists exactly the indexable
// pages; llms.txt and .well-known/ai.txt state the shop's facts; and no
// page (or llms.txt) gives another mockup time than facts.mjs or promises
// free digitizing.
//
// usage: npm run check   (exit code 1 on any failure)

import fs from "node:fs";
import path from "node:path";
import { parseHTML } from "linkedom";
import { PPC_PAGES } from "./content/services.mjs";
import { FACTS, PPC_LINE, SHOP, SITE as SITE_INFO } from "./lib/facts.mjs";
import { BUSINESS_ID, postalAddress } from "./lib/schema.mjs";
import { ROBOTS as RMPC_ROBOTS, STORE as RMPC_STORE } from "./stores/rmpc/catalog.mjs";
import { ROBOTS as SUESGIFT_ROBOTS, STORE as SUESGIFT_STORE } from "./stores/suesgift/catalog.mjs";
import { ROBOTS as MEDWHEEL_ROBOTS, STORE as MEDWHEEL_STORE } from "./stores/medwheel/catalog.mjs";
import { ROBOTS as CFTT_ROBOTS, STORE as CFTT_STORE } from "./stores/cftt/catalog.mjs";
import { ROBOTS as EXPEDS_ROBOTS, STORE as EXPEDS_STORE } from "./stores/expeds/catalog.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const SITE = path.join(ROOT, "ark-site-review");
const CONTENT = path.join(ROOT, "site-src/content/pages");
const problems = [];
const fail = (file, msg) => problems.push(`${file}: ${msg}`);

// Owner decisions the copy must keep (lib/facts.mjs): the free mockup is ready
// within FACTS.mockupMinutes of confirming the details (30 since 2026-11-30;
// it was 10), and digitizing is no longer promised free (2026-11-30). Pages
// whose migrated copy types the time itself are caught here too.
const MOCKUP_TIMES = [/mock-?ups?\b[^.]{0,80}?\b(\d+)[\s-]*(?:minutes?|mins?)\b/gi, /\b(\d+)[\s-]*(?:minutes?|mins?)\b[^.]{0,60}?\bmock-?ups?\b/gi];
const FREE_DIGITIZING = /free digiti[sz]\w*|no digiti[sz]\w* fees?|digiti[sz]\w*[^.]{0,40}\b(?:free|no charge|no (?:additional |extra )?cost|included)\b/i;
function copyProblems(text) {
  const out = new Set();
  for (const re of MOCKUP_TIMES) for (const m of text.matchAll(re)) if (Number(m[1]) !== FACTS.mockupMinutes) out.add(`says the mockup takes ${m[1]} minutes, not ${FACTS.mockupWithin} (FACTS.mockupMinutes)`);
  const free = text.match(FREE_DIGITIZING);
  if (free) out.add(`promises free digitizing ("${free[0]}"), which the owner dropped on 2026-11-30`);
  return [...out];
}

const existsExact = (rel) => {
  let dir = SITE;
  for (const part of rel.split("/").filter(Boolean)) {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory() || !fs.readdirSync(dir).includes(part)) return false;
    dir = path.join(dir, part);
  }
  return fs.existsSync(dir);
};
// Paths Netlify proxies to the app, read from _redirects (status 200 rules) —
// never assumed, so a link to a path with no rule fails the check.
const REWRITES = fs.readFileSync(path.join(SITE, "_redirects"), "utf8").split("\n")
  .map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
  .map((l) => l.split(/\s+/)).filter((p) => /^200!?$/.test(p[2] ?? ""))
  .map(([from]) => new RegExp(`^${from.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\/\*$/, "/.*")}$`));

function resolves(href) {
  const clean = decodeURIComponent(href.split("#")[0].split("?")[0]);
  if (!clean || clean === "/") return existsExact("index.html");
  if (REWRITES.some((r) => r.test(clean))) return true; // proxied to the app (_redirects / Netlify)
  const rel = clean.replace(/^\//, "");
  return existsExact(rel) || existsExact(`${rel}.html`);
}

let checked = 0;
const ORIGIN = SITE_INFO.origin;
/** Pages search engines may index (robots without noindex), by canonical URL. */
const indexable = new Map();
// Migrated pages carry their content file; pages written for the redesign
// (print-on-demand, fundraising) get every check except "unchanged from before".
const sources = Object.fromEntries(fs.readdirSync(CONTENT).map((f) => { const s = JSON.parse(fs.readFileSync(path.join(CONTENT, f), "utf8")); return [s.file, s]; }));
const generated = fs.readdirSync(SITE).filter((f) => f.endsWith(".html") && /name="generator" content="ark-site-src"/.test(fs.readFileSync(path.join(SITE, f), "utf8")));
for (const file of Object.keys(sources)) if (file !== "service-areas-old-backup.html" && !generated.includes(file)) fail(file, "not generated");
for (const genFile of generated) {
  const src = sources[genFile] ?? { file: genFile, slug: genFile.replace(/\.html$/, ""), new: true, jsonLd: [] };
  const html = fs.readFileSync(path.join(SITE, src.file), "utf8");
  const { document: d } = parseHTML(html);
  const file = src.file;
  checked++;

  if (src.new && !d.querySelector('meta[name="description"]')) fail(file, "no description");
  if (src.new && !d.querySelector('link[rel="canonical"]')) fail(file, "no canonical");
  const h1s = d.querySelectorAll("h1");
  if (h1s.length !== 1) fail(file, `${h1s.length} h1 elements`);
  if (src.title && d.title !== src.title) fail(file, `title changed: "${d.title}"`);
  const desc = d.querySelector('meta[name="description"]')?.getAttribute("content");
  if (src.description && desc !== src.description) fail(file, "description changed");
  const canonical = d.querySelector('link[rel="canonical"]')?.getAttribute("href");
  if (src.canonical && canonical !== src.canonical) fail(file, `canonical changed: ${canonical}`);
  const keepH1 = !["index", "get-a-quote", "thank-you"].includes(src.slug);
  if (keepH1 && src.hero?.h1 && h1s[0] && h1s[0].textContent.trim().replace(/\s+/g, " ") !== src.hero.h1) fail(file, `h1 changed: "${h1s[0].textContent.trim()}" (was "${src.hero.h1}")`);
  if (!html.includes("googletagmanager.com/gtag/js?id=G-3HRP9PCVCH") || !html.includes("gtag('config', 'AW-1374047993')")) fail(file, "analytics tags missing");
  if (html.includes("api.netlify.com")) fail(file, "stray api.netlify.com script");
  if (PPC_PAGES[src.slug] && !/noindex/.test(d.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "")) fail(file, "paid page is indexable");
  // Paid pages carry the PPC line and only it; every other page, the shop's.
  const digits = (href) => href.replace(/\D/g, "").slice(-10);
  const [mainLine, ppcLine] = [digits(SHOP.phoneHref), digits(PPC_LINE.phoneHref)];
  const linesShown = [...d.querySelectorAll('a[href^="tel:"], a[href^="sms:"]')].map((a) => digits(a.getAttribute("href")));
  if (PPC_PAGES[src.slug]) {
    if (html.includes(SHOP.phoneDisplay) || linesShown.includes(mainLine)) fail(file, "paid page shows the main number");
    if (!d.querySelector(".header-contact")?.textContent.includes(PPC_LINE.phoneDisplay)) fail(file, "paid page header lacks the PPC number");
  } else if (html.includes(PPC_LINE.phoneDisplay) || linesShown.includes(ppcLine)) {
    fail(file, "the PPC number is on a page that isn't paid search");
  }
  // One look for the header's number everywhere (owner, 2026-10-18).
  if (d.querySelector(".site-header") && src.slug !== "thank-you" && !d.querySelector(".site-header .header-contact")) fail(file, "header phone isn't the pill");
  if (src.robots && d.querySelector('meta[name="robots"]')?.getAttribute("content") !== src.robots && !PPC_PAGES[src.slug]) fail(file, "robots changed");
  if (src.slug === "thank-you" && (html.match(/gtag\('event', 'conversion'/g) ?? []).length !== 2) fail(file, "conversion tags missing");

  const ids = [...d.querySelectorAll("[id]")].map((e) => e.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) fail(file, `duplicate ids: ${[...new Set(dup)].join(", ")}`);
  const ldNodes = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") { if (v["@type"]) ldNodes.push(v); Object.values(v).forEach(walk); }
  };
  for (const s of d.querySelectorAll('script[type="application/ld+json"]')) {
    try { walk(JSON.parse(s.textContent)); } catch { fail(file, "JSON-LD does not parse"); }
  }
  // One business, described the same on every page (lib/schema.mjs): once in
  // full, every other mention a pointer to it, every address its address.
  const businessNodes = ldNodes.filter((n) => n["@id"] === BUSINESS_ID && n.address);
  if (businessNodes.length !== 1) fail(file, `${businessNodes.length} full descriptions of the business in the structured data (want 1)`);
  const shopAddress = JSON.stringify(postalAddress());
  for (const n of ldNodes) {
    const types = [].concat(n["@type"]);
    if (types.some((t) => ["LocalBusiness", "Organization", "ProfessionalService"].includes(t)) && n["@id"] !== BUSINESS_ID) fail(file, `structured data names another business: ${n.name ?? types.join("/")}`);
    if (types.includes("PostalAddress") && JSON.stringify(n) !== shopAddress) fail(file, `structured data gives an address that isn't the shop's: ${JSON.stringify(n)}`);
  }
  // Head tags search engines, AI tools and social cards read.
  const meta = (sel) => d.querySelector(sel)?.getAttribute("content");
  const robots = meta('meta[name="robots"]');
  if (!robots) fail(file, "no robots meta");
  for (const tag of ['meta[property="og:title"]', 'meta[name="twitter:title"]', 'meta[property="og:image"]', 'meta[name="twitter:image"]']) if (!meta(tag)) fail(file, `no ${tag}`);
  if (desc && (meta('meta[property="og:description"]') !== desc || meta('meta[name="twitter:description"]') !== desc)) fail(file, "og/twitter description differs from the description");
  const shareImage = meta('meta[property="og:image"]');
  if (shareImage?.startsWith(ORIGIN) && !resolves(shareImage.slice(ORIGIN.length))) fail(file, `og:image doesn't resolve: ${shareImage}`);
  if (robots && !/noindex/.test(robots) && canonical) indexable.set(canonical, file);
  for (const msg of copyProblems(`${desc ?? ""} ${html.replace(/<[^>]+>/g, " ")}`)) fail(file, msg);
  const refs = [
    ...[...d.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
    ...[...d.querySelectorAll("img[src]")].map((i) => i.getAttribute("src")),
    ...[...d.querySelectorAll("source[srcset]")].flatMap((s) => s.getAttribute("srcset").split(",").map((p) => p.trim().split(" ")[0])),
    ...[...d.querySelectorAll("link[href]")].map((l) => l.getAttribute("href")),
    ...[...d.querySelectorAll("script[src]")].map((s) => s.getAttribute("src")),
  ].filter((h) => h && h.startsWith("/") && !h.startsWith("//"));
  for (const h of new Set(refs)) if (!resolves(h)) fail(file, `broken reference ${h}`);
  for (const a of d.querySelectorAll('a[href^="#"]')) {
    const id = a.getAttribute("href").slice(1);
    if (id && !d.getElementById(id)) fail(file, `in-page link to missing #${id}`);
  }
}

// The blog (blog/): the same checks on each page's frame. A broken link inside
// an article's own text (it comes from Ryze AI) is only a warning, so one bad
// link can't stop every deploy.
const BLOG = path.join(SITE, "blog");
const warnings = [];
for (const name of fs.existsSync(BLOG) ? fs.readdirSync(BLOG).filter((f) => f.endsWith(".html")) : []) {
  const file = `blog/${name}`;
  const html = fs.readFileSync(path.join(BLOG, name), "utf8");
  const { document: d } = parseHTML(html);
  checked++;
  if (d.querySelectorAll("h1").length !== 1) fail(file, `${d.querySelectorAll("h1").length} h1 elements`);
  if (!d.title) fail(file, "no title");
  if (!d.querySelector('link[rel="canonical"]')?.getAttribute("href")?.startsWith("https://arkscreenprinting.com/blog")) fail(file, "canonical isn't under /blog");
  if (!html.includes("googletagmanager.com/gtag/js?id=G-3HRP9PCVCH") || !html.includes("gtag('config', 'AW-1374047993')")) fail(file, "analytics tags missing");
  if (html.includes(PPC_LINE.phoneDisplay)) fail(file, "the PPC number is on a blog page");
  for (const s of d.querySelectorAll('script[type="application/ld+json"]')) {
    try { JSON.parse(s.textContent); } catch { fail(file, "JSON-LD does not parse"); }
  }
  const ids = [...d.querySelectorAll("[id]")].map((e) => e.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) fail(file, `duplicate ids: ${[...new Set(dup)].join(", ")}`);
  const local = (h) => h && h.startsWith("/") && !h.startsWith("//");
  for (const a of d.querySelectorAll(".blog-body a[href]")) {
    if (local(a.getAttribute("href")) && !resolves(a.getAttribute("href"))) warnings.push(`${file}: article links to ${a.getAttribute("href")}, which isn't a page`);
  }
  d.querySelector(".blog-body")?.remove();
  const refs = [
    ...[...d.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
    ...[...d.querySelectorAll("img[src]")].map((i) => i.getAttribute("src")),
    ...[...d.querySelectorAll("link[href]")].map((l) => l.getAttribute("href")),
    ...[...d.querySelectorAll("script[src]")].map((s) => s.getAttribute("src")),
  ].filter(local);
  for (const h of new Set(refs)) if (!resolves(h)) fail(file, `broken reference ${h}`);
}
if (warnings.length) console.warn(warnings.map((w) => `warning: ${w}`).join("\n"));

// The RMPC client store is not a marketing template and must not inherit
// analytics or quote conversion tracking. It's indexed only when live
// (STORE.indexable), stays self-contained,
// and able to talk only to its own checkout function.
const storePath = path.join(SITE, "rmpc.html");
if (!fs.existsSync(storePath)) fail("rmpc.html", "RMPC store page missing");
else {
  const store = fs.readFileSync(storePath, "utf8");
  if (!store.includes(`name="robots" content="${RMPC_ROBOTS}"`)) fail("rmpc.html", `robots must be ${RMPC_ROBOTS}`);
  if (!store.includes(RMPC_STORE.credit.text) || !store.includes('"https://arkscreenprinting.com"')) fail("rmpc.html", "missing the ARK footer credit");
  if (RMPC_STORE.indexable && !/<loc>https:\/\/arkscreenprinting\.com\/rmpc<\/loc>/.test(fs.readFileSync(path.join(SITE, "sitemap.xml"), "utf8"))) fail("rmpc.html", "an indexable store must be in sitemap.xml");
  if (!store.includes('rel="canonical" href="https://arkscreenprinting.com/rmpc"')) fail("rmpc.html", "wrong canonical slug");
  if ((store.match(/data:image\/webp;base64,/g) ?? []).length < 7) fail("rmpc.html", "product images are not embedded");
  if (!store.includes("data:image/png;base64,")) fail("rmpc.html", "the RMPC crown is not embedded");
  if ((store.match(/data:font\/ttf;base64,/g) ?? []).length < 8) fail("rmpc.html", "fonts are not embedded");
  if (/googletagmanager\.com|gtag\(|fbq\(/.test(store)) fail("rmpc.html", "the store must not load analytics or send conversions");
  if (!store.includes('"/api/rmpc/checkout"')) fail("rmpc.html", "the bag does not post to /api/rmpc/checkout");
  if (/(src|href)="(https?:)?\/\//.test(store.replace(/<link rel="canonical"[^>]*>/, ""))) fail("rmpc.html", "loads something from another origin");
  const headers = fs.readFileSync(path.join(SITE, "_headers"), "utf8");
  for (const route of ["/rmpc", "/rmpc.html"]) {
    const block = headers.split("\n").slice(headers.split("\n").indexOf(route) + 1).filter((line, i, lines) => !lines.slice(0, i + 1).some((s) => s && !s.startsWith("  "))).join("\n");
    // Framing: only named https sites, never every site (*) or every https one.
    const framers = block.match(/frame-ancestors ([^;\n]+)/)?.[1].trim().split(/\s+/) ?? [];
    const framersNamed = framers.length > 0 && framers.every((src) => src === "'self'" || src === "'none'" || /^https:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(src));
    if (!headers.split("\n").includes(route) || !block.includes(`X-Robots-Tag: ${RMPC_ROBOTS}`) || !block.includes("connect-src 'self';") || !block.includes("form-action 'none'") || !framersNamed) fail("rmpc.html", `unsafe store headers for ${route}`);
  }
  for (const fn of ["rmpc-checkout.mjs", "rmpc-orders.mjs", "stripe-webhook.mjs"]) {
    if (!fs.existsSync(path.join(ROOT, "netlify/functions", fn))) fail("rmpc.html", `netlify/functions/${fn} missing`);
  }
}

// The Best of the Springs sample store: unlisted and self-contained like the
// RMPC store, and with no checkout yet it may talk to nothing at all.
const botsPath = path.join(SITE, "bos.html");
if (!fs.existsSync(botsPath)) fail("bos.html", "Best of the Springs store page missing");
else {
  const store = fs.readFileSync(botsPath, "utf8");
  const file = "bos.html";
  if (!store.includes('name="robots" content="noindex, nofollow"')) fail(file, "must stay noindex");
  if (!store.includes('rel="canonical" href="https://arkscreenprinting.com/bos"')) fail(file, "wrong canonical slug");
  if ((store.match(/data:image\/webp;base64,/g) ?? []).length < 16) fail(file, "garment templates or artwork are not embedded");
  if ((store.match(/data:font\/woff2;base64,/g) ?? []).length < 7) fail(file, "fonts are not embedded");
  if (/googletagmanager\.com|gtag\(|fbq\(/.test(store)) fail(file, "the store must not load analytics or send conversions");
  if (/(src|href)="(https?:)?\/\//.test(store.replace(/<link rel="canonical"[^>]*>/, ""))) fail(file, "loads something from another origin");
  const headers = fs.readFileSync(path.join(SITE, "_headers"), "utf8");
  for (const route of ["/bos", "/bos.html"]) {
    const lines = headers.split("\n");
    const at = lines.indexOf(route);
    const end = lines.findIndex((line, i) => i > at && line && !line.startsWith("  "));
    const block = at < 0 ? "" : lines.slice(at + 1, end < 0 ? undefined : end).join("\n");
    if (at < 0 || !block.includes("X-Robots-Tag: noindex, nofollow") || !block.includes("connect-src 'none';") || !block.includes("form-action 'none'") || !/frame-ancestors 'self'$/m.test(block)) fail(file, `unsafe store headers for ${route}`);
  }
  if (!/^\/bos\s+\/bos\.html\s+200$/m.test(fs.readFileSync(path.join(SITE, "_redirects"), "utf8"))) fail(file, "_redirects must serve the store at /bos");
}

// The Sue's Gift sample store: checked the same way as Best of the Springs.
const suesGiftPath = path.join(SITE, "suesgift.html");
if (!fs.existsSync(suesGiftPath)) fail("suesgift.html", "Sue's Gift store page missing");
else {
  const store = fs.readFileSync(suesGiftPath, "utf8");
  const file = "suesgift.html";
  if (!store.includes(`name="robots" content="${SUESGIFT_ROBOTS}"`)) fail(file, `robots must be ${SUESGIFT_ROBOTS}`);
  if (SUESGIFT_STORE.sample && SUESGIFT_ROBOTS !== "noindex, nofollow") fail(file, "a sample store must stay noindex");
  if (!store.includes(SUESGIFT_STORE.credit.text) || !store.includes('"https://arkscreenprinting.com"')) fail(file, "missing the ARK footer credit");
  if (!store.includes('rel="canonical" href="https://arkscreenprinting.com/suesgift"')) fail(file, "wrong canonical slug");
  if ((store.match(/data:image\/webp;base64,/g) ?? []).length < 16) fail(file, "garment templates or artwork are not embedded");
  if ((store.match(/data:font\/woff2;base64,/g) ?? []).length < 3) fail(file, "fonts are not embedded");
  if (/googletagmanager\.com|gtag\(|fbq\(/.test(store)) fail(file, "the store must not load analytics or send conversions");
  if (/(src|href)="(https?:)?\/\//.test(store.replace(/<link rel="canonical"[^>]*>/, ""))) fail(file, "loads something from another origin");
  const headers = fs.readFileSync(path.join(SITE, "_headers"), "utf8");
  for (const route of ["/suesgift", "/suesgift.html"]) {
    const lines = headers.split("\n");
    const at = lines.indexOf(route);
    const end = lines.findIndex((line, i) => i > at && line && !line.startsWith("  "));
    const block = at < 0 ? "" : lines.slice(at + 1, end < 0 ? undefined : end).join("\n");
    if (at < 0 || !block.includes(`X-Robots-Tag: ${SUESGIFT_ROBOTS}`) || !block.includes("connect-src 'none';") || !block.includes("form-action 'none'") || !/frame-ancestors 'self'$/m.test(block)) fail(file, `unsafe store headers for ${route}`);
  }
  if (!/^\/suesgift\s+\/suesgift\.html\s+200$/m.test(fs.readFileSync(path.join(SITE, "_redirects"), "utf8"))) fail(file, "_redirects must serve the store at /suesgift");
}

// The MedWheel sample store: checked the same way as Sue's Gift.
const medWheelPath = path.join(SITE, "medwheel.html");
if (!fs.existsSync(medWheelPath)) fail("medwheel.html", "MedWheel store page missing");
else {
  const store = fs.readFileSync(medWheelPath, "utf8");
  const file = "medwheel.html";
  if (!store.includes(`name="robots" content="${MEDWHEEL_ROBOTS}"`)) fail(file, `robots must be ${MEDWHEEL_ROBOTS}`);
  if (MEDWHEEL_STORE.sample && MEDWHEEL_ROBOTS !== "noindex, nofollow") fail(file, "a sample store must stay noindex");
  if (!store.includes(MEDWHEEL_STORE.credit.text) || !store.includes('"https://arkscreenprinting.com"')) fail(file, "missing the ARK footer credit");
  if (!store.includes('rel="canonical" href="https://arkscreenprinting.com/medwheel"')) fail(file, "wrong canonical slug");
  if ((store.match(/data:image\/webp;base64,/g) ?? []).length < 16) fail(file, "garment templates or artwork are not embedded");
  if ((store.match(/data:font\/woff2;base64,/g) ?? []).length < 3) fail(file, "fonts are not embedded");
  if (/googletagmanager\.com|gtag\(|fbq\(/.test(store)) fail(file, "the store must not load analytics or send conversions");
  if (/(src|href)="(https?:)?\/\//.test(store.replace(/<link rel="canonical"[^>]*>/, ""))) fail(file, "loads something from another origin");
  const headers = fs.readFileSync(path.join(SITE, "_headers"), "utf8");
  for (const route of ["/medwheel", "/medwheel.html"]) {
    const lines = headers.split("\n");
    const at = lines.indexOf(route);
    const end = lines.findIndex((line, i) => i > at && line && !line.startsWith("  "));
    const block = at < 0 ? "" : lines.slice(at + 1, end < 0 ? undefined : end).join("\n");
    if (at < 0 || !block.includes(`X-Robots-Tag: ${MEDWHEEL_ROBOTS}`) || !block.includes("connect-src 'none';") || !block.includes("form-action 'none'") || !/frame-ancestors 'self'$/m.test(block)) fail(file, `unsafe store headers for ${route}`);
  }
  if (!/^\/medwheel\s+\/medwheel\.html\s+200$/m.test(fs.readFileSync(path.join(SITE, "_redirects"), "utf8"))) fail(file, "_redirects must serve the store at /medwheel");
}

// The Colorado Farm to Table sample store: checked the same way as Sue's Gift.
const cfttPath = path.join(SITE, "cftt.html");
if (!fs.existsSync(cfttPath)) fail("cftt.html", "Colorado Farm to Table store page missing");
else {
  const store = fs.readFileSync(cfttPath, "utf8");
  const file = "cftt.html";
  if (!store.includes(`name="robots" content="${CFTT_ROBOTS}"`)) fail(file, `robots must be ${CFTT_ROBOTS}`);
  if (CFTT_STORE.sample && CFTT_ROBOTS !== "noindex, nofollow") fail(file, "a sample store must stay noindex");
  if (!store.includes(CFTT_STORE.credit.text) || !store.includes('"https://arkscreenprinting.com"')) fail(file, "missing the ARK footer credit");
  if (!store.includes('rel="canonical" href="https://arkscreenprinting.com/cftt"')) fail(file, "wrong canonical slug");
  if ((store.match(/data:image\/webp;base64,/g) ?? []).length < 16) fail(file, "garment templates or artwork are not embedded");
  if ((store.match(/data:font\/woff2;base64,/g) ?? []).length < 3) fail(file, "fonts are not embedded");
  if (/googletagmanager\.com|gtag\(|fbq\(/.test(store)) fail(file, "the store must not load analytics or send conversions");
  if (/(src|href)="(https?:)?\/\//.test(store.replace(/<link rel="canonical"[^>]*>/, ""))) fail(file, "loads something from another origin");
  const headers = fs.readFileSync(path.join(SITE, "_headers"), "utf8");
  for (const route of ["/cftt", "/cftt.html"]) {
    const lines = headers.split("\n");
    const at = lines.indexOf(route);
    const end = lines.findIndex((line, i) => i > at && line && !line.startsWith("  "));
    const block = at < 0 ? "" : lines.slice(at + 1, end < 0 ? undefined : end).join("\n");
    if (at < 0 || !block.includes(`X-Robots-Tag: ${CFTT_ROBOTS}`) || !block.includes("connect-src 'none';") || !block.includes("form-action 'none'") || !/frame-ancestors 'self'$/m.test(block)) fail(file, `unsafe store headers for ${route}`);
  }
  if (!/^\/cftt\s+\/cftt\.html\s+200$/m.test(fs.readFileSync(path.join(SITE, "_redirects"), "utf8"))) fail(file, "_redirects must serve the store at /cftt");
}

// The Expedition Discovery Foundation sample store: checked the same way as Sue's Gift.
const expedsPath = path.join(SITE, "expeds.html");
if (!fs.existsSync(expedsPath)) fail("expeds.html", "Expedition Discovery Foundation store page missing");
else {
  const store = fs.readFileSync(expedsPath, "utf8");
  const file = "expeds.html";
  if (!store.includes(`name="robots" content="${EXPEDS_ROBOTS}"`)) fail(file, `robots must be ${EXPEDS_ROBOTS}`);
  if (EXPEDS_STORE.sample && EXPEDS_ROBOTS !== "noindex, nofollow") fail(file, "a sample store must stay noindex");
  if (!store.includes(EXPEDS_STORE.credit.text) || !store.includes('"https://arkscreenprinting.com"')) fail(file, "missing the ARK footer credit");
  if (!store.includes('rel="canonical" href="https://arkscreenprinting.com/expeds"')) fail(file, "wrong canonical slug");
  if ((store.match(/data:image\/webp;base64,/g) ?? []).length < 16) fail(file, "garment templates or artwork are not embedded");
  if ((store.match(/data:font\/woff2;base64,/g) ?? []).length < 3) fail(file, "fonts are not embedded");
  if (/googletagmanager\.com|gtag\(|fbq\(/.test(store)) fail(file, "the store must not load analytics or send conversions");
  if (/(src|href)="(https?:)?\/\//.test(store.replace(/<link rel="canonical"[^>]*>/, ""))) fail(file, "loads something from another origin");
  const headers = fs.readFileSync(path.join(SITE, "_headers"), "utf8");
  for (const route of ["/expeds", "/expeds.html"]) {
    const lines = headers.split("\n");
    const at = lines.indexOf(route);
    const end = lines.findIndex((line, i) => i > at && line && !line.startsWith("  "));
    const block = at < 0 ? "" : lines.slice(at + 1, end < 0 ? undefined : end).join("\n");
    if (at < 0 || !block.includes(`X-Robots-Tag: ${EXPEDS_ROBOTS}`) || !block.includes("connect-src 'none';") || !block.includes("form-action 'none'") || !/frame-ancestors 'self'$/m.test(block)) fail(file, `unsafe store headers for ${route}`);
  }
  if (!/^\/expeds\s+\/expeds\.html\s+200$/m.test(fs.readFileSync(path.join(SITE, "_redirects"), "utf8"))) fail(file, "_redirects must serve the store at /expeds");
}

// The sitemap lists every page search engines may index, and only those.
const sitemapLocs = [...fs.readFileSync(path.join(SITE, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const generatedUrls = new Map(generated.map((f) => [`${ORIGIN}/${f === "index.html" ? "" : f.replace(/\.html$/, "")}`, f]));
for (const loc of sitemapLocs) {
  // The design studio's and proofing tool's pages (design., proof.) are listed
  // too, for the domain-wide Search Console property; they aren't files here.
  if (/^https:\/\/[a-z0-9-]+\.arkscreenprinting\.com\//.test(loc)) continue;
  if (!loc.startsWith(`${ORIGIN}/`) || !resolves(loc.slice(ORIGIN.length))) fail("sitemap.xml", `lists ${loc}, which isn't a page here`);
  else if (generatedUrls.has(loc) && ![...indexable.keys()].includes(loc)) fail("sitemap.xml", `lists ${loc}, which is noindex`);
}
for (const [url, file] of indexable) if (!sitemapLocs.includes(url)) fail(file, `indexable but not in sitemap.xml (${url})`);

// The files for AI tools (lib/ai-files.mjs) exist, state the shop's facts,
// are served as UTF-8 text at their standard addresses, and link only to
// pages that exist. ai.txt lives in well-known/ (Netlify may drop dot
// folders), and _redirects serves it at /.well-known/ai.txt.
const headersFile = fs.readFileSync(path.join(SITE, "_headers"), "utf8");
if (!/^\/\.well-known\/ai\.txt\s+\/well-known\/ai\.txt\s+200!$/m.test(fs.readFileSync(path.join(SITE, "_redirects"), "utf8"))) fail("_redirects", "doesn't serve /.well-known/ai.txt");
for (const [rel, served, must] of [["llms.txt", "/llms.txt", [`# ${SHOP.name}`, SHOP.phoneDisplay, SHOP.cityLine, SHOP.email]], ["well-known/ai.txt", "/.well-known/ai.txt", [`Site-Name: ${SHOP.name}`, `Site-URL: ${ORIGIN}`]]]) {
  const p = path.join(SITE, rel);
  if (!fs.existsSync(p)) { fail(rel, "missing"); continue; }
  const text = fs.readFileSync(p, "utf8");
  for (const m of must) if (!text.includes(m)) fail(rel, `doesn't state ${m}`);
  for (const msg of copyProblems(text)) fail(rel, msg);
  if (!headersFile.includes(`${served}\n  Content-Type: text/plain; charset=utf-8`)) fail(rel, `_headers doesn't serve ${served} as text/plain; charset=utf-8`);
  for (const [, href] of text.matchAll(/\]\((https:\/\/arkscreenprinting\.com[^)\s]*)\)/g)) {
    const rel2 = href.slice(ORIGIN.length) || "/";
    if (!resolves(rel2)) fail(rel, `links to ${href}, which isn't a page here`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} problem(s) across ${checked} pages`);
  process.exit(1);
}
console.log(`check: ${checked} pages OK`);
