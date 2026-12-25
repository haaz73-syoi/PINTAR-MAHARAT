"""Barang aktiviti misi RAWI: pena buluh, kunci, bakul, laci, kes, kitab, peti, rihal dan lain-lain.

Guna:
  python barang.py -- <hasil.glb> [nama ...]        (nama: hanya barang itu, untuk gambar cuba)

Semuanya dibentuk di sini dengan kod (tiada model luar). Ukuran dalam meter, tapak barang di z = 0,
hadapan menghadap -y (dalam game: +z, ke arah pemain). Satu nod untuk setiap bahagian yang bergerak
sendiri ("kes" dan "kes_tutup"). Warna setiap bahagian dan bayang di celah (oklusi) disimpan pada
bucu; tekstur (kayu, kain, kulit, kertas) dipasang oleh game mengikut nama bahan:
  kayu  kulit  kain  kertas  logam  tanah  daun  tali  lilin
"""
import math
import random
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
OUT, ONLY = argv[0], set(argv[1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(7)

KAYU, KAYU_TUA, KAYU_MUDA = "#9a6a40", "#6d4527", "#b98a58"
KULIT, KULIT_MERAH, KULIT_HIJAU = "#7a4a2c", "#7c2f26", "#2f5a48"
GANGSA, EMAS, BESI = "#b07a3c", "#c9a052", "#5b544c"
KERTAS, KERTAS_TUA = "#e9dcbf", "#d8c39a"
LINEN, NILA, ZAITUN, KUNYIT = "#dccfb2", "#3f5573", "#6d7048", "#c08c3a"
TANAH, TANAH_TUA = "#b9794f", "#8f5a3a"

MATS = {}


def mat(name):
    if name not in MATS:
        MATS[name] = bpy.data.materials.new(name)
    return MATS[name]


def lin(c):
    c = int(c[1:], 16)
    v = [(c >> s & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]


class Part:
    """Satu bahagian: bmesh, bahan, warna."""

    def __init__(self, bm, material, col, smooth=32, grain=None):
        self.bm, self.material, self.col, self.smooth, self.grain = bm, material, col, smooth, grain
        # Ink and the like lie flat: they throw no shade on what is round them.
        self.flat = False

    def ink(self):
        self.flat = True
        return self

    def move(self, x=0, y=0, z=0):
        bmesh.ops.translate(self.bm, verts=self.bm.verts, vec=(x, y, z))
        return self

    def turn(self, deg, axis="Z", about=(0, 0, 0)):
        bmesh.ops.rotate(self.bm, verts=self.bm.verts, cent=about, matrix=Matrix.Rotation(math.radians(deg), 3, axis))
        return self

    def scale(self, x, y=None, z=None):
        bmesh.ops.scale(self.bm, verts=self.bm.verts, vec=(x, x if y is None else y, x if z is None else z))
        return self

    def each(self, fn):
        for v in self.bm.verts:
            v.co = Vector(fn(*v.co))
        return self


# ---------------------------------------------------------------- shapes

def box(w, d, h, m="kayu", col=KAYU, bevel=0.004, seg=2, cuts=0, grain=None, base=True):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(w, d, h))
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    if bevel:
        edges = [e for e in bm.edges if e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(bm, geom=edges, offset=min(bevel, w * 0.45, d * 0.45, h * 0.45), segments=seg, profile=0.6, affect="EDGES")
    if base:
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, h / 2))
    return Part(bm, m, col, grain=grain)


def lathe(profile, m="tanah", col=TANAH, seg=36, smooth=40):
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(k * math.tau / seg), r * math.sin(k * math.tau / seg), z)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            q = [a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2:
                bm.faces.new(q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Part(bm, m, col, smooth)


def cyl(r, h, m="kayu", col=KAYU, seg=24, r2=None, bevel=0.002):
    r2 = r if r2 is None else r2
    b = min(bevel, r * 0.4, h * 0.4)
    return lathe([(0, 0), (r - b, 0), (r - b * 0.3, b * 0.3), (r, b), (r2, h - b), (r2 - b * 0.3, h - b * 0.3), (r2 - b, h), (0, h)], m, col, seg, 34)


def tube(pts, r, m="tali", col=LINEN, seg=8, closed=False, taper=None):
    pts = [Vector(p) for p in pts]
    bm = bmesh.new()
    rings = []
    n = len(pts)
    up = Vector((0, 0, 1))
    for i, p in enumerate(pts):
        a = pts[(i - 1) % n] if closed or i else pts[0]
        b = pts[(i + 1) % n] if closed or i < n - 1 else pts[-1]
        t = (b - a).normalized()
        s = t.cross(up)
        s = (t.cross(Vector((1, 0, 0))) if s.length < 0.05 else s).normalized()
        u = s.cross(t).normalized()
        k = r * (taper(i / max(1, n - 1)) if taper else 1)
        rings.append([bm.verts.new(p + (s * math.cos(j * math.tau / seg) + u * math.sin(j * math.tau / seg)) * k) for j in range(seg)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for j in range(seg):
            bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Part(bm, m, col, 60)


def ring(r, t, m="logam", col=GANGSA, seg=28, z=0.0, squash=1.0):
    return tube([(r * math.cos(k * math.tau / seg), r * math.sin(k * math.tau / seg) * squash, z) for k in range(seg)], t, m, col, 8, True)


def prism(outline, h, m="kayu", col=KAYU, bevel=0.0015, holes=()):
    """Bentuk rata (senarai titik) yang ditebalkan."""
    bm = bmesh.new()
    loops = []
    for pts in (outline, *holes):
        vs = [bm.verts.new((x, y, 0)) for x, y in pts]
        loops += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    if holes:
        bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=loops)
    else:
        bm.faces.new(list(bm.verts))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    top = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    bmesh.ops.translate(bm, verts=[g for g in top["geom"] if isinstance(g, bmesh.types.BMVert)], vec=(0, 0, h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        edges = [e for e in bm.edges if e.calc_face_angle(0) > 0.9 and abs((e.verts[0].co - e.verts[1].co).z) < 1e-6]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, profile=0.6, affect="EDGES")
    return Part(bm, m, col, 34)


def sheet(w, d, fn, m="kain", col=LINEN, nx=18, ny=14, thick=0.002):
    """Kain atau kertas: grid yang ketinggiannya diberi fn(u, v)."""
    bm = bmesh.new()
    top = [[bm.verts.new(fn(i / nx, j / ny, w * (i / nx - 0.5), d * (j / ny - 0.5))) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.z for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    if thick:
        geom = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
        del geom
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Part(bm, m, col, 50)


def bintang(r, n=8, k=0.7654):
    return [((r if i % 2 == 0 else r * k) * math.cos(i * math.pi / n), (r if i % 2 == 0 else r * k) * math.sin(i * math.pi / n)) for i in range(n * 2)]


def bulat(r, n=28):
    return [(r * math.cos(i * math.tau / n), r * math.sin(i * math.tau / n)) for i in range(n)]


def daun(l, w, n=9):
    side = [(-l / 2 + l * i / n, w / 2 * math.sin(math.pi * (i / n) ** 0.8)) for i in range(n + 1)]
    return side + [(x, -y) for x, y in reversed(side[1:-1])]


def sudut(w, d, r, n=5):
    out = []
    for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a + 90 * i / n)), cy + r * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    return out


# ---------------------------------------------------------------- the things

BARANG = {}


def barang(fn):
    BARANG[fn.__name__] = fn
    return fn


@barang
def meja_tulis():
    w, d, h = 0.92, 0.44, 0.30
    out = [box(w, d, 0.028, col=KAYU, bevel=0.007, seg=3, cuts=3).move(z=h - 0.028)]
    out += [box(w - 0.10, 0.018, 0.055, col=KAYU_TUA).move(y=s * (d / 2 - 0.045), z=h - 0.084) for s in (-1, 1)]
    out += [box(0.018, d - 0.10, 0.055, col=KAYU_TUA).move(x=s * (w / 2 - 0.045), z=h - 0.084) for s in (-1, 1)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            leg = lathe([(0, 0), (0.016, 0), (0.019, 0.01), (0.016, 0.028), (0.021, 0.06), (0.024, 0.11), (0.017, 0.15), (0.024, 0.17), (0.024, h - 0.028), (0, h - 0.028)], "kayu", KAYU_TUA, 16)
            out.append(leg.move(sx * (w / 2 - 0.045), sy * (d / 2 - 0.045)))
    return {"": out}


@barang
def kain_lipat():
    def layer(z, w, d, bulge, col):
        def f(u, v, x, y):
            e = max(abs(u - 0.5), abs(v - 0.5)) * 2
            return (x * (1 + 0.012 * math.sin(v * 9)), y, z + bulge * (1 - e ** 6) + 0.0022 * noise.noise(Vector((x * 30, y * 30, z * 90))))
        return sheet(w, d, f, "kain", col, 22, 18, 0)
    out = []
    for i in range(4):
        w, d = 0.30 - i * 0.004, 0.215 - i * 0.003
        out.append(box(w, d, 0.0105, "kain", NILA, 0.005, 3, 6).move(0.002 * (-1) ** i, 0.0015 * i, i * 0.0108).each(lambda x, y, z: (x, y, z + 0.0016 * noise.noise(Vector((x * 22, y * 22, z * 40))))))
        if i < 3:
            out.append(tube([(-w / 2 + 0.006, y * d / 2 * 0.94, i * 0.0108 + 0.0108) for y in (-1, 0, 1)], 0.0052, "kain", NILA, 8))
    out.append(layer(0.043, 0.292, 0.205, 0.003, NILA))
    out += [box(0.292, 0.008, 0.0012, "kain", KUNYIT, 0).move(y=y, z=0.0462) for y in (-0.074, -0.060, 0.060, 0.074)]
    return {"": out}


@barang
def pena():
    body = tube([(-0.095 + 0.19 * i / 14, 0.0012 * math.sin(i * 0.8), 0.0052) for i in range(15)], 0.0052, "kayu", "#b58b4e", 12, taper=lambda t: 1 - 0.16 * t if t < 0.86 else 0.86 - (t - 0.86) * 4.6)
    rings = [ring(0.0054, 0.0007, "kayu", "#7b5528", 12).turn(90, "Y").move(x, 0, 0.0052) for x in (-0.052, 0.012)]
    nib = box(0.024, 0.0042, 0.0016, "kayu", "#2b1c10", 0.0006).move(0.088, 0, 0.004)
    return {"": [body, *rings, nib]}


@barang
def kunci():
    bow = ring(0.017, 0.0032, col=GANGSA, seg=26, squash=0.86).move(-0.040)
    inner = [prism(bintang(0.0075, 4, 0.5), 0.003, "logam", EMAS, 0.0006).move(-0.040, 0, -0.0015)]
    shank = tube([(-0.022, 0, 0), (0.052, 0, 0)], 0.0032, "logam", GANGSA, 10)
    collar = [ring(0.0042, 0.0014, col=EMAS, seg=14).turn(90, "Y").move(x) for x in (-0.020, -0.014, 0.018)]
    teeth = [box(0.006, l, 0.0036, "logam", GANGSA, 0.0008).move(x, -l / 2 - 0.002, -0.0018) for x, l in ((0.049, 0.017), (0.040, 0.012), (0.031, 0.017))]
    return {"": [p.move(z=0.0034) for p in (bow, *inner, shank, *collar, *teeth)]}


@barang
def gelendong():
    core = lathe([(0, 0), (0.026, 0), (0.028, 0.003), (0.028, 0.008), (0.012, 0.012), (0.012, 0.058), (0.028, 0.062), (0.028, 0.067), (0.026, 0.070), (0, 0.070)], "kayu", KAYU_MUDA, 28)
    thread = [ring(0.0205 + 0.0022 * math.sin(i * 0.55), 0.0021, "tali", "#c9543f", 26, 0.0135 + i * 0.0036) for i in range(13)]
    tail = tube([(0.021, 0, 0.03), (0.032, -0.012, 0.012), (0.045, -0.02, 0.0018), (0.066, -0.012, 0.0014), (0.082, -0.028, 0.0014)], 0.0013, "tali", "#c9543f", 6)
    return {"": [core, *thread, tail]}


@barang
def bakul():
    r = lambda z: 0.118 + 0.047 * math.sin(min(1, z / 0.2) * 1.45)
    out = []
    n = 13
    for i in range(n):
        z = 0.008 + i * 0.0158
        pts = [((r(z) + 0.0036 * (1 if (k + i) % 2 else -1)) * math.cos(k * math.tau / 44), (r(z) + 0.0036 * (1 if (k + i) % 2 else -1)) * math.sin(k * math.tau / 44), z) for k in range(44)]
        out.append(tube(pts, 0.0078, "tali", ("#c19a5e", "#b58a4c", "#caa66c")[i % 3] if i not in (5, 8) else "#7a4a2a", 6, True))
    for k in range(22):
        a = k * math.tau / 22
        out.append(tube([(r(z) * math.cos(a), r(z) * math.sin(a), z) for z in [0.004 + 0.21 * j / 5 for j in range(6)]], 0.0044, "tali", "#94683a", 5))
    out.append(tube([((r(0.215) + 0.002) * math.cos(k * math.tau / 60), (r(0.215) + 0.002) * math.sin(k * math.tau / 60), 0.214 + 0.003 * math.sin(k * 2.1)) for k in range(60)], 0.0112, "tali", "#8f6233", 7, True))
    out.append(lathe([(0, 0.004), (0.118, 0.004), (0.118, 0.010), (0, 0.010)], "tali", "#a87f49", 30))
    for s in (-1, 1):
        out.append(tube([(s * (0.166 + 0.012 * math.sin(t * math.pi)), 0.045 * math.cos(t * math.pi), 0.205 + 0.058 * math.sin(t * math.pi)) for t in [i / 10 for i in range(11)]], 0.0075, "tali", "#8f6233", 7))
    return {"": out}


@barang
def almari():
    """Almari kecil empat laci: badan, dan satu laci (dipakai empat kali)."""
    w, d, h, t = 0.50, 0.27, 0.31, 0.016
    body = [box(w, d, t, col=KAYU_TUA), box(w + 0.02, d + 0.016, t * 1.2, col=KAYU, bevel=0.005, seg=3).move(z=h - t * 1.2)]
    body += [box(t, d, h - t, col=KAYU_TUA).move(x=s * (w / 2 - t / 2)) for s in (-1, 1)]
    body += [box(t * 0.8, d - 0.004, h - t, col=KAYU_TUA), box(w - t, d - 0.004, t * 0.8, col=KAYU_TUA).move(z=h / 2 - t * 0.4)]
    body += [box(w, 0.008, h - t, col=KAYU_TUA).move(y=d / 2 - 0.004)]
    body += [box(0.028, 0.028, 0.022, col=KAYU_TUA, bevel=0.005).move(sx * (w / 2 - 0.02), sy * (d / 2 - 0.02), -0.02) for sx in (-1, 1) for sy in (-1, 1)]
    for p in body:
        p.move(z=0.02)
    lw, ld, lh = w / 2 - t * 1.55, d - 0.03, h / 2 - t * 1.5
    k = 0.008
    drawer = [box(lw - 0.006, ld, k, col=KAYU_MUDA)]
    drawer += [box(k, ld, lh * 0.8, col=KAYU_MUDA).move(x=s * (lw / 2 - 0.008)) for s in (-1, 1)]
    drawer += [box(lw - 0.01, k, lh * 0.8, col=KAYU_MUDA).move(y=ld / 2 - k / 2)]
    drawer += [box(lw, 0.014, lh, col=KAYU, bevel=0.004, seg=3).move(y=-ld / 2 - 0.004)]
    drawer += [box(lw - 0.05, 0.004, lh - 0.05, col=KAYU_TUA, bevel=0.0015).move(y=-ld / 2 - 0.0125, z=0.025)]
    drawer += [lathe([(0, 0), (0.007, 0), (0.005, 0.008), (0.011, 0.014), (0.012, 0.019), (0.008, 0.024), (0, 0.025)], "logam", GANGSA, 18).turn(90, "X").move(y=-ld / 2 - 0.013, z=lh / 2)]
    return {"": body, "laci": drawer}


@barang
def kes():
    """Kes dokumen berkunci selak: badan, penutup (engsel di belakang), selak."""
    w, d, h = 0.36, 0.26, 0.062
    t = 0.012
    body = [box(w, d, t, col=KAYU)]
    body += [box(w, t, h, col=KAYU, bevel=0.003).move(y=s * (d / 2 - t / 2)) for s in (-1, 1)]
    body += [box(t, d - t, h, col=KAYU, bevel=0.003).move(x=s * (w / 2 - t / 2)) for s in (-1, 1)]
    body += [box(w - 2 * t, d - 2 * t, 0.003, "kain", KULIT_HIJAU, 0).move(z=t)]
    body += [box(0.034, 0.004, 0.024, "logam", GANGSA, 0.001).move(sx * (w / 2 - 0.030), -d / 2 - 0.001, 0.004) for sx in (-1, 1)]
    lid = [box(w + 0.006, d + 0.006, 0.02, col=KAYU, bevel=0.006, seg=3).move(y=-d / 2)]
    lid += [box(w - 0.05, d - 0.05, 0.003, col=KAYU_TUA, bevel=0.0012).move(y=-d / 2, z=0.0195)]
    lid += [prism(bulat(0.054), 0.004, "logam", GANGSA, 0.0012).move(y=-d / 2, z=0.0218)]
    lid += [box(0.030, 0.034, 0.003, "logam", GANGSA, 0.001).move(sx * (w / 2 - 0.028), -d / 2 + sy * (d / 2 - 0.022), 0.0196) for sx in (-1, 1) for sy in (-1, 1)]
    latch = [box(0.030, 0.006, 0.044, "logam", EMAS, 0.002).move(z=-0.022), cyl(0.007, 0.008, "logam", GANGSA, 16).turn(90, "X").move(y=-0.001, z=0.004)]
    return {"": body, "tutup": lid, "selak": latch}


@barang
def lambang_daun():
    leaf = prism(daun(0.066, 0.034), 0.0035, "logam", EMAS, 0.001)
    rib = tube([(-0.036, 0, 0.0036), (0, 0.0006, 0.0044), (0.031, 0, 0.0036)], 0.0012, "logam", KULIT_HIJAU, 6)
    veins = [tube([(x, 0, 0.004), (x + 0.010, s * 0.0085, 0.0036)], 0.0008, "logam", KULIT_HIJAU, 5) for x in (-0.018, -0.006, 0.006) for s in (-1, 1)]
    return {"": [leaf.turn(28), rib.turn(28), *[v.turn(28) for v in veins]]}


@barang
def lambang_bintang():
    return {"": [prism(bintang(0.034), 0.0035, "logam", EMAS, 0.001), prism(bintang(0.016), 0.0045, "logam", NILA, 0.0006), cyl(0.0045, 0.0062, "logam", EMAS, 14)]}


@barang
def lambang_ombak():
    return {"": [tube([(-0.036 + 0.072 * i / 24, y + 0.0062 * math.sin(i / 24 * math.tau * 1.5), 0.002) for i in range(25)], 0.0026, "logam", c, 7) for y, c in ((-0.017, EMAS), (0, NILA), (0.017, EMAS))]}


@barang
def lambang_delima():
    seeds = [cyl(0.0042, 0.004, "logam", KULIT_MERAH, 12).move(0.0105 * math.cos(a * math.tau / 6), 0.0105 * math.sin(a * math.tau / 6), 0.0022) for a in range(6)]
    crown = prism([(-0.009, 0.024), (-0.012, 0.037), (-0.004, 0.030), (0, 0.039), (0.004, 0.030), (0.012, 0.037), (0.009, 0.024)], 0.0035, "logam", EMAS, 0.0006)
    return {"": [prism(bulat(0.026), 0.0035, "logam", EMAS, 0.001), *seeds, crown]}


@barang
def token():
    disc = lathe([(0, 0), (0.030, 0), (0.033, 0.002), (0.033, 0.009), (0.030, 0.011), (0.027, 0.0095), (0, 0.0095)], "kayu", KAYU_MUDA, 32)
    return {"": [disc]}


def book(w, d, h, col, band=EMAS, tie=True):
    """Kitab tertutup: kulit, helaian, tulang belakang bertali, hiasan khatam, lidah penutup."""
    out = [box(w - 0.006, d - 0.010, h - 0.008, "kertas", KERTAS, 0.001, 1, 0).move(0.002, 0, 0.004)]
    # The leaves show as fine lines round the block.
    out += [box(w - 0.0052, d - 0.0092, 0.0009, "kertas", KERTAS_TUA, 0).move(0.002, 0, 0.004 + (h - 0.008) * (i + 0.5) / 7) for i in range(7)]
    out += [box(w, d, 0.004, "kulit", col, 0.0016, 2, 0).move(z=z) for z in (0, h - 0.004)]
    spine = prism([(-w / 2 + 0.003, 0), (-w / 2 - 0.004, h * 0.12), (-w / 2 - 0.0065, h * 0.5), (-w / 2 - 0.004, h * 0.88), (-w / 2 + 0.003, h), (-w / 2 + 0.007, h), (-w / 2 + 0.007, 0)], d, "kulit", col, 0.0008)
    spine.turn(90, "X").move(y=d / 2)
    out.append(spine)
    out += [tube([(-w / 2 + 0.002, y, 0.001), (-w / 2 - 0.0068, y, h * 0.3), (-w / 2 - 0.0074, y, h * 0.5), (-w / 2 - 0.0068, y, h * 0.7), (-w / 2 + 0.002, y, h - 0.001)], 0.0019, "kulit", col, 6) for y in (-d * 0.32, -d * 0.11, d * 0.11, d * 0.32)]
    z = h
    frame = lambda a, b, k: [box(a, k, 0.0008, "logam", band, 0).move(y=s * b / 2, z=z) for s in (-1, 1)] + [box(k, b, 0.0008, "logam", band, 0).move(x=s * a / 2, z=z) for s in (-1, 1)]
    out += frame(w - 0.024, d - 0.024, 0.0022) + frame(w - 0.036, d - 0.036, 0.0009)
    out += [prism(bintang(min(w, d) * 0.17), 0.0009, "logam", band, 0).move(z=z), prism(bintang(min(w, d) * 0.125), 0.0011, "kulit", col, 0).move(z=z), prism(bintang(min(w, d) * 0.07), 0.0013, "logam", band, 0).move(z=z)]
    return out


@barang
def kitab():
    return {"": book(0.165, 0.235, 0.036, KULIT_MERAH)}


@barang
def kitab_tebal():
    return {"": book(0.18, 0.25, 0.062, KULIT)}


@barang
def kitab_kecil():
    return {"": book(0.115, 0.16, 0.026, KULIT_HIJAU)}


def pages(w, d, h, lines=True):
    out = [box(w * 2 + 0.018, d + 0.014, 0.005, "kulit", KULIT, 0.002)]
    for s in (-1, 1):
        def f(u, v, x, y, s=s):
            t = u if s > 0 else 1 - u
            return (s * w * t, y, 0.005 + h * (0.12 + 0.88 * math.sin(min(1, t * 1.9) * math.pi / 2) ** 0.8) * (1 - 0.42 * t ** 2.2) + 0.0008 * noise.noise(Vector((x * 20, y * 20, s))))
        for k, c in ((0.55, KERTAS_TUA), (1.0, KERTAS)):
            p = sheet(w, d - 0.002 / k, lambda u, v, x, y, f=f, k=k: tuple(a * b for a, b in zip(f(u, v, x, y), (0.992 + 0.008 * k, 1, 1))) if k == 1 else (f(u, v, x, y)[0] * 1.012, y, 0.005 + (f(u, v, x, y)[2] - 0.005) * 0.55), "kertas", c, 16, 8, 0)
            out.append(p)
        skirt = [(s * w * i / 16, 0.005 + h * (0.12 + 0.88 * math.sin(min(1, i / 16 * 1.9) * math.pi / 2) ** 0.8) * (1 - 0.42 * (i / 16) ** 2.2)) for i in range(17)]
        for y in (-d / 2 + 0.001, d / 2 - 0.001):
            bm = bmesh.new()
            top = [bm.verts.new((x, y, z)) for x, z in skirt]
            low = [bm.verts.new((x, y, 0.005)) for x, _ in skirt]
            for i in range(16):
                bm.faces.new((low[i], low[i + 1], top[i + 1], top[i]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            out.append(Part(bm, "kertas", KERTAS_TUA))
        bm = bmesh.new()
        z = skirt[-1][1]
        q = [bm.verts.new(c) for c in ((s * w, -d / 2, 0.005), (s * w, d / 2, 0.005), (s * w, d / 2, z), (s * w, -d / 2, z))]
        bm.faces.new(q if s > 0 else list(reversed(q)))
        out.append(Part(bm, "kertas", KERTAS_TUA))
        if lines:
            # Rows of writing as plain ink strokes: no words, nothing to read.
            for j in range(9):
                y = d * (0.36 - 0.09 * j)
                x0 = 0.018
                while x0 < w - 0.02:
                    l = rng.uniform(0.008, 0.022)
                    if x0 + l > w - 0.014:
                        break
                    u = (x0 + l / 2) / w
                    z = 0.0056 + h * (0.12 + 0.88 * math.sin(min(1, u * 1.9) * math.pi / 2) ** 0.8) * (1 - 0.42 * u ** 2.2)
                    slope = math.degrees(math.atan2(-h * 0.7 * u, w * 0.8)) * s if u > 0.5 else 0
                    out.append(box(l, 0.0022, 0.0004, "kertas", "#3a2a1c", 0).turn(-slope, "Y").move(s * (x0 + l / 2), y, z).ink())
                    x0 += l + rng.uniform(0.003, 0.006)
    return out


@barang
def kitab_buka():
    return {"": pages(0.16, 0.23, 0.026)}


RIHAL = 38


@barang
def rihal():
    """Rihal meja: dua papan bersilang yang diukir, terbuka luas di atas."""
    out = []
    for s in (-1, 1):
        out.append(prism(sudut(0.30, 0.34, 0.02), 0.012, "kayu", KAYU, 0.003).turn(-s * RIHAL, "Y").move(s * 0.045, 0, 0.115))
        out += [prism(bintang(0.026), 0.0135, "kayu", KAYU_TUA, 0.0008).move(-s * 0.107, y, -0.0006).turn(-s * RIHAL, "Y").move(s * 0.045, 0, 0.115) for y in (-0.09, 0.09)]
    out.append(cyl(0.007, 0.344, "kayu", KAYU_TUA, 12).turn(90, "X").move(0, 0.172, 0.086))
    return {"": [p.move(z=-0.012) for p in out]}


@barang
def kitab_rihal():
    """Kitab terbuka yang berbaring di atas rihal: setiap belah condong mengikut papannya."""
    out = []
    for i, part in enumerate(pages(0.15, 0.225, 0.02)):
        # The binding needs edges where it bends; the leaves have their own.
        for x in (-0.022, -0.011, 0, 0.011, 0.022) if i == 0 else ():
            geom = part.bm.verts[:] + part.bm.edges[:] + part.bm.faces[:]
            bmesh.ops.bisect_plane(part.bm, geom=geom, plane_co=(x, 0, 0), plane_no=(1, 0, 0))
        # Bent about its spine: soft in the gutter, straight along the boards.
        a = math.radians(RIHAL - 4)
        def lipat(x, y, z):
            s, t = (1 if x >= 0 else -1), abs(x)
            k = a * min(1, t / 0.022)
            return (s * (t * math.cos(k) - z * math.sin(k)), y, t * math.sin(k) + z * math.cos(k))
        out.append(part.each(lipat))
    return {"": out}


@barang
def tempat_baca():
    """Tempat membaca sejarah di jalanan: tiang berukir, papan condong, kitab terbuka."""
    post = lathe([(0, 0), (0.15, 0), (0.155, 0.02), (0.15, 0.04), (0.06, 0.07), (0.045, 0.12), (0.05, 0.3), (0.062, 0.42), (0.05, 0.54), (0.044, 0.8), (0.06, 0.9), (0.07, 0.95), (0, 0.95)], "kayu", KAYU_TUA, 8, 20)
    rings = [ring(r, 0.008, "kayu", KAYU, 24, z) for r, z in ((0.062, 0.42), (0.052, 0.3), (0.052, 0.54))]
    top = [prism(sudut(0.50, 0.36, 0.03), 0.022, "kayu", KAYU, 0.005), box(0.46, 0.018, 0.022, col=KAYU_TUA, bevel=0.004).move(y=-0.165, z=0.022)]
    top += [p.move(y=0.008, z=0.0225) for p in pages(0.17, 0.24, 0.028)]
    top += [prism(bintang(0.03), 0.002, "logam", EMAS, 0.0006).move(sx * 0.215, 0.145, 0.0222) for sx in (-1, 1)]
    for p in top:
        p.turn(24, "X").move(z=0.955)
    return {"": [post, *rings, *top]}


@barang
def dakwat():
    pot = lathe([(0, 0), (0.024, 0), (0.028, 0.004), (0.031, 0.016), (0.029, 0.030), (0.018, 0.040), (0.0135, 0.045), (0.0135, 0.052), (0.0165, 0.056), (0.0165, 0.059), (0.011, 0.059), (0.0105, 0.05), (0, 0.05)], "tanah", "#24504c", 30, 50)
    cork = cyl(0.0105, 0.018, "kayu", KAYU_MUDA, 18).move(z=0.049)
    band = ring(0.0312, 0.0013, "logam", EMAS, 32, 0.0165)
    return {"": [pot, band], "gabus": [cork]}


@barang
def kertas_timbun():
    out = []
    for i in range(9):
        out.append(box(0.205, 0.285, 0.0031, "kertas", KERTAS if i % 2 else KERTAS_TUA, 0.0004, 1).turn(rng.uniform(-1.6, 1.6)).move(rng.uniform(-0.002, 0.002), rng.uniform(-0.002, 0.002), i * 0.0032))
    return {"": out}


@barang
def kertas_gulung():
    roll = []
    for i in range(40):
        a = i / 39 * math.tau * 2.6
        r = 0.010 + 0.0019 * a
        roll.append((r * math.cos(a), r * math.sin(a)))
    bm = bmesh.new()
    a = [bm.verts.new((-0.13, y, z)) for y, z in roll]
    b = [bm.verts.new((0.13, y, z)) for y, z in roll]
    for i in range(39):
        bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.0011)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p = Part(bm, "kertas", KERTAS, 60)
    band = ring(0.0435, 0.0024, "kain", KULIT_MERAH, 26).turn(90, "Y")
    bow = [tube([(0, 0, 0.044), (0.004, s * 0.012, 0.054), (0.002, s * 0.022, 0.050), (0, 0, 0.045)], 0.0018, "kain", KULIT_MERAH, 6) for s in (-1, 1)]
    return {"": [q.move(z=0.042) for q in (p, band, *bow)]}


@barang
def bungkus():
    """Bungkusan kain bertali (saiz lain dibuat dengan menskala)."""
    pack = box(0.20, 0.14, 0.075, "kain", LINEN, 0.016, 4, 5).each(lambda x, y, z: (x * (1 + 0.03 * noise.noise(Vector((x * 9, y * 9, z * 9)))), y * (1 + 0.03 * noise.noise(Vector((y * 11, z * 9, x * 9)))), z + (0.004 * noise.noise(Vector((x * 16, y * 16, 3))) if z > 0.02 else 0)))
    cords = [tube([(x, y, z) for y, z in ((-0.0725, 0.004), (-0.0725, 0.07), (-0.06, 0.0775), (0, 0.0785), (0.06, 0.0775), (0.0725, 0.07), (0.0725, 0.004))], 0.0026, "tali", KULIT, 6) for x in (0,)]
    cords += [tube([(x, 0, z) for x, z in ((-0.1025, 0.004), (-0.1025, 0.07), (-0.09, 0.0775), (0, 0.079), (0.09, 0.0775), (0.1025, 0.07), (0.1025, 0.004))], 0.0026, "tali", KULIT, 6)]
    knot = [tube([(0, 0, 0.080), (s * 0.012, 0.010, 0.088), (s * 0.026, 0.004, 0.084), (s * 0.012, -0.004, 0.082), (0, 0, 0.081)], 0.0024, "tali", KULIT, 6) for s in (-1, 1)]
    return {"": [pack, *cords, *knot]}


@barang
def beg_pelana():
    """Beg pelana terbuka, tiga ruang (kecil, sederhana, besar), dan tali pengikatnya."""
    w, d, h = 0.74, 0.22, 0.17
    t = 0.011
    leather = lambda p: p.each(lambda x, y, z: (x, y + 0.004 * math.sin(x * 17), z + 0.003 * noise.noise(Vector((x * 7, y * 7, z * 7)))))
    body = [box(w, d, t, "kulit", KULIT, 0.004, 2, 4)]
    body += [leather(box(w, t, h, "kulit", KULIT, 0.005, 3, 5).move(y=s * (d / 2 - t / 2))) for s in (-1, 1)]
    body += [leather(box(t, d, h, "kulit", KULIT, 0.005, 3, 3).move(x=x)) for x in (-w / 2 + t / 2, -0.165, 0.085, w / 2 - t / 2)]
    body += [tube([(x, y, h) for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))], 0.0075, "kulit", KULIT_MERAH, 7, True)]
    body += [box(0.0022, 0.0012, 0.010, "tali", LINEN, 0).move(-w / 2 + 0.02 + i * 0.0205, -d / 2 - 0.0018, h - 0.030) for i in range(35)]
    body += [prism(bintang(0.028), 0.003, "logam", EMAS, 0.0008).turn(90, "X").move(x, -d / 2 - 0.0005, 0.075) for x in (-0.265, -0.04, 0.23)]
    strap = [box(0.026, d + 0.075, 0.005, "kulit", KULIT_MERAH, 0.0018).move(z=h + 0.010)]
    strap += [box(0.026, 0.005, 0.085, "kulit", KULIT_MERAH, 0.0018).move(y=s * (d / 2 + 0.036), z=h - 0.072) for s in (-1, 1)]
    strap += [tube([(x, -d / 2 - 0.041, z) for x, z in ((-0.018, h - 0.048), (0.018, h - 0.048), (0.018, h - 0.018), (-0.018, h - 0.018))], 0.0026, "logam", EMAS, 7, True)]
    return {"": body, "tali": strap}


@barang
def peti():
    """Peti kembara: badan dan penutup lengkung (engsel di belakang)."""
    w, d, h = 0.46, 0.29, 0.17
    t = 0.014
    planks = [box(w, t, h / 3 - 0.001, col=(KAYU, KAYU_TUA, KAYU)[i], bevel=0.003).move(y=s * (d / 2 - t / 2), z=i * h / 3) for s in (-1, 1) for i in range(3)]
    planks += [box(t, d - 2 * t, h / 3 - 0.001, col=(KAYU, KAYU_TUA, KAYU)[i], bevel=0.003).move(x=s * (w / 2 - t / 2), z=i * h / 3) for s in (-1, 1) for i in range(3)]
    planks += [box(w - 0.01, d - 0.01, t, col=KAYU_TUA)]
    bands = [box(0.026, 0.004, h, "logam", GANGSA, 0.0012).move(x=x, y=s * (d / 2 + 0.001)) for x in (-w * 0.32, w * 0.32) for s in (-1, 1)]
    studs = [lathe([(0.0045, 0), (0.0035, 0.002), (0, 0.003)], "logam", EMAS, 10).turn(90, "X").move(x, -d / 2 - 0.003, z) for x in (-w * 0.32, w * 0.32) for z in (0.02, 0.065, 0.11, 0.15)]
    lock = [box(0.044, 0.005, 0.05, "logam", GANGSA, 0.0015).move(y=-d / 2 - 0.001, z=h - 0.056), cyl(0.0045, 0.002, "logam", "#1d1712", 12).turn(90, "X").move(0, -d / 2 - 0.006, h - 0.034)]
    arc = [(d / 2 * math.cos(math.pi * i / 12), 0.07 * math.sin(math.pi * i / 12)) for i in range(13)]
    lid = []
    for k in range(6):
        a, b = arc[k * 2], arc[k * 2 + 2]
        m = arc[k * 2 + 1]
        slat = prism([(a[0], a[1]), (m[0], m[1]), (b[0], b[1]), (b[0] * 0.92, b[1] * 0.86 - 0.001), (m[0] * 0.92, m[1] * 0.86), (a[0] * 0.92, a[1] * 0.86 - 0.001)], w, "kayu", (KAYU, KAYU_TUA)[k % 2], 0.0015)
        lid.append(slat.turn(90, "X").turn(90, "Z").move(-w / 2))
    lid += [prism(arc, 0.012, "kayu", KAYU_TUA, 0.0015).turn(90, "X").turn(90, "Z").move(x) for x in (-w / 2 + 0.002, w / 2 - 0.014)]
    lid += [tube([(x, r * 1.012, z * 1.03 + 0.001) for r, z in arc], 0.0042, "logam", GANGSA, 6).scale(1, 1, 1) for x in (-w * 0.32, w * 0.32)]
    return {"": planks + bands + studs + lock, "tutup": [p.move(y=-d / 2) for p in lid]}


@barang
def tikar_gulung():
    out = []
    n = 60
    for k, col in ((0, "#b98f55"),):
        pts = [((0.012 + 0.0052 * (i / n * math.tau * 2.4) / 2) * math.cos(i / n * math.tau * 2.4), (0.012 + 0.0052 * (i / n * math.tau * 2.4) / 2) * math.sin(i / n * math.tau * 2.4)) for i in range(n)]
        bm = bmesh.new()
        xs = [-0.29 + 0.58 * j / 24 for j in range(25)]
        g = [[bm.verts.new((x, y * (1 + 0.02 * math.sin(j)), z)) for y, z in pts] for j, x in enumerate(xs)]
        for j in range(24):
            for i in range(n - 1):
                bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.004)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        out.append(Part(bm, "tali", col, 50))
    r = 0.012 + 0.0052 * (math.tau * 2.4) / 2
    out += [ring(r + 0.004, 0.0042, "tali", c, 26).turn(90, "Y").move(x) for x, c in ((-0.17, KULIT), (0.17, KULIT))]
    out += [ring(r + 0.0014, 0.0032, "tali", KULIT_MERAH, 26).turn(90, "Y").move(x) for x in (-0.268, -0.256, 0.256, 0.268)]
    return {"": [p.move(z=r + 0.004) for p in out]}


@barang
def beg_sandang():
    body = box(0.30, 0.10, 0.21, "kulit", KULIT, 0.02, 4, 5).each(lambda x, y, z: (x * (1 + 0.05 * math.sin(z * 14)), y * (1 + 0.35 * math.sin(max(0, min(1, z / 0.21)) * math.pi)), z)).turn(78, "X").move(0, 0.10, 0.06)
    flap = sheet(0.29, 0.15, lambda u, v, x, y: (x * (1 - 0.10 * (1 - v) ** 2), y - 0.045, 0.128 - 0.016 * (1 - v) ** 2 - 0.02 * abs(x / 0.145) ** 4 + 0.002 * noise.noise(Vector((x * 14, y * 14, 1)))), "kulit", KULIT, 16, 10, 0.005)
    buckle = [tube([(x, y, 0.121) for x, y in ((-0.016, -0.112), (0.016, -0.112), (0.016, -0.090), (-0.016, -0.090))], 0.0026, "logam", EMAS, 7, True), box(0.020, 0.05, 0.004, "kulit", KULIT_MERAH, 0.0012).move(0, -0.094, 0.118)]
    strap = tube([(-0.14, 0.05, 0.09), (-0.19, 0.10, 0.03), (-0.16, 0.19, 0.008), (0, 0.215, 0.007), (0.16, 0.19, 0.008), (0.19, 0.10, 0.03), (0.14, 0.05, 0.09)], 0.008, "kulit", KULIT_MERAH, 7).scale(1, 1, 1)
    return {"": [body, flap, *buckle, strap]}


@barang
def balang():
    """Balang kecil bertutup kain (minyak, dakwat): ditinggikan atau digemukkan dengan skala."""
    pot = lathe([(0, 0), (0.030, 0), (0.034, 0.004), (0.046, 0.035), (0.051, 0.065), (0.047, 0.095), (0.034, 0.118), (0.026, 0.126), (0.026, 0.138), (0.031, 0.142), (0.031, 0.146), (0, 0.146)], "tanah", TANAH, 34, 50)
    band = [ring(0.0508, 0.0016, "tanah", TANAH_TUA, 34, 0.072), ring(0.0495, 0.0013, "tanah", TANAH_TUA, 34, 0.081)]
    cloth = lathe([(0, 0.158), (0.020, 0.157), (0.031, 0.150), (0.034, 0.141), (0.030, 0.136), (0.035, 0.126), (0.041, 0.120)], "kain", LINEN, 34, 60).each(lambda x, y, z: (x * (1 + (0.09 if z < 0.13 else 0.02) * math.sin(math.atan2(y, x) * 9)), y * (1 + (0.09 if z < 0.13 else 0.02) * math.sin(math.atan2(y, x) * 9)), z))
    tie = ring(0.0312, 0.0022, "tali", KULIT_MERAH, 30, 0.1365)
    return {"": [pot, *band, cloth, tie]}


@barang
def peti_lekuk():
    """Peti dengan tiga lekuk bulat (jejari 62, 52, 42 mm) dan jerami."""
    w, d, h = 0.62, 0.24, 0.09
    holes = [[(x + r * math.cos(k * math.tau / 28), r * math.sin(k * math.tau / 28)) for k in range(28)] for x, r in ((-0.19, 0.062), (0.0, 0.052), (0.18, 0.043))]
    top = prism(sudut(w - 0.03, d - 0.03, 0.006, 2), 0.012, "kayu", KAYU, 0.0008, holes).move(z=h - 0.02)
    body = [box(w, 0.016, h, col=KAYU_TUA).move(y=s * (d / 2 - 0.008)) for s in (-1, 1)] + [box(0.016, d - 0.03, h, col=KAYU_TUA).move(x=s * (w / 2 - 0.008)) for s in (-1, 1)] + [box(w - 0.02, d - 0.02, 0.012, col=KAYU_TUA)]
    straw = [tube([(x + r * 0.8 * math.cos(a), r * 0.8 * math.sin(a), 0.014 + 0.01 * (i % 3) / 2), (x + r * 0.7 * math.cos(a + 2), r * 0.7 * math.sin(a + 2), 0.018)], 0.0012, "tali", "#d3b069", 4) for x, r in ((-0.19, 0.062), (0.0, 0.052), (0.18, 0.043)) for i, a in enumerate([k * 0.9 for k in range(9)])]
    rims = [ring(r + 0.003, 0.0026, "logam", GANGSA, 30, h - 0.008).move(x) for x, r in ((-0.19, 0.062), (0.0, 0.052), (0.18, 0.043))]
    return {"": [top, *body, *straw, *rims]}


@barang
def berus():
    handle = lathe([(0, 0), (0.006, 0.002), (0.010, 0.02), (0.008, 0.06), (0.010, 0.10), (0.012, 0.115), (0, 0.115)], "kayu", KAYU, 18, 60).turn(-90, "Y").move(0.0)
    ferrule = lathe([(0.0125, 0), (0.0135, 0.004), (0.0135, 0.016), (0.0125, 0.020)], "logam", GANGSA, 18).turn(90, "Y").move(-0.002)
    hair = lathe([(0.0115, 0), (0.017, 0.022), (0.015, 0.044), (0.006, 0.056), (0, 0.058)], "tali", "#d9c6a0", 26, 80).turn(90, "Y").move(0.016)
    return {"": [p.move(-0.115 if p is handle else 0, 0, 0.017) if p is not handle else p.move(0, 0, 0.017) for p in (handle, ferrule, hair)]}


@barang
def bekas_air():
    """Bekas air bermulut lebar (game melukis air dan garis paras)."""
    pot = lathe([(0, 0), (0.085, 0), (0.095, 0.008), (0.125, 0.05), (0.142, 0.11), (0.142, 0.16), (0.134, 0.196), (0.136, 0.208), (0.150, 0.214), (0.150, 0.222), (0.138, 0.224), (0.126, 0.204), (0.128, 0.16), (0.128, 0.11), (0.112, 0.05), (0.080, 0.014), (0, 0.012)], "tanah", TANAH, 44, 50)
    bands = [ring(0.1428, 0.0022, "tanah", TANAH_TUA, 44, 0.12), ring(0.1428, 0.0022, "tanah", TANAH_TUA, 44, 0.132)]
    ears = [tube([(s * (0.138 + 0.034 * math.sin(t * math.pi)), 0, 0.12 + 0.07 * t) for t in [i / 8 for i in range(9)]], 0.0085, "tanah", TANAH, 8) for s in (-1, 1)]
    return {"": [pot, *bands, *ears]}


@barang
def senduk():
    bowl = lathe([(0, 0), (0.024, 0.004), (0.038, 0.018), (0.042, 0.036), (0.040, 0.037), (0.034, 0.020), (0.021, 0.008), (0, 0.004)], "kayu", KAYU_MUDA, 28, 60)
    arm = tube([(0.036, 0, 0.032), (0.07, 0, 0.055), (0.14, 0, 0.085), (0.22, 0, 0.10)], 0.0062, "kayu", KAYU, 9)
    return {"": [bowl, arm, ring(0.010, 0.003, "kayu", KAYU, 14).move(0.228, 0, 0.10)]}


@barang
def cawan_ukur():
    cup = lathe([(0, 0), (0.020, 0), (0.022, 0.003), (0.025, 0.030), (0.027, 0.034), (0.024, 0.035), (0.021, 0.030), (0.018, 0.005), (0, 0.004)], "logam", GANGSA, 26, 50)
    arm = tube([(0.025, 0, 0.026), (0.045, 0, 0.034), (0.085, 0, 0.036)], 0.003, "logam", GANGSA, 8)
    return {"": [cup, arm, ring(0.0262, 0.0012, "logam", EMAS, 26, 0.033)]}


@barang
def klip():
    jaws = [box(0.020, 0.062, 0.006, col=KAYU_MUDA, bevel=0.0022).turn(s * 3.2, "X").move(z=0.002 if s < 0 else 0.0105) for s in (-1, 1)]
    spring = [ring(0.0078, 0.0016, "logam", GANGSA, 16).turn(90, "Y").move(x, 0.004, 0.009) for x in (-0.004, 0, 0.004)]
    return {"": [*jaws, *spring]}


@barang
def pembaris():
    rule = box(0.36, 0.034, 0.006, col=KAYU_MUDA, bevel=0.0018)
    marks = [box(0.0012, 0.012 if i % 5 == 0 else 0.007, 0.0004, "logam", "#2c1c10", 0).move(-0.17 + i * 0.017, -0.017 + (0.012 if i % 5 == 0 else 0.007) / 2, 0.006) for i in range(21)]
    return {"": [rule, *marks, cyl(0.0042, 0.0008, "logam", GANGSA, 14).move(0.166, 0.006, 0.006)]}


@barang
def selak_kayu():
    bar = box(0.20, 0.032, 0.015, col=KAYU_MUDA, bevel=0.005, seg=3)
    bands = [box(0.010, 0.0345, 0.0165, "logam", GANGSA, 0.0016).move(x=s * 0.078) for s in (-1, 1)]
    knob = lathe([(0, 0), (0.0105, 0), (0.0105, 0.002), (0.0055, 0.004), (0.005, 0.008), (0.0095, 0.012), (0.0105, 0.016), (0.0075, 0.020), (0, 0.0212)], "logam", EMAS, 24, 45).move(z=0.015)
    return {"": [bar, *bands, knob]}


@barang
def pemberat():
    dome = lathe([(0, 0), (0.030, 0), (0.033, 0.003), (0.032, 0.008), (0.028, 0.015), (0.016, 0.022), (0.008, 0.024), (0.0055, 0.029), (0.008, 0.034), (0.006, 0.039), (0, 0.040)], "logam", GANGSA, 32, 45)
    return {"": [dome, ring(0.0318, 0.0014, "logam", EMAS, 32, 0.0065)]}


BENTUK = {"bulat": bulat(0.016, 24), "petak": sudut(0.028, 0.028, 0.003, 2), "tiga": [(0.019 * math.cos(math.radians(90 + 120 * i)), 0.019 * math.sin(math.radians(90 + 120 * i))) for i in range(3)], "bintang": bintang(0.019, 4, 0.48)}


@barang
def cap():
    """Cap: empat pemegang dan empat tapak; puting setiap pemegang sepadan dengan satu tapak."""
    out = {}
    for name, shape in BENTUK.items():
        grip = lathe([(0.0, 0.014), (0.019, 0.014), (0.021, 0.018), (0.012, 0.028), (0.010, 0.045), (0.016, 0.062), (0.015, 0.074), (0.007, 0.081), (0, 0.082)], "kayu", {"bulat": KULIT_MERAH, "petak": KULIT_HIJAU, "tiga": NILA, "bintang": KUNYIT}[name], 24, 50)
        out[f"pemegang_{name}"] = [grip, prism(shape, 0.016, "logam", EMAS, 0.001)]
        hole = [(x * 1.14, y * 1.14) for x, y in shape]
        out[f"tapak_{name}"] = [prism(sudut(0.066, 0.066, 0.010), 0.022, "kayu", KAYU, 0.003, [hole]), box(0.060, 0.060, 0.006, col=KAYU_TUA, bevel=0.001), box(0.07, 0.07, 0.006, "logam", GANGSA, 0.002).move(z=-0.004)]
    return out


@barang
def lilin():
    """Cakera lilin merah dengan cap khatam."""
    blob = lathe([(0, 0), (0.026, 0), (0.0285, 0.003), (0.027, 0.0065), (0.0215, 0.0072), (0.0205, 0.0052), (0, 0.0050)], "lilin", "#9d2b22", 40, 70).each(lambda x, y, z: (x * (1 + 0.07 * noise.noise(Vector((math.atan2(y, x) * 1.3, 2, 0)))), y * (1 + 0.07 * noise.noise(Vector((math.atan2(y, x) * 1.3, 2, 0)))), z))
    return {"": [blob, prism(bintang(0.0145), 0.0022, "lilin", "#b23a2d", 0.0006).move(z=0.0048), prism(bintang(0.0072), 0.0032, "lilin", "#9d2b22", 0.0004).move(z=0.0048)], "batang": [cyl(0.008, 0.10, "lilin", "#a8352a", 16).turn(90, "Y").move(-0.05, 0, 0.008)]}


@barang
def sampul():
    paper = box(0.19, 0.115, 0.005, "kertas", KERTAS, 0.0016, 2)
    flap = prism([(-0.094, 0.057), (0.094, 0.057), (0.012, -0.012), (-0.012, -0.012)], 0.0012, "kertas", KERTAS_TUA, 0.0002).move(z=0.005)
    return {"": [paper, flap]}


@barang
def bangku_sampan():
    top = box(0.58, 0.20, 0.022, col=KAYU, bevel=0.006, seg=3, cuts=2).move(z=0.15)
    legs = [prism([(-0.09, 0), (-0.06, 0), (-0.045, 0.045), (0.045, 0.045), (0.06, 0), (0.09, 0), (0.09, 0.15), (-0.09, 0.15)], 0.022, "kayu", KAYU_TUA, 0.003).turn(90, "X").turn(90, "Z").move(x) for x in (-0.25, 0.228)]
    rail = [box(0.46, 0.014, 0.05, col=KAYU_TUA).move(y=0.082, z=0.10)]
    return {"": [top, *legs, *rail]}


@barang
def peti_kayu():
    s = 0.30
    slats = []
    for i in range(3):
        z = 0.006 + i * (s / 3)
        slats += [box(s, 0.016, s / 3 - 0.012, col=(KAYU, KAYU_MUDA, KAYU)[i], bevel=0.004).move(y=k * (s / 2 - 0.008), z=z) for k in (-1, 1)]
        slats += [box(0.016, s - 0.034, s / 3 - 0.012, col=(KAYU_MUDA, KAYU, KAYU_MUDA)[i], bevel=0.004).move(x=k * (s / 2 - 0.008), z=z) for k in (-1, 1)]
    posts = [box(0.032, 0.032, s, col=KAYU_TUA, bevel=0.004).move(a * (s / 2 - 0.020), b * (s / 2 - 0.020)) for a in (-1, 1) for b in (-1, 1)]
    top = [box(s / 4 - 0.006, s, 0.014, col=(KAYU, KAYU_MUDA)[i % 2], bevel=0.004).move(x=-s / 2 + s / 8 + i * s / 4, z=s - 0.006) for i in range(4)]
    inner = [box(s - 0.034, s - 0.034, s - 0.02, col="#3a2414", bevel=0)]
    rope = [tube([(x, -s / 2 - 0.006, 0.004), (x, -s / 2 - 0.006, s + 0.004), (x, 0, s + 0.013), (x, s / 2 + 0.006, s + 0.004), (x, s / 2 + 0.006, 0.004)], 0.0062, "tali", "#c8a566", 7) for x in (-0.07, 0.07)]
    return {"": [*slats, *posts, *top, *inner, *rope]}


@barang
def dahan():
    """Dahan zaitun: ranting, daun tirus, beberapa buah."""
    stem = [(-0.21 + 0.42 * i / 12, 0.018 * math.sin(i * 0.5), 0.020 + 0.012 * math.sin(i * 0.42)) for i in range(13)]
    out = [tube(stem, 0.0068, "kayu", "#7d6a52", 8, taper=lambda t: 1 - 0.62 * t)]
    for i in range(1, 13):
        p = Vector(stem[i])
        for s in (-1, 1):
            leaf = prism(daun(0.062 + 0.01 * (i % 3), 0.013), 0.0007, "daun", ("#6f7d4b", "#7f8c5b", "#5f6f42")[i % 3], 0).move(0.034).each(lambda x, y, z: (x, y, z + 0.10 * x * x + 0.9 * abs(y) ** 1.2 * 0.16))
            out.append(leaf.turn(rng.uniform(-22, 12), "Y").turn(s * rng.uniform(34, 62)).move(*p))
    out += [lathe([(0, 0), (0.0055, 0.003), (0.0075, 0.009), (0.0055, 0.0155), (0, 0.018)], "daun", ("#3b3a2a", "#59632f")[k % 2], 14, 70).turn(rng.uniform(50, 100), "X").move(x, y, 0.016) for k, (x, y) in enumerate(((-0.10, -0.022), (-0.02, 0.028), (0.06, -0.026), (0.11, 0.020)))]
    return {"": out}


@barang
def batu_tulis():
    w, d = 0.34, 0.25
    slate = box(w - 0.03, d - 0.03, 0.008, "tanah", "#3b4346", 0.001, 1, 3).move(z=0.004)
    rim = [box(w, 0.022, 0.016, col=KAYU, bevel=0.004).move(y=s * (d / 2 - 0.011)) for s in (-1, 1)] + [box(0.022, d - 0.044, 0.016, col=KAYU, bevel=0.004).move(x=s * (w / 2 - 0.011)) for s in (-1, 1)]
    foot = prism([(-0.05, 0), (0.05, 0), (0.044, 0.018), (0.012, 0.022), (0.012, 0.050), (0.004, 0.052), (0.004, 0.026), (-0.004, 0.026), (-0.004, 0.052), (-0.012, 0.050), (-0.012, 0.022), (-0.044, 0.018)], 0.022, "kayu", KAYU_TUA, 0.0014).turn(90, "X").turn(90, "Z").move(-0.011)
    return {"": [slate, *rim], "kaki": [foot]}


@barang
def kancing():
    plate = prism(sudut(0.060, 0.034, 0.008), 0.004, "logam", GANGSA, 0.001)
    hook = tube([(0.018, 0, 0.005), (0.034, 0, 0.010), (0.046, 0, 0.006), (0.044, 0, 0.001)], 0.0032, "logam", EMAS, 8)
    return {"": [plate, hook, prism(bintang(0.011), 0.0055, "logam", EMAS, 0.0008)], "mata": [prism(sudut(0.040, 0.034, 0.008), 0.004, "logam", GANGSA, 0.001), ring(0.009, 0.0026, "logam", EMAS, 18, 0.006)]}


@barang
def pasak():
    return {"": [lathe([(0, 0), (0.017, 0), (0.019, 0.003), (0.019, 0.010), (0.011, 0.014), (0.0095, 0.050), (0.0135, 0.056), (0.0135, 0.062), (0.008, 0.067), (0, 0.068)], "kayu", KAYU, 24, 45)]}


@barang
def panah():
    """Kepingan kayu berbentuk anak panah."""
    return {"": [prism([(-0.06, -0.012), (0.014, -0.012), (0.014, -0.030), (0.06, 0), (0.014, 0.030), (0.014, 0.012), (-0.06, 0.012)], 0.011, "kayu", KAYU_MUDA, 0.002)]}


@barang
def siku():
    """Penguat bucu papan: bentuk L dengan dua paku."""
    shape = [(0, 0), (0.085, 0), (0.085, 0.020), (0.030, 0.024), (0.024, 0.030), (0.020, 0.085), (0, 0.085)]
    return {"": [prism(shape, 0.007, "logam", GANGSA, 0.0014), *[lathe([(0.0058, 0), (0.0042, 0.003), (0, 0.0042)], "logam", EMAS, 14).move(x, y, 0.007) for x, y in ((0.068, 0.010), (0.010, 0.068), (0.012, 0.012))]]}


@barang
def bingkai():
    """Bingkai kayu bertatah untuk melihat atau menyimpan helaian (tengah terbuka 34 × 24 cm)."""
    w, d, k = 0.34, 0.24, 0.036
    sides = [box(w + 2 * k, k, 0.018, col=KAYU, bevel=0.005, seg=3).move(y=s * (d + k) / 2) for s in (-1, 1)] + [box(k, d, 0.018, col=KAYU, bevel=0.005, seg=3).move(x=s * (w + k) / 2) for s in (-1, 1)]
    inlay = [prism([(x + u, y + v) for u, v in ((0.007, 0), (0, 0.007), (-0.007, 0), (0, -0.007))], 0.0012, "logam", EMAS, 0).move(z=0.0178) for x, y in [(-w / 2 + i * w / 8, s * (d + k) / 2) for i in range(9) for s in (-1, 1)] + [(s * (w + k) / 2, -d / 2 + 0.03 + i * (d - 0.06) / 4) for i in range(5) for s in (-1, 1)]]
    corners = [prism(bintang(0.015), 0.0026, "logam", GANGSA, 0.0006).move(sx * (w + k) / 2, sy * (d + k) / 2, 0.0178) for sx in (-1, 1) for sy in (-1, 1)]
    return {"": [*sides, *inlay, *corners]}


@barang
def bidai():
    """Daun bidai berkekisi 17 × 23 cm yang digelongsorkan."""
    w, d = 0.168, 0.232
    rim = [box(w, 0.016, 0.010, col=KAYU_TUA, bevel=0.003).move(y=s * (d / 2 - 0.008)) for s in (-1, 1)] + [box(0.016, d - 0.03, 0.010, col=KAYU_TUA, bevel=0.003).move(x=s * (w / 2 - 0.008)) for s in (-1, 1)]
    bars = []
    for s in (-1, 1):
        for i in range(-5, 6):
            c = i * 0.036
            pts = []
            for t in range(41):
                x = -w / 2 + 0.012 + (w - 0.024) * t / 40
                y = s * x + c
                if abs(y) < d / 2 - 0.012:
                    pts.append((x, y))
            if len(pts) > 2:
                a, b = pts[0], pts[-1]
                l = math.hypot(b[0] - a[0], b[1] - a[1])
                bars.append(box(l, 0.0052, 0.0044, col=KAYU, bevel=0.0012, seg=1).turn(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))).move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.0028 + (0.0012 if s > 0 else 0)))
    back = box(w - 0.02, d - 0.02, 0.002, col="#4a2f1b", bevel=0).move(z=0.0006)
    return {"": [*rim, *bars, back, lathe([(0, 0), (0.005, 0), (0.004, 0.005), (0.007, 0.009), (0.005, 0.013), (0, 0.014)], "logam", EMAS, 14).move(z=0.0078)]}


