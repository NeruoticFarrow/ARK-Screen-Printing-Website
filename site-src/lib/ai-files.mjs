import { FAQ_ITEMS } from "../content/faq.mjs";
import { SERVICE_PAGES } from "../content/services.mjs";
import { areas, PLACES_SERVED } from "./areas.mjs";
import { APP, FACTS, GOOGLE, SERVICES, SHOP, SITE } from "./facts.mjs";
import { businessDescription } from "./schema.mjs";

// The two plain-text files for AI tools, written by build.mjs from the same
// facts the pages state, so they never disagree with the site:
//  · /llms.txt — what ARK is, the facts people ask AI assistants about
//    (minimums, turnaround, area, contact), every page worth reading, and the
//    FAQ's answers (format: https://llmstxt.org);
//  · /.well-known/ai.txt — the site's AI-use preferences (IETF Internet-Draft
//    draft-car-ai-txt-wellknown-00): AI tools may read, index, cache, cite and
//    train on the public pages, which robots.txt already allows.
// Neither carries a build date, so the committed copies match every build.

const url = (slug = "") => `${SITE.origin}/${slug}`;

/** FAQ answers are HTML; llms.txt wants Markdown: links to the site's own
 *  pages and files become Markdown links, phone links and tags plain text. */
const plain = (html) => html
  .replace(/<a href="(\/[^"]*)">([^<]*)<\/a>/g, (_, href, text) => `[${text}](${SITE.origin}${href})`)
  .replace(/<[^>]+>/g, "")
  .replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/\s+/g, " ")
  .trim();

const link = (title, href, note) => `- [${title}](${href})${note ? `: ${note}` : ""}`;

export function llmsTxt() {
  const t = FACTS.turnaround;
  const rating = `${Number(GOOGLE.rating).toFixed(1)} out of 5 from ${GOOGLE.count} Google reviews (checked ${GOOGLE.checked})`;
  const facts = [
    `Where: ${SHOP.cityLine}, USA. Printed in-house in the shop's own ${SHOP.city} workshop. ${FACTS.pickup} in ${SHOP.city}, or orders ship anywhere in the US.`,
    `Areas served: ${SHOP.city} and the Pikes Peak region and Front Range, including ${PLACES_SERVED.slice(1).map((p) => p.replace(/, CO$/, "")).join(", ")}. See ${url("service-areas")}.`,
    `Contact: text or call ${SHOP.phoneDisplay} (text preferred), or email ${SHOP.email}.`,
    `Hours: ${SHOP.hours}.`,
    `Services: screen printing, DTF (direct-to-film) printing and embroidery on T-shirts, hoodies and crewnecks, hats, polos, jackets, bags and work shirts; fundraiser shirts; free online stores and print on demand.`,
    `Minimum order: none. Screen printing starts at ${FACTS.screenFrom} shirts; under ${FACTS.screenFrom}, orders are printed with DTF, even a single shirt.`,
    `Turnaround from artwork approval: screen printing ${t.screen}, DTF ${t.dtf}, embroidery ${t.embroidery}. ${t.rush}.`,
    `Price: instant online pricing at ${url("get-a-quote")} (about two minutes). ${FACTS.mockupPromise}`,
    `Inks: ${FACTS.inks}. Pantone colors matched; screen prints are pulled by hand on manual presses.`,
    `Artwork: free cleanup of rough art, sketches or photos; high-resolution PNG or JPEG (300 dpi or more) or SVG files print best.`,
    `Guarantee: ${FACTS.guarantee}`,
    `Google rating: ${rating}.`,
    `Owner: ${SHOP.owner}, printing since ${SHOP.since}. Also known as ${SHOP.alternateNames[0]}.`,
  ];
  const services = SERVICES.map((s) => link(s.label, url(s.slug), SERVICE_PAGES[s.slug]?.tile));
  const ordering = [
    link("See your price instantly", url("get-a-quote"), "the instant-price form; the price shows as you fill it in"),
    link("FAQ", url("faq"), "minimums, turnaround, inks, artwork, pickup and returns"),
    link("DTF vs screen printing", url("dtf-vs-screen-printing"), SERVICE_PAGES["dtf-vs-screen-printing"].lead),
    link("Artwork guidelines (PDF)", `${SITE.origin}${APP.artwork}`, "which files print best"),
    link("Track an order", APP.trackOrder),
  ];
  const local = [
    link("All service areas", url("service-areas")),
    ...areas.close.map((a) => link(a.name, url(a.slug), `Colorado Springs area. ${a.blurb}`)),
    ...areas.towns.map((a) => link(`${a.name}, CO`, url(a.slug), a.blurb)),
  ];
  const about = [
    link("About ARK", url("about"), `the owner-run shop and its story`),
    link("Reviews", url("testimonials"), "customer reviews from Google"),
    link("Our work", url("gallery"), "photos of real orders from the shop"),
  ];
  const answers = FAQ_ITEMS.map((f) => `- **${f.q}** ${plain(f.a.join(" "))}`);
  const optional = [
    link("Shipping policy", APP.shipping),
    link("Refund policy", APP.refunds),
    link("Terms", APP.terms),
    link("Privacy", APP.privacy),
    link("Wholesale accounts", APP.wholesale),
  ];
  return [
    `# ${SHOP.name}`,
    "",
    `> ${businessDescription()}`,
    "",
    "Key facts, from the website (arkscreenprinting.com):",
    "",
    ...facts.map((f) => `- ${f}`),
    "",
    "## Services",
    "",
    ...services,
    "",
    "## Ordering",
    "",
    ...ordering,
    "",
    "## Common questions",
    "",
    ...answers,
    "",
    "## Service areas",
    "",
    ...local,
    "",
    "## About",
    "",
    ...about,
    "",
    "## Optional",
    "",
    ...optional,
    "",
  ].join("\n");
}

export function aiTxt() {
  return [
    "# ai.txt for arkscreenprinting.com",
    "# AI-use preferences, in the format of the IETF Internet-Draft",
    "# draft-car-ai-txt-wellknown-00. ARK Screen Printing welcomes AI search and",
    "# answer engines: read, index, cache, quote, cite and summarize the public",
    "# pages, and train on them. A plain-language summary of the business for AI",
    `# tools: ${SITE.origin}/llms.txt. Crawl rules: ${SITE.origin}/robots.txt.`,
    "Spec-Version: 1.0",
    `Site-Name: ${SHOP.name}`,
    `Site-URL: ${SITE.origin}`,
    `Description: ${businessDescription()}`,
    `Contact: ${SHOP.email}`,
    "Training: allow",
    "Scraping: allow",
    "Indexing: allow",
    "Caching: allow",
    "Attribution: recommended",
    "",
    "Agent: *",
    "  Training: allow",
    "  Scraping: allow",
    "  Indexing: allow",
    "  Caching: allow",
    "",
  ].join("\n");
}
