"""Kaabah dalam Blender: kiswah berlipat, sitarah terbelah, pintu, Hajar Aswad, syadzarwan, Mizab, Hijr, Maqam.

  <python bpy> tools/kota/kaabah/bentuk.py <keluar.glb> [fail.blend]

Bahan (nama sahaja; warna dan kilau dibuat dalam Kaabah.tsx): tenun, sulam, pintu, emas, perak, marmar, batu,
hiasan, hajar, mataf, lampu. Tekstur dilukis oleh lukis.cjs + olah.py.
"""
import sys
from math import atan2, cos, pi, sin, sqrt
from pathlib import Path

import bpy  # sebelum bmesh

import bmesh
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ukuran import *  # noqa: E402,F403

args = [a for a in sys.argv[1:] if not a.startswith('-')]
OUT = Path(args[0]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
BAHAN = {n: bpy.data.materials.new(n) for n in 'tenun sulam pintu emas perak marmar hiasan batu hajar mataf lampu'.split()}
bagi = {}


def jaring(nama, bahan, verts, faces, uvs=None, licin=True, sudut=None):
    """verts [(x,y,z)], faces [[i..]], uvs per titik."""
    me = bpy.data.meshes.new(nama)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    if uvs is not None:
        lay = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                lay.data[li].uv = uvs[me.loops[li].vertex_index]
    me.materials.append(BAHAN[bahan])
    ob = bpy.data.objects.new(nama, me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = licin
    if sudut:
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=sudut)
        ob.select_set(False)
    bagi.setdefault(bahan, []).append(ob)
    return ob


def petak(P, UV=None, tutup_u=False, balik=False):
    """Kisi titik P[i][j] -> muka."""
    n, m = len(P), len(P[0])
    v = [p for r in P for p in r]
    uv = [q for r in UV for q in r] if UV else None
    f = []
    for i in range(n if tutup_u else n - 1):
        for j in range(m - 1):
            a, b, c, d = i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1
            f.append([a, b, c, d] if not balik else [d, c, b, a])
    return v, f, uv


def larik(bahan, nama, x, y, prof, n=32, z=0.0, fasa=0.0, skala=(1, 1), licin=0.6):
    """Bentuk pusingan: prof [(jejari, tinggi)] dari bawah ke atas."""
    P = [[(x + r * cos(2 * pi * i / n + fasa) * skala[0], y + r * sin(2 * pi * i / n + fasa) * skala[1], z + h) for r, h in prof] for i in range(n)]
    v, f, _ = petak(P, tutup_u=True)
    return jaring(nama, bahan, v, f, sudut=licin)


def blok(bahan, nama, x, y, z, w, d, h, a=0.0, bev=0.02, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = (v.co.x * w, v.co.y * d, (v.co.z + 0.5) * h)
    if bev:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, w / 3, d / 3, h / 3), segments=seg, affect='EDGES')
    c, s = cos(a), sin(a)
    V = [(x + v.co.x * c - v.co.y * s, y + v.co.x * s + v.co.y * c, z + v.co.z) for v in bm.verts]
    bm.verts.index_update()
    F = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return jaring(nama, bahan, V, F, sudut=0.7)


def tiub(bahan, nama, titik, r, n=8, tutup=False):
    T = [np.array(p, float) for p in titik]
    m = len(T)
    P = []
    for i in range(m):
        a, b = T[(i - 1) % m if tutup else max(i - 1, 0)], T[(i + 1) % m if tutup else min(i + 1, m - 1)]
        t = (b - a) / np.linalg.norm(b - a)
        q = np.cross(t, [0, 0, 1.0])
        q = q / np.linalg.norm(q) if np.linalg.norm(q) > 0.05 else np.array([1.0, 0, 0])
        w = np.cross(q, t)
        P.append([tuple(T[i] + r * (q * cos(2 * pi * k / n) + w * sin(2 * pi * k / n))) for k in range(n + 1)])
    v, f, _ = petak(P, tutup_u=tutup, balik=True)
    return jaring(nama, bahan, v, f)


# ---------------------------------------------------------------- garis keliling: s bermula di penjuru Hajar Aswad
R = 0.13  # penjuru yang dibulatkan oleh kain
KELILING = sum(SISI)
MULA = [sum(SISI[:i]) for i in range(4)]


