import fs from "node:fs";

// The areas the site serves, named and described as the service-areas page
// published them: the close-in Colorado Springs pages and the outlying towns.
// The build routes the local pages from these, and the structured data and
// llms.txt list them as the places the shop serves.

const page = JSON.parse(fs.readFileSync(new URL("../content/pages/service-areas.json", import.meta.url), "utf8"));
const NAMES = { "denver-south": "South Denver", "canon-city": "Canon City", "broadmoor-colorado-springs": "Broadmoor", "downtown-colorado-springs": "Downtown Colorado Springs" };
const titleCase = (s) => s.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const areasHtml = page.blocks.map((b) => b.html).join("");

const close = [...areasHtml.matchAll(/<a href="\/(screen-printing-[^"]+)"><strong>([^<]+)<\/strong>([^<]*)<\/a>/g)]
  .map(([, slug, name, blurb]) => ({ slug, name: name.trim(), blurb: blurb.trim(), family: "close" }));
const towns = [...areasHtml.matchAll(/<h4><a href="\/(screen-printing-[^"]+)">[^<]*<\/a><\/h4>\s*<p>([^<]*)<\/p>/g)]
  .map(([, slug, blurb]) => { const key = slug.replace(/^screen-printing-/, ""); return { slug, name: NAMES[key] ?? titleCase(key), blurb: blurb.trim(), family: "towns" }; })
  .filter((a, i, all) => all.findIndex((b) => b.slug === a.slug) === i && !close.some((c) => c.slug === a.slug));

export const areas = { close, towns };
export const areaBySlug = Object.fromEntries([...close, ...towns].map((a) => [a.slug, a]));

/** Close-in pages that are towns of their own; the other close-in pages are
 *  Colorado Springs neighborhoods. */
const OWN_TOWNS = { "screen-printing-monument": "Monument", "screen-printing-fountain": "Fountain", "screen-printing-security-widefield": "Security-Widefield", "screen-printing-gleneagle": "Gleneagle" };

/** The places the shop serves, by name ("Monument, CO"), Colorado Springs first. */
export const PLACES_SERVED = [
  "Colorado Springs, CO",
  ...close.filter((a) => OWN_TOWNS[a.slug]).map((a) => `${OWN_TOWNS[a.slug]}, CO`),
  ...towns.map((a) => `${a.name}, CO`),
];