@barang
def pelita():
    """Pelita minyak meja (api dilukis oleh game)."""
    bowl = lathe([(0, 0), (0.034, 0), (0.037, 0.004), (0.022, 0.012), (0.012, 0.022), (0.012, 0.052), (0.020, 0.060), (0.046, 0.070), (0.054, 0.082), (0.050, 0.092), (0.030, 0.100), (0.012, 0.103), (0.010, 0.110), (0, 0.112)], "logam", GANGSA, 34, 45)
    spout = tube([(0.044, 0, 0.080), (0.066, 0, 0.084), (0.084, 0, 0.096)], 0.0115, "logam", GANGSA, 10, taper=lambda t: 1 - 0.32 * t)
    wick = cyl(0.0032, 0.010, "tali", "#2a2018", 8).move(0.086, 0, 0.098)
    ear = ring(0.017, 0.0036, "logam", GANGSA, 18).turn(90, "X").move(-0.062, 0, 0.083)
    return {"": [bowl, spout, wick, ear, ring(0.0535, 0.0016, "logam", EMAS, 34, 0.083)]}


@barang
def dulang():
    base = prism(sudut(0.56, 0.20, 0.03), 0.008, "kayu", KAYU_TUA, 0.002)
    edge = tube([(x, y, 0.012) for x, y in sudut(0.56, 0.20, 0.03)], 0.0075, "kayu", KAYU, 8, True)
    return {"": [base, edge]}


