"""Render the MYSOBO leaf PWA icons from the logo geometry in src/logo.tsx.

Drawn at 8x and downsampled with Lanczos, so edges are anti-aliased and sharp
at every size. Run: python scripts/make_icons.py
"""
import pathlib

from PIL import Image, ImageDraw

OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "icons"
GREEN, VEIN, MARIGOLD, BG = "#2B7A4B", "#EAF8ED", "#F2A33A", "#EAF8ED"
SS = 8


def cubic(p0, p1, p2, p3, steps=64):
    for i in range(1, steps + 1):
        t = i / steps
        a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3
        yield (a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1])


# Leaf outline from logo.tsx: M50 3C57 13 91 22 93 52c2 27-25 47-43 63C32 99 5 79 7 52 9 22 43 13 50 3z
LEAF = [(50, 3)]
LEAF += cubic((50, 3), (57, 13), (91, 22), (93, 52))
LEAF += cubic((93, 52), (95, 79), (68, 99), (50, 115))
LEAF += cubic((50, 115), (32, 99), (5, 79), (7, 52))
LEAF += cubic((7, 52), (9, 22), (43, 13), (50, 3))
# Vein: M48 21c-4 25 6 46 2 92 (stroke 4.2, round caps)
VEIN_PTS = [(48, 21)] + list(cubic((48, 21), (44, 46), (54, 67), (50, 113)))


def render(size, leaf_height, background=True, radius=0):
    big = size * SS
    image = Image.new("RGBA", (big, big), BG if background else (0, 0, 0, 0))
    if radius:
        mask = Image.new("L", (big, big), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius * SS, fill=255)
        image.putalpha(mask)
    draw = ImageDraw.Draw(image)
    scale = leaf_height * big / 124  # logo viewBox is 100 x 124 (leaf + dot)
    ox, oy = (big - 100 * scale) / 2, (big - 124 * scale) / 2
    pt = lambda p: (ox + p[0] * scale, oy + p[1] * scale)
    draw.polygon([pt(p) for p in LEAF], fill=GREEN)
    width = 4.2 * scale
    vein = [pt(p) for p in VEIN_PTS]
    draw.line(vein, fill=VEIN, width=round(width), joint="curve")
    for x, y in (vein[0], vein[-1]):
        draw.ellipse((x - width / 2, y - width / 2, x + width / 2, y + width / 2), fill=VEIN)
    cx, cy = pt((50, 116))
    r = 6.5 * scale
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=MARIGOLD)
    return image.resize((size, size), Image.LANCZOS)


LOGO = pathlib.Path(__file__).resolve().parent.parent / "public" / "splash" / "mysobo-logo.png"


def from_logo(size, leaf_height, background=None):
    """The traced HD logo (make_splash_logo.py), centred. No background = transparent,
    so launch screens show the leaf itself rather than a square tile."""
    logo = Image.open(LOGO).convert("RGBA")
    h = round(size * leaf_height)
    w = round(h * logo.width / logo.height)
    canvas = Image.new("RGBA", (size, size), background or (0, 0, 0, 0))
    mark = logo.resize((w, h), Image.LANCZOS)
    canvas.alpha_composite(mark, ((size - w) // 2, (size - h) // 2))
    return canvas


def main():
    for size in (192, 256, 384, 512, 1024):
        from_logo(size, 0.86).save(OUT / f"icon-{size}.png", optimize=True)
    for size in (192, 512):
        # Maskable: launchers crop to a circle/squircle, so keep a background and the 80% safe zone.
        from_logo(size, 0.60, (252, 254, 251, 255)).save(OUT / f"icon-maskable-{size}.png", optimize=True)
    # iOS shows transparency as black, so the home-screen icon keeps a light background.
    from_logo(180, 0.74, (252, 254, 251, 255)).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
    from_logo(32, 0.94).save(OUT / "favicon-32.png", optimize=True)
    from_logo(16, 0.96).save(OUT / "favicon-16.png", optimize=True)
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
