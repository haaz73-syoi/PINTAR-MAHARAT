"""Siluet tempat untuk peta kecil (public/hud/ikon-peta.webp): satu jalur, petak 192 px.

python tools/peta/ikon_peta.py <badan-unta.json> <badan-kuda.json> <keluar.webp>
Unta dan kuda ialah bayang sisi model game sendiri (tools/haiwan/kepala.cjs dengan z rendah -99); yang lain dilukis di sini.
"""
import json
import math
import sys

from PIL import Image, ImageDraw, ImageFilter

UNTA, KUDA, OUT = sys.argv[1:4]
CELL, K = 192, 6
INK, PAGE = (66, 38, 20, 255), (240, 224, 188, 255)
u = CELL * K / 100


class Lukis:
    def __init__(self):
        self.im = Image.new("RGBA", (CELL * K, CELL * K), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, c=INK):
        self.d.polygon([(x * u, y * u) for x, y in pts], fill=c)

    def rect(self, x0, y0, x1, y1, c=INK):
        self.d.rectangle([x0 * u, y0 * u, x1 * u, y1 * u], fill=c)

    def oval(self, x, y, rx, ry, c=INK):
        self.d.ellipse([(x - rx) * u, (y - ry) * u, (x + rx) * u, (y + ry) * u], fill=c)

    def arch(self, x, w, top, base, c=PAGE):
        """Pintu atau tingkap lengkung meruncing."""
        r = w / 2
        pts = [(x - r, base), (x - r, top + r * 1.15)]
        pts += [(x - r * math.cos(t), top + r * 1.15 - r * 1.15 * math.sin(t) ** 0.85) for t in [i / 16 * math.pi for i in range(1, 16)]]
        pts += [(x + r, top + r * 1.15), (x + r, base)]
        self.poly(pts, c)

    def done(self):
        return self.im.resize((CELL, CELL), Image.LANCZOS)


def masjid():
    g = Lukis()
    g.rect(5, 83, 95, 86)
    g.rect(16, 56, 84, 83)
    g.rect(13, 53, 87, 57)
    for i in range(12):
        g.rect(15 + i * 6.2, 50.5, 18.2 + i * 6.2, 54)
    # Kubah di atas gendang.
    g.rect(35, 46, 65, 54)
    g.poly([(50 + 15.5 * math.cos(t) * (1 + 0.08 * math.sin(2 * abs(math.pi / 2 - t))), 47 - 17 * math.sin(t) ** 0.9 - 3.5 * max(0, math.sin(t)) ** 14) for t in [i / 60 * math.pi for i in range(61)]])
    g.rect(49.3, 20, 50.7, 30)
    g.oval(50, 21.5, 1.8, 1.8)
    for x in (13, 87):
        g.rect(x - 4.6, 30, x + 4.6, 83)
        g.rect(x - 6.6, 41, x + 6.6, 44)
        g.rect(x - 6.0, 29, x + 6.0, 32)
        g.rect(x - 3.4, 20, x + 3.4, 30)
        g.poly([(x + 4.2 * math.cos(t), 21 - 7.5 * math.sin(t) ** 0.8) for t in [i / 30 * math.pi for i in range(31)]])
        g.rect(x - 0.7, 6, x + 0.7, 15)
        g.rect(x - 1.2, 23, x + 1.2, 28, PAGE)
    for i, x in enumerate((26, 38, 50, 62, 74)):
        g.arch(x, 9 if i == 2 else 7, 62 if i == 2 else 65, 83)
    g.rect(21, 59, 79, 60.4, PAGE)
    return g.done()


def pasar():
    g = Lukis()
    g.rect(8, 83, 92, 86)
    for x in (15, 85):
        g.rect(x - 2.2, 42, x + 2.2, 83)
    # Kain teduh berjalur dengan tepi beralun.
    n = 7
    for i in range(n):
        a, b = 20 + 60 * i / n, 20 + 60 * (i + 1) / n
        c, d = 5 + 90 * i / n, 5 + 90 * (i + 1) / n
        col = (142, 66, 48, 255) if i % 2 == 0 else (222, 196, 152, 255)
        g.poly([(a, 24), (b, 24), (d, 45), (c, 45)], col)
        g.oval((c + d) / 2, 45, (d - c) / 2, 5.4, col)
    g.d.line([(p[0] * u, p[1] * u) for p in ((20, 24), (80, 24), (95, 45), (5, 45), (20, 24))], fill=INK, width=round(2.2 * u), joint="curve")
    for i in range(n):
        c, d = 5 + 90 * i / n, 5 + 90 * (i + 1) / n
        g.d.arc([c * u, 39.6 * u, d * u, 50.8 * u], 0, 180, fill=INK, width=round(1.8 * u))
    g.rect(20, 65, 80, 83)
    g.rect(17, 62, 83, 66)
    for x, r in ((29, 5), (39, 6), (50, 5.4), (61, 6), (71, 5)):
        g.oval(x, 62, r, r * 0.9)
    for y in (71, 77):
        g.rect(22, y, 78, y + 0.9, (124, 88, 58, 255))
    return g.done()