def garis(s, luar=0.0, bulat=R):
    """Titik di keliling dan arah keluar. s dalam meter, kanan bagi orang yang menghadap dinding."""
    s %= KELILING
    i = max(k for k in range(4) if MULA[k] <= s + 1e-9)
    t = s - MULA[i]
    a, b = np.array(SUDUT[i]), np.array(SUDUT[(i + 1) % 4])
    u = (b - a) / SISI[i]
    n = np.array([u[1], -u[0]])
    p = a + u * t
    # Dekat penjuru: arah berputar perlahan, titik ditarik ke lengkung.
    for hujung, j in ((t, i - 1), (SISI[i] - t, (i + 1) % 4)):
        if hujung < bulat:
            aj, bj = np.array(SUDUT[j % 4]), np.array(SUDUT[(j + 1) % 4])
            uj = (bj - aj) / np.linalg.norm(bj - aj)
            nj = np.array([uj[1], -uj[0]])
            k = 0.5 * (1 - hujung / bulat)
            m = n * (1 - k) + nj * k
            m /= np.linalg.norm(m)
            c = np.array(SUDUT[i] if j == i - 1 else SUDUT[(i + 1) % 4])
            pusat = c - (n + nj) * bulat
            return pusat + m * (bulat + luar), m
    return p + n * luar, n


def lipat(s, h):
    """Alun kiswah: hampir rata di atas, berlipat ke bawah."""
    k = 1 - h / TINGGI
    d = 0.5 + 0.5 * sin(s * 6.41 + 0.9 * sin(s * 1.13))
    d2 = 0.5 + 0.5 * sin(s * 2.37 + 1.7 + 0.8 * sin(s * 0.71))
    ombak = 0.008 * sin(h * 1.9 + 2.2 * sin(s * 0.83))
    jahit = min(abs((s + 0.49) % 0.98 - 0.49), 0.05) / 0.05  # sambungan kain setiap 98 cm
    pj = min(min(abs(s % KELILING - m) for m in MULA + [KELILING]), 0.6) / 0.6
    return (0.006 + (0.006 + 0.034 * k**1.6) * (0.65 * d + 0.35 * d2) + ombak * (0.4 + k)) * (0.25 + 0.75 * pj) - 0.004 * (1 - jahit)


def muka(s, h, luar=0.0, rata=1.0):
    p, n = garis(s, lipat(s, h) * rata + luar)
    return (p[0], p[1], h)


# ---------------------------------------------------------------- kiswah (dengan bukaan pintu, Hajar Aswad, Rukun Yamani)
KAKI = 0.40
BUKA = [  # s0, s1, h0, h1
    (PINTU_TENGAH - 1.25, PINTU_TENGAH + 1.25, PINTU_BAWAH - 0.07, PINTU_BAWAH + 3.55),
    (-0.62, 0.62, KAKI, 2.18),
    (MULA[3] - 0.42, MULA[3] + 0.42, KAKI, 2.0),
]
S = set()
for i in range(4):
    for t in np.linspace(0, SISI[i], int(SISI[i] / 0.155) + 1)[:-1]:
        S.add(round(MULA[i] + t, 4))
    for d in (0.03, 0.065, 0.1, R):
        S.add(round((MULA[i] + d) % KELILING, 4))
        S.add(round((MULA[i] - d) % KELILING, 4))
for a, b, *_ in BUKA:
    S.add(round(a % KELILING, 4)), S.add(round(b % KELILING, 4))
S = sorted(S)
S = [s for k, s in enumerate(S) if k == 0 or s - S[k - 1] > 0.012 or any(abs(s - q % KELILING) < 1e-3 for b in BUKA for q in b[:2])]
H = sorted({round(v, 4) for v in [*np.linspace(KAKI, TINGGI - 0.12, 40), *[q for b in BUKA for q in b[2:]]]})


def terbuka(s, h):
    for a, b, h0, h1 in BUKA:
        for q in (s, s - KELILING):
            if a < q < b and h0 < h < h1:
                return True
    return False


V, UV, F = [], [], []
idx = {}
SS = S + [KELILING]
for i, s in enumerate(SS):
    for j, h in enumerate(H):
        idx[i, j] = len(V)
        V.append(muka(s, h))
        UV.append((s, h))
for i in range(len(SS) - 1):
    for j in range(len(H) - 1):
        if not terbuka((SS[i] + SS[i + 1]) / 2, (H[j] + H[j + 1]) / 2):
            F.append([idx[i, j], idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]])
