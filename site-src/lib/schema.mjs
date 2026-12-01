import { PLACES_SERVED } from "./areas.mjs";
import { FACTS, SERVICES, SHOP, SITE } from "./facts.mjs";
import { ldScript } from "./html.mjs";
import { PHOTOS } from "./media.mjs";

// Structured data for search engines and AI answer engines (Google, Bing and
// so ChatGPT search, Perplexity, Gemini). One business, described once from
// facts.mjs and carried by every page, so they all see the same ARK Screen
// Printing: one name, one address, one phone number, the hours, the areas and
// the services. A page's own blocks (Service, FAQPage, BreadcrumbList,
// Article) point at it by @id instead of describing the business again.
//
// The migrated pages each described it again, under three names ("ARK Screen
// Printing", "… Studio", "… Studio - Aurora") and three addresses (1755 Telstar
// Dr, "Colorado Springs" as a street, none), and every town page as a business
// of its own. normalizeLd() rewrites those blocks to point at this one.
//
// No aggregateRating: Google's review-snippet rules don't allow a business to
// mark up its own rating, or ratings gathered from another site (Google). The
// pages state the rating in plain text, where answer engines read it.

export const BUSINESS_ID = `${SITE.origin}/#business`;
export const WEBSITE_ID = `${SITE.origin}/#website`;

/** How a page's own blocks name the business: a pointer to the one node. */
export const businessRef = { "@type": "LocalBusiness", "@id": BUSINESS_ID, name: SHOP.name, url: `${SITE.origin}/` };

/** The shop's number with its country code: "+1-719-280-2638". */
export const phoneIntl = SHOP.phoneHref.replace(/^tel:\+1(\d{3})(\d{3})(\d{4})$/, "+1-$1-$2-$3");

export function postalAddress() {
  return {
    "@type": "PostalAddress",
    ...(SHOP.street ? { streetAddress: SHOP.street } : {}),
    addressLocality: SHOP.city,
    addressRegion: SHOP.region,
    postalCode: SHOP.postcode,
    addressCountry: "US",
  };
}

/** What ARK is, in a sentence or two (the structured data and llms.txt). The
 *  paid-search pages have a minimum of their own, so theirs leaves it out. */
export function businessDescription({ ppc = false } = {}) {
  const what = `${SHOP.name} is an owner-run print shop in ${SHOP.city}, Colorado, doing screen printing, DTF printing and embroidery in-house on custom T-shirts, hoodies, hats and work shirts for teams, schools, businesses, churches and events.`;
  return ppc ? what : `${what} There is no minimum order: screen printing starts at ${FACTS.screenFrom} shirts, and smaller orders are printed with DTF.`;
}

export const KNOWS_ABOUT = ["Screen printing", "DTF printing", "Embroidery", "Custom T-shirts", "Custom hoodies", "Custom hats", "Work shirts and uniforms", "Fundraiser shirts", "Print on demand"];

export function businessNode({ ppc = false } = {}) {
  const { days, opens, closes } = SHOP.openingHours;
  return {
    "@type": "LocalBusiness",
    "@id": BUSINESS_ID,
    name: SHOP.name,
    alternateName: SHOP.alternateNames,
    description: businessDescription({ ppc }),
    url: `${SITE.origin}/`,
    logo: `${SITE.origin}/assets/brand/ark-logo-120.png`,
    image: [PHOTOS.press, PHOTOS.boxed, PHOTOS.folded].map((p) => `${SITE.origin}${p.src}`),
    telephone: phoneIntl,
    email: SHOP.email,
    address: postalAddress(),
    hasMap: SHOP.mapsCid,
    openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: days, opens, closes }],
    areaServed: PLACES_SERVED.map((name) => ({ "@type": "Place", name })),
    priceRange: "$$",
    currenciesAccepted: "USD",
    founder: { "@type": "Person", name: SHOP.owner, jobTitle: "Owner" },
    foundingDate: String(SHOP.since),
    knowsAbout: KNOWS_ABOUT,
    contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone: phoneIntl, email: SHOP.email, areaServed: "US", availableLanguage: "English" },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Custom apparel printing",
      itemListElement: SERVICES.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.label, url: `${SITE.origin}/${s.slug}` } })),
    },
    sameAs: [...SHOP.sameAs, SHOP.mapsCid],
  };
}

export function websiteNode() {
  return { "@type": "WebSite", "@id": WEBSITE_ID, name: SHOP.name, alternateName: SHOP.alternateNames, url: `${SITE.origin}/`, inLanguage: "en-US", publisher: { "@id": BUSINESS_ID } };
}

/** The block every page carries: the business, and on the home page the
 *  WebSite too (Google reads the site's name from the home page's). */
export function siteJsonLd({ ppc = false, home = false } = {}) {
  return ldScript({ "@context": "https://schema.org", "@graph": [businessNode({ ppc }), ...(home ? [websiteNode()] : [])] });
}

/**
 * A page's migrated block, pointed at the one business. Returns null for a
 * block that described the business itself (the site-wide node replaces it).
 * A town page's "ProfessionalService" becomes what it is: the screen-printing
 * service, offered in that town by the Colorado Springs shop.
 * @param {object} j a migrated JSON-LD block
 * @param {{canonical?: string|null}} page
 */
export function normalizeLd(j, page) {
  const type = j["@type"];
  if (["LocalBusiness", "Organization", "WebSite"].includes(type)) return null;
  if (type === "ProfessionalService") {
    const area = j.areaServed?.name;
    return {
      "@context": "https://schema.org",
      "@type": "Service",
      name: area ? `Screen printing in ${area}` : "Screen printing",
      serviceType: "Screen printing",
      ...(j.description ? { description: j.description } : {}),
      url: j.url ?? page.canonical,
      ...(j.areaServed ? { areaServed: j.areaServed } : {}),
      provider: businessRef,
      ...(j.hasOfferCatalog ? { hasOfferCatalog: j.hasOfferCatalog } : {}),
    };
  }
  if (type === "Service") {
    // The old "offers" said only "in stock" (no price or service), so it goes.
    const { offers, provider, ...rest } = j;
    return { ...rest, name: j.name ?? j.serviceType, url: j.url ?? page.canonical, provider: businessRef };
  }
  if (type === "Article") return { ...j, author: businessRef, publisher: businessRef, ...(page.canonical ? { mainEntityOfPage: page.canonical } : {}) };
  return j;
}
