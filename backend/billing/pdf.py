"""A small, dependency-free PDF writer for MYSOBO invoices.

Every invoice carries the official MYSOBO logo: the map mark and the
wordmark, embedded as images with transparency (billing/assets, built by
``frontend/scripts/make_brand.py`` from the official artwork).

The standard PDF fonts have no rupee sign, so amounts use "Rs.". Text is
limited to Latin-1; anything else is replaced with "?". Text widths use the
real Helvetica metrics, so right-aligned numbers line up exactly.
"""

import functools
import pathlib
import zlib

ASSETS = pathlib.Path(__file__).resolve().parent / "assets"
LOGO_IMAGES = {"ImMark": "mysobo-mark.png", "ImWord": "mysobo-wordmark.png"}


@functools.lru_cache(maxsize=None)
def _image(name):
    """(width, height, compressed RGB, compressed alpha) for a logo PNG."""
    from PIL import Image

    with Image.open(ASSETS / LOGO_IMAGES[name]) as source:
        img = source.convert("RGBA")
    rgb, alpha = img.convert("RGB").tobytes(), img.getchannel("A").tobytes()
    return img.width, img.height, zlib.compress(rgb, 9), zlib.compress(alpha, 9)


# Brand palette (see "MySobo brand colours (recommended)").
BRAND = (0.169, 0.478, 0.294)       # Leaf Green #2B7A4B
BRAND_DEEP = (0.059, 0.227, 0.133)  # #0F3A22
MINT = (0.918, 0.973, 0.929)        # Mint Cream #EAF8ED
MINT_LINE = (0.694, 0.875, 0.749)   # #B1DFBF
MARIGOLD = (0.949, 0.639, 0.227)    # #F2A33A
HALDI = (0.988, 0.906, 0.769)       # #FCE7C4
INK = (0.102, 0.137, 0.110)         # #1A231C
MUTED = (0.290, 0.329, 0.298)       # #4A544C
LINE = (0.863, 0.922, 0.875)        # #DCEBDF
PAPER = (0.988, 0.996, 0.984)       # #FCFEFB
WHITE = (1, 1, 1)
RED = (0.702, 0.149, 0.118)         # #B3261E

PAGE_W, PAGE_H = 595, 842  # A4 in points

# Helvetica / Helvetica-Bold advance widths (1/1000 em) for ASCII 32..126.
_HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584]
_HELV_BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]


def _latin(value):
    return str(value).encode("latin-1", "replace").decode("latin-1")


def _text(value):
    return _latin(value).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def text_width(value, size, bold=False):
    table = _HELV_BOLD if bold else _HELV
    total = 0
    for char in _latin(value):
        code = ord(char)
        total += table[code - 32] if 32 <= code <= 126 else 556
    return total * size / 1000


def rupees(paise):
    whole, part = divmod(int(paise), 100)
    digits = str(whole)
    # Indian grouping: 1,23,456
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        digits = ",".join(groups + [tail])
    return f"Rs. {digits}.{part:02d}"


_ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
         "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
_TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]