@barang
def pisau():
    blade = prism([(0, -0.007), (0.062, -0.006), (0.082, 0.003), (0.080, 0.006), (0, 0.007)], 0.0018, "logam", "#a9a59b", 0.0004).move(z=0.004)
    grip = box(0.075, 0.015, 0.010, col=KAYU_TUA, bevel=0.004, seg=3).move(-0.036)
    return {"": [blade, grip, box(0.006, 0.017, 0.0115, "logam", EMAS, 0.001).move(0.000, 0, -0.0005)]}


@barang
def rak():
    """Rak buku kecil bertingkat untuk sudut bilik: dua para dengan kitab dan balang."""
    w, d, h, t = 0.86, 0.26, 0.62, 0.018
    out = [box(t, d, h, col=KAYU_TUA).move(x=s * (w / 2 - t / 2)) for s in (-1, 1)]
    out += [box(w - 2 * t, d, t, col=KAYU).move(z=z) for z in (0.20, 0.42, h - t)]
    out += [box(w, 0.010, h, col=KAYU_TUA, cuts=2).move(y=d / 2 - 0.005)]
    x = -w / 2 + 0.045
    for k in range(9):
        tw = rng.uniform(0.024, 0.044)
        th = rng.uniform(0.13, 0.165)
        col = [KULIT_MERAH, KULIT, KULIT_HIJAU, "#5a4632", NILA][k % 5]
        out.append(box(tw, 0.15, th, "kulit", col, 0.004).turn(rng.uniform(-2, 2), "Y").move(x + tw / 2, -0.01, 0.438))
        out += [box(tw + 0.001, 0.003, 0.004, "logam", EMAS, 0).move(x + tw / 2, -0.0865, 0.438 + th * q) for q in (0.2, 0.78)]
        x += tw + 0.007
        if k == 4:
            x += 0.10
    out += [p.move(0.10 + 0.17 * i, -0.01, 0.218) for i, s in enumerate((1.0, 0.86)) for p in [q.scale(s) for q in balang()[""]]]
    out += [p.move(-0.22, 0, 0.218) for p in book(0.18, 0.13, 0.034, KULIT_HIJAU)] + [p.move(-0.21, 0, 0.253) for p in book(0.165, 0.125, 0.03, KULIT_MERAH)]
    return {"": out}


