// Builds arkscreenprinting.com into ark-site-review/ (the folder Netlify
// publishes): every page from its content (site-src/content/) and template
// (site-src/pages/), plus assets/site.css and assets/site.js.
//
// usage: npm run build    (then npm run check)

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PPC_LINE, SHOP } from "./lib/facts.mjs";
import { areaBySlug, areas } from "./lib/areas.mjs";
import { aiTxt, llmsTxt } from "./lib/ai-files.mjs";
import { shell } from "./lib/layout.mjs";
import { SITE_CSS } from "./lib/styles.mjs";
import { PPC_PAGES } from "./content/services.mjs";
import { renderHome } from "./pages/home.mjs";
import { renderFundraising, renderPrintOnDemand } from "./pages/offers.mjs";
import { renderLocal } from "./pages/local.mjs";
import { renderPpc, renderService } from "./pages/service.mjs";
import { blogSitemap, loadPosts, renderBlogIndex, renderBlogPost } from "./pages/blog.mjs";
import { renderAbout, renderFaq, renderGallery, renderQuote, renderServiceAreas, renderTestimonials, renderThankYou } from "./pages/simple.mjs";
import { buildRmpcStore } from "./stores/rmpc/build.mjs";
import { buildBotsStore } from "./stores/bots/build.mjs";
import { buildSuesGiftStore } from "./stores/suesgift/build.mjs";
import { buildMedWheelStore } from "./stores/medwheel/build.mjs";
import { buildCfttStore } from "./stores/cftt/build.mjs";
import { buildExpedsStore } from "./stores/expeds/build.mjs";
import { ROBOTS as RMPC_ROBOTS, STORE as RMPC_STORE } from "./stores/rmpc/catalog.mjs";
import { ROBOTS as SUESGIFT_ROBOTS } from "./stores/suesgift/catalog.mjs";
import { ROBOTS as MEDWHEEL_ROBOTS } from "./stores/medwheel/catalog.mjs";
import { ROBOTS as CFTT_ROBOTS } from "./stores/cftt/catalog.mjs";
import { ROBOTS as EXPEDS_ROBOTS } from "./stores/expeds/catalog.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const SITE_DIR = path.join(ROOT, "ark-site-review");
const CONTENT = path.join(ROOT, "site-src/content/pages");

const pages = Object.fromEntries(fs.readdirSync(CONTENT).map((f) => {
  const p = JSON.parse(fs.readFileSync(path.join(CONTENT, f), "utf8"));
  return [p.slug, p];
}));

// ── Areas: the close-in Colorado Springs pages and the outlying towns
// (lib/areas.mjs, read from the service-areas page).
const { close, towns } = areas;

// ── Assets.
const bridge = fs.readFileSync(path.join(ROOT, "site-src/content/conversion-bridge.js"), "utf8").trim();
const js = fs.readFileSync(path.join(ROOT, "site-src/assets/site.js"), "utf8").replace("/* @@CONVERSION_BRIDGE@@ */", bridge);
const css = SITE_CSS.replace(/\n\s*/g, "\n").trim() + "\n";
const version = crypto.createHash("sha256").update(css + js).digest("hex").slice(0, 10);
fs.mkdirSync(path.join(SITE_DIR, "assets"), { recursive: true });
fs.writeFileSync(path.join(SITE_DIR, "assets/site.css"), css);
fs.writeFileSync(path.join(SITE_DIR, "assets/site.js"), js);

// ── Pages.
const SIMPLE = { about: renderAbout, faq: renderFaq, gallery: renderGallery, testimonials: renderTestimonials, "service-areas": renderServiceAreas, "get-a-quote": renderQuote, "thank-you": renderThankYou };
const SKIP = new Set(["service-areas-old-backup"]);
let count = 0;
const unrouted = [];
for (const page of Object.values(pages)) {
  if (SKIP.has(page.slug)) continue;
  const ctx = { page, areas, area: areaBySlug[page.slug] };
  let out;
  if (page.slug === "index") out = renderHome(ctx);
  else if (page.slug === "home-ppc") out = renderHome(ctx, { ppc: true });
  else if (SIMPLE[page.slug]) out = SIMPLE[page.slug](ctx);
  else if (PPC_PAGES[page.slug]) out = renderPpc(ctx);
  else if (areaBySlug[page.slug]) out = renderLocal(ctx);
  else if (/^(custom-|dtf-)/.test(page.slug)) out = renderService(ctx);
  else { unrouted.push(page.slug); continue; }
  let html = shell({ ...out, css: version });
  // A paid-search page shows its own line wherever the page shows a number.
  if (PPC_PAGES[page.slug]) {
    for (const key of ["phoneDisplay", "phoneHref", "smsHref"]) html = html.split(SHOP[key]).join(PPC_LINE[key]);
  }
  fs.writeFileSync(path.join(SITE_DIR, page.file), html);
  count++;
}
if (unrouted.length) throw new Error(`no template for: ${unrouted.join(", ")}`);

// Pages written for the redesign (no migrated content).
for (const [file, render] of [["print-on-demand.html", renderPrintOnDemand], ["fundraising.html", renderFundraising]]) {
  fs.writeFileSync(path.join(SITE_DIR, file), shell({ ...render(), css: version }));
  count++;
}

