// The Ninjaleesa store: a print-on-demand merch store for Jaleesa Himka, the
// Colorado Springs ninja athlete, built by ARK on the Sue's Gift store
// (../suesgift), which came from the Best of the Springs one (../bots).
//
// Every product comes in every colour its AS Colour garment does, and in every
// logo colour that reads on it; render.js draws each one from the garment
// templates and her logo's two layers. The bag works (it lives in the buyer's
// browser) and adds up shipping, but there's no checkout: it's a sample
// (STORE.sample in catalog.mjs), and the page makes no network requests.

import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  COLLECTIONS,
  DELIVERY,
  INKS,
  MAX_LINES,
  MAX_QUANTITY,
  PRODUCTS,
  SIZE_UPCHARGE_CENTS,
  STORE,
  bagTotals,
  colourOf,
  deliveryKey,
  garmentLook,
  garmentOf,
  inkById,
  inkFor,
  inksFor,
  isLightGarment,
  normaliseLine,
  priceRange,
  productById,
  productsIn,
  shippingCents,
  sidesOf,
  unitPriceCents,
  usd,
} from "./catalog.mjs";
import { ART, drawGarment, preload } from "./render.js";
import { ArrowRight, Check, ChevronDown, Info, Minus, Plus, ShoppingBag, Store as StoreIcon, Truck, X } from "./icons.jsx";

const BAG_KEY = "ninjaleesa_store_bag_v1";
const CARD_SIZE = 720;
const DIALOG_SIZE = 1000;
const THUMB_SIZE = 200;

/** The swatches a card shows before "+N": its own colour first, then these. */
const CARD_COLOURS = {
  tee: ["black", "carolina-blue", "charity-pink", "coal", "white", "topaz", "bubblegum"],
  maple: ["coal", "black", "carolina-blue", "bubblegum", "charity-pink", "white", "atlantic"],
  tank: ["black", "white"],
  hood: ["black", "coal", "athletic-heather", "white", "navy", "petrol-blue", "bone"],
  ytee: ["black", "carolina-blue", "charity-pink", "pink", "white", "bright-royal", "gold"],
  yhood: ["black", "athletic-heather"],
};
const CARD_SWATCHES = 7;

const SIDE_LABEL = { front: "Front", back: "Back" };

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

/** Her logo drawn with CSS masks, in any two colours. */
function Logo({ word = "var(--chalk)", figure = word, className = "", label = "Ninjaleesa" }) {
  return (
    <span className={`logo ${className}`} role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : "true"}>
      <span className="logo-layer" style={{ WebkitMaskImage: `url(${ART.word})`, maskImage: `url(${ART.word})`, background: word }} />
      <span className="logo-layer" style={{ WebkitMaskImage: `url(${ART.figure})`, maskImage: `url(${ART.figure})`, background: figure }} />
    </span>
  );
}

function Garment({ product, colour, ink, side, size, className = "", label }) {
  const ref = useRef(null);
  const look = garmentLook(product, colour, side, ink);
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

function Swatch({ colour, selected, onSelect, small = false }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={colour.name}
      title={colour.name}
      className={`swatch${small ? " swatch-sm" : ""}${isLightGarment(colour.hex) ? " swatch-light" : ""}`}
      style={{ background: colour.hex }}
      onClick={onSelect}
    >
      {selected && <Check size={small ? 12 : 14} className="swatch-check" aria-hidden="true" />}
    </button>
  );
}

