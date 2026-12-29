"""Makes the Medicine Wheel Trail Advocates store's print artwork
(../images/art/).

    python3 site-src/stores/medwheel/tools/art.py <folder with the TTFs>

The folder holds Oswald[wght].ttf and Bitter-Italic[wght].ttf (Google Fonts,
SIL OFL, variable). These are typographic first drafts: medwheel.org's logo
couldn't be fetched when the sample was built, so nothing here copies it.
Every phrase comes from medwheel.org (2026-12-09): the name, "Trail Love"
(their recurring trail work days), "build, share and protect inspiring trail
experiences", "Pikes Peak Region" and "since 1991".

Every design comes twice: <name>.webp for light garments (forest green and
trail orange) and <name>-white.webp, a one-colour white print for dark
garments. catalog.mjs picks one by the garment's colour.
Needs Pillow. Run it only when a design changes.
"""
import math, os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "images", "art")
FONTS = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
os.makedirs(OUT, exist_ok=True)

GREEN = (38, 74, 52, 255)
ORANGE = (201, 98, 40, 255)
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


def ridge(d, x0, x1, base, height, fill, width):
    """A simple mountain ridgeline, peak a little right of centre."""
    w = x1 - x0
    pts = [(0, 0.0), (0.12, 0.35), (0.2, 0.22), (0.34, 0.62), (0.42, 0.48), (0.58, 1.0), (0.7, 0.66), (0.78, 0.78), (0.9, 0.3), (1, 0.0)]
    xy = [(x0 + p * w, base - h * height) for p, h in pts]
    d.line(xy, fill=fill, width=width, joint="curve")


def finish(img, name):
    img = img.crop(img.getbbox())
    pad = 8
    out = Image.new("RGBA", (img.width + 2 * pad, img.height + 2 * pad), (0, 0, 0, 0))
    out.paste(img, (pad, pad))
    out.save(os.path.join(OUT, f"{name}.webp"), "WEBP", lossless=True)


def both(name, fn):
    finish(fn(GREEN, ORANGE), name)
    finish(fn(WHITE, WHITE), f"{name}-white")


def wordmark(main, accent):
    W, H = 1600, 620
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    ridge(d, 450, 1150, 150, 120, accent, 14)
    f1 = oswald(190, 700)
    draw_text(d, W / 2, 190, "MEDICINE WHEEL", f1, main, 6)
    y = 190 + cap_h(f1) + 34
    f2 = oswald(84, 500)
    draw_text(d, W / 2, y, "TRAIL ADVOCATES", f2, main, 30)
    y += cap_h(f2) + 34
    f3 = oswald(44, 500)
    line = "PIKES PEAK REGION  •  SINCE 1991"
    draw_text(d, W / 2, y, line, f3, accent, 12)
    return img


def badge(main, accent):
    S = 600
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = S / 2
    d.ellipse((6, 6, S - 6, S - 6), outline=main, width=12)
    d.ellipse((92, 92, S - 92, S - 92), outline=main, width=5)
    # Ring text: MEDWHEEL on top, SINCE 1991 below.
    def arc_text(s, f, radius, centre_deg, top=True, tracking=8):
        total = text_w(f, s, tracking)
        ang = total / radius  # radians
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
    arc_text("MEDWHEEL", oswald(60, 700), 245, 0, True, 14)
    arc_text("SINCE 1991", oswald(52, 600), 245, 180, False, 12)
    for ang in (-100, 100):
        x, y = c + 245 * math.sin(math.radians(ang)), c - 245 * math.cos(math.radians(ang))
        d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=accent)
    ridge(d, 170, 430, 320, 120, accent, 14)
    f = oswald(38, 600)
    draw_text(d, c, 352, "TRAIL ADVOCATES", f, main, 4)
    return img


def love_back(main, accent):
    W, H = 1700, 900
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    ridge(d, 470, 1230, 170, 150, accent, 16)
    f1 = oswald(300, 700)
    draw_text(d, W / 2, 220, "TRAIL LOVE", f1, main, 8)
    y = 220 + cap_h(f1) + 50
    f2 = bitter_i(70, 600)
    draw_text(d, W / 2, y, "build, share and protect", f2, accent, 2)
    y += cap_h(f2) + 60
    f3 = oswald(54, 500)
    draw_text(d, W / 2, y, "MEDICINE WHEEL TRAIL ADVOCATES", f3, main, 10)
    return img


def love_chest(main, accent):
    W, H = 1000, 300
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    ridge(d, 270, 730, 90, 80, accent, 12)
    f = oswald(150, 700)
    draw_text(d, W / 2, 120, "TRAIL LOVE", f, main, 6)
    return img


def bsp_back(main, accent):
    W, H = 1200, 900
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f1 = oswald(190, 700)
    y = 40
    for i, word in enumerate(["BUILD.", "SHARE.", "PROTECT."]):
        draw_text(d, W / 2, y, word, f1, accent if i == 2 else main, 10)
        y += cap_h(f1) + 36
    f2 = bitter_i(58, 600)
    draw_text(d, W / 2, y + 10, "inspiring trail experiences", f2, main, 2)
    y += 10 + cap_h(f2) + 44
    f3 = oswald(46, 500)
    draw_text(d, W / 2, y, "PIKES PEAK REGION  •  SINCE 1991", f3, main, 10)
    return img


def tote(main, accent):
    W, H = 1400, 900
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    b = badge(main, accent)
    b = b.crop(b.getbbox()).resize((420, 420), Image.LANCZOS)
    img.alpha_composite(b, ((W - 420) // 2, 0))
    d = ImageDraw.Draw(img)
    f1 = oswald(120, 700)
    draw_text(d, W / 2, 470, "MEDICINE WHEEL", f1, main, 4)
    f2 = oswald(58, 500)
    draw_text(d, W / 2, 470 + cap_h(f1) + 28, "TRAIL ADVOCATES", f2, main, 22)
    return img


both("wordmark", wordmark)
both("badge", badge)
both("love-back", love_back)
both("love-chest", love_chest)
both("bsp-back", bsp_back)
both("tote", tote)
print("wrote", sorted(os.listdir(OUT)))
