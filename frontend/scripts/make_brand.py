"""Build every MYSOBO logo file from the official logo (scripts/logo-source.png).

The source is the map mark (dark green blocks, red pin) above the MYSOBO
wordmark, on white. This script:

- separates the ink from the white background (colour-to-alpha against white),
  so the white streets become transparent and the logo sits on any surface;
- writes a light-ink copy of the mark and wordmark for the dark theme;
- writes the stacked logo used by the launch splash, the PWA icons, favicons,
  the iOS launch backgrounds and the logo on PDF invoices.

Pillow only. Run from frontend/: python scripts/make_brand.py
"""
import pathlib

from PIL import Image, ImageChops, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
PUBLIC = HERE.parent / "public"
BRAND, ICONS, SPLASH = PUBLIC / "brand", PUBLIC / "icons", PUBLIC / "splash"
INVOICE = HERE.parent.parent / "backend" / "billing" / "assets"  # logo on PDF invoices

MARK_INK = (22, 43, 38)       # #162B26 map blocks
WORD_INK = (11, 76, 57)       # #0B4C39 wordmark
RED = (232, 32, 33)           # #E82021 pin
LIGHT_INK = (233, 240, 236)   # dark-theme ink for the blocks and the wordmark
WHITE = (255, 255, 255, 255)
UP = 2                        # work at 2x so the edges stay clean when scaled


def clamp(v):
    return max(0, min(255, round(v)))


def separate(src, ink):
    """RGBA on transparent: one ink colour plus the red pin, alpha = ink coverage."""
    rgb = src.convert("RGB").resize((src.width * UP, src.height * UP), Image.LANCZOS)
    r, g, _ = rgb.split()
    a_ink = r.point(lambda v: clamp((255 - v) * 255 / (255 - ink[0])))
    a_red = g.point(lambda v: clamp((255 - v) * 255 / (255 - RED[1])))
    red = ImageChops.subtract(r, g).point(lambda v: 255 if v > 70 else 0)
    alpha = Image.composite(a_red, a_ink, red).point(lambda v: clamp((v - 128) * 1.25 + 128))
    out = Image.composite(Image.new("RGB", rgb.size, RED), Image.new("RGB", rgb.size, ink), red)
    out.putalpha(alpha)
    return out, red


def recolour(img, red_mask, ink):
    """Same shapes, new ink for everything that is not the red pin."""
    out = Image.composite(Image.new("RGB", img.size, RED), Image.new("RGB", img.size, ink), red_mask)
    out.putalpha(img.getchannel("A"))
    return out


def trim(img, pad):
    left, top, right, bottom = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return img.crop((left - pad, top - pad, right + pad, bottom + pad))


def fit(img, height):
    return img.resize((round(img.width * height / img.height), height), Image.LANCZOS)


def save_pair(img, name, height):
    out = fit(img, height)
    out.save(BRAND / f"{name}.png", optimize=True)
    out.save(BRAND / f"{name}.webp", quality=92, method=6)
    return out


def on_tile(mark, size, share, radius=0):
    """The mark centred on a white tile (streets need a light ground behind them)."""
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius, fill=255)
    tile.paste(Image.new("RGBA", (size, size), WHITE), (0, 0), mask)
    m = fit(mark, round(size * share)) if mark.height >= mark.width else mark.resize(
        (round(size * share), round(size * share * mark.height / mark.width)), Image.LANCZOS)
    tile.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    return tile


IOS_SCREENS = [  # (css width, css height, pixel ratio). iOS ignores the manifest for launch screens.
    (375, 667, 2), (414, 896, 2), (375, 812, 3), (414, 896, 3), (390, 844, 3), (393, 852, 3),
    (428, 926, 3), (430, 932, 3), (402, 874, 3), (440, 956, 3), (768, 1024, 2), (810, 1080, 2),
    (820, 1180, 2), (834, 1194, 2), (1024, 1366, 2),
]


def main():
    BRAND.mkdir(exist_ok=True)
    src = Image.open(HERE / "logo-source.png")
    # The mark and the wordmark are separated by a white gap (rows 591-661 in the source).
    split = 626
    mark_src = src.crop((0, 0, src.width, split))
    word_src = src.crop((0, split, src.width, src.height))

    mark, mark_red = separate(mark_src, MARK_INK)
    word, word_red = separate(word_src, WORD_INK)
    mark_dark, word_dark = recolour(mark, mark_red, LIGHT_INK), recolour(word, word_red, LIGHT_INK)
    mark, mark_dark = trim(mark, 4), trim(mark_dark, 4)
    word, word_dark = trim(word, 4), trim(word_dark, 4)

    save_pair(mark, "mysobo-mark", 256)
    save_pair(mark_dark, "mysobo-mark-dark", 256)
    save_pair(word, "mysobo-wordmark", 96)
    save_pair(word_dark, "mysobo-wordmark-dark", 96)
    INVOICE.mkdir(exist_ok=True)
    fit(mark, 192).save(INVOICE / "mysobo-mark.png", optimize=True)
    fit(word, 72).save(INVOICE / "mysobo-wordmark.png", optimize=True)

    full, _ = separate(src, MARK_INK)
    # Recolour the wordmark band of the full logo with its own ink.
    word_full, _ = separate(src.crop((0, split, src.width, src.height)), WORD_INK)
    full.paste(Image.new("RGBA", (full.width, full.height - split * UP), (0, 0, 0, 0)), (0, split * UP))
    full.alpha_composite(word_full, (0, split * UP))
    full = trim(full, 8)
    stacked = fit(full, 720)
    stacked.save(BRAND / "mysobo-logo.png", optimize=True)
    stacked.save(SPLASH / "mysobo-logo.png", optimize=True)
    stacked.save(SPLASH / "mysobo-logo.webp", quality=92, method=6)
    print("stacked logo", stacked.size)

    for size in (192, 256, 384, 512, 1024):
        on_tile(mark, size, 0.86).save(ICONS / f"icon-{size}.png", optimize=True)
    for size in (192, 512):  # maskable: launchers crop to a circle, keep the 80% safe zone
        on_tile(mark, size, 0.62).save(ICONS / f"icon-maskable-{size}.png", optimize=True)
    on_tile(mark, 180, 0.80).convert("RGB").save(ICONS / "apple-touch-icon.png", optimize=True)
    on_tile(mark, 32, 0.96, radius=6).save(ICONS / "favicon-32.png", optimize=True)
    on_tile(mark, 16, 0.98, radius=3).save(ICONS / "favicon-16.png", optimize=True)

    # iOS launch screens: plain white, the HTML splash draws the logo a moment later.
    for cw, ch, dpr in IOS_SCREENS:
        Image.new("RGB", (cw * dpr, ch * dpr), (255, 255, 255)).save(SPLASH / f"ios-{cw * dpr}x{ch * dpr}.png", optimize=True)
    print("brand files written to", BRAND, ICONS, SPLASH)


if __name__ == "__main__":
    main()
