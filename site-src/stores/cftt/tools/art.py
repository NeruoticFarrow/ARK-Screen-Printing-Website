"""Makes the Colorado Farm to Table store's print artwork (../images/art/).

    python3 site-src/stores/cftt/tools/art.py <folder with the TTFs>

The folder holds Oswald[wght].ttf and Bitter-Italic[wght].ttf (Google Fonts,
SIL OFL, variable). These are typographic first drafts: the farm's seal logo
couldn't be fetched when the sample was built, so nothing here copies it, and
the round sunrise-over-the-rows mark is ARK's own. Every phrase comes from
coloradofarmtotable.org (2026-12-09): the name, "Grow More. Give More. Feed
More.", "Since 1996", Salida, "Help feed Coloradans who are in need" and the
crops they grow (cabbage, broccoli, sweet corn, acorn squash, zucchini).

Every design comes twice: <name>.webp for light garments (field green and
harvest gold) and <name>-white.webp, a one-colour white print for dark
garments. catalog.mjs picks one by the garment's colour.
Needs Pillow. Run it only when a design changes.
"""
import math, os, sys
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


def sunrise(d, cx, base, w, main, accent, stroke):
    """A half sun with rays rising over planted rows that run to the horizon.
    `base` is the horizon line; the rows fall below it by about w/3."""
    r = w * 0.2
    d.pieslice((cx - r, base - r, cx + r, base + r), 180, 360, fill=accent)
    for k in range(7):
        a = math.radians(180 + 15 + k * 25)
        x0, y0 = cx + (r + stroke * 1.4) * math.cos(a), base + (r + stroke * 1.4) * math.sin(a)
        x1, y1 = cx + (r + w * 0.11) * math.cos(a), base + (r + w * 0.11) * math.sin(a)
        d.line((x0, y0, x1, y1), fill=accent, width=stroke)
    d.line((cx - w / 2, base, cx + w / 2, base), fill=main, width=stroke)
    depth = w * 0.3
    for k in range(-3, 4):
        xt = cx + k * w * 0.05
        xb = cx + k * w * 0.16
        d.line((xt, base + stroke * 1.5, xb, base + depth), fill=main, width=stroke)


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
    W, H = 1600, 720
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    sunrise(d, W / 2, 170, 420, main, accent, 12)
    y = 330
    f0 = oswald(70, 500)
    draw_text(d, W / 2, y, "COLORADO", f0, main, 40)
    y += cap_h(f0) + 30
    f1 = oswald(200, 700)
    draw_text(d, W / 2, y, "FARM TO TABLE", f1, main, 6)
    y += cap_h(f1) + 36
    f3 = oswald(46, 500)
    draw_text(d, W / 2, y, "SALIDA, COLORADO  •  SINCE 1996", f3, accent, 12)
    return img


def badge(main, accent):
    S = 600
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = S / 2
    d.ellipse((6, 6, S - 6, S - 6), outline=main, width=12)
    d.ellipse((96, 96, S - 96, S - 96), outline=main, width=5)

    def arc_text(s, f, radius, centre_deg, top=True, tracking=8):
        total = text_w(f, s, tracking)
        ang = total / radius
        a = math.radians(centre_deg) - (ang / 2 if top else -ang / 2)
        for ch in s:
            cw = f.getlength(ch)
            mid = a + ((cw / 2) / radius if top else -(cw / 2) / radius)
            x, y = c + radius * math.sin(mid), c - radius * math.cos(mid)
            tile = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
            ImageDraw.Draw(tile).text((100, 100), ch, font=f, fill=main, anchor="mm")
            rot = -math.degrees(mid) if top else 180 - math.degrees(mid)
            tile = tile.rotate(rot, resample=Image.BICUBIC)
            img.alpha_composite(tile, (int(x - 100), int(y - 100)))
            step = (cw + tracking) / radius
            a += step if top else -step

    arc_text("COLORADO FARM TO TABLE", oswald(50, 700), 246, 0, True, 6)
    arc_text("SINCE 1996", oswald(50, 600), 246, 180, False, 12)
    for ang in (-112, 112):
        x, y = c + 246 * math.sin(math.radians(ang)), c - 246 * math.cos(math.radians(ang))
        d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=accent)
    # Clip the rows to the inner ring.
    inner = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sunrise(ImageDraw.Draw(inner), c, 300, 300, main, accent, 11)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).ellipse((112, 112, S - 112, S - 112), fill=255)
    clipped = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    clipped.paste(inner, (0, 0), Image.composite(inner.getchannel("A"), Image.new("L", (S, S), 0), mask))
    img.alpha_composite(clipped)
    f = oswald(36, 600)
    draw_text(d, c, 418, "SALIDA, CO", f, main, 6)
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
    W, H = 1300, 1300
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    sunrise(d, W / 2, 130, 360, main, accent, 11)
    y = 280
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
    W, H = 1400, 1000
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    b = badge(main, accent)
    b = b.crop(b.getbbox()).resize((420, 420), Image.LANCZOS)
    img.alpha_composite(b, ((W - 420) // 2, 0))
    d = ImageDraw.Draw(img)
    f1 = oswald(130, 700)
    draw_text(d, W / 2, 470, "FARM TO TABLE", f1, main, 4)
    f2 = oswald(50, 500)
    draw_text(d, W / 2, 470 + cap_h(f1) + 30, "GROW MORE  •  GIVE MORE  •  FEED MORE", f2, accent, 8)
    return img


both("wordmark", wordmark)
both("badge", badge)
both("grow-back", grow_back)
both("grow-chest", grow_chest)
both("harvest-back", harvest_back)
both("tote", tote)
print("wrote", sorted(os.listdir(OUT)))
