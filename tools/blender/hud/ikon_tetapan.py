"""Bahagian emas untuk menu Tetapan: 9 ikon kategori, ikon kawalan, tombol, butang main, hiasan, gambaran kota.

python ikon_tetapan.py <folder keluar> <badan-unta.json> [nama ...] [--cepat]
Ukuran dalam unit rekaan (1672 x 941), y ke bawah. Semua bentuk dibina di sini; unta ialah bayang sisi
model game sendiri (tools/haiwan/kepala.cjs dengan z rendah -99). Huruf A dan ayn daripada fon Alegreya dan Amiri (OFL).
"""
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2  # noqa: E402
import dasar as D  # noqa: E402
import numpy as np  # noqa: E402
from fontTools.pens.recordingPen import DecomposingRecordingPen  # noqa: E402
from fontTools.ttLib import TTFont  # noqa: E402

TAU = math.pi * 2
args = [a for a in sys.argv[1:] if not a.startswith("--")]
OUT, UNTA, ONLY = args[0], args[1], args[2:]
FAST = "--cepat" in sys.argv
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../node_modules/@fontsource")
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- alat
def polar(r, a, x=0.0, y=0.0):
    return (x + r * math.cos(a), y + r * math.sin(a))


def box(x0, y0, x1, y1, r=0.0, n=5):
    if r <= 0:
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    out = []
    for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        out += [polar(r, math.radians(a + 90 * i / n), cx, cy) for i in range(n + 1)]
    return out


def arc(r, a0, a1, x=0.0, y=0.0, n=24):
    return [polar(r, math.radians(a0 + (a1 - a0) * i / n), x, y) for i in range(n + 1)]


def move(poly, x=0.0, y=0.0, turn=0.0, k=1.0, flip=False):
    c, s = math.cos(turn), math.sin(turn)
    out = []
    for px, py in poly:
        px = (-px if flip else px) * k
        py *= k
        out.append((x + px * c - py * s, y + px * s + py * c))
    return out


def dark():
    return D.plain("Gelap", (0.022, 0.012, 0.006), rough=0.5, metallic=0.7, bump=0.3)


def relief(polys, gold, h=2.8, bevel=0.85, z=0.0):
    """Kepingan emas dengan bibir gelap di bawahnya, supaya jelas pada kulit dan zamrud."""
    return D.slab(polys, h, gold, z=z, bevel=bevel, steps=4)


def glyph(font, char, size, x, y):
    """Garis luar satu huruf, tinggi ikut unit em, pusat kotaknya di (x, y)."""
    f = TTFont(os.path.join(FONTS, font))
    name = f.getBestCmap()[ord(char)]
    pen = DecomposingRecordingPen(f.getGlyphSet())
    f.getGlyphSet()[name].draw(pen)
    polys, cur = [], []
    n = 10
    for op, a in pen.value:
        if op == "moveTo":
            cur = [a[0]]
        elif op == "lineTo":
            cur.append(a[0])
        elif op == "curveTo":
            p0, (p1, p2, p3) = cur[-1], a
            for i in range(1, n + 1):
                t = i / n
                s = 1 - t
                cur.append(tuple(s**3 * p0[k] + 3 * s * s * t * p1[k] + 3 * s * t * t * p2[k] + t**3 * p3[k] for k in (0, 1)))
        elif op == "qCurveTo":
            pts = list(a)
            p0 = cur[-1]
            for i, q in enumerate(pts[:-1]):
                end = pts[-1] if i == len(pts) - 2 else ((q[0] + pts[i + 1][0]) / 2, (q[1] + pts[i + 1][1]) / 2)
                for j in range(1, n + 1):
                    t = j / n
                    s = 1 - t
                    cur.append(tuple(s * s * p0[k] + 2 * s * t * q[k] + t * t * end[k] for k in (0, 1)))
                p0 = end
        elif op in ("closePath", "endPath"):
            polys.append(cur)
    k = size / f["head"].unitsPerEm
    xs = [p[0] for q in polys for p in q]
    ys = [p[1] for q in polys for p in q]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    clean = []
    for q in polys:
        r = [((p[0] - cx) * k + x, -(p[1] - cy) * k + y) for p in q]
        clean.append([p for i, p in enumerate(r) if math.dist(p, r[i - 1]) > 1e-3])
    return clean


_camel = None


