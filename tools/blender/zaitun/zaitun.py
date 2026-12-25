"""Pokok zaitun RAWI: batang berpusar, dahan bercabang dan daun berkelompok, dibina dalam Blender (bpy).

Keluar:
  public/models/alam/zaitun.glb          empat objek: batang, daun (dekat); batang-jauh, daun-jauh
  public/textures/kota/zaitun_daun.webp  ranting berdaun (alfa), dilukis di sini
  public/textures/kota/zaitun_batang.webp kulit batang, dilukis di sini

Jalankan (Blender 5.3 sebagai modul Python, tanpa skrin; numpy, scipy dan PIL):
  <python dengan bpy> tools/blender/zaitun/zaitun.py
Unit: meter, Z ke atas dalam Blender. Tinggi pokok kira-kira 4.4 m, tajuk 4.4 m lebar.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "models", "alam", "zaitun.glb")
TEX = os.path.join(ROOT, "public", "textures", "kota")
rnd = random.Random(7)


# ---------- gambar ----------
def leaf_picture(size=512, over=3):
    n = size * over
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    tones = [(92, 108, 66), (104, 120, 76), (120, 134, 92), (80, 97, 58), (146, 156, 122)]

    def leaf(x, y, ang, long, wide):
        c = rnd.choice(tones)
        f = rnd.uniform(0.86, 1.14)
        c = tuple(int(min(255, v * f)) for v in c)
        pts = []
        for side in (1, -1):
            rng = range(0, 11) if side == 1 else range(10, -1, -1)
            for i in rng:
                t = i / 10
                w = wide * math.sin(math.pi * t ** 0.8) * 0.5
                px, py = t * long, side * w
                pts.append((x + px * math.cos(ang) - py * math.sin(ang), y + px * math.sin(ang) + py * math.cos(ang)))
        d.polygon(pts, fill=c + (255,))
        tip = (x + long * 0.94 * math.cos(ang), y + long * 0.94 * math.sin(ang))
        d.line([(x, y), tip], fill=tuple(int(v * 1.16) for v in c) + (255,), width=max(1, over))

    def twig(x, y, ang, long, depth):
        steps = int(long / (9 * over))
        for s in range(steps):
            t = s / steps
            ang += rnd.uniform(-0.05, 0.05) - 0.006 * math.sin(ang + math.pi / 2)
            nx, ny = x + math.cos(ang) * 9 * over, y + math.sin(ang) * 9 * over
            d.line([(x, y), (nx, ny)], fill=(104, 92, 72, 255), width=max(1, int((3.4 - 2.2 * t) * over * (0.7 if depth else 1))))
            x, y = nx, ny
            if s % 2 == 0 and s:
                for side in (1, -1):
                    a = ang + side * rnd.uniform(0.45, 0.95)
                    leaf(x, y, a, rnd.uniform(40, 62) * over * (1 - 0.3 * t), rnd.uniform(9, 13) * over)
            if depth == 0 and s in (6, 11, 17, 23, 29) :
                for side in (1, -1):
                    twig(x, y, ang + side * rnd.uniform(0.6, 0.95), long * rnd.uniform(0.3, 0.44), 1)
        leaf(x, y, ang, 50 * over, 11 * over)

    twig(n * 0.5, n * 0.995, -math.pi / 2, n * 0.86, 0)
    # Beberapa buah zaitun
    for _ in range(7):
        x, y = rnd.uniform(0.3, 0.7) * n, rnd.uniform(0.25, 0.8) * n
        if im.getpixel((int(x), int(y)))[3]:
            d.ellipse([x - 5 * over, y - 7 * over, x + 5 * over, y + 7 * over], fill=(74, 82, 40, 255))
    im = im.resize((size, size), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    # Warna meleber ke luar daun supaya tepi alfa tidak gelap.
    rgb, al = a[..., :3], a[..., 3:] / 255
    acc, wt = rgb * al, al.copy()
    for r in (2, 6, 18, 60):
        b, w = gaussian_filter(acc, (r, r, 0)), gaussian_filter(wt, (r, r, 0))
        fill = b / np.maximum(w, 1e-4)
        hole = wt < 0.02
        acc = np.where(hole, np.where(w > 1e-3, fill, acc), acc)
        wt = np.where(hole, np.where(w > 1e-3, 1.0, wt), wt)
    out = np.where(al > 0.02, rgb, acc / np.maximum(wt, 1e-4))
    out = np.concatenate([np.clip(out, 0, 255), al * 255], -1).astype(np.uint8)
    Image.fromarray(out).save(os.path.join(TEX, "zaitun_daun.webp"), quality=82, method=6, exact=True)


def bark_picture(w=256, h=512):
    """Alur memanjang yang berpusar, lekuk gelap dan bonjol kelabu pucat; berulang di semua tepi."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = x / w * 2 * math.pi, y / h * 2 * math.pi
    g = np.random.default_rng(3)
    f = np.zeros((h, w), np.float32)
    for _ in range(46):
        a, b = int(g.integers(3, 17)), int(g.integers(-2, 3))
        f += np.sin(a * u + b * v + g.uniform(0, 6.28) + 0.9 * np.sin(v * int(g.integers(1, 4)) + g.uniform(0, 6.28))) / (a ** 0.45)
    fine = np.zeros((h, w), np.float32)
    for _ in range(60):
        a, b = int(g.integers(14, 58)), int(g.integers(-24, 25))
        fine += np.sin(a * u + b * v + g.uniform(0, 6.28)) / 8
    f = (f - f.min()) / (f.max() - f.min())
    t = np.clip(0.5 + (f - 0.5) * 1.9 + fine * 0.11, 0, 1)[..., None]
    dark, mid, light = (np.array(c, np.float32) for c in ((58, 47, 37), (124, 108, 90), (172, 158, 138)))
    c = np.where(t < 0.5, dark + (mid - dark) * t * 2, mid + (light - mid) * (t * 2 - 1))
    Image.fromarray(c.astype(np.uint8)).save(os.path.join(TEX, "zaitun_batang.webp"), quality=78, method=6)


