// The Expedition Discovery Foundation store: a sample storefront ARK made for
// Expedition Discovery Foundation (Dillon, Colorado; expeds.org), copied from
// the Colorado Farm to Table sample (../cftt).
//
// Every product comes in every colour its AS Colour garment does; render.js
// draws each one from the garment templates, so a swatch shows that colour
// with the prints on it. The bag works (it lives in the buyer's browser) and
// adds up pickup or shipping, but there's no checkout: it's a sample
// (STORE.sample in catalog.mjs), and the page makes no network requests.

import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  COLLECTIONS,
  DELIVERY,
  MAX_LINES,
  MAX_QUANTITY,
  ONE_SIZE,
  PRODUCTS,
  SIZE_UPCHARGE_CENTS,
  STORE,
  bagTotals,
  colourOf,
  deliveryKey,
  garmentLook,
  garmentOf,
  isLightGarment,
  lineKey,
  normaliseLine,
  priceRange,
  productById,
  productsIn,
  shippingCents,
  unitPriceCents,
  usd,
} from "./catalog.mjs";
import { drawGarment, preload } from "./render.js";
// The foundation's own logo, from the header of expeds.org (2026-12-16), and
// the same shapes in white for the dark mission panel.
import orgLogo from "./images/brand/expeds-logo.webp";
import orgLogoWhite from "./images/brand/expeds-logo-white.webp";
import { ArrowRight, Check, ChevronDown, Info, MapPin, Minus, Plus, ShoppingBag, Store as StoreIcon, Truck, X } from "./icons.jsx";

const BAG_KEY = "expeds_store_bag_v1";
const DELIVERY_KEY = "expeds_store_delivery_v1";
const CARD_SIZE = 720;
const DIALOG_SIZE = 1000;
const THUMB_SIZE = 200;

/** The swatches a card shows before "+N": its own colour first, then these. */
const CARD_COLOURS = {
  tee: ["navy", "white", "bone", "arctic-blue", "slate-blue", "petrol-blue", "sand", "army", "athletic-heather", "black"],
  hood: ["navy", "bone", "petrol-blue", "cobalt", "ecru", "army", "athletic-heather", "black"],
  carrie: ["cream", "navy", "liberty", "bone", "petrol-blue", "army", "black"],
};
const CARD_SWATCHES = 7;

const SIDE_LABEL = { front: "Front", back: "Back" };
const otherSide = (side) => (side === "front" ? "back" : "front");

const money = (cents) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

function readStored(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or storage turned off: the bag still works for this visit.
  }
}

function readBag() {
  const stored = readStored(BAG_KEY, []);
  return Array.isArray(stored) ? stored.map(normaliseLine).filter(Boolean).slice(0, MAX_LINES) : [];
}

function cardColours(product, selected) {
  const garment = garmentOf(product);
  const ids = [selected, ...(CARD_COLOURS[product.garment] ?? [])];
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    const colour = colourOf(product, id);
    if (!colour || seen.has(id)) continue;
    seen.add(id);
    out.push(colour);
    if (out.length === CARD_SWATCHES) break;
  }
  return out.length ? out : garment.colours.slice(0, CARD_SWATCHES);
}


// ── Pieces ─────────────────────────────────────────────────────────────────

function Garment({ product, colour, side, size, className = "", label }) {
  const ref = useRef(null);
  const look = garmentLook(product, colour, side);
  const key = JSON.stringify(look);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    drawGarment(canvas, look)
      .then((drawn) => {
        if (drawn) canvas.classList.add("is-drawn");
      })
      .catch(() => {});
  }, [key, size]);
  return <canvas ref={ref} width={size} height={size} className={`garment ${className}`} role="img" aria-label={label} />;
}

function swatchStyle(colour) {
  return colour.trim ? { background: `linear-gradient(135deg, ${colour.hex} 0 50%, ${colour.trim} 50% 100%)` } : { background: colour.hex };
}