def camel(width, x, base, flip=False):
    """Bayang sisi unta game, kaki di garis base."""
    global _camel
    if _camel is None:
        faces = []
        for part in json.load(open(UNTA)):
            if part["name"] not in ("Unta_Muatan", "Unta_Pelana"):
                faces += [np.array([(part["v"][i][2], part["v"][i][1]) for i in f], float) for f in part["f"]]
        every = np.concatenate(faces)
        lo, hi = every.min(0), every.max(0)
        k = 1400 / (hi[0] - lo[0])
        w, h = 1440, int((hi[1] - lo[1]) * k) + 40
        im = np.zeros((h, w), np.uint8)
        for f in faces:
            q = np.stack([(f[:, 0] - lo[0]) * k + 20, h - 20 - (f[:, 1] - lo[1]) * k], -1)
            cv2.fillConvexPoly(im, q.round().astype(np.int32), 255)
        im = cv2.morphologyEx(im, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        im = cv2.GaussianBlur(im, (0, 0), 4)
        im = (im > 120).astype(np.uint8) * 255
        found, _ = cv2.findContours(im, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        out = []
        for c in found:
            if cv2.contourArea(c) < 1500:
                continue
            c = cv2.approxPolyDP(c, 2.4, True)[:, 0, :].astype(float)
            out.append([((a - w / 2) / 1400, (b - (h - 20)) / 1400) for a, b in c])
        _camel = out
    return [[(x + (-a if flip else a) * width, base + b * width) for a, b in q] for q in _camel]


# ---------------------------------------------------------------- 9 ikon kategori (48 x 48)
def i_audio(gold):
    relief([box(-20, -6.4, -13.4, 6.4, 1.2)], gold)
    relief([D.path("M-12.4 -6.4 L-3.2 -14.6 C-2.2 -15.4 -0.8 -14.8 -0.8 -13.4 V13.4 C-0.8 14.8 -2.2 15.4 -3.2 14.6 L-12.4 6.4 Z")[0]], gold, h=3.4, bevel=1.1)
    for r, a in ((7.4, 40), (13.6, 44), (19.8, 46)):
        D.tube([arc(r, -a, a, 0.6)], 1.55, gold, closed=False, z=1.2)
    return 48, 48


def i_grafik(gold):
    D.slab([box(-21, -16, 21, 16, 2.5), box(-17.6, -12.6, 17.6, 12.6, 1.2)], 3.0, gold, bevel=0.9)
    D.dome(3.7, 2.2, gold, x=8.6, y=-4.8, z=0.2)
    for i in range(8):
        a = i / 8 * TAU
        D.tube([[polar(5.2, a, 8.6, -4.8), polar(6.9, a, 8.6, -4.8)]], 0.62, gold, closed=False, z=0.6)
    relief([D.path("M-17.6 12.7 V7.5 L-9 -3.6 L-3.6 3.2 L-0.4 -0.4 L9.6 12.7 Z")[0]], gold, h=1.8, bevel=0.7)
    relief([D.path("M2.6 12.7 C6 7.6 11.6 5.6 17.6 6.6 V12.7 Z")[0]], gold, h=2.6, bevel=0.7)
    return 48, 48


def i_kawalan(gold):
    arrow = D.path("M0 -21.4 L8 -11.6 H3 V-6.4 H-3 V-11.6 H-8 Z")[0]
    for q in range(4):
        relief([move(arrow, turn=q * TAU / 4)], gold)
    D.dome(3.9, 2.6, gold, z=0.2)
    for q in range(4):
        x, y = polar(12.6, TAU / 8 + q * TAU / 4)
        D.dome(1.6, 1.3, gold, x=x, y=y, z=0.2)
    return 48, 48


def i_hud(gold):
    D.slab([D.ticket(43, 33, 4.5, n=8), D.ticket(43, 33, 4.5, inset=3.0, n=8)], 3.0, gold, bevel=0.9)
    D.slab([D.circle(6.3, 48, -9.6, 4.6), D.circle(4.0, 40, -9.6, 4.6)], 2.4, gold, bevel=0.6)
    D.dome(1.6, 1.4, gold, x=-9.6, y=4.6, z=0.2)
    relief([box(-15.6, -10.4, -3.6, -7.0, 1.6)], gold, h=2.2, bevel=0.6)
    D.facets([(4.6, -8.8, 0), (8.4, -12.0, 0), (12.2, -8.8, 0), (8.4, -5.6, 0)], (8.4, -8.8), 1.8, gold, z=0.2)
    for i in range(3):
        relief([box(0.6 + i * 5.4, 6.0, 4.6 + i * 5.4, 10.4, 0.8)], gold, h=2.2, bevel=0.6)
    return 48, 48


def i_permainan(gold):
    relief(camel(37, 0, 18.0), gold, h=2.6, bevel=0.42)
    D.tube([[(-19, 19.6), (19, 19.6)]], 1.0, gold, closed=False, z=0.4)
    return 48, 48


def i_pembelajaran(gold):
    left = D.path("M-1.3 -9.4 C-6 -13.6 -14 -14.4 -21 -12.6 V10.8 C-14 9.2 -6 10 -1.3 13.8 Z")[0]
    lines = []
    for i in range(4):
        y = -7.4 + i * 4.3
        lines.append(D.path(f"M-17.4 {y} C-12.6 {y - 0.9} -8 {y - 0.1} -5 {y + 1.8} V{y + 3.3} C-8 {y + 1.4} -12.6 {y + 0.6} -17.4 {y + 1.5} Z")[0])
    for f in (False, True):
        D.slab([move(left, flip=f)] + [move(q, flip=f) for q in lines], 2.8, gold, bevel=0.45, steps=3)
    relief([D.path("M-21 13.4 C-14 11.8 -5 12.8 0 17.2 C5 12.8 14 11.8 21 13.4 V16.2 C14 14.8 5 15.8 0 20 C-5 15.8 -14 14.8 -21 16.2 Z")[0]], gold, h=2.0, bevel=0.6)
    return 48, 48


def i_bahasa(gold):
    relief(glyph("alegreya/files/alegreya-latin-700-normal.woff", "A", 34, -11.2, -3.6), gold, h=2.8, bevel=0.6)
    relief(glyph("amiri/files/amiri-arabic-700-normal.woff", "ع", 33, 11.2, 2.4), gold, h=2.8, bevel=0.6)
    return 48, 48


def i_capaian(gold):
    D.tube([D.circle(20.4, 128)], 1.7, gold, z=0.6)
    D.dome(3.5, 2.6, gold, y=-10.4, z=0.2)
    body = "M-12.6 -5.6 C-6.4 -3.8 -3.2 -3.4 0 -3.4 C3.2 -3.4 6.4 -3.8 12.6 -5.6 L13.4 -2.2 C9.4 -0.9 6.6 -0.3 4.4 0 V4.6 L7.4 13.9 L3.9 15.1 L0.5 6.4 H-0.5 L-3.9 15.1 L-7.4 13.9 L-4.4 4.6 V0 C-6.6 -0.3 -9.4 -0.9 -13.4 -2.2 Z"
    relief([D.path(body)[0]], gold, h=2.8, bevel=0.8)
    return 48, 48


def i_simpanan(gold):
    D.slab([D.path("M-20 -4.2 V-7 C-20 -14 -13 -15.4 0 -15.4 C13 -15.4 20 -14 20 -7 V-4.2 Z")[0], box(-12.7, -12.6, -11.5, -4.21), box(11.5, -12.6, 12.7, -4.21)], 3.0, gold, bevel=0.5)
    D.slab([box(-20, -2.6, 20, 15.4, 1.2), box(-12.7, -2.59, -11.5, 13.4), box(11.5, -2.59, 12.7, 13.4)], 3.0, gold, bevel=0.5)
    D.slab([D.ticket(12, 13, 1.8, n=5), move(D.circle(1.7, 20), 0, -1.6), box(-0.7, -0.8, 0.7, 3.6)], 1.8, gold, z=2.8, bevel=0.4)
    for x in (-16.4, 16.4):
        for y in (1.2, 11.6):
            D.dome(1.0, 0.9, gold, x=x, y=y, z=2.8)
    return 48, 48


# ---------------------------------------------------------------- ikon kawalan (36 x 36)
def _speaker(gold, x=0.0):
    relief([[(p[0] + x, p[1]) for p in D.path("M-14 -4.6 H-8.6 L-0.6 -11.2 C0.4 -12 1.8 -11.4 1.8 -10 V10 C1.8 11.4 0.4 12 -0.6 11.2 L-8.6 4.6 H-14 C-15 4.6 -15.6 4 -15.6 3 V-3 C-15.6 -4 -15 -4.6 -14 -4.6 Z")[0]]], gold, bevel=0.8)


def k_suara(gold):
    _speaker(gold)
    for r, a in ((6.6, 42), (12.4, 46)):
        D.tube([arc(r, -a, a, 2.6)], 1.35, gold, closed=False, z=1.0)
    return 36, 36


def k_senyap(gold):
    _speaker(gold)
    for s in (1, -1):
        D.tube([[(6.4, -4.8 * s), (15.6, 4.8 * s)]], 1.5, gold, closed=False, z=1.0)
    return 36, 36


def _skip(gold, d):
    relief([[(p[0] * d, p[1]) for p in D.path("M-9.6 -10.2 L4.2 -1 C5 -0.4 5 0.4 4.2 1 L-9.6 10.2 C-10.4 10.8 -11.4 10.2 -11.4 9.2 V-9.2 C-11.4 -10.2 -10.4 -10.8 -9.6 -10.2 Z")[0]]], gold, h=3.2, bevel=1.1)
    a, b = sorted((6.8 * d, 10.6 * d))
    relief([box(a, -10.4, b, 10.4, 1.4)], gold, h=3.0, bevel=0.9)
    return 36, 36


def k_sebelum(gold):
    return _skip(gold, -1)


def k_seterusnya(gold):
    return _skip(gold, 1)


def k_main(gold):
    relief([D.path("M-6.6 -11.8 L11.4 -1.2 C12.4 -0.6 12.4 0.6 11.4 1.2 L-6.6 11.8 C-7.6 12.4 -8.8 11.8 -8.8 10.6 V-10.6 C-8.800 -11.8 -7.6 -12.4 -6.6 -11.8 Z")[0]], gold, h=3.4, bevel=1.2)
    return 36, 36


def k_jeda(gold):
    for x in (-8.6, 2.8):
        relief([box(x, -11, x + 5.8, 11, 1.6)], gold, h=3.4, bevel=1.1)
    return 36, 36


def _head(gold, x, y, turn, s=5.4):
    relief([move([(0, -s), (s * 1.15, 0), (0, s)], x, y, turn)], gold, h=2.8, bevel=0.6)


def k_rawak(gold):
    for s in (1, -1):
        pts = D.path(f"M-14 {-7.4 * s} H-9.400 C-3 {-7.4 * s} 1 {7.4 * s} 7.4 {7.4 * s} H9.4")[0]
        D.tube([pts], 1.45, gold, closed=False, z=0.9 + 0.5 * (s > 0))
        _head(gold, 8.8, 7.4 * s, 0, 4.6)
    return 36, 36


def k_ulang(gold):
    for f in (0, math.pi):
        pts = move(D.path("M-12.4 1.6 V-1.4 C-12.4 -5.2 -10 -7.400 -6.4 -7.4 H7")[0], turn=f)
        D.tube([pts], 1.45, gold, closed=False, z=0.9)
        x, y = move([(6.6, -7.4)], turn=f)[0]
        _head(gold, x, y, f, 4.6)
    return 36, 36


def k_pilih(gold):
    D.tube([[(-8.4, -4), (0, 4.6), (8.4, -4)]], 1.9, gold, closed=False, z=1.0)
    return 36, 36


def k_betul(gold):
    D.tube([[(-9.6, 0.6), (-2.8, 7.4), (10, -7.4)]], 2.0, gold, closed=False, z=1.0)
    return 36, 36


# ---------------------------------------------------------------- tombol dan butang
def tombol(gold):
    """Tombol loyang bulat dengan bintang lapan mata terukir, untuk gelangsar dan suis."""
    D.slab([D.circle(14.6, 96)], 1.2, dark(), z=-1.4, bevel=0.3)
    D.slab([D.circle(13.4, 96)], 3.6, gold, bevel=1.7, steps=6)
    D.slab([D.circle(10.0, 96), D.star(7.6, inner=0.72)], 0.9, gold, z=3.2, bevel=0.35)
    D.dome(2.2, 1.3, gold, z=3.3)
    return 34, 34


def butang_main(gold):
    """Butang bulat zamrud dalam gelang emas."""
    green = D.enamel(a=(0.004, 0.070, 0.046), b=(0.0014, 0.026, 0.019))
    D.slab([D.circle(35.4, 160)], 1.4, dark(), z=-2.6, bevel=0.3)
    D.slab([D.circle(31, 160)], 1.4, green, z=-1.6, bevel=0.4)
    D.tube([D.circle(33.0, 192)], 2.1, gold, z=0.6)
    D.tube([D.circle(27.4, 160)], 0.6, gold, z=0)
    for i in range(24):
        a = (i + 0.5) / 24 * TAU
        D.dome(0.62, 0.7, gold, *polar(29.5, a), z=-0.2)
    return 76, 76


def pembahagi(gold):
    """Pembahagi di bawah tajuk: khatam di tengah, simpulan, dan garisan yang meruncing."""
    dk = dark()
    D.slab([D.star(14.2)], 0.8, dk, z=-1.2, bevel=0.15)
    D.tube([D.star(12.6)], 1.45, gold, z=0.2)
    D.tube([D.star(7.4, a0=-math.pi / 2 + TAU / 16)], 0.95, gold, z=0.3)
    D.dome(2.3, 1.7, gold, z=0.2)
    for s in (1, -1):
        def m(pts, s=s):
            return [(x * s, y) for x, y in pts]

        # Intan di antara dua gelung.
        D.slab([m([(17.4, 0), (23, -4.4), (28.6, 0), (23, 4.4)])], 0.8, dk, z=-1.0, bevel=0.1)
        D.facets([(*q, 0) for q in m([(18.6, 0), (23, -3.4), (27.4, 0), (23, 3.4)])], (23 * s, 0), 1.7, gold, z=0.1)
        for k in (0, 1):
            wave = [(30 + 26 * i / 40, (4.2 if k else -4.2) * math.sin(i / 40 * TAU)) for i in range(41)]
            D.tube([m(wave)], 0.95, gold, closed=False, z=0.2 + 0.7 * k)
        D.dome(1.3, 1.1, gold, x=36.5 * s, z=0.1)
        D.dome(1.3, 1.1, gold, x=49.5 * s, z=0.1)
        D.slab([m([(57, -1.5), (150, -0.95), (232, -0.2), (232, 0.2), (150, 0.95), (57, 1.5)])], 1.2, gold, bevel=0.18)
        D.facets([(*q, 0) for q in m([(150, 0), (157, -2.8), (164, 0), (157, 2.8)])], (157 * s, 0), 1.3, gold, z=0.5)
    return 480, 32


def penjuru(gold):
    """Hiasan bucu panel (kiri atas): bintang di bucu, dua garisan yang meruncing, lengkung kecil."""
    dk = dark()
    o = -40
    D.slab([D.star(10.4, o, o)], 0.8, dk, z=-1.2, bevel=0.15)
    D.tube([D.star(9.0, o, o)], 1.15, gold, z=0.2)
    D.dome(2.1, 1.5, gold, x=o, y=o, z=0.1)
    for flip in (False, True):
        def m(pts, flip=flip):
            return [(y, x) for x, y in pts] if flip else pts

        D.slab([m([(-28.5, o - 1.1), (20, o - 0.75), (58, o - 0.15), (58, o + 0.15), (20, o + 0.75), (-28.5, o + 1.1)])], 1.2, gold, bevel=0.15)
        D.facets([(*q, 0) for q in m([(4, o), (9.5, o - 2.7), (15, o), (9.5, o + 2.7)])], m([(9.5, o)])[0], 1.3, gold, z=0.4)
    D.tube([[polar(r, math.radians(a), o, o) for a in range(2, 89, 3)] for r in (24.5,)], 0.75, gold, closed=False, z=0.1)
    x, y = polar(24.5, TAU / 8, o, o)
    D.facets([(x + 4.4, y + 4.4, 0), (x + 2.4, y - 2.4, 0), (x - 3.2, y - 3.2, 0), (x - 2.4, y + 2.4, 0)], (x, y), 1.5, gold, z=0.3)
    return 120, 120


# ---------------------------------------------------------------- gambaran kota lama (relief loyang dalam gerbang)
def keel(w, top, spring, base, inset=0.0, n=26):
    """Garis gerbang meruncing: tiang tegak, dua lengkung, puncak lancip."""
    x = w / 2 - inset
    b = base - inset
    t = top + inset * 1.25
    right = D.path(f"M{x} {spring} C{x} {spring - (spring - t) * 0.52} {x * 0.62} {t + (spring - t) * 0.2} 0 {t}", n)[0]
    left = [(-px, py) for px, py in reversed(right)]
    return [(-x, b), (x, b)] + right + left[1:]


def house(x0, x1, top, base, doors=(), wins=(), beams=0):
    holes = [box(x0, top, x1, base)]
    for x, w, h in doors:
        r = w / 2
        holes.append([(x - r, base - 0.02), (x - r, base - h + r)] + [polar(r, math.radians(180 + a), x, base - h + r) for a in range(15, 180, 15)] + [(x + r, base - h + r), (x + r, base - 0.02)])
    for x, y, w, h in wins:
        r = w / 2
        holes.append([(x - r, y + h / 2), (x - r, y - h / 2 + r)] + [polar(r, math.radians(180 + a), x, y - h / 2 + r) for a in range(20, 180, 20)] + [(x + r, y - h / 2 + r), (x + r, y + h / 2)])
    return holes


def palm(x, base, h, s, mat, z):
    lean = 0.10 * s
    trunk = [(x - 1.5, base), (x - 0.9 + lean * h * 0.3, base - h * 0.5), (x - 0.7 + lean * h, base - h), (x + 0.7 + lean * h, base - h), (x + 0.9 + lean * h * 0.3, base - h * 0.5), (x + 1.5, base)]
    D.slab([trunk], 1.6, mat, z=z, bevel=0.3)
    cx, cy = x + lean * h, base - h
    for i, a in enumerate((-172, -150, -122, -90, -58, -30, -8, 14, 166)):
        t = math.radians(a)
        ln = 15 if i in (0, 6) else (13 if i < 7 else 10)
        tip = (cx + ln * math.cos(t), cy + ln * math.sin(t) * 0.72 + 5.2 * abs(math.cos(t)) ** 1.5)
        mid = (cx + ln * 0.52 * math.cos(t), cy + ln * 0.66 * math.sin(t) - 1.6)
        nx, ny = -(tip[1] - cy), tip[0] - cx
        k = 1.75 / (math.hypot(nx, ny) or 1)
        up = [(cx, cy)]
        dn = []
        for j in range(1, 9):
            u = j / 9
            px = (1 - u) ** 2 * cx + 2 * (1 - u) * u * mid[0] + u * u * tip[0]
            py = (1 - u) ** 2 * cy + 2 * (1 - u) * u * mid[1] + u * u * tip[1]
            wd = math.sin(u * math.pi) ** 0.7
            up.append((px + nx * k * wd, py + ny * k * wd))
            dn.append((px - nx * k * wd * 0.7, py - ny * k * wd * 0.7))
        D.slab([up + [tip] + dn[::-1]], 1.0, mat, z=z + 1.2 + 0.12 * i, bevel=0.25)
    D.dome(1.6, 1.4, mat, x=cx, y=cy + 0.6, z=z + 2.4)


def ridge(line, base, mat, z, seed, rough=1.5):
    """Banjaran gunung batu: garis atas daripada titik-titik line, muka batu berceranggah di bawahnya."""
    import bpy
    from mathutils import Vector, noise

    xs = np.linspace(-119, 119, 96)
    px, py = zip(*line)
    nx, ny = len(xs), 13
    verts, faces = [], []
    for j in range(ny):
        v = j / (ny - 1)
        for x in xs:
            up = np.interp(x, px, py) - 3.4 * abs(noise.noise(Vector((x * 0.11, seed, 0)))) - 2.2 * noise.noise(Vector((x * 0.31, seed + 5, 0)))
            y = up + (base - up) * v
            crag = 1 - abs(noise.noise(Vector((x * 0.075 + 0.35 * v, y * 0.045, seed + 9)))) * 2
            fine = noise.noise(Vector((x * 0.24, y * 0.15, seed + 3)))
            verts.append((x, -y, (0.4 + 3.2 * v**0.7 + rough * crag * 1.5 + 0.9 * fine) * min(1, v * 9 + 0.12)))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            faces += [(a, a + nx, a + 1), (a + 1, a + nx, a + nx + 1)]
    me = bpy.data.meshes.new("gunung")
    me.from_pydata(verts, [], faces)
    me.update()
    me.materials.append(mat)
    ob = bpy.data.objects.new("gunung", me)
    ob.location.z = z
    bpy.context.scene.collection.objects.link(ob)


def kota(gold):
    """Kota Arab lama dalam gerbang: gunung, masjid berkubah hijau dengan dua menara, rumah, kurma, unta."""
    rnd = random.Random(4)
    dk = dark()
    night = D.leather("Langit", a=(0.013, 0.040, 0.036), b=(0.005, 0.017, 0.016), rough=0.6, grain=0.9)
    bronze = D.gold("Gangsa", light=(0.50, 0.29, 0.10), deep=(0.12, 0.055, 0.016), rough=0.32, wear=0.5, dirt=3.0)
    far = D.gold("Gunung", light=(0.24, 0.135, 0.055), deep=(0.06, 0.03, 0.012), rough=0.42, wear=0.7, dirt=3.0)
    sand = D.gold("Pasir", light=(0.66, 0.42, 0.17), deep=(0.16, 0.08, 0.025), rough=0.34, wear=0.6, dirt=3.0)
    green = D.enamel("Kubah", a=(0.006, 0.115, 0.070), b=(0.002, 0.050, 0.034), rough=0.35)
    w, top, spring, base = 246, -139, -34, 139
    D.slab([keel(w, top, spring, base, -3.6)], 1.2, dk, z=-8.0, bevel=0.3)
    D.slab([keel(w, top, spring, base, 1.0)], 1.0, night, z=-7.0, bevel=0.1)
    # Bintang dan bulan sabit.
    for _ in range(34):
        x, y = rnd.uniform(-92, 92), rnd.uniform(-118, -20)
        if abs(x) < 104 * (1 - max(0, (-34 - y)) / 118) - 6 and math.dist((x, y), (36, -92)) > 18:
            r = rnd.choice((0.55, 0.7, 0.95))
            D.dome(r, r, gold, x=x, y=y, z=-6)
    r, k, c = 11.0, 9.3, (4.4, -3.2)
    d = math.hypot(*c)
    m = (d * d + r * r - k * k) / (2 * d)
    half = math.acos(m / r)
    face = math.atan2(c[1], c[0])
    outer = [polar(r, face + half + (TAU - 2 * half) * i / 60, 36, -92) for i in range(61)]
    turn = math.atan2(r * math.sin(half), m - d)
    inner = [polar(k, face - turn - (TAU - 2 * turn) * i / 50, 36 + c[0], -92 + c[1]) for i in range(1, 50)]
    D.slab([outer + inner], 1.4, gold, z=-6, bevel=0.3)
    # Gunung.
    ridge([(-120, 14), (-96, 2), (-78, 10), (-46, -14), (-30, -6), (-8, 6), (18, -4), (38, -12), (64, 4), (88, -8), (120, 12)], 70, far, -6.8, 2.0)
    ridge([(-120, 34), (-92, 24), (-66, 36), (-30, 30), (0, 38), (34, 30), (62, 38), (94, 22), (120, 32)], 84, far, -5.2, 7.0, 1.1)
    # Masjid: menara, dewan, kubah zamrud.
    for x in (-62, 62):
        D.slab([box(x - 6.4, -28, x + 6.4, 80), *[box(x - 1.4, y, x + 1.4, y + 7) for y in (-20, 4, 26)]], 3.4, gold, z=-3.6, bevel=0.5)
        D.slab([box(x - 9.4, -34, x + 9.4, -29.4, 0.8)], 5.0, gold, z=-3.8, bevel=0.6)
        D.slab([box(x - 8.6, -5.4, x + 8.6, -2.0, 0.6)], 4.4, gold, z=-3.8, bevel=0.5)
        D.slab([box(x - 4.6, -50, x + 4.6, -34), box(x - 1.3, -46, x + 1.3, -36)], 3.0, gold, z=-3.6, bevel=0.4)
        D.slab([D.path(f"M{x - 6} -50 C{x - 7} -57 {x - 2.4} -61 {x} -69 C{x + 2.4} -61 {x + 7} -57 {x + 6} -50 Z")[0]], 3.6, green, z=-3.6, bevel=1.4, steps=5)
        D.tube([[(x, -68), (x, -77)]], 0.8, gold, closed=False, z=-2.0)
        D.dome(1.5, 1.4, gold, x=x, y=-72.4, z=-2.0)
    D.slab([box(-50, 30, 50, 82), *[[(cx - 4.4, 64), (cx - 4.4, 50)] + [polar(4.4, math.radians(180 + a), cx, 50) for a in range(20, 180, 20)] + [(cx + 4.4, 50), (cx + 4.4, 64)] for cx in (-38, -22, 22, 38)]], 3.6, gold, z=-3.4, bevel=0.5)
    for i in range(17):
        D.slab([D.path(f"M{-49 + i * 5.9} 30.4 V26 L{-47 + i * 5.9} 23.4 L{-45 + i * 5.9} 26 V30.4 Z")[0]], 3.0, gold, z=-3.4, bevel=0.35)
    D.slab([box(-22, 12, 22, 31), *[box(cx - 1.7, 17, cx + 1.7, 27) for cx in (-14, -7, 0, 7, 14)]], 4.6, gold, z=-3.0, bevel=0.5)
    D.slab([box(-24.6, 9.6, 24.6, 13.4, 0.8)], 5.6, gold, z=-3.0, bevel=0.6)
    D.slab([D.path("M-22 10 C-30 -8 -17 -22 0 -40 C17 -22 30 -8 22 10 Z")[0]], 6.4, green, z=-3.0, bevel=3.0, steps=8)
    for k in (-0.62, -0.32, 0, 0.32, 0.62):
        rib = [(-0.0 + k * 25 * math.sin(math.pi * (0.5 + 0.42 * t)) * (1 - t) ** 0.62 * 1.02, 9 - 47 * t) for t in [i / 16 for i in range(17)]]
        D.tube([rib], 0.55, gold, closed=False, z=3.2)
    D.tube([[(0, -38), (0, -52)]], 1.0, gold, closed=False, z=1.4)
    D.dome(2.2, 2.0, gold, y=-44.4, z=1.4)
    D.dome(1.5, 1.4, gold, y=-49.4, z=1.4)
    # Pintu besar.
    D.slab([[(-9, 82.02), (-9, 58)] + D.path("M-9 58 C-9 50 -5 47 0 42 C5 47 9 50 9 58")[0][1:] + [(9, 82.02)], [(-6, 82.01), (-6, 59)] + D.path("M-6 59 C-6 53 -3 50 0 47 C3 50 6 53 6 59")[0][1:] + [(6, 82.01)]], 5.4, gold, z=-3.0, bevel=0.6)
    # Kurma di belakang rumah.
    for x, h, s in ((-86, 40, 1), (-44, 30, -1), (92, 38, -1), (46, 30, 1)):
        palm(x, 84, h, s, sand, -0.6)
    # Rumah: dua lapis.
    back = [(-121, -92, 52, [], [(-112, 62, 4, 8), (-101, 62, 4, 8)]), (-94, -70, 60, [], [(-82, 70, 4, 8)]), (68, 94, 58, [], [(76, 67, 4, 8), (87, 67, 4, 8)]), (96, 121, 48, [], [(104, 58, 4, 8), (114, 58, 4, 8)])]
    for x0, x1, t, d, ww in back:
        D.slab(house(x0, x1, t, 100, d, ww), 4.0, sand, z=0.4, bevel=0.6)
        D.slab([box(x0 - 1.4, t - 3, x1 + 1.4, t + 1, 0.6)], 5.4, sand, z=0.4, bevel=0.6)
    front = [(-121, -84, 78, [(-103, 9, 17)], [(-114, 90, 4.4, 9), (-92, 90, 4.4, 9)]), (-82, -50, 86, [(-66, 9, 15)], [(-76, 96, 4.2, 8)]), (50, 80, 84, [(65, 9, 16)], [(56, 95, 4.2, 8), (74, 95, 4.2, 8)]), (82, 121, 76, [(102, 10, 18)], [(90, 89, 4.4, 9), (113, 89, 4.4, 9)])]
    for x0, x1, t, d, ww in front:
        D.slab(house(x0, x1, t, 112, d, ww), 4.6, bronze, z=3.0, bevel=0.6)
        D.slab([box(x0 - 1.6, t - 3.4, x1 + 1.6, t + 1, 0.6)], 6.2, bronze, z=3.0, bevel=0.6)
        for i in range(int((x1 - x0) // 6)):
            D.dome(0.9, 1.0, gold, x=x0 + 4 + i * 6, y=t + 4.2, z=7.4)
    # Tanah, jalan dan kafilah.
    D.slab([box(-72, 80.5, 72, 113)], 2.0, sand, z=-2.4, bevel=0.5)
    for i in range(3):
        D.slab([box(-17 - i * 3, 81 + i * 3.4, 17 + i * 3, 85 + i * 3.4)], 3.4 - i * 0.6, gold, z=-1.6, bevel=0.4)
    D.slab([[(-122, 139), (-122, 111), (-60, 108), (0, 110), (60, 108), (122, 111), (122, 139)]], 3.4, sand, z=1.6, bevel=1.0)
    D.slab([D.path("M-14 107.4 C-14 116 -22 126 -32 139 H32 C22 126 14 116 14 107.4 Z")[0]], 1.0, gold, z=4.6, bevel=0.3)
    D.slab(camel(31, -76, 134), 2.0, gold, z=4.8, bevel=0.16)
    D.slab(camel(28, 78, 133, flip=True), 2.0, gold, z=4.8, bevel=0.16)
    _frame(gold, dk, w, top, spring, base)
    return 258, 294


def _frame(gold, dk, w, top, spring, base):
    """Bingkai gerbang: alur gelap di antara dua garis emas, dengan butir di puncak."""
    D.slab([keel(w, top, spring, base, -3.2), keel(w, top, spring, base, 4.6)], 6.0, dk, z=6.0, bevel=0.3)
    D.tube([keel(w, top, spring, base, -0.6)], 2.4, gold, z=13.0)
    D.tube([keel(w, top, spring, base, 4.4)], 0.9, gold, z=12.4)
    D.dome(2.6, 2.4, gold, y=top - 3.4, z=13)


def gerbang(gold):
    """Bingkai yang sama, kosong: gambar dunia dilihat melaluinya (waktu solat)."""
    _frame(gold, dark(), 246, -139, -34, 139)
    return 258, 294


PIECES = {f.__name__.replace("_", "-"): f for f in (
    i_audio, i_grafik, i_kawalan, i_hud, i_permainan, i_pembelajaran, i_bahasa, i_capaian, i_simpanan,
    k_suara, k_senyap, k_sebelum, k_seterusnya, k_main, k_jeda, k_rawak, k_ulang, k_pilih, k_betul,
    tombol, butang_main, pembahagi, penjuru, kota, gerbang)}

for name in ONLY or PIECES:
    sc = D.stage(20 if FAST else 112)
    w, h = PIECES[name](D.gold())
    D.shoot(sc, os.path.join(OUT, name + ".png"), w, h, 3.0)
    print("SIAP", name, w, h, flush=True)
