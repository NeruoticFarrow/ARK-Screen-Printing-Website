# site-src: how arkscreenprinting.com is built

The pages in `ark-site-review/` (the folder Netlify publishes) are **generated**. Edit the sources here, run the build and commit both.

```bash
npm install        # once: linkedom and sharp, for the migration and image tools
npm run build      # writes every page plus assets/site.css and assets/site.js
npm run check      # one H1, links and images resolve, SEO fields kept, analytics present
npm run images     # after adding a photo: WebP sizes + content/image-manifest.json
```

> ⚠️ **Don't hand-edit the generated `.html` files.** The next build overwrites them. Edit the content or template instead.

## Where things live

| What | File |
|---|---|
| Facts every page states: phone, address, hours, minimums, turnaround, Google rating | `lib/facts.mjs` |
| Photos the templates choose (real ARK work only) | `lib/media.mjs` |
| Look and feel: Verdara tokens, type, buttons, tiles | `lib/styles-base.mjs` (ported from the Studio pages), `lib/styles.mjs` (site additions) |
| Header, footer, `<head>` and analytics | `lib/layout.mjs` |
| Structured data: the one business (name, city and ZIP, phone, hours, areas, services) every page carries, and how each page's own blocks point at it | `lib/schema.mjs` |
| The areas the site serves (read from the service-areas page) | `lib/areas.mjs` |
| The files for AI tools, written by the build from the same facts: `/llms.txt` (what ARK is, key facts, pages, FAQ answers) and `/.well-known/ai.txt` (AI-use preferences; written to `well-known/ai.txt`, because Netlify may drop dot folders, and served at its standard address by `_redirects`) | `lib/ai-files.mjs` |
| Crawl rules and the sitemap (hand-edited; `npm run check` makes sure the sitemap lists exactly the indexable pages) | `ark-site-review/robots.txt`, `ark-site-review/sitemap.xml` |
| Shared sections: hero art, rules tile, steps, reviews, quote band | `lib/components.mjs` |
| Home page | `pages/home.mjs` |
| Service and paid-search pages | `pages/service.mjs` + `content/services.mjs` |
| Local pages (towns and Colorado Springs areas) | `pages/local.mjs` |
| About, FAQ, gallery, reviews, areas, quote, thank-you | `pages/simple.mjs` |
| Each page's own title, description, H1, local copy, FAQs and structured data | `content/pages/<slug>.json` (migrated once from the old pages by `migrate/extract.mjs`) |
| Reviews shown on the site: the owner's picks of real Google reviews, in the two-row ticker on every page with a reviews section | `content/reviews.json` |
| Live reviews on the Reviews page: the newest Google reviews from the owner's Starwall feed, read fresh in the browser by `assets/site.js` (never stored, per Google's terms); `""` turns it off and the picks above show instead | `REVIEWS_FEED` in `lib/facts.mjs` |
| The Google Ads conversion bridge and the thank-you conversion tags (byte for byte from the old site) | `content/conversion-bridge.js`, `content/thank-you-conversions.json` |
| The browser script | `assets/site.js` |
| The blog: articles from Ryze AI, its templates, and the webhook that receives them | `content/blog/<slug>.json`, `pages/blog.mjs`, `../netlify/functions/ryze-webhook.mjs` (see below) |

## The blog (articles from Ryze AI)

**How it works:**
- Ryze AI POSTs each article to `https://arkscreenprinting.com/api/ryze-webhook` (`netlify/functions/ryze-webhook.mjs`) with a bearer token.
- The function upserts it by slug: it commits `site-src/content/blog/<slug>.json`, and a copy of the featured image in `ark-site-review/images/blog/`, to `main` in one commit. Sending the same article again changes nothing.
- That commit makes Netlify rebuild. `pages/blog.mjs` writes `/blog`, `/blog/<slug>` and `sitemap-blog.xml` from the files.
- Only articles whose `status` is published (or missing) are shown. A draft or archived article stays in the repo but its page is removed at the next build.
- The article body is cleaned at build time: scripts, styles, forms, event handlers and iframes (other than YouTube, Vimeo and Loom) are removed, and its H1s become H2s.
- The blog pages are **not committed** (`.gitignore`): they are rebuilt from the JSON at every build. To remove an article, delete its JSON file.

**One-time setup:**

1. **Make a bearer token.** Use any long random string, for example from PowerShell: `-join ((1..48) | % { '{0:x}' -f (Get-Random -Max 16) })`.
2. **Make a GitHub token.** Under GitHub → *Settings → Developer settings → Fine-grained tokens*, create a token with access to **this repository only** and **Contents: Read and write**.
3. **Add both to Netlify.** Under *Site configuration → Environment variables*, add `RYZE_WEBHOOK_TOKEN` (the bearer token) and `GITHUB_TOKEN`, then redeploy.
4. **Fill in Ryze.**
   - Webhook URL: `https://arkscreenprinting.com/api/ryze-webhook`.
   - Bearer token: the same value as `RYZE_WEBHOOK_TOKEN`.
   - Blog URL: `https://arkscreenprinting.com/blog`.

## The RMPC season store (unlisted client store)

`https://arkscreenprinting.com/rmpc` is RMPC's 2027 season store, and it takes real orders. Its source is `stores/rmpc/` (see the README there); the build bundles it into `ark-site-review/rmpc.html`, and `_redirects` serves it at `/rmpc`.