function InkSwatch({ ink, selected, onSelect }) {
  const style = ink.word === ink.figure ? { background: ink.word } : { background: `linear-gradient(135deg, ${ink.word} 0 55%, ${ink.figure} 55% 100%)` };
  return (
    <button type="button" role="radio" aria-checked={selected} className="ink" onClick={onSelect}>
      <span className="ink-dot" style={style} aria-hidden="true" />
      {ink.name}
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

function priceLabel(product) {
  const { min, max } = priceRange(product);
  return min === max ? money(min) : `From ${money(min)}`;
}

/** "2XL–3XL +$3 · 4XL–5XL +$5", for the sizes this garment has. */
function upchargeNote(sizes) {
  const groups = [];
  for (const [size, cents] of Object.entries(SIZE_UPCHARGE_CENTS)) {
    if (!sizes.includes(size)) continue;
    const g = groups.find((x) => x.cents === cents);
    if (g) g.sizes.push(size);
    else groups.push({ cents, sizes: [size] });
  }
  return groups.map((g) => `${g.sizes.length > 1 ? `${g.sizes[0]}–${g.sizes[g.sizes.length - 1]}` : g.sizes[0]} +${usd(g.cents)}`).join(" · ");
}

function ProductCard({ product, look, onLook, onOpen }) {
  const garment = garmentOf(product);
  const [flipped, setFlipped] = useState(false);
  const sides = sidesOf(product);
  const side = flipped && sides.length > 1 ? sides.find((s) => s !== product.cardView) : product.cardView;
  const current = colourOf(product, look.colour);
  const ink = inkFor(product, look.colour, look.ink);
  const swatches = cardColours(product, look.colour);
  const more = garment.colours.length - swatches.length;
  return (
    <article className="card">
      <button
        type="button"
        className="card-media"
        onClick={() => onOpen(product.id)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setFlipped(true)}
        onPointerLeave={() => setFlipped(false)}
        aria-label={`${product.name} in ${current.name} with a ${ink.name} logo: see colors and sizes`}
      >
        <Garment product={product} colour={look.colour} ink={ink.id} side={side} size={CARD_SIZE} label={`${product.name}, ${current.name}, ${ink.name} logo, ${side}`} />
        <span className="flag">{garment.fit}</span>
        {sides.length > 1 && <span className="card-side">{SIDE_LABEL[side]}</span>}
      </button>
      <div className="card-body">
        <h3 className="card-title">{product.name}</h3>
        <p className="card-blurb">{product.blurb}</p>
        <div className="swatches" role="radiogroup" aria-label={`${product.name} color`}>
          {swatches.map((c) => (
            <Swatch key={c.id} colour={c} selected={c.id === look.colour} onSelect={() => onLook(product.id, { colour: c.id })} small />
          ))}
          {more > 0 && (
            <button type="button" className="swatch-more" onClick={() => onOpen(product.id)} aria-label={`See all ${garment.colours.length} colors`}>
              +{more}
            </button>
          )}
        </div>
        <p className="card-meta">
          {current.name} · {ink.name} logo
        </p>
        <div className="card-foot">
          <p className="card-price">{priceLabel(product)}</p>
          <button type="button" className="btn btn-primary" onClick={() => onOpen(product.id)}>
            Choose size <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

// ── Motion ─────────────────────────────────────────────────────────────

const REDUCED_MOTION = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True once the element has scrolled into view (and stays true). Without
 *  IntersectionObserver, or with reduced motion, it's true from the start. */
function useInView(ref, margin = "0px 0px -12% 0px") {
  const [seen, setSeen] = useState(() => REDUCED_MOTION || typeof IntersectionObserver !== "function");
  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: margin },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return seen;
}

/** Fades and lifts its children in the first time they scroll into view. */
function Reveal({ as: Tag = "div", className = "", children, ...rest }) {
  const ref = useRef(null);
  const seen = useInView(ref);
  return (
    <Tag ref={ref} className={`reveal${seen ? " is-in" : ""} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** Counts up to `to` once it's in view. */
function CountUp({ to, suffix = "" }) {
  const ref = useRef(null);
  const seen = useInView(ref);
  const [n, setN] = useState(REDUCED_MOTION ? to : 0);
  useEffect(() => {
    if (!seen || REDUCED_MOTION) return setN(to);
    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 1100);
      setN(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, to]);
  return (
    <span ref={ref}>
      {n}
      {suffix}
    </span>
  );
}

/** The logo inks that read on the page itself, for the hero to cycle through. */
const HERO_INKS = inksFor("#0E1014");

/** Her logo, large, stepping through every logo color that reads on the page,
 *  with a readout of the one showing. Holds still for reduced motion. */
function HeroLogo() {
  const [i, setI] = useState(HERO_INKS.findIndex((ink) => ink.id === "teal"));
  useEffect(() => {
    if (REDUCED_MOTION) return;
    const t = setInterval(() => setI((n) => (n + 1) % HERO_INKS.length), 2200);
    return () => clearInterval(t);
  }, []);
  const ink = HERO_INKS[i];
  return (
    <>
      <h1 className="hero-logo-wrap">
        <Logo className="hero-logo" word={ink.word} figure={ink.figure} label="Ninjaleesa" />
      </h1>
      <p className="readout" aria-hidden="true">
        <span className="readout-dot" style={{ background: ink.word }} />
        Logo color · {ink.name}
      </p>
    </>
  );
}

/** The pieces the showcase fans out, from its centre. x/y are where each card
 *  lands (percent of the stage from its centre), m* the same on a phone, where
 *  only the first six show. */
const BURST = [
  { label: "Hoodie", product: "logo-hoodie", colour: "black", ink: "pink", side: "front", x: -33, y: -20, r: -12, mx: -24, my: -30, mr: -7 },
  { label: "Back-print tee", product: "back-tee", colour: "carolina-blue", ink: "white-black", side: "back", x: -11, y: -24, r: -5, mx: 24, my: -30, mr: 6 },
  { label: "Women's tee", product: "womens-tee", colour: "coal", ink: "teal-black", side: "front", x: 12, y: -23, r: 6, mx: -26, my: 0, mr: 4 },
  { label: "Racerback", product: "racerback", colour: "black", ink: "gold", side: "front", x: 33, y: -19, r: 12, mx: 26, my: 2, mr: -5 },
  { label: "Youth tee", product: "youth-tee", colour: "black", ink: "lime", side: "front", x: -34, y: 21, r: 9, mx: -22, my: 31, mr: 5 },
  { label: "Logo tee", product: "logo-tee", colour: "charity-pink", ink: "white", side: "front", x: 34, y: 22, r: -10, mx: 22, my: 31, mr: -6 },
  { label: "Youth hoodie", product: "youth-hoodie", colour: "athletic-heather", ink: "pink", side: "front", x: -12, y: 25, r: -4 },
  { label: "Logo tee", product: "logo-tee", colour: "white", ink: "teal-black", side: "front", x: 12, y: 25, r: 5 },
];

/** A collage of the gear that bursts out from her ninja in the middle, then
 *  drifts and leans toward the pointer. Every card opens that product. */
function Burst({ onOpen }) {
  const ref = useRef(null);
  const seen = useInView(ref, "0px 0px -20% 0px");
  const [settled, setSettled] = useState(REDUCED_MOTION);
  useEffect(() => {
    if (!seen || settled) return;
    const t = setTimeout(() => setSettled(true), 1700);
    return () => clearTimeout(t);
  }, [seen]);
  function lean(event) {
    if (REDUCED_MOTION || event.pointerType !== "mouse") return;
    const box = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--px", ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
    ref.current.style.setProperty("--py", ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
  }
  function rest() {
    ref.current.style.setProperty("--px", "0");
    ref.current.style.setProperty("--py", "0");
  }
  return (
    <section className="burst-wrap" aria-labelledby="burst-title">
      <div className="wrap">
        <div ref={ref} className={`burst${seen ? " is-burst" : ""}${settled ? " is-settled" : ""}`} onPointerMove={lean} onPointerLeave={rest}>
          <h2 id="burst-title" className="sr-only">
            The gear
          </h2>
          <span className="burst-ring" aria-hidden="true" />
          <span className="burst-ring" aria-hidden="true" />
          <span className="burst-ring" aria-hidden="true" />
          <div className="burst-core" aria-hidden="true">
            <span className="burst-figure" style={{ WebkitMaskImage: `url(${ART.figure})`, maskImage: `url(${ART.figure})` }} />
          </div>
          {BURST.map((b, i) => {
            const product = productById(b.product);
            const ink = inkFor(product, b.colour, b.ink);
            const colour = colourOf(product, b.colour);
            return (
              <button
                type="button"
                key={i}
                className="burst-card"
                style={{
                  "--x": b.x,
                  "--y": b.y,
                  "--r": `${b.r}deg`,
                  "--mx": b.mx ?? 0,
                  "--my": b.my ?? 0,
                  "--mr": `${b.mr ?? 0}deg`,
                  "--d": `${120 + i * 70}ms`,
                  "--depth": (i % 3) + 1,
                  "--fd": `${-i * 0.9}s`,
                }}
                onClick={() => onOpen(product.id)}
                aria-label={`${product.name} in ${colour.name} with a ${ink.name} logo`}
              >
                <span className="burst-float">
                  <span className="burst-face">
                    <span className="burst-media">
                      <Garment product={product} colour={b.colour} ink={ink.id} side={b.side} size={480} label="" />
                    </span>
                    <span className="burst-cap">
                      <span>{b.label}</span>
                      <span className="mono">{money(priceRange(product).min)}</span>
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── The store ──────────────────────────────────────────────────────────────

function Store() {
  const [bag, setBag] = useState(readBag);
  const [collection, setCollection] = useState("all");
  const [looks, setLooks] = useState(() => Object.fromEntries(PRODUCTS.map((p) => [p.id, { colour: p.colour, ink: p.ink }])));
  const [pick, setPick] = useState(null); // { productId, side, size, quantity }
  const [toast, setToast] = useState(null);
  const productDialog = useRef(null);
  const bagDialog = useRef(null);
  const toastTimer = useRef(0);
  const delivery = deliveryKey("ship");

  const totals = bagTotals(bag, delivery);
  const products = productsIn(collection);

  useEffect(() => preload(), []);
  useEffect(() => writeStored(BAG_KEY, bag), [bag]);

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

  /** Changes a product's colour or ink. A colour its ink doesn't read on
   *  moves the ink to one that does. */
  function setLook(productId, changes) {
    const product = productById(productId);
    setLooks((all) => {
      const next = { ...all[productId], ...changes };
      next.ink = inkFor(product, next.colour, next.ink).id;
      return { ...all, [productId]: next };
    });
  }

  function openProduct(productId) {
    const product = productById(productId);
    const garment = garmentOf(product);
    setPick({ productId, side: product.cardView, size: garment.sizes.length === 1 ? garment.sizes[0] : "", quantity: 1 });
    showDialog(productDialog.current);
  }

  function updatePick(changes) {
    setPick((p) => ({ ...p, ...changes }));
  }

  function showToast(message) {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }

  function addLine(productId, colour, ink, size, quantity) {
    const line = normaliseLine({ productId, colour, ink, size, quantity });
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
    showToast(`Added ${quantity > 1 ? `${quantity} × ` : ""}${product.name}, ${colourOf(product, colour).name}, ${inkById(ink).name} logo, ${size}`);
    return true;
  }

  function addPick() {
    if (!pick?.size) return;
    const look = looks[pick.productId];
    if (addLine(pick.productId, look.colour, look.ink, pick.size, pick.quantity)) productDialog.current.close();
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
  const pickedLook = picked ? looks[picked.id] : null;
  const pickedGarment = picked ? garmentOf(picked) : null;
  const pickedColour = picked ? colourOf(picked, pickedLook.colour) : null;
  const pickedInk = picked ? inkFor(picked, pickedLook.colour, pickedLook.ink) : null;
  const pickedInks = picked ? inksFor(pickedColour.hex) : [];
  const pickedSides = picked ? sidesOf(picked) : [];
  const pickedPrint = picked ? picked.prints[pick.side] : null;
  const pickedUnit = picked ? unitPriceCents(picked, pick.size || pickedGarment.sizes[0]) : 0;
  const pickedUpcharges = picked ? upchargeNote(pickedGarment.sizes) : "";

  const teal = inkById("teal");
  const pink = inkById("pink");

  return (
    <>
      <a className="skip" href="#shop">
        Skip to the shop
      </a>
      {STORE.sample && (
        <p className="sample-bar">
          <span className="sample-dot" aria-hidden="true" />
          Sample store for Jaleesa Himka, made by ARK Screen Printing. Nothing can be bought here yet.
        </p>
      )}

      <header className="top">
        <div className="wrap top-inner">
          <a className="brand" href="#top" aria-label="Ninjaleesa Merch, home">
            <Logo className="brand-logo" word="var(--chalk)" figure="var(--teal)" label="" />
            <span className="brand-name">Merch</span>
          </a>
          <nav className="nav" aria-label="Store">
            <a href="#shop">Shop</a>
            <a href="#inks">Logo colors</a>
            <a href="#shipping">Shipping</a>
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
          <div className="hero-glow" aria-hidden="true" />
          <div className="wrap hero-inner">
            <HeroLogo />
            <p className="hero-title">
              Merch from the youngest woman to clear the <em>Jumping Spider</em>.
            </p>
            <p className="lede">
              Jaleesa Himka is the Colorado Springs ninja who ran American Ninja Warrior seasons 15 to 17. Pick the shirt, pick the logo color, and it's
              printed just for you.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => shopCollection("all")}>
                <span>Shop the merch</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={() => shopCollection("youth")}>
                Youth sizes
              </button>
            </div>
          </div>
        </section>

        <Burst onOpen={openProduct} />

        <div className="wrap">
          <dl className="metrics">
            <Reveal>
              <dt className="mono">
                <CountUp to={75} />
              </dt>
              <dd>Tee colors</dd>
            </Reveal>
            <Reveal style={{ "--rd": "90ms" }}>
              <dt className="mono">
                <CountUp to={INKS.length} />
              </dt>
              <dd>Logo colors</dd>
            </Reveal>
            <Reveal style={{ "--rd": "180ms" }}>
              <dt className="mono">
                <CountUp to={1} />
              </dt>
              <dd>Shirt minimum</dd>
            </Reveal>
          </dl>
        </div>

        <section id="shop" className="section shop" aria-labelledby="shop-title">
          <div className="wrap">
            <Reveal className="section-head">
              <div>
                <h2 id="shop-title">
                  Shop the <em>gear</em>
                </h2>
                <p className="section-lede">Every color the garment comes in, and every logo color that reads on it. What you see is how it prints.</p>
              </div>
              <div className="tabs" role="group" aria-label="Show">
                {Object.entries(COLLECTIONS).map(([key, label]) => (
                  <button type="button" key={key} className="tab" aria-pressed={collection === key} onClick={() => setCollection(key)}>
                    {label}
                    <span className="tab-count">{productsIn(key).length}</span>
                  </button>
                ))}
              </div>
            </Reveal>
            <div className="grid">
              {products.map((p, i) => (
                <Reveal key={p.id} className="grid-cell" style={{ "--rd": `${(i % 3) * 80}ms` }}>
                  <ProductCard product={p} look={looks[p.id]} onLook={setLook} onOpen={openProduct} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="inks" className="inks-band" aria-labelledby="inks-title">
          <div className="wrap inks-inner">
            <Reveal className="inks-copy">
              <h2 id="inks-title">
                Your logo, <em>your color</em>.
              </h2>
              <p>
                The same NINJALEESA logo in all the colors her fans already know: metallic silver and gold, neon pink, yellow, lime and teal, plain white or black, or two-color
                with a black ninja. Pick one on any product. Colors that wouldn't show up on your shirt are hidden for you.
              </p>
            </Reveal>
            <Reveal as="ul" className="inks-wall">
              {INKS.map((ink, i) => (
                <li key={ink.id} className={ink.figure === "#141414" ? "on-light" : ""} style={{ "--i": i }}>
                  <Logo word={ink.word} figure={ink.figure} label={`${ink.name} logo`} />
                  <span>{ink.name}</span>
                </li>
              ))}
            </Reveal>
          </div>
        </section>

        <section id="shipping" className="section" aria-labelledby="shipping-title">
          <div className="wrap">
            <Reveal className="section-head">
              <div>
                <h2 id="shipping-title">
                  Made <em>when you order it</em>.
                </h2>
              </div>
            </Reveal>
            <div className="how">
              <Reveal as="article" className="how-card">
                <span className="well">
                  <Check size={20} aria-hidden="true" />
                </span>
                <h3>Printed to order</h3>
                <p>ARK prints every piece in Colorado Springs when it's ordered, one shirt or fifty. No minimums, no sold-out sizes.</p>
              </Reveal>
              <Reveal as="article" className="how-card" style={{ "--rd": "100ms" }}>
                <span className="well">
                  <Truck size={20} aria-hidden="true" />
                </span>
                <h3>Shipped to your door</h3>
                <p>{DELIVERY.ship.sentence}</p>
                <p className="how-cost mono">From {usd(shippingCents(1))}</p>
              </Reveal>
              <Reveal as="article" className="how-card" style={{ "--rd": "200ms" }}>
                <span className="well">
                  <StoreIcon size={20} aria-hidden="true" />
                </span>
                <h3>No stock to hold</h3>
                <p>Jaleesa never buys inventory up front or packs boxes. ARK builds and runs the store, and she keeps the margin on every piece.</p>
              </Reveal>
            </div>

            <Reveal className="dispatch">
              <div className="dispatch-copy">
                <p className="dispatch-title">
                  Rep the ninja. <em>Pick your colors.</em>
                </p>
                <dl className="dispatch-stats">
                  <div>
                    <dt className="mono">{PRODUCTS.length}</dt>
                    <dd>Pieces</dd>
                  </div>
                  <div>
                    <dt className="mono">{INKS.length}</dt>
                    <dd>Logo colors</dd>
                  </div>
                  <div>
                    <dt className="mono">{money(Math.min(...PRODUCTS.map((p) => priceRange(p).min)))}</dt>
                    <dd>Starting at</dd>
                  </div>
                </dl>
              </div>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => shopCollection("all")}>
                <span>Shop the merch</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            </Reveal>
          </div>
        </section>

        <section id="faq" className="section faq" aria-labelledby="faq-title">
          <div className="wrap faq-inner">
            <Reveal as="h2" id="faq-title">
              Questions<em>?</em>
            </Reveal>
            <div className="faq-list">
              {[
                ["Can I order now?", "Not yet. This is a sample for Jaleesa to review. Once she approves the designs and prices, the bag checks out for real."],
                ["How long does an order take?", "Each order is printed when it comes in, then shipped. ARK will confirm the turnaround before the store opens."],
                [
                  "What sizes are there?",
                  "Adult tees and hoodies run XS to 5XL (2XL–3XL are $3 more, 4XL–5XL $5 more). The women's Maple tee runs XS to 3XL, the racerback XS to 2XL. Youth tees come in 8 to 16 and youth hoodies 8 to 12.",
                ],
                ["Why can't I pick every logo color on every shirt?", "A logo color only shows up when it stands out from the shirt, so silver on white or a black ninja on a black hoodie is hidden. Every color that reads is there."],
                ["What are the shirts?", "AS Colour blanks: the Staple tee, Wo's Maple tee and Mali racerback, the Stencil hood, and the Youth Staple tee and Youth Relax hood. Soft, heavy cotton that holds a print."],
                ["Who prints them?", "ARK Screen Printing, in Colorado Springs."],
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
          <Logo className="foot-logo" word="var(--chalk)" figure={pink.word} label="" />
          <p>
            Ninjaleesa and its logo belong to Jaleesa Himka.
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
              <div className="stage">
                <Garment
                  product={picked}
                  colour={pickedLook.colour}
                  ink={pickedInk.id}
                  side={pick.side}
                  size={DIALOG_SIZE}
                  label={`${picked.name}, ${pickedColour.name}, ${pickedInk.name} logo, ${pick.side}`}
                />
              </div>
              {pickedSides.length > 1 && (
                <div className="side-toggle" role="group" aria-label="Show the">
                  {pickedSides.map((side) => (
                    <button type="button" key={side} aria-pressed={pick.side === side} onClick={() => updatePick({ side })}>
                      {SIDE_LABEL[side]}
                    </button>
                  ))}
                </div>
              )}
              <p className="print-note">{pickedPrint ? `${pickedPrint.place} print · ${pickedPrint.size}` : "No print on this side"}</p>
            </div>
            <div className="product-info">
              <button type="button" className="icon-btn sheet-close" onClick={() => productDialog.current.close()} aria-label="Close">
                <X size={22} aria-hidden="true" />
              </button>
              <p className="eyebrow">
                {pickedGarment.label} {pickedGarment.style}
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
                    <Swatch key={c.id} colour={c} selected={c.id === pickedColour.id} onSelect={() => setLook(picked.id, { colour: c.id })} />
                  ))}
                </div>
              </div>

              <div className="opt">
                <p className="opt-label" id="ink-label">
                  Logo color <strong>{pickedInk.name}</strong>
                  <span>
                    {pickedInks.length} of {INKS.length} show on {pickedColour.name}
                  </span>
                </p>
                <div className="ink-grid" role="radiogroup" aria-labelledby="ink-label">
                  {pickedInks.map((ink) => (
                    <InkSwatch key={ink.id} ink={ink} selected={ink.id === pickedInk.id} onSelect={() => setLook(picked.id, { ink: ink.id })} />
                  ))}
                </div>
              </div>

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
                {pickedUpcharges && <p className="hint">{pickedUpcharges}</p>}
              </div>

              <div className="opt opt-row">
                <p className="opt-label">Quantity</p>
                <Stepper value={pick.quantity} onChange={(quantity) => updatePick({ quantity })} label="Quantity" />
              </div>

              <div className="add-bar">
                <button type="button" className="btn btn-primary btn-block btn-lg" disabled={!pick.size} onClick={addPick}>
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
                <li>Printed to order in Colorado Springs</li>
              </ul>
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
                className="btn btn-primary"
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
                  const ink = inkById(line.ink);
                  return (
                    <li className="line" key={line.key}>
                      <div className="line-thumb">
                        <Garment product={product} colour={line.colour} ink={line.ink} side="front" size={THUMB_SIZE} label={`${product.name}, ${colour.name}`} />
                      </div>
                      <div className="line-info">
                        <p className="line-name">{product.name}</p>
                        <p className="line-meta">
                          {colour.name} · {ink.name} logo · {line.size} · {money(unitPriceCents(product, line.size))}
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

              <div className="ship-row">
                <Truck size={20} aria-hidden="true" />
                <span>
                  <strong>{DELIVERY.ship.label}</strong>
                  <small>{DELIVERY.ship.short}</small>
                </span>
              </div>

              <dl className="totals">
                <div>
                  <dt>
                    Subtotal · {totals.count} item{totals.count === 1 ? "" : "s"}
                  </dt>
                  <dd>{money(totals.subtotal)}</dd>
                </div>
                <div>
                  <dt>Shipping &amp; handling</dt>
                  <dd>{money(totals.shipping)}</dd>
                </div>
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
                    <strong>This is a sample store.</strong> Checkout opens once Jaleesa approves the designs and prices. Nothing is charged here.
                  </p>
                </div>
              )}
              <button type="button" className="btn btn-primary btn-block btn-lg" disabled>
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
