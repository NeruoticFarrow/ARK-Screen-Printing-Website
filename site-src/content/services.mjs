import { FACTS, SHOP } from "../lib/facts.mjs";
import { PHOTOS } from "../lib/media.mjs";

// Copy for the service and paid-search pages, written for the redesign. Each
// page keeps its migrated title, description, H1 and own content; this adds
// what the thin pages lacked (what you get, who it's for, answers) — every
// statement drawn from facts.mjs or from the site's own pages.

/** Paid-search pages qualify for profitable orders; normal service pages do not use this rule. */
export const PPC_MINIMUM = 12;
export const PPC_MINIMUM_ANSWER = [
  `Yes. Our minimum is ${PPC_MINIMUM} garments per order. For ${PPC_MINIMUM}–23 garments, we may recommend DTF; screen printing starts at ${FACTS.screenFrom} shirts.`,
];
export const PPC_MINIMUM_RULES = {
  title: `${PPC_MINIMUM} garment minimum.`,
  description: `Orders start at ${PPC_MINIMUM} garments. For ${PPC_MINIMUM}–23 garments, we use DTF; screen printing starts at ${FACTS.screenFrom} shirts. Tell us your quantity and we'll recommend the right method.`,
  stats: [
    { figure: `${PPC_MINIMUM}+`, label: "garments per order" },
    { figure: `${FACTS.screenFrom}+`, label: "shirts: screen printing" },
    { figure: "10 min", label: "free digital mockup after confirming details" },
    { figure: "Same day", label: "we start your order once you approve the proof" },
  ],
};

const minimumAnswer = [
  `There isn't one. Screen printing starts at ${FACTS.screenFrom} shirts; smaller orders — even a single piece — are printed with DTF, which needs no screens and no setup.`,
];
const turnaroundAnswer = [
  `Most screen-print orders are done in ${FACTS.turnaround.screen}. DTF orders take ${FACTS.turnaround.dtf} from artwork approval, and embroidery ${FACTS.turnaround.embroidery}. Need it sooner? Call or text before you order — rush is often possible.`,
];
const artAnswer = [
  `Yes — free. Send whatever you have — a logo file, a sketch, a photo or an idea — and we'll clean it up for print at no charge. Our <a href="/images/ark-art-requirements.pdf">artwork guidelines</a> explain which files print best.`,
];
const pickupAnswer = [
  `Yes — ${FACTS.pickup.toLowerCase()} in ${SHOP.city}, or we'll ship it to you anywhere in the US.`,
];