function Swatch({ colour, selected, onSelect, small = false }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={colour.name}
      title={colour.name}
      className={`swatch${small ? " swatch-sm" : ""}${isLightGarment(colour.hex) ? " swatch-light" : ""}`}
      style={swatchStyle(colour)}
      onClick={onSelect}
    >
      {selected && <Check size={small ? 12 : 14} className="swatch-check" aria-hidden="true" />}
    </button>
  );
}

function Stepper({ value, onChange, label, min = 1, max = MAX_QUANTITY }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="One fewer">
        <Minus size={16} aria-hidden="true" />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="One more">
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

const DELIVERY_ICONS = { store: StoreIcon, event: MapPin, ship: Truck };
function DeliveryIcon({ name, size = 20 }) {
  const Icon = DELIVERY_ICONS[name] ?? StoreIcon;
  return <Icon size={size} aria-hidden="true" />;
}

function priceLabel(product) {
  const { min, max } = priceRange(product);
  return min === max ? money(min) : `From ${money(min)}`;
}

function ProductCard({ product, colour, onColour, onOpen, onQuickAdd }) {
  const garment = garmentOf(product);
  const [flipped, setFlipped] = useState(false);
  const side = flipped ? otherSide(product.cardView) : product.cardView;
  const current = colourOf(product, colour);
  const swatches = cardColours(product, colour);
  const more = garment.colours.length - swatches.length;
  const oneSize = garment.sizes.length === 1;
  return (
    <article className="card">
      <button
        type="button"
        className="card-media"
        onClick={() => onOpen(product.id, colour)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setFlipped(true)}
        onPointerLeave={() => setFlipped(false)}
        aria-label={`${product.name} in ${current.name}: see colors${oneSize ? "" : " and sizes"}`}
      >
        <Garment product={product} colour={colour} side={side} size={CARD_SIZE} label={`${product.name}, ${current.name}, ${side}`} />
        <span className={`flag${product.collection === "mission" ? " flag-winner" : ""}`}>{product.collection === "mission" ? "The mission" : "Everyday"}</span>
        <span className="card-side">{SIDE_LABEL[side]}</span>
      </button>
      <div className="card-body">
        <p className="eyebrow">
          {garment.label} {garment.style}
        </p>
        <h3 className="card-title">{product.name}</h3>
        <p className="card-blurb">{product.blurb}</p>
        <div className="card-colours">
          <div className="swatches" role="radiogroup" aria-label={`${product.name} color`}>
            {swatches.map((c) => (
              <Swatch key={c.id} colour={c} selected={c.id === colour} onSelect={() => onColour(product.id, c.id)} small />
            ))}
            {more > 0 && (
              <button type="button" className="swatch-more" onClick={() => onOpen(product.id, colour)} aria-label={`See all ${garment.colours.length} colors`}>
                +{more}
              </button>
            )}
          </div>
          <p className="card-colour">
            {current.name}
            <span> · {garment.colours.length} colors</span>
          </p>
        </div>
        <div className="card-foot">
          <p className="card-price">{priceLabel(product)}</p>
          {oneSize ? (
            <button type="button" className="btn btn-plum" onClick={() => onQuickAdd(product.id, colour)}>
              <ShoppingBag size={16} aria-hidden="true" /> Add to bag
            </button>
          ) : (
            <button type="button" className="btn btn-plum" onClick={() => onOpen(product.id, colour)}>
              Choose size <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// ── The store ──────────────────────────────────────────────────────────────

function Store() {
  const [bag, setBag] = useState(readBag);
  const [delivery, setDelivery] = useState(() => deliveryKey(readStored(DELIVERY_KEY, "ship")));
  const [collection, setCollection] = useState("all");
  const [colours, setColours] = useState(() => Object.fromEntries(PRODUCTS.map((p) => [p.id, p.colour])));
  const [pick, setPick] = useState(null); // { productId, colour, side, size, quantity }
  const [toast, setToast] = useState(null);
  const productDialog = useRef(null);
  const bagDialog = useRef(null);
  const toastTimer = useRef(0);

  const totals = bagTotals(bag, delivery);
  const products = productsIn(collection);

  useEffect(() => preload(), []);
  useEffect(() => writeStored(BAG_KEY, bag), [bag]);
  useEffect(() => writeStored(DELIVERY_KEY, delivery), [delivery]);

  // Dialogs: lock the page behind them, and tidy up however they close.
  useEffect(() => {
    const dialogs = [productDialog.current, bagDialog.current];
    const onClose = () => {
      if (!dialogs.some((d) => d?.open)) document.body.classList.remove("has-sheet");
      if (!productDialog.current?.open) setPick(null);
    };
    for (const d of dialogs) d?.addEventListener("close", onClose);
    return () => {
      for (const d of dialogs) d?.removeEventListener("close", onClose);
    };
  }, []);

  function showDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    document.body.classList.add("has-sheet");
  }

  function openBag() {
    clearTimeout(toastTimer.current);
    setToast(null);
    if (productDialog.current.open) productDialog.current.close();
    showDialog(bagDialog.current);
  }

  function closeOnBackdrop(event) {
    if (event.target === event.currentTarget) event.currentTarget.close();
  }

  function setCardColour(productId, colour) {
    setColours((all) => ({ ...all, [productId]: colour }));
  }

  function openProduct(productId, colour) {
    const product = productById(productId);
    const garment = garmentOf(product);
    setPick({ productId, colour, side: product.cardView, size: garment.sizes.length === 1 ? ONE_SIZE : "", quantity: 1 });
    showDialog(productDialog.current);
  }

  function updatePick(changes) {
    setPick((p) => ({ ...p, ...changes }));
    if (changes.colour && pick) setCardColour(pick.productId, changes.colour);
  }

  function showToast(message) {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }

  function addLine(productId, colour, size, quantity) {
    const line = normaliseLine({ productId, colour, size, quantity });
    if (!line) return false;
    const product = productById(productId);
    if (!bag.some((l) => l.key === line.key) && bag.length >= MAX_LINES) {
      showToast("Your bag is full.");
      return false;
    }
    setBag((lines) => {
      if (lines.some((l) => l.key === line.key)) return lines.map((l) => (l.key === line.key ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + quantity) } : l));
      return lines.length >= MAX_LINES ? lines : [...lines, line];
    });
    showToast(`Added ${quantity > 1 ? `${quantity} × ` : ""}${product.name}, ${colourOf(product, colour).name}${size === ONE_SIZE ? "" : `, ${size}`}`);
    return true;
  }

  function addPick() {
    if (!pick?.size) return;
    if (addLine(pick.productId, pick.colour, pick.size, pick.quantity)) productDialog.current.close();
  }

  function setLineQuantity(key, quantity) {
    setBag((lines) => lines.map((l) => (l.key === key ? { ...l, quantity } : l)));
  }

  function removeLine(key) {
    setBag((lines) => lines.filter((l) => l.key !== key));
  }

  function shopCollection(name) {
    setCollection(name);
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const picked = pick ? productById(pick.productId) : null;
  const pickedGarment = picked ? garmentOf(picked) : null;
  const pickedColour = picked ? colourOf(picked, pick.colour) : null;
  const pickedPrint = picked ? picked.prints[pick.side] : null;
  const pickedUnit = picked ? unitPriceCents(picked, pick.size || pickedGarment.sizes[0]) : 0;
  const upcharges = Object.entries(SIZE_UPCHARGE_CENTS).reduce((groups, [size, cents]) => {
    const g = groups.find((x) => x.cents === cents);
    if (g) g.sizes.push(size);
    else groups.push({ cents, sizes: [size] });
    return groups;
  }, []);

  return (
    <>
      <a className="skip" href="#shop">
        Skip to the shop
      </a>
      {STORE.sample && (
        <p className="sample-bar">
          <span className="sample-dot" aria-hidden="true" />
          Sample store for Expedition Discovery Foundation, made by ARK Screen Printing. Nothing can be bought here yet.
        </p>
      )}

      <header className="top">
        <div className="wrap top-inner">
          <a className="brand" href="#top" aria-label="Expedition Discovery Foundation Store, home">
            <img className="brand-logo" src={orgLogo} alt="" width="500" height="279" />
            <span className="brand-name">
              <span className="brand-kicker">Expedition Discovery Foundation</span>
              Store
            </span>
          </a>
          <nav className="nav" aria-label="Store">
            <a href="#shop">Shop</a>
            <a href="#mission">Mission</a>
            <a href="#delivery">Shipping</a>
            <a href="#faq">FAQ</a>
          </nav>
          <button type="button" className="bag-btn" onClick={openBag} aria-label={`Bag, ${totals.count} item${totals.count === 1 ? "" : "s"}`}>
            <ShoppingBag size={20} aria-hidden="true" />
            <span className="bag-label">Bag</span>
            {totals.count > 0 && <span className="bag-count">{totals.count}</span>}
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="wrap hero-inner">
            <div className="hero-copy">
              <img className="hero-logo hero-wordmark" src={orgLogo} alt="Expedition Discovery Foundation logo" width="500" height="279" />
              <div>
                <h1>
                  Enriching the lives of first responders &amp; wounded veterans through <em>adventure</em> and conservation.
                </h1>
                <p className="lede">
                  Nature-based expeditions for veterans and first responders, with the training and certifications to work in the whitewater industry. Dillon, Colorado.
                </p>
                <div className="hero-actions">
                  <button type="button" className="btn btn-gold btn-lg" onClick={() => shopCollection("all")}>
                    Shop the collection <ArrowRight size={18} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-ghost btn-lg" onClick={() => shopCollection("mission")}>
                    See the mission collection
                  </button>
                </div>
                <p className="hero-facts">Tees, hoodies and totes · Printed in Colorado · Shipped to your door</p>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-glow" />
              <Garment product={productById("mission-tee")} colour="navy" side="back" size={880} className="hero-tee" label="" />
              <Garment product={productById("logo-tote")} colour="cream" side="front" size={640} className="hero-tote" label="" />
            </div>
          </div>
        </section>

        <div className="ribbon" aria-label="Expedition Discovery Foundation's programs">
          <ul className="wrap">
            {["Whitewater Expedition Training", "Fly Fishing Expedition Program", "Family Expeditions", "Dillon, Colorado"].map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>

        <section id="shop" className="section shop" aria-labelledby="shop-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">The collection</p>
                <h2 id="shop-title">Shop Expedition Discovery Foundation</h2>
                <p className="section-lede">Pick any color the garment comes in. Each one shows the print as it comes out on that color.</p>
              </div>
              <div className="chips" role="group" aria-label="Show">
                {Object.entries(COLLECTIONS).map(([key, label]) => (
                  <button type="button" key={key} className="chip" aria-pressed={collection === key} onClick={() => setCollection(key)}>
                    {label}
                    <span className="chip-count">{productsIn(key).length}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} colour={colours[p.id]} onColour={setCardColour} onOpen={openProduct} onQuickAdd={(id, colour) => addLine(id, colour, ONE_SIZE, 1)} />
              ))}
            </div>
          </div>
        </section>

        <section id="mission" className="winners" aria-labelledby="mission-title">
          <div className="wrap winners-inner">
            <img className="winners-badge" src={orgLogoWhite} alt="Expedition Discovery Foundation logo" width="500" height="279" />
            <div className="winners-copy">
              <p className="eyebrow eyebrow-gold">Adventure and conservation</p>
              <h2 id="mission-title">The mission collection</h2>
              <p>
                Expedition Discovery Foundation uses nature-based whitewater expeditions to help veterans and first responders with PTSD, and gives participants the
                skills and certifications to work at a whitewater outfitter. The mission tee and hoodie carry the foundation&apos;s own words and its three programs:
                Whitewater Expedition Training, the Fly Fishing Expedition Program and Family Expeditions.
              </p>
              <button type="button" className="btn btn-gold" onClick={() => shopCollection("mission")}>
                Shop the mission collection <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        <section id="delivery" className="section" aria-labelledby="delivery-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow">Getting your order</p>
                <h2 id="delivery-title">Shipped to your door</h2>
              </div>
            </div>
            <div className="delivery-cards">
              {Object.entries(DELIVERY).map(([key, d]) => (
                <article className="delivery-card" key={key}>
                  <span className="delivery-icon">
                    <DeliveryIcon name={key} size={22} />
                  </span>
                  <h3>{d.label}</h3>
                  <p className="delivery-cost">{key === "ship" ? `From ${usd(shippingCents(1))}` : "Free"}</p>
                  <p>{d.sentence}</p>
                </article>
              ))}
              <article className="delivery-card">
                <span className="delivery-icon">
                  <Check size={22} aria-hidden="true" />
                </span>
                <h3>Printed for you</h3>
                <p className="delivery-cost">Made to order</p>
                <p>Each piece is printed in Colorado when you order it, in the size and color you pick.</p>
              </article>
              <article className="delivery-card">
                <span className="delivery-icon">
                  <StoreIcon size={22} aria-hidden="true" />
                </span>
                <h3>Every order gives back</h3>
                <p className="delivery-cost">Supports the foundation</p>
                <p>Part of every purchase goes to Expedition Discovery Foundation, a registered 501(c)(3) that helps first responders and veterans take part in fully funded educational expeditions.</p>
              </article>
            </div>
          </div>
        </section>

        <section id="faq" className="section faq" aria-labelledby="faq-title">
          <div className="wrap faq-inner">
            <div>
              <p className="eyebrow">Good to know</p>
              <h2 id="faq-title">Questions</h2>
            </div>
            <div className="faq-list">
              {[
                ["Where does my money go?", "Part of every purchase goes to Expedition Discovery Foundation, a registered 501(c)(3) in Dillon, Colorado, enriching the lives of first responders & wounded veterans through adventure and conservation."],
                [
                  "Why does the print change color?",
                  "On white, cream and pale garments the designs print in blue and black. On darker colors they print in one-color white, so they stay easy to read.",
                ],
                [
                  "What sizes do the tees come in?",
                  `XS to 5XL in the AS Colour Staple Tee, a regular fit in 5.3 oz combed cotton. ${upcharges.map((g) => `${g.sizes[0]}–${g.sizes[g.sizes.length - 1]} are ${usd(g.cents)} more`).join(", and ")}.`,
                ],
                [
                  "What sizes do the hoodies come in?",
                  "XS to 5XL in the AS Colour Stencil Hood, a regular-fit, cotton-rich anti-pill fleece with a lined hood and a kangaroo pocket. 2XL and up cost a little more, the same as the tees.",
                ],
                ["How big is the tote?", "The Carrie Tote is 16.5″ square with a 3.7″ gusset, in heavyweight 9.4 oz cotton canvas."],
                ["Who prints them?", "ARK Screen Printing in Colorado Springs prints every piece to order."],
                ["Can I order for a group?", `Yes. Add as many as you need to your bag, or call ARK at ${STORE.contact.phoneDisplay} for a larger order.`],
              ].map(([q, a]) => (
                <details key={q}>
                  <summary>
                    {q}
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap foot-inner">
          <img className="foot-logo" src={orgLogo} alt="Expedition Discovery Foundation logo" width="500" height="279" />
          <p>
            The Expedition Discovery Foundation name and logo belong to Expedition Discovery Foundation, Dillon, Colorado.
            <br />
            <a href={STORE.credit.href}>{STORE.credit.text}</a> · <a href={STORE.contact.phoneHref}>{STORE.contact.phoneDisplay}</a>
          </p>
        </div>
      </footer>

      <div className="toast-region" aria-live="polite">
        {toast && (
          <div className="toast">
            <Check size={18} aria-hidden="true" />
            <span>{toast}</span>
            <button type="button" onClick={openBag}>
              View bag
            </button>
          </div>
        )}
      </div>

      <dialog ref={productDialog} className="sheet product-sheet" aria-labelledby="product-title" onClick={closeOnBackdrop}>
        {picked && (
          <div className="product-layout">
            <div className="product-media">
              <div className="product-media-inner">
              <div className="stage">
                <Garment product={picked} colour={pick.colour} side={pick.side} size={DIALOG_SIZE} label={`${picked.name}, ${pickedColour.name}, ${pick.side}`} />
              </div>
              <div className="side-toggle" role="group" aria-label="Show the">
                {["front", "back"].map((side) => (
                  <button type="button" key={side} aria-pressed={pick.side === side} onClick={() => updatePick({ side })}>
                    {SIDE_LABEL[side]}
                  </button>
                ))}
              </div>
              {pickedPrint && (
                <p className="print-note">
                  {pickedPrint.place} print · {pickedPrint.size}
                </p>
              )}
              </div>
            </div>
            <div className="product-info">
              <button type="button" className="icon-btn sheet-close" onClick={() => productDialog.current.close()} aria-label="Close">
                <X size={22} aria-hidden="true" />
              </button>
              <p className="eyebrow">
                {pickedGarment.label} · {pickedGarment.style}
              </p>
              <h2 id="product-title">{picked.name}</h2>
              <p className="product-price">{money(pickedUnit)}</p>
              <p className="product-blurb">{picked.blurb}</p>

              <div className="opt">
                <p className="opt-label" id="colour-label">
                  Color <strong>{pickedColour.name}</strong>
                  <span>{pickedGarment.colours.length} colors</span>
                </p>
                <div className="swatch-grid" role="radiogroup" aria-labelledby="colour-label">
                  {pickedGarment.colours.map((c) => (
                    <Swatch key={c.id} colour={c} selected={c.id === pick.colour} onSelect={() => updatePick({ colour: c.id })} />
                  ))}
                </div>
                {!isLightGarment(pickedColour.hex) && <p className="hint">On this color the print is one-color white, so it stays easy to read.</p>}
              </div>

              {pickedGarment.sizes.length > 1 && (
                <div className="opt">
                  <p className="opt-label" id="size-label">
                    Size {pick.size && <strong>{pick.size}</strong>}
                  </p>
                  <div className="sizes" role="radiogroup" aria-labelledby="size-label">
                    {pickedGarment.sizes.map((s) => (
                      <button type="button" key={s} role="radio" aria-checked={pick.size === s} className="size" onClick={() => updatePick({ size: s })}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <p className="hint">{upcharges.map((g) => `${g.sizes[0]}–${g.sizes[g.sizes.length - 1]} +${usd(g.cents)}`).join(" · ")}</p>
                </div>
              )}

              <div className="opt opt-row">
                <p className="opt-label">Quantity</p>
                <Stepper value={pick.quantity} onChange={(quantity) => updatePick({ quantity })} label="Quantity" />
              </div>

              <div className="add-bar">
                <button type="button" className="btn btn-gold btn-block btn-lg" disabled={!pick.size} onClick={addPick}>
                  {pick.size ? (
                    <>
                      <ShoppingBag size={18} aria-hidden="true" /> Add to bag · {money(pickedUnit * pick.quantity)}
                    </>
                  ) : (
                    "Choose a size"
                  )}
                </button>
              </div>

              <ul className="facts">
                {pickedGarment.facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
                <li>Screen printed in Colorado Springs</li>
              </ul>
              <dl className="prints">
                {Object.entries(picked.prints).map(([side, p]) => (
                  <div key={side}>
                    <dt>{SIDE_LABEL[side]}</dt>
                    <dd>
                      {p.place} · {p.size}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}
      </dialog>

      <dialog ref={bagDialog} className="sheet bag-sheet" aria-labelledby="bag-title" onClick={closeOnBackdrop}>
        <div className="bag">
          <div className="bag-head">
            <h2 id="bag-title">Your bag</h2>
            <button type="button" className="icon-btn" onClick={() => bagDialog.current.close()} aria-label="Close">
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          {bag.length === 0 ? (
            <div className="bag-empty">
              <ShoppingBag size={36} aria-hidden="true" />
              <p>Your bag is empty.</p>
              <button
                type="button"
                className="btn btn-plum"
                onClick={() => {
                  bagDialog.current.close();
                  shopCollection("all");
                }}
              >
                Start shopping
              </button>
            </div>
          ) : (
            <>
              <ul className="lines">
                {bag.map((line) => {
                  const product = productById(line.productId);
                  const colour = colourOf(product, line.colour);
                  return (
                    <li className="line" key={line.key}>
                      <div className="line-thumb">
                        <Garment product={product} colour={line.colour} side="front" size={THUMB_SIZE} label={`${product.name}, ${colour.name}`} />
                      </div>
                      <div className="line-info">
                        <p className="line-name">{product.name}</p>
                        <p className="line-meta">
                          {colour.name}
                          {line.size === ONE_SIZE ? "" : ` · ${line.size}`} · {money(unitPriceCents(product, line.size))}
                        </p>
                        <div className="line-actions">
                          <Stepper value={line.quantity} onChange={(q) => setLineQuantity(line.key, q)} label={`${product.name} quantity`} />
                          <button type="button" className="link-btn" onClick={() => removeLine(line.key)}>
                            Remove
                          </button>
                        </div>
                      </div>
                      <p className="line-total">{money(line.quantity * unitPriceCents(product, line.size))}</p>
                    </li>
                  );
                })}
              </ul>

              <fieldset className="delivery">
                <legend>How you'll get it</legend>
                <div className="delivery-opts">
                  {Object.entries(DELIVERY).map(([key, d]) => (
                    <label className="delivery-opt" key={key}>
                      <input type="radio" name="delivery" value={key} checked={delivery === key} onChange={() => setDelivery(key)} />
                      <span className="delivery-opt-icon">
                        <DeliveryIcon name={key} />
                      </span>
                      <span className="delivery-opt-text">
                        <strong>{d.label}</strong>
                        <small>{d.short}</small>
                      </span>
                      <span className="delivery-opt-cost">{key === "ship" ? money(shippingCents(totals.count)) : "Free"}</span>
                    </label>
                  ))}
                </div>
                <p className="delivery-sentence">{DELIVERY[delivery].sentence}</p>
              </fieldset>

              <dl className="totals">
                <div>
                  <dt>
                    Subtotal · {totals.count} item{totals.count === 1 ? "" : "s"}
                  </dt>
                  <dd>{money(totals.subtotal)}</dd>
                </div>
                {delivery === "ship" && (
                  <div>
                    <dt>Shipping &amp; handling</dt>
                    <dd>{money(totals.shipping)}</dd>
                  </div>
                )}
                <div className="totals-total">
                  <dt>Total</dt>
                  <dd>{money(totals.total)}</dd>
                </div>
              </dl>
              <p className="tax-note">Sales tax is added at checkout.</p>

              {STORE.sample && (
                <div className="sample-note">
                  <Info size={18} aria-hidden="true" />
                  <p>
                    <strong>This is a sample store.</strong> Checkout opens once Expedition Discovery Foundation approves the designs and prices. Nothing is charged here.
                  </p>
                </div>
              )}
              <button type="button" className="btn btn-gold btn-block btn-lg" disabled>
                Checkout opens at launch
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Store />
  </StrictMode>,
);
