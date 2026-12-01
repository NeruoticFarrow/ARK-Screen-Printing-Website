// Builds the Ninjaleesa store into
// ark-site-review/ninjaleesa.html: app.jsx with React, the styles,
// fonts, garment templates and artwork bundled into one self-contained page
// that makes no requests at all. site-src/build.mjs runs it.
//
// The output is deterministic, so CI can check the committed page is current.

import fs from "node:fs";
import path from "node:path";
import * as esbuild from "esbuild";
import { ROBOTS, STORE } from "./catalog.mjs";

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

export const STORE_HEAD = {
  title: "Ninjaleesa Merch · Sample store",
  description: "A sample print-on-demand store for Jaleesa Himka (Ninjaleesa): tees, tanks and hoodies in adult, women's and youth sizes, in every color and logo color, printed to order in Colorado Springs by ARK Screen Printing.",
  canonical: `https://arkscreenprinting.com${STORE.path}`,
};

const escapeAttr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const escapeText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export async function buildNinjaleesaStore(outFile) {
  const result = await esbuild.build({
    entryPoints: [path.join(HERE, "entry.js")],
    bundle: true,
    write: false,
    outdir: "out",
    format: "esm",
    target: ["es2020"],
    minify: true,
    legalComments: "inline",
    jsx: "automatic",
    loader: { ".jsx": "jsx", ".webp": "dataurl", ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "warning",
  });
  const js = result.outputFiles.find((f) => f.path.endsWith(".js"))?.text;
  const css = result.outputFiles.find((f) => f.path.endsWith(".css"))?.text;
  if (!js || !css) throw new Error("ninjaleesa store: esbuild produced no script or stylesheet");
  // Inline <script>/<style> must not contain their own closing tags.
  if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error("ninjaleesa store: bundle contains a closing tag");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="${ROBOTS}" />
    <meta name="description" content="${escapeAttr(STORE_HEAD.description)}" />
    <meta name="theme-color" content="#0e0e10" />
    <title>${escapeText(STORE_HEAD.title)}</title>
    <link rel="canonical" href="${STORE_HEAD.canonical}" />
    <style>${css.trim()}</style>
  </head>
  <body>
    <div id="root"></div>
    <noscript><p style="padding:24px;font-family:Arial,sans-serif">The Ninjaleesa store needs JavaScript turned on.</p></noscript>
    <script type="module">${js.trim()}</script>
  </body>
</html>
`;
  fs.writeFileSync(outFile, html);
  return { bytes: Buffer.byteLength(html) };
}