# Bibir atas membelok ke bumbung.
bibir = [(TINGGI - 0.12, 0.0), (TINGGI - 0.05, -0.02), (TINGGI - 0.01, -0.07), (TINGGI, -0.14), (TINGGI - 0.02, -0.42), (TINGGI - 0.55, -0.44)]
P, U = [], []
for s in SS:
    r = []
    for h, d in bibir:
        p, _ = garis(s, lipat(s, TINGGI - 0.12) + d, 0.5 if d < -0.3 else R)
        r.append((p[0], p[1], h))
    P.append(r)
    U.append([(s, TINGGI - 0.12 + 0.12 * k) for k in range(len(bibir))])
v, f, uv = petak(P, U)
k0 = len(V)
jaring('kiswah', 'tenun', V + v, F + [[q + k0 for q in g] for g in f], UV + uv)

# Dinding batu di sebalik bukaan (dan pintu bertenggek padanya).
def tampal(bahan, nama, a, b, h0, h1, luar, uvf=None, ns=0.16, nh=0.3, rata=1.0, tambah=()):
    ss = sorted({*np.linspace(a, b, max(2, int((b - a) / ns) + 1)), *[q for q in tambah if a < q < b]})
    hh = np.linspace(h0, h1, max(2, int((h1 - h0) / nh) + 1))
    P = [[muka(s, h, luar, rata) for h in hh] for s in ss]
    U = [[(uvf(s, h) if uvf else (s, h)) for h in hh] for s in ss]
    v, f, uv = petak(P, U)
    return jaring(nama, bahan, v, f, uv)


for k, (a, b, h0, h1) in enumerate(BUKA):
    tampal('batu', f'batu{k}', a - 0.1, b + 0.1, max(0.05, h0 - 0.1), h1 + 0.1, -0.02 if k else -0.16, rata=0, tambah=(-0.1, -0.05, 0, 0.05, 0.1, MULA[3], MULA[3] - 0.06, MULA[3] + 0.06))

# ---------------------------------------------------------------- hizam, kepingan ayat, samadiyah, qandil
AW, AH, PX = 4096, 2048, 340


def atlas(x, y, w, h, W=AW, Hh=AH):
    """Petak piksel -> fungsi (0..1, 0..1 dari bawah) -> uv."""
    return lambda u, t: ((x + u * w) / W, 1 - (y + (1 - t) * h) / Hh)


for i in range(4):
    q = atlas(0, i * 331, SISI[i] * PX, 323)
    a, b = MULA[i], MULA[i] + SISI[i]
    tampal('sulam', f'hizam{i}', a, b, *HIZAM, 0.012, lambda s, h, q=q, a=a, i=i: q((s - a) / SISI[i], (h - HIZAM[0]) / 0.95), nh=0.24, tambah=[a + d for d in (0.03, 0.065, 0.1, R)] + [b - d for d in (0.03, 0.065, 0.1, R)])