@barang
def rak_slot():
    """Rak berdiri tiga ruang untuk menegakkan kitab."""
    w, d, h, t = 0.46, 0.20, 0.13, 0.014
    out = [box(w, d, t, col=KAYU), box(w, t, h, col=KAYU_TUA).move(y=d / 2 - t / 2)]
    out += [box(t, d, h * (0.8 if abs(x) < 0.2 else 1), col=KAYU_TUA, bevel=0.004).move(x=x) for x in (-w / 2 + t / 2, -0.076, 0.076, w / 2 - t / 2)]
    return {"": out}


@barang
def kusyen():
    pad = box(0.52, 0.52, 0.10, "kain", KULIT_MERAH, 0.045, 5, 5).each(lambda x, y, z: (x * (1 - 0.05 * (abs(y) / 0.26) ** 3), y * (1 - 0.05 * (abs(x) / 0.26) ** 3), z * (1 - 0.35 * max(abs(x), abs(y)) ** 2 / 0.0676) + 0.004 * noise.noise(Vector((x * 9, y * 9, 0)))))
    cord = tube([(x * 0.95, y * 0.95, 0.045) for x, y in sudut(0.52, 0.52, 0.05)], 0.006, "tali", KUNYIT, 6, True)
    return {"": [pad, cord]}