def rumah():
    """Rumah kota: dinding lumpur, bumbung rata dengan tembok pendek, bilik atas."""
    g = Lukis()
    g.rect(10, 83, 90, 86)
    g.poly([(17, 83), (19, 44), (81, 44), (83, 83)])
    g.rect(16.5, 41, 83.5, 46)
    g.poly([(48, 42), (49, 22), (77, 22), (78, 42)])
    g.rect(46.5, 19.5, 79.5, 24)
    for x in (24, 33, 42):  # hujung kayu bumbung
        g.rect(x, 49, x + 2.6, 51.6, PAGE)
    g.arch(37, 14, 58, 83)
    g.rect(36.3, 60, 37.7, 83)
    g.rect(58, 57, 71, 68, PAGE)
    for x in (62, 66.6):
        g.rect(x - 0.6, 57, x + 0.6, 68)
    g.arch(63, 9, 28, 38)
    return g.done()


def ilmu():
    """Rumah Ilmu: kitab terbuka di atas rehal."""
    g = Lukis()
    g.rect(14, 83, 86, 86)
    g.poly([(22, 83), (30, 83), (66, 55), (59, 52)])
    g.poly([(78, 83), (70, 83), (34, 55), (41, 52)])
    for s in (-1, 1):
        top = [(50 + s * x, 30 - 7 * math.sin(min(1, x / 40 * 1.15) * math.pi * 0.62) + 5 * (x / 40) ** 2) for x in range(0, 41, 2)]
        low = [(x, y + 24) for x, y in reversed(top)]
        g.poly([(x + (s * 3 if i else 0), y - 2) for i, (x, y) in enumerate(top)] + [(x + s * 3, y + 4) for x, y in low])
        g.poly([(50 + (x - 50) * 0.94, y + 1.5) for x, y in top[1:]] + [(50 + (x - 50) * 0.94, y - 0.5) for x, y in low[:-1]], PAGE)
        for k in range(4):
            line = [(50 + s * x, 30 - 7 * math.sin(min(1, x / 40 * 1.15) * math.pi * 0.62) + 5 * (x / 40) ** 2 + 6 + k * 4.6) for x in range(7, 34, 2)]
            g.d.line([(a * u, b * u) for a, b in line], fill=(120, 84, 52, 255), width=round(1.3 * u), joint="curve")
    return g.done()


def telaga():
    g = Lukis()
    g.rect(12, 83, 88, 86)
    for x in (26, 74):
        g.rect(x - 2.6, 26, x + 2.6, 66)
    g.rect(18, 24, 82, 29.5)
    g.oval(50, 27, 6, 6)
    g.rect(49.3, 30, 50.7, 50)
    g.poly([(44, 48), (56, 48), (54.2, 60), (45.8, 60)])
    g.poly([(20, 62), (80, 62), (77, 83), (23, 83)])
    g.rect(17, 59.5, 83, 65)
    for y, off in ((70.5, 0), (76.5, 6)):
        g.rect(23, y, 77, y + 0.9, (150, 112, 76, 255))
        for x in range(30 + off, 78, 12):
            g.rect(x, y - 5 if y > 72 else 65, x + 0.9, y, (150, 112, 76, 255))
    return g.done()


def haiwan(fail, skip, wakaf=False):
    """Bayang sisi model: kepala di kiri; wakaf = di bawah atap (tempat kuda)."""
    tris = []
    for part in json.load(open(fail)):
        if any(part["name"].startswith(s) for s in skip):
            continue
        v = part["v"]
        tris += [[(-v[i][2], -v[i][1]) for i in f] for f in part["f"]]
    xs = [p[0] for t in tris for p in t]
    ys = [p[1] for t in tris for p in t]
    k = min(86 / (max(xs) - min(xs)), 74 / (max(ys) - min(ys))) * (0.72 if wakaf else 1)
    cx, base = (min(xs) + max(xs)) / 2, max(ys)
    g = Lukis()
    for t in tris:
        g.poly([(50 + (x - cx) * k, 84 + (y - base) * k) for x, y in t])
    # Tutup celah halus di antara segi tiga.
    a = g.im.getchannel("A").filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    g.im = Image.merge("RGBA", [Image.new("L", a.size, c) for c in INK[:3]] + [a])
    g.d = ImageDraw.Draw(g.im)
    g.rect(8, 83, 92, 85.6)
    if wakaf:
        g.poly([(50, 10), (95, 33), (95, 38), (5, 38), (5, 33)])
        g.poly([(50, 18), (80, 33.5), (20, 33.5)], PAGE)
        for x in (12, 88):
            g.rect(x - 2, 36, x + 2, 84)
    return g.done()


cells = [masjid(), pasar(), haiwan(UNTA, ("Unta_Muatan", "Unta_Pelana")), rumah(), haiwan(KUDA, ("Kuda_Pelana",), wakaf=True), ilmu(), telaga()]
sheet = Image.new("RGBA", (CELL * len(cells), CELL), (0, 0, 0, 0))
for i, c in enumerate(cells):
    sheet.paste(c, (i * CELL, 0))
sheet.save(OUT, quality=92, method=6, alpha_quality=95)
print(sheet.size)