KW, KH = 765 / PX, 272 / PX
KEP = [(j % 5 * 773, 1324 + j // 5 * 280) for j in range(8)]
TENGAH = 7.62  # tinggi tengah barisan bawah hizam
Q0 = 3 * 773


def keping(j, c):
    q = atlas(*KEP[j], 765, 272)
    tampal('sulam', f'ayat{j}', c - KW / 2, c + KW / 2, TENGAH - KH / 2, TENGAH + KH / 2, 0.012, lambda s, h: q((s - c) / KW + 0.5, (h - TENGAH) / KH + 0.5), nh=0.27)


def qandil(j, c):
    w, h = 187 / PX, 323 / PX
    q = atlas(Q0 + 331 + j * 195, 1604, 187, 323)
    # Bentuknya sendiri (lapan segi panjang), supaya tiada petak kosong di sekelilingnya.
    tepi = [(0, -0.5), (0.2, -0.42), (0.46, -0.24), (0.48, 0), (0.46, 0.24), (0.2, 0.42), (0, 0.5), (-0.2, 0.42), (-0.46, 0.24), (-0.48, 0), (-0.46, -0.24), (-0.2, -0.42)]
    V = [muka(c, TENGAH, 0.012)] + [muka(c + a * w, TENGAH + b * h, 0.012) for a, b in tepi]
    U = [q(0.5, 0.5)] + [q(a + 0.5, b + 0.5) for a, b in tepi]
    n = len(tepi)
    jaring(f'qandil{j}', 'sulam', V, [[0, 1 + k, 1 + (k + 1) % n] for k in range(n)], U)


for i in range(4):  # samadiyah melipat di setiap penjuru
    q = atlas(Q0, 1604, 323, 323)
    c, w = MULA[i], 0.95
    tampal('sulam', f'samad{i}', c - w / 2, c + w / 2, TENGAH - w / 2, TENGAH + w / 2, 0.012, lambda s, h, c=c, q=q: q((s - c) / w + 0.5, (h - TENGAH) / w + 0.5), nh=0.24, tambah=[c + d for d in (-R, -0.09, -0.045, 0, 0.045, 0.09, R)])
# Muka pintu: sitarah di tengah kiri, jadi dua kepingan di kanannya.
a = PINTU_TENGAH + 1.75
sela = (SISI[0] - 0.48 - a)
qandil(0, 0.79)
for c, j in ((0.32, 0), (0.75, 1)):
    keping(j, a + sela * c)
for c, j in ((0.095, 1), (0.535, 2), (0.955, 0)):
    qandil(j, a + sela * c)
for i in (1, 2, 3):
    L = SISI[i]
    for c, j in ((0.7, 2 * i), (0.3, 2 * i + 1)):  # dibaca dari kanan
        keping(j, MULA[i] + L * c)
    for c, j in ((0.13, 0), (0.5, 1), (0.87, 2)):
        qandil(j, MULA[i] + L * c)

# ---------------------------------------------------------------- pintu dan sitarah
B2 = 2048


def rata_pintu(bahan, nama, a, b, h0, h1, luar, x, y, w, h):
    q = atlas(x, y, w, h, B2, B2)
    P = [[muka(s, z, luar, 0) for z in (h0, h1)] for s in (a, b)]
    U = [[q((s - a) / (b - a), (z - h0) / (h1 - h0)) for z in (h0, h1)] for s in (a, b)]
    v, f, uv = petak(P, U)
    jaring(nama, bahan, v, f, uv, licin=False)


c, z = PINTU_TENGAH, PINTU_BAWAH
rata_pintu('pintu', 'daun', c - 0.915, c + 0.915, z, z + 3.22, -0.09, 1060 + 101, 99, 548, 966)
for a, b, x, w in ((c - 1.25, c - 0.915, 1060, 100), (c + 0.915, c + 1.25, 1060 + 650, 100)):
    rata_pintu('pintu', 'jenang', a, b, z, z + 3.55, 0.07, x, 0, w, 1065)
rata_pintu('pintu', 'alang', c - 0.915, c + 0.915, z + 3.22, z + 3.55, 0.07, 1060 + 100, 0, 550, 98)
for s in (c - 0.915, c + 0.915, c - 1.25, c + 1.25):  # sisi bingkai
    p0, _ = garis(s, 0.07)
    p1, _ = garis(s, -0.16)
    V = [(*p0, z), (*p1, z), (*p1, z + 3.55), (*p0, z + 3.55)]
    jaring('sisi', 'emas', V + V, [[0, 1, 2, 3], [7, 6, 5, 4]], licin=False)
for h in (z + 3.22, z + 3.55):
    V = [(*garis(c - 1.25, 0.07)[0], h), (*garis(c + 1.25, 0.07)[0], h), (*garis(c + 1.25, -0.16)[0], h), (*garis(c - 1.25, -0.16)[0], h)]
    jaring('sisi', 'emas', V + V, [[0, 1, 2, 3], [7, 6, 5, 4]], licin=False)
# Palang kunci, dan ambang batu di bawah pintu.
p, n = garis(c, 0.0)
blok('emas', 'kunci', p[0] - 0.015, p[1], z + 1.42, 0.1, 0.62, 0.11, bev=0.025)
blok('hajar', 'kunci2', p[0] + 0.03, p[1], z + 1.445, 0.06, 0.4, 0.06, bev=0.015)
blok('emas', 'ambang', p[0] - 0.03, p[1], z - 0.075, 0.28, 2.5, 0.075, bev=0.018)


def licin3(a, b, x):  # a > b: menurun
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


TS, TW, TH = 8.42, 3.5, 6.35
q = atlas(0, 0, 1050, 1905, B2, B2)
for sisi in (-1, 1):
    P, U = [], []
    nu, nv = 26, 56
    for i in range(nu + 1):
        a = i / nu if sisi > 0 else 1 - i / nu  # 0 di belahan, 1 di tepi luar
        r, ru = [], []
        for j in range(nv + 1):
            t = j / nv  # 0 di atas
            buka = 0.66 * licin3(0.27, 1.0, t) ** 1.15
            lebar = TW / 2 * (1 - 0.13 * licin3(0.3, 1.0, t))
            d = buka + a * lebar
            h = TS - TH * 0.905 * t + 0.16 * licin3(0.4, 1, t) * (1 - a)  # belahan terangkat sedikit
            lem = licin3(0.05, 0.75, t)
            alun = 0.052 * lem * sin(a * 15.5 + 0.8 * sin(t * 3)) + 0.018 * lem * sin(a * 31 + 1 + t * 2)
            luar = 0.03 + 0.17 * licin3(0.12, 0.42, t) + 0.05 * t + alun
            s = c + sisi * d
            pt, _ = garis(max(0.2, s), luar)
            r.append((pt[0], pt[1], h))
            ru.append(q(0.5 + sisi * a * 0.5, 1 - t))
        P.append(r)
        U.append(ru)
    v, f, uv = petak(P, U, balik=True)
    jaring('sitarah', 'pintu', v, f, uv)
    # Belakang kain: hitam (tanpa sulaman).
    v2 = [(x - 0.012, y, h) for x, y, h in v]
    jaring('balik', 'tenun', v2, [g[::-1] for g in f], [(x[1], x[2]) for x in v])

# ---------------------------------------------------------------- syadzarwan, gelang dan tali
prof = [(SYADZ_LEBAR + 0.02, 0.0), (SYADZ_LEBAR + 0.02, 0.085), (SYADZ_LEBAR - 0.005, 0.115), (0.09, SYADZ_TINGGI - 0.03), (0.055, SYADZ_TINGGI), (-0.12, SYADZ_TINGGI)]


def sapu(nama, a, b, prof, bahan='marmar', tutup=True):
    ss = sorted({*np.linspace(a, b, max(2, int((b - a) / 0.6) + 1)), *[m + d + k for m in MULA for k in (0, KELILING) for d in (-0.16, -0.08, 0, 0.08, 0.16) if a < m + d + k < b]})
    P = []
    for s in ss:
        r = []
        for d, h in prof:
            pt, _ = garis(s, d, 0.17)
            r.append((pt[0], pt[1], h))
        P.append(r)
    v, f, _ = petak(P)
    if tutup:
        n, m = len(P), len(prof)
        f += [list(range(m)), [(n - 1) * m + k for k in range(m)][::-1]]
    jaring(nama, bahan, v, f, sudut=0.5)


d0, d1 = PINTU_TENGAH - 1.3, PINTU_TENGAH + 1.3
sapu('syadz', d1, MULA[1] - 0.0, prof)
sapu('syadz', MULA[2], KELILING + d0, prof)
sapu('tangga', MULA[1] - 0.25, MULA[2] + 0.25, [(0.3, 0), (0.3, 0.1), (0.27, 0.13), (-0.12, 0.13)])
sapu('dinding', MULA[1] - 0.02, MULA[2] + 0.02, [(0.05, 0.1), (0.05, 0.36), (0.03, 0.4), (-0.12, 0.4)])
sapu('bawahpintu', d0 - 0.02, d1 + 0.02, [(0.05, 0), (0.05, 0.36), (0.03, 0.4), (-0.12, 0.4)])
panjang = (MULA[1] - d1) + (KELILING + d0 - MULA[2])
for k in range(41):
    t = (k + 0.5) / 41 * panjang
    s = d1 + t if t < MULA[1] - d1 else MULA[2] + t - (MULA[1] - d1)
    p, n = garis(s, 0.092, 0.17)
    g = np.array([-n[1], n[0]])
    ring = [(p[0] + g[0] * 0.05 * cos(a) + n[0] * 0.012, p[1] + g[1] * 0.05 * cos(a) + n[1] * 0.012, 0.425 + 0.05 * sin(a)) for a in np.linspace(0, 2 * pi, 13)[:-1]]
    tiub('emas', 'gelang', ring, 0.0095, 5, tutup=True)
for a, b in ((d1, MULA[1] - 0.05), (MULA[2] + 0.05, MULA[3] - 0.44), (MULA[3] + 0.44, KELILING - 0.64), (KELILING + 0.64, KELILING + d0)):
    ss = [x for x in np.linspace(a, b, int((b - a) / 0.22) + 1)]
    pts = [(*garis(s, 0.038 + lipat(s, KAKI), 0.17)[0], 0.468 + 0.01 * sin(s * 12.9)) for s in ss]
    tiub('tenun', 'tali', pts, 0.017, 5)

# ---------------------------------------------------------------- Hajar Aswad: bingkai perak memeluk penjuru
bx, by = SUDUT[0]
ZH = 1.5
arah = -pi / 4  # keluar dari penjuru
ex, tx = np.array([cos(arah), sin(arah)]), np.array([-sin(arah), cos(arah)])


def di_penjuru(t, h, d):
    p = np.array([bx, by]) + ex * d + tx * t
    return (p[0], p[1], ZH + h)


def garis_perak(q, a):
    """Garis luar lebar dan meruncing ke bawah; lubangnya bujur dan lebih sempit."""
    sempit = 0.74 + 0.26 * licin3(0.42, 0.95, q)
    w = 0.365 * q * sempit * (1 - 0.24 * licin3(0, 1, max(0, -sin(a))) * licin3(0.45, 1, q))
    t = w * abs(cos(a)) ** 0.88 * (1 if cos(a) >= 0 else -1)
    h = 0.40 * q * sin(a) - 0.075 * max(0, -sin(a)) ** 7 * licin3(0.5, 1, q) + 0.025 * max(0, sin(a)) ** 9 * licin3(0.5, 1, q)
    return t, h


rr = [1.0, 1.0, 0.985, 0.955, 0.93, 0.90, 0.84, 0.77, 0.71, 0.665, 0.63, 0.60, 0.57, 0.535, 0.5, 0.465, 0.435, 0.41, 0.39, 0.37, 0.36]
P = []
for i in range(72):
    a = 2 * pi * (i + 0.5) / 72
    r = []
    for k_, q_ in enumerate(rr):
        t, h = garis_perak(q_, a)
        kulit = -sqrt(t * t + 0.028**2) + 0.028 + 0.012  # memeluk dua muka dinding, rabung bulat di tengah
        bibir = 0.014 * max(0, 1 - ((q_ - 0.955) / 0.04) ** 2)
        lekuk = -0.02 * max(0, 1 - ((q_ - 0.78) / 0.13) ** 2)
        kolar = 0.045 - 0.9 * t * t - 0.12 * h * h
        if q_ >= 0.42:
            kolar += 0.030 * sqrt(max(0, 1 - ((q_ - 0.505) / 0.085) ** 2))
        else:
            kolar -= (0.42 - q_) * 2.0
        k = licin3(0.76, 0.585, q_)
        d = (kulit + bibir + lekuk) * (1 - k) + kolar * k
        if k_ == 0:
            d -= 0.045
        r.append(di_penjuru(t, h, d))
    P.append(r)
v, f, _ = petak(P, tutup_u=True)
jaring('bingkai', 'perak', v, f)
P = []
for i in range(36):
    a = 2 * pi * i / 36
    P.append([di_penjuru(*garis_perak(0.375 * q_, a), -0.052 + 0.03 * (1 - q_ * q_) + 0.004 * sin(a * 3 + q_ * 9) * q_) for q_ in (1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.12, 0.02)])
v, f, _ = petak(P, tutup_u=True)
jaring('hajar', 'hajar', v, f)

# ---------------------------------------------------------------- bumbung dan Mizab
P = [[(*(np.array(p) * k), TINGGI - 0.42) for k in (0.955, 0.0)] for p in SUDUT]
jaring('bumbung', 'marmar', [r[0] for r in P], [[0, 1, 2, 3]], licin=False)
mx = (SUDUT[1][0] + SUDUT[2][0]) / 2
my = (SUDUT[1][1] + SUDUT[2][1]) / 2
zm, pj = 12.42, 1.95
for dx in (-0.135, 0.135):
    blok('emas', 'mizab', mx + dx, my + pj / 2 - 0.2, zm, 0.028, pj + 0.4, 0.25, bev=0.01)
blok('emas', 'mizab', mx, my + pj / 2 - 0.2, zm, 0.28, pj + 0.4, 0.03, bev=0.01)
for k in range(9):
    for dx in (-0.152, 0.152):
        blok('emas', 'pakumizab', mx + dx, my + 0.12 + k * 0.215, zm + 0.1, 0.012, 0.13, 0.1, bev=0.005, seg=1)
# "Janggut" di hujungnya.
V = [(mx - 0.15, my + pj, zm + 0.05), (mx + 0.15, my + pj, zm + 0.05), (mx + 0.15, my + pj + 0.02, zm - 0.2), (mx, my + pj + 0.03, zm - 0.36), (mx - 0.15, my + pj + 0.02, zm - 0.2)]
jaring('janggut', 'emas', V + V, [[0, 1, 2, 3, 4][::-1], [5, 6, 7, 8, 9]], licin=False)

# ---------------------------------------------------------------- Hijr Ismail
hx, hy = HIJR_PUSAT
rm = HIJR_DALAM + HIJR_TEBAL / 2
jalan = [(hx + rm, y, 0.0) for y in np.linspace(HIJR_KAKI, hy, 5)[:-1]] + [(hx + rm * cos(a), hy + rm * sin(a), a) for a in np.linspace(0, pi, 41)] + [(hx - rm, y, pi) for y in np.linspace(hy, HIJR_KAKI, 5)[1:]]
T = HIJR_TEBAL / 2
prof = [(T + 0.07, 0), (T + 0.07, 0.13), (T + 0.03, 0.17), (T - 0.03, 0.19), (T - 0.03, 1.05), (T + 0.02, 1.09), (T + 0.05, 1.13), (T + 0.05, 1.24), (T + 0.01, 1.29), (T - 0.06, 1.31)]
prof = prof + [(-d, h) for d, h in prof[::-1]]


def dinding(P0, prof, bahan, nama):
    P = [[(x + cos(a) * d, y + sin(a) * d, h) for d, h in prof] for x, y, a in P0]
    v, f, _ = petak(P, balik=False)
    n, m = len(P), len(prof)
    f += [list(range(m)), [(n - 1) * m + k for k in range(m)][::-1]]
    jaring(nama, bahan, v, f, sudut=0.5)


dinding(jalan, prof, 'marmar', 'hijr')
# Panel marmar timbul di dua muka, dan jalur gelap di bawah birai.
for x, y, a in [(hx + rm * cos(a), hy + rm * sin(a), a) for a in (np.arange(11) + 0.5) * pi / 11]:
    for sgn, r in ((1, T - 0.03), (-1, T - 0.03)):
        lebar = pi * (rm + sgn * T) / 11 - 0.2
        blok('marmar', 'panel', x + cos(a) * sgn * (r + 0.002), y + sin(a) * sgn * (r + 0.002), 0.28, 0.035, lebar, 0.66, a, bev=0.014)
        blok('hiasan', 'panel2', x + cos(a) * sgn * (r + 0.016), y + sin(a) * sgn * (r + 0.016), 0.38, 0.018, lebar - 0.22, 0.46, a, bev=0.008, seg=1)
for sx in (-1, 1):
    for y in (HIJR_KAKI + 0.55, HIJR_KAKI + 1.6):
        for sgn in (-1, 1):
            blok('marmar', 'panel', hx + sx * (rm + sgn * (T - 0.028)), y, 0.28, 0.035, 0.88, 0.66, 0, bev=0.014)
            blok('hiasan', 'panel2', hx + sx * (rm + sgn * (T - 0.014)), y, 0.38, 0.018, 0.66, 0.46, 0, bev=0.008, seg=1)


def tanglung(x, y, z, k=1.0):
    larik('emas', 'tiang', x, y, [(0.0, 0), (0.13 * k, 0), (0.135 * k, 0.03 * k), (0.07 * k, 0.07 * k), (0.035 * k, 0.12 * k), (0.03 * k, 0.3 * k), (0.055 * k, 0.34 * k), (0.11 * k, 0.38 * k), (0.12 * k, 0.41 * k), (0.0, 0.41 * k)], 16, z)
    larik('lampu', 'kaca', x, y, [(0.085 * k, 0.4 * k), (0.115 * k, 0.5 * k), (0.12 * k, 0.66 * k), (0.095 * k, 0.8 * k)], 16, z)
    larik('emas', 'mahkota', x, y, [(0.12 * k, 0.79 * k), (0.125 * k, 0.82 * k), (0.09 * k, 0.87 * k), (0.05 * k, 0.95 * k), (0.035 * k, 1.0 * k), (0.05 * k, 1.03 * k), (0.02 * k, 1.08 * k), (0.006 * k, 1.24 * k), (0.0, 1.25 * k)], 16, z)


LAMPU = [(hx + rm, HIJR_KAKI + 0.4), (hx - rm, HIJR_KAKI + 0.4), (hx, hy + rm)]
for x, y in LAMPU:
    tanglung(x, y, HIJR_TINGGI - 0.01, 1.05)

# ---------------------------------------------------------------- Maqam Ibrahim
qx, qy = MAQAM
larik('marmar', 'alasmaqam', qx, qy, [(0.72, 0), (0.72, 0.1), (0.66, 0.14), (0.62, 0.2), (0.62, 0.56), (0.66, 0.62), (0.66, 0.68), (0.0, 0.68)], 8, 0, pi / 8, licin=0.4)
larik('emas', 'kakimaqam', qx, qy, [(0.6, 0.67), (0.6, 0.76), (0.55, 0.8)], 8, 0, pi / 8, licin=0.3)
a8 = [2 * pi * k / 8 + pi / 8 for k in range(8)]
r8, z0, z1 = 0.535, 0.79, 2.12
jx, jy, js = 1060, 1080, 512
q = atlas(jx, jy, js, js, B2, B2)
for k in range(8):
    a, b = a8[k], a8[(k + 1) % 8]
    A, B = (qx + r8 * cos(a), qy + r8 * sin(a)), (qx + r8 * cos(b), qy + r8 * sin(b))
    V = [(*A, z0), (*B, z0), (*B, z1), (*A, z1)]
    jaring('jeriji', 'pintu', V, [[0, 1, 2, 3]], [q(0.25, 0), q(0.75, 0), q(0.75, 1), q(0.25, 1)], licin=False)
    larik('emas', 'tiangmaqam', A[0], A[1], [(0.034, z0 - 0.02), (0.034, z1 + 0.02)], 8)
larik('emas', 'bumbungmaqam', qx, qy, [(0.55, 2.1), (0.63, 2.13), (0.64, 2.19), (0.6, 2.22), (0.5, 2.32), (0.36, 2.52), (0.31, 2.56)], 8, 0, pi / 8, licin=0.3)
gerigi = []
for k in range(48):
    gerigi.append(0.275 + (0.014 if k % 2 else -0.004))
P = [[(qx + g * cos(2 * pi * k / 48), qy + g * sin(2 * pi * k / 48), h) for h in (2.55, 2.8)] for k, g in enumerate(gerigi)]
v, f, _ = petak(P, tutup_u=True)
jaring('gendang', 'emas', v, f, licin=False)
larik('emas', 'kubahmaqam', qx, qy, [(0.3, 2.78), (0.315, 2.81), (0.3, 2.84), (0.29, 2.92), (0.25, 3.02), (0.18, 3.1), (0.09, 3.155), (0.03, 3.175), (0.02, 3.2), (0.045, 3.235), (0.045, 3.265), (0.015, 3.3), (0.03, 3.33), (0.012, 3.37), (0.004, 3.5), (0, 3.5)], 32)

# ---------------------------------------------------------------- lantai mataf (marmar putih berbulatan) dan lantai Hijr
P = [[(r * cos(2 * pi * k / 96), r * sin(2 * pi * k / 96), 0.018) for r in (4.3, 7, 10, 13, 16, 18.5, MATAF)] for k in range(96)]
v, f, _ = petak(P, tutup_u=True)
jaring('mataf', 'mataf', v, [g[::-1] for g in f], [(x, y) for x, y, _ in v])

# ---------------------------------------------------------------- satu jaring bagi setiap bahan
bpy.ops.object.select_all(action='DESELECT')
for bahan, obs in bagi.items():
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = bahan
    o.select_set(False)
    if bahan in ('emas', 'perak', 'marmar', 'hiasan', 'batu', 'hajar', 'lampu', 'mataf'):
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
    print(f'{bahan:8s} {sum(len(p.vertices) - 2 for p in o.data.polygons):7d} segi tiga')
if len(args) > 1:
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()))
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT', export_texcoords=True, export_normals=True, export_animations=False)
print('sisi', [round(s, 2) for s in SISI], OUT.stat().st_size // 1024, 'KB')