export const SERVICE_PAGES = {
  "custom-shirts": {
    tile: "Screen printed or DTF, front, back and sleeves. One shirt or a thousand.",
    photo: PHOTOS.folded,
    points: [
      { icon: "printer", title: "The right method for your quantity", text: `Screen printing from ${FACTS.screenFrom} shirts, DTF for anything smaller or full-color art. We recommend the right one.` },
      { icon: "tShirt", title: "No minimum order", text: "A single shirt for a gift or a few hundred for an event — same shop, same care." },
      { icon: "paintBrush", title: "Free artwork cleanup", text: "Send a logo, a sketch, a photo or an idea — we'll clean it up for print, free." },
      { icon: "image", title: "A free mockup first", text: "Your design is on the garment within 10 minutes of confirming the details with you — free, no commitment required. Nothing prints until you approve it." },
    ],
    uses: ["Teams & schools", "Businesses & staff", "Events & races", "Churches & groups", "Bands & brands", "Reunions & gifts"],
    faq: [
      { q: "What's the minimum for custom t-shirts?", a: minimumAnswer },
      { q: "How long do custom shirts take?", a: turnaroundAnswer },
      { q: "Can you help with my design?", a: artAnswer },
      { q: "Is local pickup available?", a: pickupAnswer },
    ],
  },
  "custom-hoodies": {
    tile: "Hoodies and crewnecks, printed or embroidered, for teams, crews and brands.",
    photo: PHOTOS.backPrint,
    points: [
      { icon: "hoodie", title: "Printed or embroidered", text: "Screen print or DTF for bold front and back designs; embroidery for a clean chest logo." },
      { icon: "tShirt", title: "No minimum order", text: "From one hoodie to a whole team's worth." },
      { icon: "paintBrush", title: "Free artwork cleanup", text: "Send a logo, a sketch, a photo or an idea — we'll clean it up for print, free." },
      { icon: "printer", title: "Printed in our shop", text: `Done in-house in ${SHOP.city}. ${FACTS.pickup}, or we ship.` },
    ],
    uses: ["Teams & boosters", "Company crews", "Schools & clubs", "Brands & merch", "Winter events"],
    faq: [
      { q: "Is there a minimum for custom hoodies?", a: minimumAnswer },
      { q: "Should my hoodie be printed or embroidered?", a: ["Printing suits larger designs and back prints; embroidery suits a small chest logo and looks stitched and premium. Tell us the look you want and we'll recommend one — or show you both on the proof."] },
      { q: "How long do custom hoodies take?", a: turnaroundAnswer },
      { q: "Is local pickup available?", a: pickupAnswer },
    ],
  },
  "custom-silk-screen-printing": {
    tile: "Classic screen printing in plastisol, water-based or discharge inks.",
    photo: PHOTOS.screen,
    points: [
      { icon: "palette", title: "Premium inks", text: `${FACTS.inks}.` },
      { icon: "stack", title: `Built for runs of ${FACTS.screenFrom}+`, text: `Screen printing starts at ${FACTS.screenFrom} shirts — the screens are made once, then every print is fast and the price per shirt drops.` },
      { icon: "image", title: "A free mockup first", text: "Your design is on the garment within 10 minutes of confirming the details with you — free, no commitment required. Nothing prints until you approve it." },
      { icon: "clock", title: `Most orders in ${FACTS.turnaround.screen}`, text: "Rush is often possible — call or text before you order." },
    ],
    uses: ["Teams & schools", "Businesses", "Events", "Bands & brands", "Fundraisers"],
    faq: [
      { q: "What's the minimum for screen printing?", a: [`${FACTS.screenFrom} shirts. Under ${FACTS.screenFrom} we print with DTF, so there's no minimum order overall.`] },
      { q: "What inks do you use?", a: [`${FACTS.inks}. Water-based and discharge inks give a soft print that's part of the fabric; plastisol gives bright, opaque color on any shirt.`] },
      { q: "How long does screen printing take?", a: turnaroundAnswer },
      { q: "Can you help with my design?", a: artAnswer },
    ],
  },
  "custom-embroidery": {
    tile: "Logos stitched into polos, hats and jackets. Free digitizing on every order.",
    lead: "Logos stitched into polos, hats, jackets and bags — free digitizing on every order and no minimum order.",
  },
  "custom-hats-colorado-springs": {
    tile: "Embroidered and printed caps for crews, teams and brands.",
    lead: `Embroidered and printed caps for crews, teams and brands — no minimum order, about two weeks standard, and rush in as little as a week if you ask first.`,
  },
  "dtf-printing-colorado-springs": {
    tile: "Full-color transfers with no setup — ideal for small orders.",
    lead: `Full-color DTF prints pressed in-house — no minimum, no setup fees, and ready in ${FACTS.turnaround.dtf} from artwork approval.`,
  },
  // The two offer pages render from pages/offers.mjs; these lines feed the home tiles.
  fundraising: { tile: "Raise money with shirts: a bulk order for your event, or a free online store." },
  "print-on-demand": { tile: "Sell online with no inventory — we print and ship every order." },
  // The race-shirt guide (2026-12-01): an organizer's guide, not a service in
  // the menu. It states no minimum-order claim of its own, only the 24-shirt
  // screen-printing start and DTF below it.
  "custom-race-shirts-colorado-springs": {
    label: "Race shirts",
    photo: PHOTOS.backPrint,
    points: [
      { icon: "printer", title: "Printed in Colorado Springs", text: `Every race shirt is printed in our own shop in ${SHOP.city}. ${FACTS.pickup}, or we ship.` },
      { icon: "stack", title: `Screen printing from ${FACTS.screenFrom} shirts`, text: `The price per shirt drops as your race grows. Under ${FACTS.screenFrom}, we print with DTF, in full color with no setup.` },
      { icon: "palette", title: "Sponsor backs and full-color art", text: "One-color sponsor blocks screen print well; sponsor logos in their own colors print in full color with DTF." },
      { icon: "image", title: "A free mockup first", text: `Your design on the shirt within ${FACTS.mockupWithin} of confirming the details with you. Nothing prints until you approve it.` },
    ],
    rules: {
      title: `Screen printing from *${FACTS.screenFrom}* shirts.`,
      description: `Screen printing needs a screen made for each ink color, so it starts at ${FACTS.screenFrom} shirts — that's where it pays off. For a smaller run, we print with DTF: no screens, no setup, full color. Tell us your runner count and we'll recommend the right method.`,
      stats: [
        { figure: `${FACTS.screenFrom}+`, label: "shirts: screen printing" },
        { figure: `Under ${FACTS.screenFrom}`, label: "shirts: DTF, full color" },
        { figure: "10 min", label: "free digital mockup after confirming details" },
        { figure: "Same day", label: "we start your order once you approve the proof" },
      ],
    },
    faq: [
      { q: "How much do custom race shirts cost?", a: ["It depends on the number of shirts, the ink colors, the shirt and the print locations. Screen printing's setup is spread across the whole race, so the price per shirt drops as the count goes up. The <a href=\"/get-a-quote#quote\">instant-price form</a> shows your price as you go."] },
      { q: "Is there a minimum for race shirts?", a: [`Screen printing starts at ${FACTS.screenFrom} shirts. For a smaller run we print with DTF, in full color with no setup.`] },
      { q: "How long do race shirts take?", a: [`Most screen-print orders are ready in ${FACTS.turnaround.screen} and DTF orders in ${FACTS.turnaround.dtf}, from when you approve your artwork. For a screen-printed race, order about three weeks before you need the shirts. Need it sooner? Call or text before you order — rush is often possible.`] },
      { q: "Can you print on performance shirts?", a: ["Yes — DTF prints on polyester, blends and many performance fabrics. Tell us which shirt you want and we'll confirm the best way to print it on your mockup."] },
      { q: "Can you put our sponsors on the back?", a: ["Yes. Send each sponsor's logo — rough files are fine, we clean artwork up for free — and your mockup shows the full sponsor back before anything prints."] },
    ],
  },
  "dtf-vs-screen-printing": {
    lead: `Under ${FACTS.screenFrom} shirts, DTF is the better buy. From ${FACTS.screenFrom} up, screen printing is usually better value. ARK does both in-house — you don't have to choose.`,
  },
};

/** The paid-search landing pages (noindex): one service each, minimal chrome. */
export const PPC_PAGES = {
  "home-ppc": {},
  "custom-shirts-ppc": { service: "custom-shirts" },
  "custom-hoodies-ppc": { service: "custom-hoodies" },
  "custom-silk-screen-printing-ppc": { service: "custom-silk-screen-printing" },
  "custom-work-shirts": {
    service: "custom-shirts",
    photo: PHOTOS.business,
    points: [
      { icon: "buildings", title: "Reorders that match", text: "A reorder starts from your approved proof — the same logo, ink colors and placement as the first run." },
      { icon: "needle", title: "Printed or embroidered", text: "A printed left-chest logo or a stitched one — both done in-house." },
      { icon: "tShirt", title: "No minimum order", text: "Outfit two new hires or the whole crew." },
      { icon: "image", title: "A free mockup first", text: "Your design is on the garment within 10 minutes of confirming the details with you — free, no commitment required. Nothing prints until you approve it." },
    ],
    uses: ["Contractors & trades", "Restaurants & cafés", "Shops & salons", "Offices & clinics", "Event staff"],
  },
};
