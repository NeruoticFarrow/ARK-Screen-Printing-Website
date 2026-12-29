"""Makes the Colorado Farm to Table store's print artwork (../images/art/).

    python3 site-src/stores/cftt/tools/art.py <folder with the TTFs>

The folder holds Oswald[wght].ttf and Bitter-Italic[wght].ttf (Google Fonts,
SIL OFL, variable). These are text-only first drafts. ARK never draws its own
logo for an organization (Alex, 2026-12-09): the farm's seal logo couldn't be
fetched when the sample was built, so it goes in when they send it. Every phrase comes from
coloradofarmtotable.org (2026-12-09): the name, "Grow More. Give More. Feed
More.", "Since 1996", Salida, "Help feed Coloradans who are in need" and the
crops they grow (cabbage, broccoli, sweet corn, acorn squash, zucchini).

Every design comes twice: <name>.webp for light garments (field green and
harvest gold) and <name>-white.webp, a one-colour white print for dark
garments. catalog.mjs picks one by the garment's colour.
Needs Pillow. Run it only when a design changes.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "images", "art")
FONTS = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(".webp"):
        os.remove(os.path.join(OUT, f))

GREEN = (44, 82, 46, 255)
GOLD = (214, 142, 36, 255)
WHITE = (255, 255, 255, 255)


def font(name, size, weight):
    f = ImageFont.truetype(os.path.join(FONTS, name), size)
    f.set_variation_by_axes([weight])
    return f


oswald = lambda size, w=700: font("Oswald[wght].ttf", size, w)
bitter_i = lambda size, w=600: font("Bitter-Italic[wght].ttf", size, w)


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
    finish(fn(GREEN, GOLD), name)
    finish(fn(WHITE, WHITE), f"{name}-white")


def wordmark(main, accent):
    W, H = 1600, 520
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    y = 20
    f0 = oswald(70, 500)
    draw_text(d, W / 2, y, "COLORADO", f0, main, 40)
    y += cap_h(f0) + 30
    f1 = oswald(200, 700)
    draw_text(d, W / 2, y, "FARM TO TABLE", f1, main, 6)
    y += cap_h(f1) + 36
    f3 = oswald(46, 500)
    draw_text(d, W / 2, y, "SALIDA, COLORADO  •  SINCE 1996", f3, accent, 12)
    return img


def neck(main, accent):
    """A small two-line name for the back of the neck or below the hood."""
    W, H = 900, 260
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f1 = oswald(64, 700)
    draw_text(d, W / 2, 20, "COLORADO FARM TO TABLE", f1, main, 6)
    f2 = oswald(44, 500)
    draw_text(d, W / 2, 20 + cap_h(f1) + 26, "SINCE 1996", f2, accent, 16)
    return img


def chest_name(main, accent):
    """The name stacked small for a left-chest print."""
    W, H = 900, 400
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f0 = oswald(56, 500)
    draw_text(d, W / 2, 20, "COLORADO", f0, main, 30)
    y = 20 + cap_h(f0) + 22
    f1 = oswald(120, 700)
    draw_text(d, W / 2, y, "FARM TO TABLE", f1, main, 4)
    y += cap_h(f1) + 24
    f2 = oswald(42, 500)
    draw_text(d, W / 2, y, "SINCE 1996", f2, accent, 14)
    return img


def grow_back(main, accent):
    W, H = 1300, 1000
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f1 = oswald(180, 700)
    y = 40
    for i, word in enumerate(["GROW MORE.", "GIVE MORE.", "FEED MORE."]):
        draw_text(d, W / 2, y, word, f1, accent if i == 2 else main, 8)
        y += cap_h(f1) + 36
    f2 = bitter_i(56, 600)
    draw_text(d, W / 2, y + 10, "Help feed Coloradans who are in need", f2, main, 1)
    y += 10 + cap_h(f2) + 44
    f3 = oswald(46, 500)
    draw_text(d, W / 2, y, "COLORADO FARM TO TABLE  •  SINCE 1996", f3, main, 10)
    return img


def grow_chest(main, accent):
    W, H = 1100, 400
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f = oswald(96, 700)
    y = 20
    for i, word in enumerate(["GROW MORE.", "GIVE MORE.", "FEED MORE."]):
        draw_text(d, W / 2, y, word, f, accent if i == 2 else main, 6)
        y += cap_h(f) + 22
    return img


def harvest_back(main, accent):
    W, H = 1300, 1200
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    y = 20
    f0 = oswald(50, 500)
    draw_text(d, W / 2, y, "COLORADO FARM TO TABLE", f0, main, 18)
    y += cap_h(f0) + 46
    f1 = oswald(120, 700)
    crops = ["CABBAGE", "BROCCOLI", "SWEET CORN", "ACORN SQUASH", "ZUCCHINI"]
    for i, crop in enumerate(crops):
        draw_text(d, W / 2, y, crop, f1, accent if i % 2 else main, 8)
        y += cap_h(f1) + 26
    f2 = bitter_i(54, 600)
    draw_text(d, W / 2, y + 14, "Salida, Colorado", f2, main, 1)
    return img


def tote(main, accent):
    W, H = 1400, 700
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f0 = oswald(70, 500)
    draw_text(d, W / 2, 20, "COLORADO", f0, main, 40)
    y = 20 + cap_h(f0) + 30
    f1 = oswald(150, 700)
    draw_text(d, W / 2, y, "FARM TO TABLE", f1, main, 4)
    y += cap_h(f1) + 36
    f2 = oswald(50, 500)
    draw_text(d, W / 2, y, "GROW MORE  •  GIVE MORE  •  FEED MORE", f2, accent, 8)
    return img


both("wordmark", wordmark)
both("neck", neck)
both("chest-name", chest_name)
both("grow-back", grow_back)
both("grow-chest", grow_chest)
both("harvest-back", harvest_back)
both("tote", tote)
print("wrote", sorted(os.listdir(OUT)))