@barang
def bangku():
    """Bangku rendah guru, 30 cm; kusyen diletak di atasnya. Empat sisinya bertelaga."""
    w, d, h = 0.68, 0.58, 0.305
    out = [box(w, d, 0.03, col=KAYU, bevel=0.008, seg=3, cuts=3).move(z=h - 0.03)]
    out += [box(0.06, 0.06, h - 0.03, col=KAYU_TUA, bevel=0.007).move(sx * (w / 2 - 0.045), sy * (d / 2 - 0.045)) for sx in (-1, 1) for sy in (-1, 1)]

    def bidang(L):
        n = 16
        lengkung = [(-L / 2 + L * i / n, -0.13 + 0.09 * math.sin(math.pi * i / n) ** 0.7) for i in range(n + 1)]
        return prism([(-L / 2, 0), *lengkung, (L / 2, 0)], 0.016, "kayu", KAYU, 0.002).turn(90, "X")
    out += [bidang(w - 0.12).move(0, s * (d / 2 - 0.045) + 0.008, h - 0.03) for s in (-1, 1)]
    out += [bidang(d - 0.12).move(0, 0.008).turn(90).move(s * (w / 2 - 0.045), 0, h - 0.03) for s in (-1, 1)]
    out += [prism(bintang(0.026), 0.003, "logam", EMAS, 0.0006).turn(90, "X").move(0, -(d / 2 - 0.045) - 0.008, h - 0.062)]
    return {"": out}


