"""Rebuild the provided MYSOBO leaf logo (scripts/logo-source.png, 243x301)
as a transparent HD PNG for the launch splash screen.

The source is small and sits on a grey background, so it would look soft on
phone screens. Each shape is separated by colour (green leaf, light vein,
marigold dot), its edge coverage is upscaled 4x and re-sharpened, and the dot
is redrawn as a true circle. Shapes, proportions and colours are the source's.
Pillow only. Run: python scripts/make_splash_logo.py
"""
import math
import pathlib

from PIL import Image, ImageDraw, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "public" / "splash"
SCALE = 4
BG_R, GREEN = 246, (42, 123, 75)
ORANGE = (242, 163, 58)
VEIN = (250, 250, 246)


def sharpen(img, gain=3.2):
    return img.point(lambda v: max(0, min(255, round((v - 127.5) * gain + 127.5))))


def main():
    src = Image.open(HERE / "logo-source.png").convert("RGB")
    w, h = src.size
    px = src.load()
    green_cov = Image.new("L", (w, h))
    gc = green_cov.load()
    orange_pts = []
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if math.dist((r, g, b), ORANGE) < 60:
                orange_pts.append((x, y))
            if math.dist((r, g, b), ORANGE) < 90:
                gc[x, y] = 0  # the dot is redrawn on top; the leaf point ends under it
            else:
                gc[x, y] = max(0, min(255, round((BG_R - r) / (BG_R - GREEN[0]) * 255)))

    dot_x = sum(p[0] for p in orange_pts) / len(orange_pts) + 0.5
    dot_y = sum(p[1] for p in orange_pts) / len(orange_pts) + 0.5
    dot_r = math.sqrt(len(orange_pts) / math.pi) + 0.5

    # Outside = background connected to the border.
    flood = green_cov.point(lambda v: 255 if v >= 128 else 0)
    ImageDraw.floodfill(flood, (0, 0), 100)
    fl = flood.load()
    outside = Image.new("L", (w, h))
    ol = outside.load()
    for y in range(h):
        for x in range(w):
            ol[x, y] = 255 if fl[x, y] == 100 else 0
    near_outside = outside.filter(ImageFilter.MaxFilter(3))
    nl = near_outside.load()

    leaf = Image.new("L", (w, h))
    vein = Image.new("L", (w, h))
    ll, vl = leaf.load(), vein.load()
    for y in range(h):
        for x in range(w):
            if nl[x, y]:  # outside, or the outer edge ring: measured coverage
                ll[x, y] = gc[x, y]
            else:  # inside the silhouette: leaf; light pixels are the vein
                ll[x, y] = 255
                vl[x, y] = 255 - gc[x, y]

    # Trace, row by row, the leaf's left/right edge and the vein's centre with
    # sub-pixel precision (from coverage), smooth them, and redraw as clean shapes.
    rows = []
    for y in range(h):
        if y + 0.5 >= dot_y - dot_r:
            break  # below this the dot covers the leaf point
        cov = [ll[x, y] / 255 for x in range(w)]
        total = sum(cov)
        if total < 0.5:
            continue
        xs = [x for x in range(w) if cov[x] > 0]
        mid = (xs[0] + xs[-1] + 1) / 2
        left = mid - sum(cov[x] for x in range(w) if x + 0.5 < mid)
        right = mid + sum(cov[x] for x in range(w) if x + 0.5 >= mid)
        vcov = [vl[x, y] / 255 for x in range(w)]
        vsum = sum(vcov)
        vmid = sum((x + 0.5) * v for x, v in enumerate(vcov)) / vsum if vsum > 0.6 else None
        rows.append((y + 0.5, left, right, vmid, vsum))

    def smooth(values, radius=3):
        """Local quadratic least-squares fit (Savitzky-Golay style, one-sided at
        the ends): removes the source's stair-steps but keeps real curvature."""
        n, out = len(values), []
        for i in range(n):
            lo, hi = max(0, i - radius), min(n, i + radius + 1)
            pts = [(j - i, values[j], 1 - (abs(j - i) / (radius + 1)) ** 3) for j in range(lo, hi)]
            # Weighted normal equations for v = a + b t + c t^2, solved for a (value at t = 0).
            S = [[sum(wt * t ** (r + c) for t, _, wt in pts) for c in range(3)] for r in range(3)]
            B = [sum(wt * v * t ** r for t, v, wt in pts) for r in range(3)]
            for col in range(3):
                piv = max(range(col, 3), key=lambda r: abs(S[r][col]))
                S[col], S[piv], B[col], B[piv] = S[piv], S[col], B[piv], B[col]
                for r in range(3):
                    if r != col and S[col][col]:
                        f = S[r][col] / S[col][col]
                        S[r] = [a - f * b for a, b in zip(S[r], S[col])]
                        B[r] -= f * B[col]
            out.append(B[0] / S[0][0])
        return out

    ys = [r[0] for r in rows]
    lefts, rights = smooth([r[1] for r in rows], 12), smooth([r[2] for r in rows], 12)
    # Pointed top: extend the edges to a single point just above the first row.
    tip_y, tip_x = rows[0][0] - 1.5, (rows[0][1] + rows[0][2]) / 2
    ss = 2
    k = SCALE * ss
    size = (w * SCALE, h * SCALE)
    big = (size[0] * ss, size[1] * ss)
    outline = [(tip_x * k, tip_y * k)] + [(x * k, y * k) for x, y in zip(rights, ys)]
    outline += [(dot_x * k, dot_y * k)]
    outline += [(x * k, y * k) for x, y in zip(reversed(lefts), reversed(ys))]
    leaf_mask = Image.new("L", big, 0)
    ImageDraw.Draw(leaf_mask).polygon(outline, fill=255)

    vein_rows = [(r[0], r[3]) for r in rows if r[3] is not None]
    vys = [v[0] for v in vein_rows]
    vxs = smooth([v[1] for v in vein_rows], 14)
    widths = sorted(r[4] for r in rows if r[3] is not None)
    stroke = widths[len(widths) // 2] * k
    # Rows at the rounded ends are partial; trim them so the caps carry the length.
    trim = max(1, round(stroke / k / 2))
    pts = [(x * k, y * k) for x, y in zip(vxs, vys)][trim:-trim]
    vein_mask = Image.new("L", big, 0)
    draw = ImageDraw.Draw(vein_mask)
    half = stroke / 2
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        steps = max(1, int(math.dist((x0, y0), (x1, y1)) / 2))
        for i in range(steps + 1):
            x, y = x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps
            draw.ellipse((x - half, y - half, x + half, y + half), fill=255)

    image = Image.new("RGBA", size, (0, 0, 0, 0))
    image.paste(Image.new("RGBA", size, GREEN + (255,)), (0, 0), leaf_mask.resize(size, Image.LANCZOS))
    image.paste(Image.new("RGBA", size, VEIN + (255,)), (0, 0), vein_mask.resize(size, Image.LANCZOS))

    cx, cy = dot_x, dot_y
    radius = math.sqrt(len(orange_pts) / math.pi) + 0.5
    ss = 4
    dot = Image.new("L", (size[0] * ss, size[1] * ss), 0)
    R, X, Y = radius * SCALE * ss, cx * SCALE * ss, cy * SCALE * ss
    ImageDraw.Draw(dot).ellipse((X - R, Y - R, X + R, Y + R), fill=255)
    dot = dot.resize(size, Image.LANCZOS)
    layer = Image.new("RGBA", size, ORANGE + (255,))
    layer.putalpha(dot)
    image = Image.alpha_composite(image, layer)

    left, top, right, bottom = image.getbbox()
    pad = 6 * SCALE
    image = image.crop((max(left - pad, 0), max(top - pad, 0), min(right + pad, size[0]), min(bottom + pad, size[1])))
    OUT.mkdir(parents=True, exist_ok=True)
    image.save(OUT / "mysobo-logo.png", optimize=True)
    image.save(OUT / "mysobo-logo.webp", quality=92, method=6)
    print("splash logo", image.size, "->", OUT)


if __name__ == "__main__":
    main()


# iOS ignores the manifest for launch screens: it shows these instead (portrait).
IOS_SCREENS = [  # (css width, css height, pixel ratio)
    (375, 667, 2), (414, 896, 2), (375, 812, 3), (414, 896, 3), (390, 844, 3), (393, 852, 3),
    (428, 926, 3), (430, 932, 3), (402, 874, 3), (440, 956, 3), (768, 1024, 2), (810, 1080, 2),
    (820, 1180, 2), (834, 1194, 2), (1024, 1366, 2),
]


def splash_background(w, h):
    """Same radial gradient as #splash in index.html, so the hand-over is invisible."""
    import math
    stops = ((255, 255, 255), (0xFC, 0xFE, 0xFB), (0xEA, 0xF8, 0xED))
    lerp = lambda a, b, t: tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    sw, sh = max(2, w // 8), max(2, h // 8)
    small = Image.new("RGB", (sw, sh))
    px = small.load()
    for y in range(sh):
        for x in range(sw):
            d = min(1, math.hypot((x + .5 - .5 * sw) / (1.2 * sw), (y + .5 - .4 * sh) / (.8 * sh)))
            px[x, y] = lerp(stops[0], stops[1], d / .55) if d <= .55 else lerp(stops[1], stops[2], (d - .55) / .45)
    return small.resize((w, h), Image.BILINEAR)


def ios_startup_images():
    # Background only, no logo: the crisp logo is drawn by the HTML splash a moment later.
    # A logo baked in here showed as a small, soft leaf that then "jumped" to the real one.
    links = []
    for cw, ch, dpr in IOS_SCREENS:
        w, h = cw * dpr, ch * dpr
        name = f"ios-{w}x{h}.png"
        splash_background(w, h).save(OUT / name, optimize=True)
        links.append(f'    <link rel="apple-touch-startup-image" href="/splash/{name}" media="(device-width: {cw}px) and (device-height: {ch}px) and (-webkit-device-pixel-ratio: {dpr}) and (orientation: portrait)" />')
    (HERE / "ios-startup-links.html").write_text("\n".join(links) + "\n", encoding="utf-8")  # paste into index.html
    print(len(links), "iOS launch images")


if __name__ == "__main__":
    ios_startup_images()
