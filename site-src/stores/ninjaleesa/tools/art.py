"""Makes the Ninjaleesa print artwork (images/art/) from her logo.

    python3 site-src/stores/ninjaleesa/tools/art.py

The source is the silver logo on a black tank, cut from the 3600 px mockup on
her current order form (form.jotform.com/savageoutlawcustoms/ninjaleesa-order-form,
2026-12-01): tools/src/ninjaleesa-logo-silver-on-black.jpg. The ink is one flat
color, so its lightness is its coverage.

It writes two white masks on the same canvas, so they stack into the full logo:
  word.webp    the NINJALEESA wordmark (with its underline)
  figure.webp  the hanging ninja under it
The page tints each mask with the ink the buyer picks (render.js), which is
how her current store sells it: one-color silver, gold, pink and the like, or
two-color with a black figure (Teal & Black, White & Black).
"""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC = HERE / "src" / "ninjaleesa-logo-silver-on-black.jpg"
OUT = HERE.parent / "images" / "art"

# The shirt reads about 25-35, the ink about 192.
LO, HI = 70, 175
# The wordmark's drips and underline end above this row; the figure's hands
# start just under it. Ink below it that reaches far down is the figure.
CUT, FIGURE_REACHES = 274, 340


def components_below(mask):
    h, w = mask.shape
    seen = np.zeros_like(mask)
    out = np.zeros_like(mask)
    for sy, sx in zip(*np.nonzero(mask)):
        if seen[sy, sx]:
            continue
        q = deque([(sy, sx)])
        seen[sy, sx] = True
        comp = []
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
        if max(c[0] for c in comp) > FIGURE_REACHES:
            for y, x in comp:
                out[y, x] = True
    return out


def main():
    grey = np.asarray(Image.open(SRC).convert("L")).astype(float)
    alpha = np.clip((grey - LO) / (HI - LO), 0, 1)
    low = alpha > 0.15
    low[:CUT] = False
    figure = components_below(low)
    ys, xs = np.nonzero(alpha > 0.02)
    pad = 6
    box = (xs.min() - pad, ys.min() - pad, xs.max() + pad + 1, ys.max() + pad + 1)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, a in (("word", alpha * ~figure), ("figure", alpha * figure)):
        rgba = np.zeros(alpha.shape + (4,), np.uint8)
        rgba[..., :3] = 255
        rgba[..., 3] = np.round(a * 255).astype(np.uint8)
        img = Image.fromarray(rgba, "RGBA").crop(box)
        img.save(OUT / f"{name}.webp", lossless=True, quality=100, method=6)
        print(OUT / f"{name}.webp", img.size)


if __name__ == "__main__":
    main()