@barang
def buku_guru():
    """Susunan kecil di meja guru: dua kitab bertindih dan bekas pena."""
    out = [p.move(-0.02) for p in book(0.18, 0.24, 0.04, KULIT_HIJAU)] + [p.turn(9).move(-0.015, 0.004, 0.041) for p in book(0.15, 0.21, 0.03, KULIT_MERAH)]
    out += [lathe([(0, 0), (0.026, 0), (0.028, 0.004), (0.026, 0.08), (0.028, 0.085), (0.024, 0.086), (0.022, 0.01), (0, 0.008)], "tanah", "#24504c", 24).move(0.16, 0.03)]
    out += [p.turn(-90 + a, "Y").turn(b).move(0.16 + 0.006 * i, 0.03, 0.10) for i, (a, b) in enumerate(((12, 20), (-10, 140), (8, 250))) for p in pena()[""]]
    return {"": out}


@barang
def serambi():
    """Teduhan guru di Madinah: tiang kayu, alang, kain bergaris yang melendut, dua pelita gantung (8.3 × 3.4 m, muat antara dua tiang lampu masjid)."""
    L, D, H = 8.3, 3.4, 2.75
    out = []
    for i in range(4):
        x = -L / 2 + 0.12 + i * (L - 0.24) / 3
        out.append(lathe([(0, 0), (0.12, 0), (0.12, 0.10), (0.085, 0.14), (0.07, 0.30), (0.066, H - 0.36), (0.10, H - 0.22), (0.10, H - 0.10), (0, H - 0.10)], "kayu", KAYU_TUA, 12, 30).move(x, -D / 2 + 0.1))
        out.append(box(0.09, D, 0.10, col=KAYU, bevel=0.012, cuts=2).move(x, 0, H - 0.12))
        out += [box(0.055, 0.055, 0.62, col=KAYU, bevel=0.01).turn(s * 42, "Y").move(x + s * 0.20, -D / 2 + 0.1, H - 0.62) for s in (-1, 1) if (i, s) not in ((0, -1), (3, 1))]
    out += [box(L, 0.10, 0.12, col=KAYU_TUA, bevel=0.012, cuts=3).move(0, y, H - 0.02) for y in (-D / 2 + 0.1, D / 2 - 0.08)]
    n = 11
    for k in range(n):
        x0, x1 = -L / 2 - 0.1 + k * (L + 0.2) / n, -L / 2 - 0.1 + (k + 1) * (L + 0.2) / n
        def f(u, v, x, y, x0=x0, x1=x1):
            X = x0 + (x1 - x0) * u
            bay = (X + L / 2) / (L / 3)
            sag = 0.17 * math.sin(math.pi * (bay % 1)) * math.sin(math.pi * min(1, v * 1.02))
            return (X, -D / 2 - 0.22 + (D + 0.24) * v, H + 0.13 - sag - 0.14 * (1 - v) + 0.006 * noise.noise(Vector((X * 3, v * 9, 1))))
        out.append(sheet(1, 1, f, "kain", (KULIT_HIJAU, LINEN)[k % 2], 8, 12, 0.006))
        # The scalloped edge.
        c = (x0 + x1) / 2
        w = x1 - x0
        out.append(prism([(-w / 2, 0), (w / 2, 0), (w / 2, -0.15), (w * 0.28, -0.24), (0, -0.28), (-w * 0.28, -0.24), (-w / 2, -0.15)], 0.006, "kain", (KULIT_HIJAU, LINEN)[k % 2], 0).turn(90, "X").move(c, -D / 2 - 0.22, H - 0.005))
    return {"": out}