def _below_hundred(n):
    if n < 20:
        return _ONES[n]
    return (_TENS[n // 10] + (" " + _ONES[n % 10] if n % 10 else "")).strip()


def _below_thousand(n):
    hundreds, rest = divmod(n, 100)
    parts = []
    if hundreds:
        parts.append(f"{_ONES[hundreds]} Hundred")
    if rest:
        parts.append(_below_hundred(rest))
    return " ".join(parts)


def amount_in_words(paise):
    """Indian numbering: 58882 -> 'Rupees Five Hundred Eighty Eight and Eighty Two Paise Only'."""
    whole, part = divmod(int(paise), 100)
    parts = []
    crore, rest = divmod(whole, 10_000_000)
    lakh, rest = divmod(rest, 100_000)
    thousand, rest = divmod(rest, 1000)
    if crore:
        parts.append(f"{_below_thousand(crore) if crore < 1000 else crore} Crore")
    if lakh:
        parts.append(f"{_below_hundred(lakh)} Lakh")
    if thousand:
        parts.append(f"{_below_hundred(thousand)} Thousand")
    if rest:
        parts.append(_below_thousand(rest))
    words = "Rupees " + (" ".join(parts) if parts else "Zero")
    if part:
        words += f" and {_below_hundred(part)} Paise"
    return words + " Only"


class _Page:
    def __init__(self):
        self.ops = []

    def color(self, rgb, stroke=False):
        self.ops.append("%.3f %.3f %.3f %s" % (*rgb, "RG" if stroke else "rg"))

    def text(self, x, y, value, size=10, bold=False, rgb=INK, right=False, center=False):
        value = _latin(value)
        if right:
            x -= text_width(value, size, bold)
        elif center:
            x -= text_width(value, size, bold) / 2
        self.color(rgb)
        self.ops.append(f"BT /{'F2' if bold else 'F1'} {size} Tf {x:.2f} {y:.2f} Td ({_text(value)}) Tj ET")

    def rect(self, x, y, w, h, rgb):
        self.color(rgb)
        self.ops.append(f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re f")

    def round_rect(self, x, y, w, h, r, fill=None, stroke=None, width=0.8):
        k = 0.5523 * r
        path = (
            f"{x + r:.2f} {y:.2f} m {x + w - r:.2f} {y:.2f} l "
            f"{x + w - r + k:.2f} {y:.2f} {x + w:.2f} {y + r - k:.2f} {x + w:.2f} {y + r:.2f} c "
            f"{x + w:.2f} {y + h - r:.2f} l "
            f"{x + w:.2f} {y + h - r + k:.2f} {x + w - r + k:.2f} {y + h:.2f} {x + w - r:.2f} {y + h:.2f} c "
            f"{x + r:.2f} {y + h:.2f} l "
            f"{x + r - k:.2f} {y + h:.2f} {x:.2f} {y + h - r + k:.2f} {x:.2f} {y + h - r:.2f} c "
            f"{x:.2f} {y + r:.2f} l "
            f"{x:.2f} {y + r - k:.2f} {x + r - k:.2f} {y:.2f} {x + r:.2f} {y:.2f} c h"
        )
        if fill:
            self.color(fill)
        if stroke:
            self.color(stroke, stroke=True)
            self.ops.append(f"{width} w")
        self.ops.append(f"{path} {'B' if fill and stroke else 'f' if fill else 'S'}")

    def circle(self, cx, cy, r, rgb):
        k = 0.5523 * r
        self.color(rgb)
        self.ops.append(
            f"{cx + r:.2f} {cy:.2f} m "
            f"{cx + r:.2f} {cy + k:.2f} {cx + k:.2f} {cy + r:.2f} {cx:.2f} {cy + r:.2f} c "
            f"{cx - k:.2f} {cy + r:.2f} {cx - r:.2f} {cy + k:.2f} {cx - r:.2f} {cy:.2f} c "
            f"{cx - r:.2f} {cy - k:.2f} {cx - k:.2f} {cy - r:.2f} {cx:.2f} {cy - r:.2f} c "
            f"{cx + k:.2f} {cy - r:.2f} {cx + r:.2f} {cy - k:.2f} {cx + r:.2f} {cy:.2f} c f"
        )

    def line(self, x1, y1, x2, y2, rgb=LINE, width=0.6):
        self.color(rgb, stroke=True)
        self.ops.append(f"{width} w {x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l S")

    def image(self, name, x, bottom, height):
        """A logo image (LOGO_IMAGES) with its bottom-left corner at (x, bottom). Returns its width."""
        w, h, _, _ = _image(name)
        width = height * w / h
        self.ops.append(f"q {width:.2f} 0 0 {height:.2f} {x:.2f} {bottom:.2f} cm /{name} Do Q")
        return width

    def mark(self, x, top, height):
        """The MYSOBO map mark with its top-left corner at (x, top)."""
        return self.image("ImMark", x, top - height, height)

    def wordmark(self, x, bottom, height):
        """The MYSOBO wordmark (its O is the red pin)."""
        return self.image("ImWord", x, bottom, height)


def _build(content, title="Invoice"):
    stream = content.encode("latin-1")
    names = [n for n in LOGO_IMAGES if f"/{n} Do" in content]
    first = 9  # image objects follow the 8 fixed objects; Info comes last
    xobjects = " ".join(f"/{n} {first + 2 * i} 0 R" for i, n in enumerate(names))
    images = []
    for i, n in enumerate(names):
        w, h, rgb, alpha = _image(n)
        smask = f"/SMask {first + 2 * i + 1} 0 R "
        for data, space, extra in ((rgb, "DeviceRGB", smask), (alpha, "DeviceGray", "")):
            head = (f"<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /{space} "
                    f"/BitsPerComponent 8 /Filter /FlateDecode {extra}/Length {len(data)} >>\nstream\n")
            images.append(head.encode("latin-1") + data + b"\nendstream")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_W} {PAGE_H}] /Contents 4 0 R "
        f"/Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R >> /XObject << {xobjects} >> >> >>".encode("latin-1"),
        f"<< /Length {len(stream)} >>\nstream\n".encode("latin-1") + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Times-BoldItalic /Encoding /WinAnsiEncoding >>",
        *images,
        f"<< /Title ({_text(title)}) /Author (MYSOBO) /Creator (MYSOBO billing) >>".encode("latin-1"),
    ]
    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{number} 0 obj\n".encode("latin-1") + body + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("latin-1")
    for offset in offsets:
        out += f"{offset:010d} 00000 n \n".encode("latin-1")
    out += (f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R /Info {len(objects)} 0 R >>\n"
            f"startxref\n{xref}\n%%EOF\n").encode("latin-1")
    return bytes(out)


