// The FAQ page: the print shop's own questions, for people ordering screen
// printing, DTF or embroidery in Colorado Springs. The migrated page had the
// online designer's FAQ instead (self-serve checkout, accounts, wholesale) —
// replaced at the owner's request, 2026-10-16. The answers keep the owner's
// wording where it still holds (inks, colours, seams, returns) and take every
// number from facts.mjs. No shipping prices here: those belong to the designer
// and the print-on-demand page.

import { APP, FACTS, SHOP } from "../lib/facts.mjs";
import { esc } from "../lib/html.mjs";

const phone = `<a href="${esc(SHOP.phoneHref)}">${esc(SHOP.phoneDisplay)}</a>`;
const text = `<a href="${esc(SHOP.smsHref)}">${esc(SHOP.phoneDisplay)}</a>`;

export const FAQ_GROUPS = [
  {
    title: "Ordering and price",
    items: [
      { q: "How do I get a price?", a: [`Fill in our <a href="/get-a-quote#quote">instant-price form</a> — your price shows as you go, and it takes about two minutes. ${FACTS.mockupPromise} Rather talk first? Text ${text} (preferred), or call ${phone}.`] },
      { q: "Is there a minimum order?", a: [`No minimum order. Screen printing starts at ${FACTS.screenFrom} shirts — that's where making a screen for each ink color pays off. Under ${FACTS.screenFrom}, we print with DTF: full color, no setup, even for a single shirt.`] },
      { q: "Is the mockup really free?", a: [`Yes. ${FACTS.mockupPromise} Tweak it until it's right.`] },
      { q: "How do I pay, and when does printing start?", a: [`Once the details are set, we send an invoice. Approve your mockup and pay the invoice, and we start your order ${FACTS.printStart} — ${FACTS.sameDayWork}.`] },
      { q: "How long will my order take?", a: [`Screen printing takes ${FACTS.turnaround.screen}, DTF ${FACTS.turnaround.dtf} and embroidery ${FACTS.turnaround.embroidery} from when you approve your artwork. ${FACTS.turnaround.rush}.`] },
    ],
  },
  {
    title: "Printing",
    items: [
      { q: "Screen printing or DTF — which do I need?", a: [`Screen printing gives the most durable, vibrant print and the lowest price per shirt from ${FACTS.screenFrom}. DTF suits smaller orders and full-color artwork, with no setup. Not sure? We'll recommend one after you share your order details — or read <a href="/dtf-vs-screen-printing">DTF vs screen printing</a>.`] },
      { q: "What inks do you use?", a: [`${FACTS.inks} — the best inks on the market for what each one does.`] },
      { q: "Can you match Pantone colors?", a: ["Yes — we custom-mix inks to match Pantone colors for brand consistency. Tell us the colors with your order details."] },
      { q: "How many colors can my design have?", a: ["Our manual presses print up to six spot colors, and more with simulated process and CMYK prints. Full-color designs can also print with DTF."] },
      { q: "Can you print over seams, zippers or pockets?", a: ["Yes — it's a matter of planning for them before we print. Tell us where you want the print and we'll confirm the placement on your mockup."] },
      { q: "Do you do embroidery?", a: [`Yes — hats, polos, jackets and more, in about ${FACTS.turnaround.embroidery}. See <a href="/custom-embroidery">custom embroidery</a>.`] },
    ],
  },
  {
    title: "Artwork",
    items: [
      { q: "What artwork should I send?", a: [`High-resolution (300 dpi or more) PNG or JPEG files, or SVG vectors. For the cleanest print, send a PNG or SVG with a transparent background. Here are our <a href="${esc(APP.artwork)}">artwork guidelines (PDF)</a>.`] },
      { q: "My artwork is rough — can you help?", a: ["Yes, free. Send a sketch, a photo or a rough logo and we'll clean it up for print — you'll see it on your mockup before anything prints."] },
    ],
  },
  {
    title: "Pickup and your order",
    items: [
      // Added 2026-11-28 for search and AI answers ("screen printing near
      // Monument"): where the shop is and which areas have their own page.
      { q: "Where are you, and which areas do you serve?", a: [`We're in ${SHOP.cityLine}, and we print for teams, schools, businesses and groups across the Pikes Peak region and the Front Range — Monument, Falcon, Fountain, Woodland Park, Pueblo, Canon City, Castle Rock, Parker and the south Denver suburbs. ${FACTS.pickup} in ${SHOP.city}, or we ship anywhere in the US. See all <a href="/service-areas">service areas</a>.`] },
      { q: "Can I pick up my order?", a: [`${FACTS.pickup} in ${SHOP.city}, or we can ship your order — tell us which when you share your order details.`] },
      { q: "What if something's wrong with my order?", a: [`${FACTS.guarantee} Every order is printed to your design, so we can't take returns for a change of mind — but if something arrives wrong or defective, text ${text} (preferred) or call ${phone} and we'll fix it.`] },
      { q: "Can everyone in my group order and pay for their own?", a: [`Yes — with a free online store, each person picks their size and pays, and we print every order. See <a href="/print-on-demand">print on demand</a>, or <a href="/fundraising">fundraising</a> if you're raising money.`] },
    ],
  },
];

export const FAQ_ITEMS = FAQ_GROUPS.flatMap((g) => g.items);