# ---------------------------------------------------------------- build

def occlusion(tree, p, n, reach):
    """Berapa banyak langit yang kelihatan dari titik ini (0..1)."""
    t = n.orthogonal().normalized()
    b = n.cross(t)
    hit = 0.0
    N = 28
    for i in range(N):
        u = (i + 0.5) / N
        a = i * 2.399963
        r = math.sqrt(u)
        q = (t * (r * math.cos(a)) + b * (r * math.sin(a)) + n * math.sqrt(1 - u)).normalized()
        d = tree.ray_cast(p + n * reach * 0.012, q, reach)[3]
        if d is not None:
            hit += 1 - d / reach
        if q.z < 0 and p.z + q.z * reach < 0:
            hit += 0.35 * (1 - max(0.0, p.z) / (reach + 1e-9))
    return max(0.0, 1 - hit / N)


def build(name, parts):
    bm = bmesh.new()
    col = bm.loops.layers.float_color.new("Color")
    uv = bm.loops.layers.uv.new("UVMap")
    ob_mats = []
    solid = []
    for k, part in enumerate(parts):
        b = part.bm
        b.normal_update()
        cols = lin(part.col)
        co = [v.co for v in b.verts]
        size = [max(c[i] for c in co) - min(c[i] for c in co) for i in range(3)]
        long = max(range(3), key=lambda i: size[i])
        if part.material not in ob_mats:
            ob_mats.append(part.material)
        mi = ob_mats.index(part.material)
        shade = 1 + rng.uniform(-0.05, 0.05)
        off = (rng.random() * 3, rng.random() * 3)
        table = {}
        for v in b.verts:
            table[v] = bm.verts.new(v.co)
        for f in b.faces:
            try:
                nf = bm.faces.new([table[v] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mi
            nf.smooth = True
            if not part.flat:
                solid.append(nf)
            n = f.normal
            axis = max(range(3), key=lambda i: abs(n[i]))
            ua, va = [(1, 2), (0, 2), (0, 1)][axis]
            if long == va:
                ua, va = va, ua
            for lp in nf.loops:
                c = lp.vert.co
                lp[uv].uv = (c[ua] + off[0], c[va] + off[1])
                g = 1 + 0.10 * noise.noise(Vector((c.x * 14 + k, c.y * 14, c.z * 14)))
                lp[col] = (*[min(1, x * shade * g) for x in cols], 1)
        for e in b.edges:
            if e.calc_face_angle(0) > math.radians(part.smooth):
                ne = bm.edges.get([table[v] for v in e.verts])
                if ne:
                    ne.smooth = False
        b.free()
    bm.normal_update()
    bm.verts.index_update()
    tree = BVHTree.FromPolygons([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in solid])
    zs = [v.co.z for v in bm.verts]
    xs = [v.co.x for v in bm.verts]
    reach = max(0.02, min(0.12, 0.35 * max(max(xs) - min(xs), max(zs) - min(zs))))
    bm.verts.index_update()
    look = [occlusion(tree, v.co, v.normal, reach) if v.link_faces else 1 for v in bm.verts]
    for f in bm.faces:
        for lp in f.loops:
            a = 0.30 + 0.70 * look[lp.vert.index] ** 1.15
            r, g, b_, _ = lp[col]
            lp[col] = (r * a, g * a ** 1.04, b_ * a ** 1.08, 1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in ob_mats:
        me.materials.append(mat(m))
    me.color_attributes.active_color = me.color_attributes["Color"]
    me.color_attributes.render_color_index = me.color_attributes.find("Color")
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return len(me.polygons)


total = 0
for name, fn in BARANG.items():
    if ONLY and name not in ONLY:
        continue
    for key, parts in fn().items():
        n = build(f"{name}_{key}" if key else name, parts)
        total += n
        print(f"{name + ('_' + key if key else ''):24s} {n:6d} muka", flush=True)
print("jumlah", total)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_materials="EXPORT", export_animations=False)