// ── The blog (articles from Ryze AI, content/blog/). Rewritten from scratch
// each build, so an unpublished article's page goes away.
const BLOG_DIR = path.join(SITE_DIR, "blog");
const posts = loadPosts(path.join(ROOT, "site-src/content/blog"));
fs.rmSync(BLOG_DIR, { recursive: true, force: true });
fs.mkdirSync(BLOG_DIR, { recursive: true });
fs.writeFileSync(path.join(BLOG_DIR, "index.html"), shell({ ...renderBlogIndex(posts), css: version }));
for (const post of posts) fs.writeFileSync(path.join(BLOG_DIR, `${post.slug}.html`), shell({ ...renderBlogPost(post, posts), css: version }));
fs.writeFileSync(path.join(SITE_DIR, "sitemap-blog.xml"), blogSitemap(posts));
count += 1 + posts.length;

// The RMPC season store: an unlisted client store with its own checkout
// (site-src/stores/rmpc, netlify/functions/rmpc-*.mjs). One self-contained page
// with React, fonts and product images bundled in; it deliberately does not
// inherit the site's analytics or quote conversion events.
const store = await buildRmpcStore(path.join(SITE_DIR, "rmpc.html"));
count++;

// The Best of the Springs store: a sample for The Gazette to review
// (site-src/stores/bots). Self-contained like the RMPC store, but with no
// checkout yet, so it may make no requests at all.
const botsStore = await buildBotsStore(path.join(SITE_DIR, "bos.html"));
count++;

// The Sue's Gift store: a sample ARK made for Sue's Gift to review
// (site-src/stores/suesgift), built like the Best of the Springs one.
const suesGiftStore = await buildSuesGiftStore(path.join(SITE_DIR, "suesgift.html"));
count++;

// The MedWheel store: a sample ARK made for Medicine Wheel Trail Advocates to
// review (site-src/stores/medwheel), copied from the Sue's Gift one.
const medWheelStore = await buildMedWheelStore(path.join(SITE_DIR, "medwheel.html"));
count++;

// The Colorado Farm to Table store: a sample ARK made for the Salida farm to
// review (site-src/stores/cftt), copied from the MedWheel one.
const cfttStore = await buildCfttStore(path.join(SITE_DIR, "cftt.html"));
count++;

// The Expedition Discovery Foundation store: a sample ARK made for the Dillon
// foundation to review (site-src/stores/expeds), copied from the CFTT one.
const expedsStore = await buildExpedsStore(path.join(SITE_DIR, "expeds.html"));
count++;

// ── For AI tools (lib/ai-files.mjs): the site summary at /llms.txt and the
// AI-use preferences at /.well-known/ai.txt, from the same facts as the pages.
// Edit them there, not as text files: a hand-written llms.txt went stale with
// the old mockup time and digitizing promise.
// ai.txt is written to well-known/ (no dot), because Netlify may leave folders
// whose names start with a dot out of a deploy; _redirects serves it at
// /.well-known/ai.txt.
fs.writeFileSync(path.join(SITE_DIR, "llms.txt"), llmsTxt());
fs.mkdirSync(path.join(SITE_DIR, "well-known"), { recursive: true });
fs.writeFileSync(path.join(SITE_DIR, "well-known/ai.txt"), aiTxt());

// ── Long cache for fingerprinted assets, fonts and optimised images. The
// store page may only talk to its own origin (the checkout function), is
// indexed only once live (STORE.indexable), and can be framed only by the sites in its STORE.embedOn (RMPC's
// own site); Stripe's page opens by navigating the whole tab.
const RMPC_CSP = `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'self' ${RMPC_STORE.embedOn.join(" ")}`;
const BOTS_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'";
fs.writeFileSync(path.join(SITE_DIR, "_headers"), `# Written by site-src/build.mjs.
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/fonts/gf/*
  Cache-Control: public, max-age=31536000, immutable
/llms.txt
  Content-Type: text/plain; charset=utf-8
  Access-Control-Allow-Origin: *
/.well-known/ai.txt
  Content-Type: text/plain; charset=utf-8
  Access-Control-Allow-Origin: *
/well-known/ai.txt
  Content-Type: text/plain; charset=utf-8
  Access-Control-Allow-Origin: *
/rmpc
  X-Robots-Tag: ${RMPC_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${RMPC_CSP}
/rmpc.html
  X-Robots-Tag: ${RMPC_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${RMPC_CSP}
/bos
  X-Robots-Tag: noindex, nofollow
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/bos.html
  X-Robots-Tag: noindex, nofollow
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/suesgift
  X-Robots-Tag: ${SUESGIFT_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/suesgift.html
  X-Robots-Tag: ${SUESGIFT_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/medwheel
  X-Robots-Tag: ${MEDWHEEL_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/medwheel.html
  X-Robots-Tag: ${MEDWHEEL_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/cftt
  X-Robots-Tag: ${CFTT_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/cftt.html
  X-Robots-Tag: ${CFTT_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/expeds
  X-Robots-Tag: ${EXPEDS_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
/expeds.html
  X-Robots-Tag: ${EXPEDS_ROBOTS}
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: ${BOTS_CSP}
`);

console.log(`built ${count} pages (${posts.length} blog posts) · css ${(css.length / 1024).toFixed(1)} KB · js ${(js.length / 1024).toFixed(1)} KB · v=${version} · areas ${close.length} close + ${towns.length} towns · rmpc store ${(store.bytes / 1024).toFixed(0)} KB · bots store ${(botsStore.bytes / 1024).toFixed(0)} KB · suesgift store ${(suesGiftStore.bytes / 1024).toFixed(0)} KB · medwheel store ${(medWheelStore.bytes / 1024).toFixed(0)} KB · cftt store ${(cfttStore.bytes / 1024).toFixed(0)} KB · expeds store ${(expedsStore.bytes / 1024).toFixed(0)} KB`);