- **Prices:** `stores/rmpc/catalog.mjs`. Tees $29.99, crewnecks $59.99, every size the same.
- **Delivery:** free event pickup, free store pickup at 4852 Saddle Ridge Dr, or shipping. Shipping follows the rule every client store uses (`stores/rules.mjs`, see `stores/README.md`): a $4.50 handling fee plus $8 for the first garment and $3 for each additional one, with the shipping part capped at $35.
- **Checkout:** the bag posts to `/api/rmpc/checkout` (`netlify/functions/rmpc-checkout.mjs`), which re-prices every line from the catalogue and opens Stripe Checkout in ARK's Stripe account. Stripe collects the buyer's details, sales tax (Stripe Tax) and the payment.
- **Orders:** `/api/rmpc/orders` (`netlify/functions/rmpc-orders.mjs`), password-protected: paid orders, the money, and the garments to print, with CSV downloads.
- **Order emails:** a Stripe webhook (`netlify/functions/stripe-webhook.mjs`, `/api/stripe-webhook`) emails each paid order through Resend, one email per address in `RMPC_ORDER_NOTIFICATION_EMAIL`. A GET on it shows which of its settings the live deploy has.
- **Netlify environment variables:** `STRIPE_SECRET_KEY` (ARK's Stripe key, not RMPC-only), `RMPC_ORDERS_PASSWORD`, and for the order emails `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY` and `RMPC_ORDER_NOTIFICATION_EMAIL` (optionally `RMPC_AUTOMATIC_TAX=off`).
- **What it doesn't do:** it inherits none of the site's analytics or quote conversion events, stays `noindex`, and its headers let it talk only to its own checkout.
- **Tests:** `npm test` (prices, checkout and the export).

## Google reviews and photos (Business Profile sync)

**How it works:**
- Each Netlify deploy runs `npm run netlify-build` (see `netlify.toml`), which pulls three things from the shop's Google Business Profile:
  - the **rating and review count**;
  - **every review, newest first, every star rating**;
  - **the photos you uploaded**. Customer photos are never fetched; they're the customer's copyright.
- `.github/workflows/weekly-rebuild.yml` triggers a deploy every Monday, so the site stays current.
- **Google's API rules allow only temporary copies (30 days at most).** So synced data lives in git-ignored folders (`site-src/.cache/`, `ark-site-review/images/gbp/`), is rebuilt on every deploy, and is never committed.
- Without credentials, or if Google is down, the site shows the committed reviews (`content/reviews.json`) and the last values in `lib/facts.mjs`.

**One-time setup (owner):**

1. **Request API access.** Use Google's [Business Profile API contact form](https://support.google.com/business/contact/api_default) and choose *Application for Basic API Access*.
   - Send it from an email that owns or manages the profile.
   - Google needs the profile verified for 60+ days, with the website listed on it.
   - Until approval, the API quota shows 0 in Google Cloud.
2. **Set up a Google Cloud project.** In [Google Cloud](https://console.cloud.google.com/), create a project and enable the Business Profile APIs:
   - *My Business Account Management API*;
   - *My Business Business Information API*;
   - *Google My Business API*.
3. **Create an OAuth client.**
   - Under *APIs & Services → OAuth consent screen*, set the app to **In production**. Testing-mode tokens expire after 7 days.
   - Under *Credentials*, create an **OAuth client ID** of type **Desktop app**.
4. **Get the remaining values.** On your own computer, in this repo, run:
   ```powershell
   $env:GBP_CLIENT_ID="…"; $env:GBP_CLIENT_SECRET="…"; npm run gbp:auth
   ```
   Then sign in with the Google account that owns the profile. The terminal prints `GBP_REFRESH_TOKEN`, `GBP_ACCOUNT_ID` and `GBP_LOCATION_ID`.
5. **Add the values to Netlify.** Put all five `GBP_*` values in *Site configuration → Environment variables*. Never put them in a file in this repo.
6. **Schedule the weekly rebuild.**
   - In Netlify, go to *Build & deploy → Build hooks* and add a hook for `main`.
   - Save its URL as the GitHub repository secret `NETLIFY_BUILD_HOOK`.
7. **Check the base directory.** Make sure Netlify's *Base directory* is empty, because `netlify.toml` lives at the repo root.

## Rules the templates follow

These come from the UX/CRO knowledge base in the ark-designer repo (`docs/knowledge/ux-cro/`, chapters 25 §11, 12 §4.5, 20 and 07).

- **Every page keeps its URL and SEO fields.** It keeps its title, description, canonical, robots, H1 and structured data. `npm run check` enforces this.
- **One business in the structured data.** Every page describes ARK once, from `lib/facts.mjs` (no street address, like the Google Business Profile: owner, 2026-11-28); a page's own Service, FAQ, breadcrumb and article blocks point at it by `@id`. `npm run check` fails on any other business name or address in the markup.
- **Search and AI tags on every page.** Robots rules that allow large image previews and full snippets (unless the page is noindex), Open Graph and Twitter titles, descriptions and a share image. Not added on purpose: meta keywords (search engines ignore it), hreflang (the site has one language), twitter:site (ARK has no X account).
- **First screen:** the service and the city in the H1 or lead, then **Get an instant quote**, **Call or text**, and the Google rating.
- **Local proof in plain sight:** rating, street address, hours, call and text.
- **Rules stated with the reason,** and the proof shown before the customer commits.
- **Paid-search pages (`*-ppc`, `custom-work-shirts`):**
  - noindex, no navigation;
  - the form on the page and the FAQ open;
  - a phone sticky CTA.
- **Real photos only.** No stock in the templates; no placeholder people.
- **Motion:**
  - the hero collage settles once and drifts on desktop;
  - the audience strip has a pause button;
  - everything is still under `prefers-reduced-motion`;
  - no preloaders.
- **Analytics are unchanged:** GA4 and the Ads config on every page, the quote-form conversion bridge, and the thank-you conversions. `site.js` also passes gclid/gbraid/wbraid/fbclid/UTM tags into the quote form, and records calls, texts and CTA clicks as analytics events (not as conversions).