def _wrap(value, size, width, bold=False):
    lines, current = [], ""
    for word in _latin(value).split():
        trial = f"{current} {word}".strip()
        if not current or text_width(trial, size, bold) <= width:
            current = trial
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


_STATUS_STYLE = {
    "paid": (MINT, BRAND_DEEP),
    "pending": (HALDI, (0.227, 0.133, 0.0)),
    "overdue": ((0.988, 0.886, 0.886), RED),
    "cancelled": ((0.933, 0.937, 0.933), MUTED),
}

_METHODS = {"upi": "UPI", "cash": "Cash", "razorpay": "Razorpay (online)", "card": "Card", "bank": "Bank transfer"}


def _payment(invoice):
    try:
        return invoice.payment
    except Exception:  # no related payment row
        return None


def invoice_pdf(invoice):
    from django.conf import settings

    seller = getattr(settings, "INVOICE_SELLER_NAME", "MYSOBO") or "MYSOBO"
    seller_address = getattr(settings, "INVOICE_SELLER_ADDRESS", "") or ""
    seller_gstin = getattr(settings, "INVOICE_SELLER_GSTIN", "") or ""
    seller_email = getattr(settings, "INVOICE_SELLER_EMAIL", "") or ""
    seller_phone = getattr(settings, "INVOICE_SELLER_PHONE", "") or ""
    page = _Page()
    left, right = 48, PAGE_W - 48
    width = right - left

    page.rect(0, 0, PAGE_W, PAGE_H, PAPER)
    page.rect(0, PAGE_H - 8, PAGE_W, 8, BRAND)

    # ---- Header: official logo lockup (left), document title + status (right).
    top = PAGE_H - 40
    mark_w = page.mark(left, top, 54)
    page.wordmark(left + mark_w + 12, top - 31, 19)
    page.text(left + mark_w + 13, top - 45, "South Bopal, in one place", size=8.5, rgb=MUTED)

    if invoice.status == "paid":
        title = "TAX INVOICE" if seller_gstin else "INVOICE"
    else:
        title = "PAYMENT REQUEST"  # an unpaid bill is never presented as an invoice
    page.text(right, top - 20, title, size=20, bold=True, rgb=BRAND_DEEP, right=True)
    page.text(right, top - 36, f"No. {invoice.number}", size=10, bold=True, rgb=INK, right=True)
    pill_bg, pill_fg = _STATUS_STYLE.get(str(invoice.status).lower(), _STATUS_STYLE["cancelled"])
    status = invoice.get_status_display().upper()
    pill_w = text_width(status, 8, True) + 20
    page.round_rect(right - pill_w, top - 62, pill_w, 17, 8.5, fill=pill_bg)
    page.text(right - pill_w / 2, top - 56.5, status, size=8, bold=True, rgb=pill_fg, center=True)

    y = top - 80
    page.line(left, y, right, y, MINT_LINE, 0.8)

    # ---- From / Billed to / Details: three aligned columns.
    y -= 24
    col = width / 3
    cols = (left, left + col + 4, left + 2 * col + 16)
    for x, label in zip(cols, ("FROM", "BILLED TO", "INVOICE DETAILS")):
        page.text(x, y, label, size=7.5, bold=True, rgb=BRAND)

    def block(x, y0, lines, max_w):
        yy = y0
        for index, value in enumerate(lines):
            if not value:
                continue
            first = index == 0
            size = 10.5 if first else 9
            for part in _wrap(value, size, max_w, first)[:3]:
                page.text(x, yy, part, size=size, bold=first, rgb=INK if first else MUTED)
                yy -= 14 if first else 12.5
        return yy

    y0 = y - 17
    max_w = col - 18
    end_from = block(cols[0], y0, [seller, seller_address, seller_phone, seller_email,
                                   f"GSTIN: {seller_gstin}" if seller_gstin else ""], max_w)
    end_to = block(cols[1], y0, [invoice.business_name, invoice.business_address, invoice.business_phone,
                                 invoice.business_email, f"GSTIN: {invoice.business_gst}" if invoice.business_gst else ""], max_w)
    details = [
        ("Invoice date", invoice.issued_on.strftime("%d %b %Y")),
        ("Due date", invoice.due_on.strftime("%d %b %Y")),
        ("Period", f"{invoice.period_start.strftime('%d %b')} - {invoice.period_end.strftime('%d %b %Y')}"),
    ]
    if invoice.paid_on:
        details.append(("Paid on", invoice.paid_on.strftime("%d %b %Y")))
    yy = y0
    for label, value in details:
        page.text(cols[2], yy, label, size=9, rgb=MUTED)
        page.text(right, yy, value, size=9, bold=True, right=True)
        yy -= 14
    y = min(end_from, end_to, yy) - 20

    # ---- Line items.
    c_no, c_desc, c_sac, c_qty, c_rate, c_amt = left + 12, left + 34, left + 262, left + 330, left + 405, right - 12
    page.round_rect(left, y - 9, width, 26, 8, fill=BRAND)
    for x, label, align_right in ((c_no, "#", False), (c_desc, "DESCRIPTION", False), (c_sac, "SAC", False),
                                  (c_qty, "QTY", True), (c_rate, "RATE", True), (c_amt, "AMOUNT", True)):
        page.text(x, y, label, size=8, bold=True, rgb=WHITE, right=align_right)
    y -= 34
    amount = rupees(invoice.amount_paise)
    items = [(f"MYSOBO {invoice.get_plan_display()} plan", "Business listing subscription for one month", "998365", "1", amount, amount)]
    for index, (name, sub, sac, qty, rate, total) in enumerate(items, start=1):
        page.text(c_no, y, str(index), size=10, rgb=MUTED)
        page.text(c_desc, y, name, size=10.5, bold=True)
        page.text(c_desc, y - 13, sub, size=8.5, rgb=MUTED)
        page.text(c_sac, y, sac, size=9.5, rgb=MUTED)
        page.text(c_qty, y, qty, size=10, right=True)
        page.text(c_rate, y, rate, size=10, right=True)
        page.text(c_amt, y, total, size=10, bold=True, right=True)
        y -= 26
        page.line(left, y, right, y, LINE, 0.8)
        y -= 6

    # ---- Totals (right) and amount in words (left).
    y -= 18
    totals_x = left + width * 0.55
    rows = [("Subtotal", amount)]
    if seller_gstin:
        half = invoice.gst_paise // 2
        rows += [(f"CGST @ {invoice.gst_percent / 2:g}%", rupees(half)),
                 (f"SGST @ {invoice.gst_percent / 2:g}%", rupees(invoice.gst_paise - half))]
    else:
        rows.append((f"GST @ {invoice.gst_percent}%", rupees(invoice.gst_paise)))
    ty = y
    for label, value in rows:
        page.text(totals_x + 12, ty, label, size=9.5, rgb=MUTED)
        page.text(c_amt, ty, value, size=9.5, right=True)
        ty -= 18
    ty -= 8
    page.round_rect(totals_x, ty - 11, right - totals_x, 30, 8, fill=MINT)
    page.text(totals_x + 12, ty, "Total", size=12, bold=True, rgb=BRAND_DEEP)
    page.text(c_amt, ty, rupees(invoice.total_paise), size=13, bold=True, rgb=BRAND_DEEP, right=True)
    if invoice.status == "paid":
        ty -= 30
        page.text(totals_x + 12, ty, "Amount paid", size=9.5, rgb=MUTED)
        page.text(c_amt, ty, rupees(invoice.total_paise), size=9.5, bold=True, rgb=BRAND, right=True)
        ty -= 16
        page.text(totals_x + 12, ty, "Balance due", size=9.5, rgb=MUTED)
        page.text(c_amt, ty, rupees(0), size=9.5, bold=True, right=True)

    page.text(left, y, "AMOUNT IN WORDS", size=7.5, bold=True, rgb=BRAND)
    wy = y - 15
    for part in _wrap(amount_in_words(invoice.total_paise), 9.5, totals_x - left - 28)[:4]:
        page.text(left, wy, part, size=9.5)
        wy -= 13
    y = min(ty, wy) - 34

    # ---- Payment information.
    payment = _payment(invoice)
    info = []
    if invoice.status == "paid":
        method = (getattr(payment, "method", "") or "").strip()
        method = _METHODS.get(method.lower(), method.title())
        info.append(("Status", "Paid in full" + (f" by {method}" if method else "")))
        ref = getattr(payment, "gateway_ref", "") or ""
        if ref:
            info.append(("Reference", ref[:60]))
    elif invoice.status == "cancelled":
        info.append(("Status", "This invoice was cancelled. No payment is due."))
    else:
        info.append(("Amount due", f"{rupees(invoice.total_paise)} by {invoice.due_on.strftime('%d %b %Y')}"))
        info.append(("Note", "This is not a tax invoice. The tax invoice is issued when the payment is received."))
        info.append(("How to pay", "Pay online from your MYSOBO owner dashboard (UPI, card or netbanking), or by UPI or cash to the MYSOBO team."))
    box_h = 30 + sum(12 * len(_wrap(v, 9, width - 130)[:2]) + 5 for _, v in info)
    page.round_rect(left, y - box_h, width, box_h + 8, 10, fill=WHITE, stroke=MINT_LINE, width=0.8)
    page.text(left + 16, y - 10, "PAYMENT INFORMATION", size=7.5, bold=True, rgb=BRAND)
    iy = y - 27
    for label, value in info:
        page.text(left + 16, iy, label, size=9, rgb=MUTED)
        for part in _wrap(value, 9, width - 130)[:2]:
            page.text(left + 108, iy, part, size=9, bold=label in ("Status", "Amount due"))
            iy -= 12
        iy -= 5

    # ---- Footer.
    page.line(left, 74, right, 74, MINT_LINE, 0.8)
    page.mark(left, 61, 16)
    page.text(left + 20, 49, "Thank you for growing with MYSOBO.", size=9, bold=True, rgb=BRAND_DEEP)
    page.text(right, 49, "Computer-generated invoice. No signature required.", size=7.5, rgb=MUTED, right=True)
    footer = "  |  ".join(v for v in (seller, seller_address, seller_email or "mysobo.vercel.app") if v)
    page.text(PAGE_W / 2, 26, footer, size=7.5, rgb=MUTED, center=True)
    return _build("\n".join(page.ops), title=f"Invoice {invoice.number}")