# ---------- bentuk ----------
class Mesh:
    def __init__(self):
        self.v, self.f, self.uv, self.n, self.c = [], [], [], [], []

    def out(self, name, custom):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        layer = me.uv_layers.new(name="UVMap")
        for poly, uv in zip(me.polygons, self.uv):
            for k in range(poly.loop_total):
                layer.data[poly.loop_start + k].uv = uv[k]
        col = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(self.c):
            col.data[i].color = (c, c, c, 1)
        me.color_attributes.active_color = col
        me.materials.append(bpy.data.materials.get(name) or bpy.data.materials.new(name))
        me.shade_smooth()
        me.update()
        if custom:
            me.normals_split_custom_set_from_vertices(self.n)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)


def limb(m, path, radii, sides, knots):
    """Tiub berombak: setiap gelang bengkak dan berpusar seperti batang zaitun tua."""
    base, n = len(m.v), len(path)
    a = Vector((1, 0, 0))
    run = 0.0
    for i, p in enumerate(path):
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        a = (a - t * a.dot(t)).normalized()
        b = t.cross(a)
        if i:
            run += (p - path[i - 1]).length
        for k in range(sides + 1):
            ang = 2 * math.pi * k / sides
            lump = 1 + knots * (0.6 * math.sin(3 * ang + run * 2.6) + 0.4 * math.sin(5 * ang - run * 3.4 + 1.3))
            m.v.append(tuple(p + (a * math.cos(ang) + b * math.sin(ang)) * radii[i] * lump))
            m.c.append(0.62 + 0.38 * min(1, p.z / 0.7) if p.z < 1.4 else max(0.55, 1 - (p.z - 1.4) * 0.28))
            m.n.append((0, 0, 1))
    reps = max(1, round(2 * math.pi * radii[0] / 0.7))
    run = 0.0
    for i in range(n - 1):
        nxt = run + (path[i + 1] - path[i]).length
        for k in range(sides):
            p = base + i * (sides + 1) + k
            m.f.append([p, p + 1, p + sides + 2, p + sides + 1])
            m.uv.append([(reps * k / sides, run / 1.3), (reps * (k + 1) / sides, run / 1.3), (reps * (k + 1) / sides, nxt / 1.3), (reps * k / sides, nxt / 1.3)])
        run = nxt


def bend(start, to, sag, steps):
    """Laluan melengkung dari `start` ke `to`, dengan bengkok kecil di tengah jalan."""
    out = []
    side = (to - start).cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
    w = rnd.uniform(-0.16, 0.16)
    for i in range(steps + 1):
        t = i / steps
        out.append(start.lerp(to, t) + Vector((0, 0, sag * math.sin(math.pi * t))) + side * w * math.sin(2 * math.pi * t))
    return out


CENTRE = Vector((0.05, -0.05, 3.0))
RADII = Vector((2.15, 2.05, 1.35))

