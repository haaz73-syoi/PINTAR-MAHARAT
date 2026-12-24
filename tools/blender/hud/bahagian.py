"""Bahagian emas HUD: cincin potret, cincin peta, bingkai, slot, syiling, cakera hari, hiasan kompas.

python bahagian.py <folder keluar> [nama ...] [--cepat]
Ukuran dalam unit rekaan (gambar rujukan 1672 x 941). Semua bentuk dibina di sini; tiada yang diambil dari gambar.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import dasar as D  # noqa: E402

TAU = math.pi * 2
args = [a for a in sys.argv[1:] if not a.startswith("--")]
OUT = args[0]
ONLY = args[1:]
FAST = "--cepat" in sys.argv
os.makedirs(OUT, exist_ok=True)


def polar(r, a):
    return (r * math.cos(a), r * math.sin(a))


def ring(r0, r1, h, mat, z=0.0, bevel=0.3):
    return D.slab([D.circle(r1, 160), D.circle(r0, 160)], h, mat, z=z, bevel=bevel)


def diamond(w, h, x=0.0, y=0.0, pinch=0.0, n=6):
    """Intan empat mata; pinch melengkungkan sisinya ke dalam."""
    tips = [(0, -h), (w, 0), (0, h), (-w, 0)]
    out = []
    for i, a in enumerate(tips):
        b = tips[(i + 1) % 4]
        for j in range(n):
            t = j / n
            k = 1 - pinch * 4 * t * (1 - t)
            out.append((x + (a[0] + (b[0] - a[0]) * t) * k, y + (a[1] + (b[1] - a[1]) * t) * k))
    return out


def dark_metal():
    return D.plain("Gelap", (0.022, 0.012, 0.006), rough=0.5, metallic=0.7, bump=0.3)


def quarter(gold, dark, r, w, h, a):
    """Permata intan pada cincin, paksi panjangnya mengikut jejari."""
    c = polar(r, a)
    turn = a + math.pi / 2

    def at(pts):
        return [(c[0] + x * math.cos(turn) - y * math.sin(turn), c[1] + x * math.sin(turn) + y * math.cos(turn)) for x, y in pts]

    D.slab([at(diamond(w + 2.6, h + 2.9, pinch=0.08))], 2.0, dark, z=2.6, bevel=0.3)
    D.tube([at(diamond(w, h, pinch=0.10))], 1.25, gold, z=4.2)
    g = [(x, y, 0.0) for x, y in at(diamond(w * 0.36, h * 0.36, n=1))]
    D.facets(g, c, 2.0, gold, z=4.4)


# ---------------------------------------------------------------- bahagian
def cincin_potret(gold):
    dark = dark_metal()
    ring(55.4, 67.9, 1.4, dark, bevel=0.2)
    D.tube([D.circle(65.0, 192)], 2.3, gold, z=1.8)
    D.tube([D.circle(57.2, 192)], 1.6, gold, z=1.6)
    n = 60
    for i in range(n):
        a = (i + 0.5) / n * TAU
        if min(abs(((a / (TAU / 4) + 0.5) % 1) - 0.5) * 90, 90) < 9:
            continue
        if i % 3 == 0:
            D.dome(1.3, 1.1, gold, *polar(61.0, a), z=1.5)
        else:
            D.tube([[polar(60.0, a - 0.026), polar(62.0, a + 0.026)]], 0.78, gold, closed=False, z=1.6)
    for q in range(4):
        quarter(gold, dark, 65.0, 8.6, 11.2, q * TAU / 4)
    return 156, 156


def cincin_peta(gold):
    dark = dark_metal()
    ring(124.4, 142.6, 1.6, dark, bevel=0.3)
    D.tube([D.circle(138.6, 256)], 2.9, gold, z=1.8)
    D.tube([D.circle(133.4, 256)], 0.95, gold, z=2.0)
    D.tube([D.circle(126.2, 256)], 1.35, gold, z=2.0)
    n = 180
    for i in range(n):
        a = i / n * TAU
        long = i % 15 == 0
        r0, r1 = (127.6, 132.4) if long else ((129.2, 131.9) if i % 2 else (128.4, 131.9))
        D.tube([[polar(r0, a), polar(r1, a)]], 0.95 if long else 0.62, gold, closed=False, z=1.7)
    return 292, 292


def bintang_utara(gold):
    """Bintang lapan mata yang besar di utara peta."""
    dark = dark_metal()
    tips = [22.0, 13.4, 18.4, 13.4, 23.4, 13.4, 18.4, 13.4]
    pts, base = [], []
    for i, r in enumerate(tips):
        a = -TAU / 4 + i * TAU / 8
        pts.append((*polar(r, a), 0.0))
        pts.append((*polar(7.4, a + TAU / 16), 0.6))
        base.append(polar(r + 2.4, a))
        base.append(polar(8.4, a + TAU / 16))
    D.slab([base], 1.4, dark, z=-1.2, bevel=0.2)
    # Setiap mata berbumbung: rabung dari hujung ke pusat.
    D.facets(pts, (0, 0), 3.4, gold, z=0.4)
    D.dome(1.9, 1.2, gold, z=3.5)
    return 52, 52


def intan(gold):
    """Intan kecil di timur, selatan dan barat cincin peta (paksi panjang menegak)."""
    dark = dark_metal()
    D.slab([diamond(7.4, 15.0, pinch=0.16)], 1.6, gold, z=0, bevel=0.7)
    D.slab([diamond(4.3, 9.2, pinch=0.12)], 0.5, dark, z=1.6, bevel=0.15)
    D.facets([(x, y, 0.0) for x, y in diamond(2.7, 6.0, n=1)], (0, 0), 1.6, gold, z=1.7)
    return 34, 34


def bingkai(gold):
    """Bingkai sembilan bahagian (border-image): satu garis emas, bucu lekuk 10 unit, bibir gelap di dalam."""
    dark = dark_metal()
    D.slab([D.ticket(120, 120, 10, inset=-2.0, n=16), D.ticket(120, 120, 10, inset=2.4, n=16)], 0.8, dark, z=-0.8, bevel=0.1)
    D.tube([D.ticket(120, 120, 10, n=16)], 1.4, gold, z=1.2)
    return 126, 126


def slot(gold):
    green = D.enamel(a=(0.0016, 0.0275, 0.0205), b=(0.0006, 0.0095, 0.0078))
    dark = dark_metal()
    D.slab([D.ticket(106, 100, 11.5, inset=-2.7, n=16)], 1.0, dark, z=-3.0, bevel=0.2)
    D.slab([D.ticket(106, 100, 11.5, inset=4, n=16)], 1.0, green, z=-2.2, bevel=0.1)
    D.tube([D.ticket(106, 100, 11.5, n=20)], 1.95, gold, z=0.6)
    D.tube([D.ticket(106, 100, 11.5, inset=5.4, n=20)], 0.7, gold, z=-0.6)
    return 112, 106


def nombor(gold):
    hide = D.leather(a=(0.07, 0.03, 0.016), b=(0.035, 0.015, 0.009))
    D.slab([D.ticket(36, 29, 5, inset=-1.9, n=10)], 1.6, hide, z=-1.6, bevel=0.2)
    D.tube([D.ticket(36, 29, 5, n=12)], 1.35, gold, z=0.4)
    return 40, 33


def syiling(gold):
    coin = D.gold("Syiling", light=(0.86, 0.53, 0.14), deep=(0.10, 0.045, 0.01), rough=0.3, wear=0.8, dirt=3.4)
    D.slab([D.circle(22, 128)], 2.0, coin, z=0, bevel=0.6)
    D.tube([D.circle(20.6, 128)], 1.15, coin, z=2.2)
    D.tube([D.circle(15.4, 96)], 0.45, coin, z=2.1)
    for i in range(40):
        D.dome(0.8, 0.95, coin, *polar(18.1, i / 40 * TAU), z=2.0)
    # Khatam di tengah dan sinar pendek; tiada huruf.
    D.tube([D.star(11.6)], 1.0, coin, z=2.2)
    D.tube([D.star(6.6, a0=-math.pi / 2 + TAU / 16)], 0.85, coin, z=2.2)
    D.dome(2.4, 1.9, coin, z=2.0)
    for i in range(16):
        a = (i + 0.5) / 16 * TAU
        D.tube([[polar(12.2, a), polar(14.0, a)]], 0.6, coin, closed=False, z=2.0)
    return 48, 48


def _half(r, upper, n=80):
    a0 = math.pi if upper else 0.0
    return [polar(r, a0 + i / n * math.pi) for i in range(n + 1)]


def cakera(gold):
    """Cakera siang dan malam: langit emas tua di atas, biru tua di bawah."""
    day = D.leather("Siang", a=(0.17, 0.095, 0.022), b=(0.055, 0.028, 0.008), rough=0.5, grain=0.9)
    night = D.leather("Malam", a=(0.004, 0.028, 0.05), b=(0.002, 0.011, 0.022), rough=0.5, grain=0.9)
    D.slab([_half(45, True)], 1.0, day, z=-1, bevel=0.1)
    D.slab([_half(45, False)], 1.0, night, z=-1, bevel=0.1)
    D.tube([[(-44, 0), (44, 0)]], 0.6, gold, closed=False, z=0.2)
    D.tube([D.circle(46.6, 192)], 1.9, gold, z=1.0)
    D.tube([D.circle(42.8, 192)], 0.75, gold, z=0.4)
    for q in range(4):
        x, y = polar(46.6, q * TAU / 4)
        D.dome(2.5, 2.6, gold, x, y, z=0.8)
    # Bintang-bintang halus.
    for x, y, r in ((-24, 12, 0.55), (-15, 24, 0.4), (-28, 21, 0.35), (20, 9, 0.4), (27, 18, 0.5), (22, 28, 0.35), (-5, 33, 0.4)):
        D.dome(r, r, gold, x, y, z=0)
    return 104, 104


def suria(gold):
    lit = D.gold("Suria", light=(1.0, 0.70, 0.20), deep=(0.55, 0.28, 0.05), rough=0.33)
    D.dome(8.4, 4.2, lit, z=0)
    for i in range(16):
        a = -TAU / 4 + i * TAU / 16
        far, near, half = (18.4, 10.0, 0.17) if i % 2 == 0 else (14.0, 10.0, 0.12)
        p = [(*polar(near, a - half), 0.0), (*polar(far, a), 0.0), (*polar(near, a + half), 0.0)]
        mid = polar(near + 1.2, a)
        D.facets(p, mid, 0.85, lit, z=0.2)
    return 40, 40


def bulan(gold):
    ivory = D.plain("Bulan", (0.93, 0.83, 0.60), rough=0.5, spec=0.25, bump=0.3, scale=0.7)
    r, c, k = 12.2, (5.0, -3.8), 10.4
    d = math.hypot(*c)
    a = (d * d + r * r - k * k) / (2 * d)
    h = math.sqrt(r * r - a * a)
    u = (c[0] / d, c[1] / d)
    p1 = (u[0] * a - u[1] * h, u[1] * a + u[0] * h)
    p2 = (u[0] * a + u[1] * h, u[1] * a - u[0] * h)
    t1, t2 = math.atan2(p1[1], p1[0]), math.atan2(p2[1], p2[0])
    while t2 < t1:
        t2 += TAU
    outer = [polar(r, t1 + (t2 - t1) * i / 60) for i in range(61)]
    s2, s1 = math.atan2(p2[1] - c[1], p2[0] - c[0]), math.atan2(p1[1] - c[1], p1[0] - c[0])
    while s1 > s2:
        s1 -= TAU
    inner = [(c[0] + k * math.cos(s2 + (s1 - s2) * i / 50), c[1] + k * math.sin(s2 + (s1 - s2) * i / 50)) for i in range(1, 50)]
    D.slab([outer + inner], 2.2, ivory, bevel=0.6)
    return 30, 30


def hujung(gold):
    """Hujung garisan kompas (sebelah kiri): anyaman empat kelopak."""
    dark = dark_metal()
    loops = []
    for i in range(4):
        a = i * TAU / 4
        lp = []
        for j in range(40):
            t = j / 40 * TAU
            x = 4.9 + 4.6 * math.cos(t)
            y = 3.5 * math.sin(t) * (1 - 0.35 * math.cos(t))
            lp.append((x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)))
        loops.append(lp)
    D.slab([diamond(10.0, 10.0, pinch=-0.12)], 0.8, dark, z=-1.6, bevel=0.2)
    D.tube(loops, 1.05, gold, z=0)
    D.facets([(-16.5, 0, 0), (-9.6, -2.6, 0), (-8.2, 0, 0), (-9.6, 2.6, 0)], (-10.2, 0), 1.9, gold, z=0.2)
    D.tube([[(9.0, 0), (17.5, 0)]], 1.45, gold, closed=False, z=0)
    return 36, 26


def permata(gold):
    """Intan di tengah garisan atas kompas."""
    dark = dark_metal()
    D.slab([diamond(9.2, 15.4, pinch=0.10)], 1.2, dark, z=-1.2, bevel=0.2)
    D.tube([diamond(8.6, 14.6, pinch=0.10)], 1.5, gold, z=0.4)
    D.tube([diamond(4.0, 7.4, pinch=0.06)], 0.95, gold, z=0.6)
    D.facets([(x, y, 0.0) for x, y in diamond(1.9, 3.8, n=1)], (0, 0), 1.3, gold, z=0.2)
    return 24, 36


def khatam(gold):
    """Bintang lapan mata berlubang di kiri dan kanan nama tempat."""
    dark = dark_metal()
    D.slab([D.star(12.6), D.star(8.6)], 0.8, dark, z=-1.2, bevel=0.15)
    D.tube([D.star(11.2)], 1.45, gold, z=0.2)
    D.slab([D.circle(6.2, 48), D.circle(3.0, 32)], 0.8, dark, z=-1.2, bevel=0.15)
    D.tube([D.circle(4.7, 48)], 1.35, gold, z=0.3)
    for i in range(8):
        a = -TAU / 4 + i * TAU / 8
        D.tube([[polar(5.6, a), polar(10.4, a)]], 0.7, gold, closed=False, z=0.1)
    return 28, 28


def kilat(gold):
    lit = D.gold("Kilat", light=(1.0, 0.66, 0.12), deep=(0.6, 0.28, 0.02), rough=0.3)
    D.slab([[(4.6, -15.4), (-8.0, 2.2), (-0.9, 2.2), (-5.6, 15.4), (8.4, -3.9), (1.3, -3.9)]], 2.6, lit, bevel=1.0)
    return 22, 34


def tetapan(gold):
    """Butang tetapan: roda bergigi emas pada kulit, dalam cincin nipis."""
    hide = D.leather(a=(0.07, 0.03, 0.016), b=(0.035, 0.015, 0.009))
    D.slab([D.circle(26.4, 128)], 1.0, dark_metal(), z=-2.4, bevel=0.2)
    D.slab([D.circle(23.6, 128)], 1.0, hide, z=-1.6, bevel=0.2)
    D.tube([D.circle(24.6, 160)], 1.5, gold, z=0.4)
    D.tube([D.circle(21.6, 128)], 0.45, gold, z=-0.4)
    teeth = []
    for i in range(8):
        a = i * TAU / 8
        for da, r in ((-0.27, 10.6), (-0.17, 14.6), (0.17, 14.6), (0.27, 10.6)):
            teeth.append(polar(r, a + da))
    D.slab([teeth, D.circle(5.4, 48)], 2.4, gold, z=0, bevel=0.8)
    D.tube([D.circle(5.6, 64)], 0.7, gold, z=2.2)
    return 56, 56


PIECES = {f.__name__.replace("_", "-"): f for f in (cincin_potret, cincin_peta, bintang_utara, intan, bingkai, slot, nombor, syiling, cakera, suria, bulan, hujung, permata, khatam, kilat, tetapan)}


def material_sheet(name, mat, w, h):
    D.slab([[(-w, -h), (w, -h), (w, h), (-w, h)]], 1.0, mat, z=-1, bevel=0.1)
    return w, h


for name in ONLY or [*PIECES, "kulit", "zamrud"]:
    sc = D.stage(24 if FAST else 128)
    k = 3.0
    if name == "kulit":
        w, h = material_sheet(name, D.leather(), 384, 216)
        k = 2.0
    elif name == "zamrud":
        w, h = material_sheet(name, D.enamel(), 320, 180)
        k = 2.0
    else:
        w, h = PIECES[name](D.gold())
    D.shoot(sc, os.path.join(OUT, name + ".png"), w, h, k)
    print("SIAP", name, w, h, flush=True)
