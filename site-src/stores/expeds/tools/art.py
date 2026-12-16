"""Makes the Expedition Discovery Foundation store's print artwork (../images/art/).

    python3 site-src/stores/expeds/tools/art.py <folder with the TTFs>

The folder holds Oswald[wght].ttf (Google Fonts, SIL OFL, variable). These are
text-only designs. ARK never draws its own logo for an organization (Alex,
2026-12-09): the foundation's own header logo goes in as images/art/logo.webp
when we have the file. Every phrase comes from expeds.org (2026-12-15): the
name, Dillon, Colorado, the line "Enriching the lives of first responders &
wounded veterans through adventure and conservation." and the names of their
three programs (Whitewater Expedition Training, Fly Fishing Expedition
Program, Family Expeditions).

Every design comes twice: <name>.webp for light garments (their site's blue,
#1a5e95, and a near-black ink) and <name>-white.webp, a one-colour white print
for dark garments. catalog.mjs picks one by the garment's colour.
Needs Pillow. Run it only when a design changes.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "images", "art")
FONTS = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(".webp") and not f.startswith("logo"):
        os.remove(os.path.join(OUT, f))

BLUE = (26, 94, 149, 255)
INK = (20, 19, 18, 255)
WHITE = (255, 255, 255, 255)


def font(name, size, weight):
    f = ImageFont.truetype(os.path.join(FONTS, name), size)
    f.set_variation_by_axes([weight])
    return f


oswald = lambda size, w=700: font("Oswald[wght].ttf", size, w)


def text_w(f, s, tracking=0):
    return sum(f.getlength(c) for c in s) + tracking * (len(s) - 1)


def draw_text(d, cx, y, s, f, fill, tracking=0):
    """Centred text with letter spacing; y is the top of the caps."""
    x = cx - text_w(f, s, tracking) / 2
    top = f.getbbox("H")[1]
    for c in s:
        d.text((x, y - top), c, font=f, fill=fill)
        x += f.getlength(c) + tracking


def cap_h(f):
    b = f.getbbox("H")
    return b[3] - b[1]


def finish(img, name):
    img = img.crop(img.getbbox())
    pad = 8
    out = Image.new("RGBA", (img.width + 2 * pad, img.height + 2 * pad), (0, 0, 0, 0))
    out.paste(img, (pad, pad))
    out.save(os.path.join(OUT, f"{name}.webp"), "WEBP", lossless=True)


def both(name, fn):
    finish(fn(INK, BLUE), name)
    finish(fn(WHITE, WHITE), f"{name}-white")


NAME = "EXPEDITION DISCOVERY FOUNDATION"


def rule(d, cx, y, w, fill, h=6):
    d.rectangle([cx - w / 2, y, cx + w / 2, y + h], fill=fill)


def wordmark(main, accent):
    """The name for a center-chest or tote print."""
    W, H = 1600, 700
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    y = 20
    f1 = oswald(230, 700)
    draw_text(d, W / 2, y, "EXPEDITION", f1, accent, 10)
    y += cap_h(f1) + 40
    f2 = oswald(96, 500)
    draw_text(d, W / 2, y, "DISCOVERY FOUNDATION", f2, main, 22)
    y += cap_h(f2) + 44
    rule(d, W / 2, y, text_w(f1, "EXPEDITION", 10), main)
    y += 6 + 40
    f3 = oswald(48, 500)
    draw_text(d, W / 2, y, "DILLON, COLORADO", f3, accent, 26)
    return img


def neck(main, accent):
    """A small one-line name for the back of the neck or below the hood."""
    W, H = 1200, 160
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f1 = oswald(58, 600)
    draw_text(d, W / 2, 20, NAME, f1, main, 10)
    return img


def chest_name(main, accent):
    """The name stacked small for a left-chest print."""
    W, H = 900, 420
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f1 = oswald(130, 700)
    draw_text(d, W / 2, 20, "EXPEDITION", f1, accent, 6)
    y = 20 + cap_h(f1) + 26
    f2 = oswald(54, 500)
    draw_text(d, W / 2, y, "DISCOVERY FOUNDATION", f2, main, 12)
    return img


def mission_back(main, accent):
    """Their own line from the top of expeds.org, across the back."""
    W, H = 1700, 1300
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    y = 30
    small = oswald(74, 500)
    big = oswald(140, 700)
    lines = [
        ("ENRICHING THE LIVES OF", small, main, 14),
        ("FIRST RESPONDERS", big, accent, 6),
        ("& WOUNDED VETERANS", big, accent, 6),
        ("THROUGH ADVENTURE", small, main, 14),
        ("AND CONSERVATION.", small, main, 14),
    ]
    for text, f, fill, tr in lines:
        draw_text(d, W / 2, y, text, f, fill, tr)
        y += cap_h(f) + (34 if f is big else 30)
    y += 24
    rule(d, W / 2, y, 420, main)
    y += 6 + 40
    f3 = oswald(46, 500)
    draw_text(d, W / 2, y, NAME, f3, main, 12)
    return img


def programs_back(main, accent):
    """The foundation's three programs, by the names on expeds.org."""
    W, H = 1400, 1300
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    y = 20
    f0 = oswald(54, 500)
    draw_text(d, W / 2, y, NAME, f0, main, 14)
    y += cap_h(f0) + 50
    rule(d, W / 2, y, 1100, main, 4)
    y += 4 + 50
    big = oswald(124, 700)
    sub = oswald(68, 500)
    for i, (a, b) in enumerate([("WHITEWATER", "EXPEDITION TRAINING"), ("FLY FISHING", "EXPEDITION PROGRAM"), ("FAMILY", "EXPEDITIONS")]):
        draw_text(d, W / 2, y, a, big, accent, 8)
        y += cap_h(big) + 24
        draw_text(d, W / 2, y, b, sub, main, 14)
        y += cap_h(sub) + 50
        if i < 2:
            rule(d, W / 2, y, 160, main, 4)
            y += 4 + 50
    rule(d, W / 2, y, 1100, main, 4)
    y += 4 + 46
    draw_text(d, W / 2, y, "DILLON, COLORADO", f0, accent, 20)
    return img


both("wordmark", wordmark)
both("neck", neck)
both("chest-name", chest_name)
both("mission-back", mission_back)
both("programs-back", programs_back)
print("wrote", sorted(os.listdir(OUT)))