near, far = Mesh(), Mesh()
wood_far = Mesh()
trunk = [Vector((0.0, 0.0, -0.12)), Vector((0.03, 0.02, 0.3)), Vector((-0.05, 0.06, 0.72)), Vector((0.02, 0.02, 1.12)), Vector((0.08, -0.03, 1.42))]
limb(near, trunk, [0.46, 0.33, 0.27, 0.27, 0.22], 14, 0.13)
limb(wood_far, [trunk[0], trunk[2], trunk[4]], [0.42, 0.27, 0.22], 6, 0.0)
tips = []
for i in range(5):
    az = i * 2 * math.pi / 5 + rnd.uniform(-0.3, 0.3)
    end = CENTRE + Vector((math.cos(az) * RADII.x * 0.56, math.sin(az) * RADII.y * 0.56, rnd.uniform(-0.35, 0.35)))
    path = bend(trunk[-1] - Vector((0, 0, 0.12 + 0.1 * (i % 2))), end, 0.12, 5)
    limb(near, path, [0.17 - 0.024 * s for s in range(6)], 8, 0.08)
    limb(wood_far, [path[0], path[-1]], [0.15, 0.06], 4, 0.0)
    for j in range(3):
        a2 = az + rnd.uniform(-0.9, 0.9)
        stop = end + Vector((math.cos(a2) * 0.75, math.sin(a2) * 0.75, rnd.uniform(-0.1, 0.8)))
        limb(near, bend(path[3 + j % 2], stop, 0.06, 3), [0.065, 0.05, 0.036, 0.02], 5, 0.0)
        tips.append(stop)


def spray(m, at, out, size, roll):
    """Sekeping ranting berdaun: dua segi empat berlipat sepanjang tulang tengah, melengkung ke bawah."""
    out = out.normalized()
    side = out.cross(Vector((0, 0, 1)))
    side = (side.normalized() if side.length > 1e-3 else Vector((1, 0, 0)))
    side = Matrix.Rotation(roll, 3, out) @ side
    up = side.cross(out)
    base = len(m.v)
    for r in range(3):
        t = r / 2
        mid = at + out * size * t - Vector((0, 0, 1)) * size * 0.17 * t * t
        for s in (-1, 0, 1):
            p = mid + side * s * size * 0.5 + up * abs(s) * size * 0.13
            m.v.append(tuple(p))
            q = p - CENTRE
            n = Vector((q.x / RADII.x, q.y / RADII.y, q.z / RADII.z))
            deep = min(1.0, n.length)
            m.n.append(tuple((n.normalized() * 0.8 + Vector((0, 0, 0.55))).normalized()))
            m.c.append((0.42 + 0.58 * deep ** 1.6) * (0.74 + 0.26 * min(1, max(0, 0.5 + n.z * 0.6))))
    for r in range(2):
        for s in range(2):
            a = base + r * 3 + s
            m.f.append([a, a + 1, a + 4, a + 3])
            m.uv.append([(s / 2, r / 2), ((s + 1) / 2, r / 2), ((s + 1) / 2, (r + 1) / 2), (s / 2, (r + 1) / 2)])


def crown(m, count, size):
    """Tajuk: ranting di seluruh kulit elipsoid yang berbonjol, sedikit di dalam."""
    for i in range(count):
        z = 1 - 2 * (i + 0.5) / count
        if z < -0.72:
            continue
        az = i * math.radians(137.508)
        r = math.sqrt(1 - z * z)
        d = Vector((math.cos(az) * r, math.sin(az) * r, z))
        lump = 0.8 + 0.2 * math.sin(3 * az + 2.1 * z) * math.cos(2.4 * z + az) + rnd.uniform(-0.08, 0.05)
        inner = 0.52 if i % 5 == 0 else 0.7
        p = CENTRE + Vector((d.x * RADII.x, d.y * RADII.y, d.z * RADII.z)) * lump * inner
        aim = d + Vector((rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), rnd.uniform(-0.25, 0.45)))
        spray(m, p, aim, size * rnd.uniform(0.85, 1.2), rnd.uniform(-1.2, 1.2))


leaves, leaves_far = Mesh(), Mesh()
crown(leaves, 250, 0.98)
for t in tips:
    spray(leaves, t - Vector((0, 0, 0.1)), t - CENTRE, 0.9, rnd.uniform(-0.6, 0.6))
crown(leaves_far, 112, 1.62)

bpy.ops.wm.read_factory_settings(use_empty=True)
os.makedirs(TEX, exist_ok=True)
leaf_picture()
bark_picture()
near.out("batang", False)
leaves.out("daun", True)
wood_far.out("batang-jauh", False)
leaves_far.out("daun-jauh", True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_normals=True, export_texcoords=True, export_vertex_color="ACTIVE", export_materials="EXPORT", export_animations=False)
for ob in bpy.context.scene.objects:
    print(ob.name, sum(len(p.vertices) - 2 for p in ob.data.polygons), "segi tiga")
print(OUT, os.path.getsize(OUT))
