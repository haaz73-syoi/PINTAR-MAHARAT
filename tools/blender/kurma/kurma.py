"""Pokok kurma RAWI "Variasi Rendah, Batang Sederhana", dibina dalam Blender (bpy) ikut lakaran pemilik.

Rujukan: docs/rujukan/kurma/kurma-variasi-rendah.webp
Keluar : public/models/alam/kurma-rendah.glb, dengan empat objek:
  batang   batang bersisik (bahan "batang": tools/tekstur/kurma_tekstur.py, kurma_batang_*)
  pelepah  46 pelepah melengkung + pangkal pelepah (bahan "pelepah": kurma_pelepah_diff, alfa)
  tandan   tangkai dan jurai tandan kurma (bahan "pelepah", bahagian pelepah kuning)
  buah     buah kurma (bahan "kurma")
three.js memasang bahan sebenar ikut nama (Buildings.tsx); pokok tanpa buah tidak melukis tandan dan buah.

Jalankan (Blender 5.3 sebagai modul Python, tanpa skrin):
  <python dengan bpy> tools/blender/kurma/kurma.py
Unit: meter, Z ke atas dalam Blender (glTF menukar ke Y ke atas).
"""
import math
import os
import random

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "models", "alam", "kurma-rendah.glb")
rnd = random.Random(26)

TRUNK_H = 2.6  # batang sederhana: kira-kira separuh tinggi pokok
ROW_H = 0.2  # tinggi satu baris sisik (tekstur: 4 baris = 0.8 m)
GOLDEN = math.radians(137.5)
# Dalam tekstur pelepah, pelepah kuning ada di tengah (v = 0.5) dari pangkal hingga hujung.
RACHIS_UV = (0.03, 0.5)


def new_object(name, verts, faces, uvs, mat_names, mat_index=None, smooth=True):
    """Mesh daripada senarai bucu, muka dan UV setiap sudut muka."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    uv = me.uv_layers.new(name="UVMap")
    li = 0
    for f, fuv in zip(me.polygons, uvs):
        for k in range(f.loop_total):
            uv.data[f.loop_start + k].uv = fuv[k]
            li += 1
    for m in mat_names:
        mat = bpy.data.materials.get(m) or bpy.data.materials.new(m)
        me.materials.append(mat)
    if mat_index:
        for f, i in zip(me.polygons, mat_index):
            f.material_index = i
    if smooth:
        me.shade_smooth()
    me.validate()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def tube(path, radii, sides, verts, faces, uvs, uv_fn, cap_end=True):
    """Tiub di sepanjang laluan (senarai Vector) dengan jejari setiap titik."""
    base = len(verts)
    n = len(path)
    for i, p in enumerate(path):
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        a = t.cross(Vector((0, 0, 1)))
        if a.length < 1e-4:
            a = Vector((1, 0, 0))
        a.normalize()
        b = t.cross(a).normalized()
        for k in range(sides):
            ang = 2 * math.pi * k / sides
            verts.append(tuple(p + (a * math.cos(ang) + b * math.sin(ang)) * radii[i]))
    for i in range(n - 1):
        for k in range(sides):
            k2 = (k + 1) % sides
            q = [base + i * sides + k, base + i * sides + k2, base + (i + 1) * sides + k2, base + (i + 1) * sides + k]
            faces.append(q)
            uvs.append([uv_fn(i, k), uv_fn(i, k2), uv_fn(i + 1, k2), uv_fn(i + 1, k)])
    if cap_end:
        last = base + (n - 1) * sides
        faces.append([last + k for k in range(sides)])
        uvs.append([uv_fn(n - 1, k) for k in range(sides)])


def build_trunk():
    """Batang bersisik: jejari bergerigi ikut baris sisik, kembang sedikit di pangkal."""
    verts, faces, uvs = [], [], []
    sides = 14
    rings = int(TRUNK_H / (ROW_H / 2)) + 1
    around = 2  # tekstur berulang 2 kali keliling (10 sisik)
    for j in range(rings + 1):
        z = min(TRUNK_H, j * ROW_H / 2)
        u = z / TRUNK_H
        r = 0.31 - 0.035 * u + 0.11 * math.exp(-z / 0.22)
        # Hujung bawah setiap baris sisik terjojol sedikit.
        phase = (z / ROW_H) % 1.0
        r += 0.018 * (1 - phase)
        for k in range(sides + 1):
            ang = 2 * math.pi * k / sides
            verts.append((r * math.cos(ang), r * math.sin(ang), z))
    for j in range(rings):
        for k in range(sides):
            a = j * (sides + 1) + k
            b = a + sides + 1
            faces.append([a, a + 1, b + 1, b])
            z0 = min(TRUNK_H, j * ROW_H / 2)
            z1 = min(TRUNK_H, (j + 1) * ROW_H / 2)
            uvs.append([(around * k / sides, z0 / 0.8), (around * (k + 1) / sides, z0 / 0.8),
                        (around * (k + 1) / sides, z1 / 0.8), (around * k / sides, z1 / 0.8)])
    return new_object("batang", verts, faces, uvs, ["batang"])


def frond_frame(t):
    side = t.cross(Vector((0, 0, 1)))
    if side.length < 1e-4:
        side = Vector((1, 0, 0))
    side.normalize()
    up = side.cross(t).normalized()
    if up.z < 0:
        up = -up
    return side, up


def build_crown():
    """46 pelepah dalam lingkaran sudut emas: muda condong ke atas, tua melengkung ke bawah,
    membentuk kubah lebat seperti lakaran. Normal anak daun dihalakan ke atas supaya kedua-dua
    muka pelepah terang di bawah matahari (tiada pelepah hitam bila dilihat dari bawah)."""
    verts, faces, uvs, norms = [], [], [], []
    count = 46
    top = TRUNK_H + 0.12
    for i in range(count):
        age = i / (count - 1)  # 0 = paling muda
        az = i * GOLDEN + rnd.uniform(-0.08, 0.08)
        # Hujung pelepah tua turun hingga separuh batang (lakaran), tidak sampai ke tanah.
        elev = math.radians(64 - 70 * age + rnd.uniform(-5, 5))
        length = 2.5 + 0.8 * math.sin(math.pi * min(1.0, 0.3 + age)) + rnd.uniform(-0.12, 0.12)
        droop = 0.7 + 0.5 * age + rnd.uniform(-0.1, 0.1)
        half = 0.62 + rnd.uniform(-0.04, 0.04)
        fold = math.radians(28 + rnd.uniform(-6, 6))
        segs = 10
        dir_h = Vector((math.cos(az), math.sin(az), 0))
        p = Vector((0, 0, top)) + dir_h * 0.16 + Vector((0, 0, -0.1 * age))
        path = [p.copy()]
        step = length / segs
        for s in range(1, segs + 1):
            u = s / segs
            pitch = elev - droop * u ** 1.5
            t = dir_h * math.cos(pitch) + Vector((0, 0, math.sin(pitch)))
            p = p + t * step
            path.append(p.copy())
        base = len(verts)
        for s, q in enumerate(path):
            t = (path[min(s + 1, segs)] - path[max(s - 1, 0)]).normalized()
            side, up = frond_frame(t)
            w = half * (0.15 if s == 0 else 1.0)
            left = q + (side * math.cos(fold) + up * math.sin(fold)) * w
            right = q + (-side * math.cos(fold) + up * math.sin(fold)) * w
            verts += [tuple(left), tuple(q), tuple(right)]
            n = (Vector((0, 0, 1)) * 0.85 + dir_h * 0.45).normalized()
            norms += [tuple(n)] * 3
        for s in range(segs):
            a = base + s * 3
            b = a + 3
            u0, u1 = s / segs, (s + 1) / segs
            faces.append([a, a + 1, b + 1, b])
            uvs.append([(u0, 1.0), (u0, 0.5), (u1, 0.5), (u1, 1.0)])
            faces.append([a + 1, a + 2, b + 2, b + 1])
            uvs.append([(u0, 0.5), (u0, 0.0), (u1, 0.0), (u1, 0.5)])
        # Pangkal pelepah: batang kecil kuning dari puncak batang ke pelepah.
        stub = [Vector((0, 0, top - 0.25 - 0.1 * age)), path[0], path[1]]
        before = len(verts)
        tube(stub, [0.07, 0.05, 0.035], 4, verts, faces, uvs, lambda i, k: RACHIS_UV, cap_end=False)
        norms += [None] * (len(verts) - before)
    # Mahkota: tutup puncak batang.
    cap = [Vector((0, 0, TRUNK_H - 0.15)), Vector((0, 0, top + 0.05))]
    before = len(verts)
    tube(cap, [0.3, 0.12], 10, verts, faces, uvs, lambda i, k: RACHIS_UV)
    norms += [None] * (len(verts) - before)
    ob = new_object("pelepah", verts, faces, uvs, ["pelepah"])
    me = ob.data
    # Normal sendiri untuk anak daun; pangkal dan mahkota kekal normal biasa.
    me.update()
    vn = [tuple(v.normal) for v in me.vertices]
    me.normals_split_custom_set_from_vertices([n if n is not None else vn[i] for i, n in enumerate(norms)])
    return ob


def build_bunches():
    """Empat tandan kurma tergantung dari bawah mahkota: tangkai kuning, jurai, buah bujur."""
    tv, tf, tu = [], [], []
    bv, bf, bu = [], [], []
    for n in range(4):
        az = n * (math.pi / 2) + 0.4 + rnd.uniform(-0.2, 0.2)
        d = Vector((math.cos(az), math.sin(az), 0))
        start = Vector((0, 0, TRUNK_H + 0.05)) + d * 0.2
        # Tangkai melengkung keluar dan ke bawah.
        path = []
        for s in range(8):
            u = s / 7
            path.append(start + d * (0.85 * math.sin(u * math.pi / 2)) + Vector((0, 0, 0.22 * math.sin(u * math.pi) - 0.5 * u * u)))
        tube(path, [0.045 - 0.025 * s / 7 for s in range(8)], 5, tv, tf, tu, lambda i, k: RACHIS_UV)
        end = path[-1]
        for j in range(9):
            a2 = 2 * math.pi * j / 9 + rnd.uniform(-0.2, 0.2)
            spread = Vector((math.cos(a2), math.sin(a2), 0)) * rnd.uniform(0.04, 0.09)
            ln = rnd.uniform(0.32, 0.46)
            strand = [end, end + spread * 0.5 + Vector((0, 0, -0.12)), end + spread + Vector((0, 0, -ln))]
            tube(strand, [0.012, 0.009, 0.006], 3, tv, tf, tu, lambda i, k: RACHIS_UV, cap_end=False)
            for q in range(5):
                u = 0.25 + 0.75 * q / 4
                c = strand[1].lerp(strand[2], u) if u > 0.5 else strand[0].lerp(strand[2], u)
                c += Vector((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), 0))
                add_date(bv, bf, bu, c + spread.normalized() * 0.035)
    tandan = new_object("tandan", tv, tf, tu, ["pelepah"])
    buah = new_object("buah", bv, bf, bu, ["kurma"])
    return tandan, buah


def add_date(verts, faces, uvs, c):
    """Satu buah kurma: bujur 3 x 5 cm, condong sedikit."""
    base = len(verts)
    rx, rz = 0.026, 0.042
    lon, lat = 6, 4
    tilt = Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 1)).normalized()
    a = tilt.cross(Vector((1, 0, 0))).normalized()
    b = tilt.cross(a).normalized()
    verts.append(tuple(c + tilt * rz))
    for i in range(1, lat):
        th = math.pi * i / lat
        for k in range(lon):
            ph = 2 * math.pi * k / lon
            v = c + tilt * (rz * math.cos(th)) + (a * math.cos(ph) + b * math.sin(ph)) * (rx * math.sin(th))
            verts.append(tuple(v))
    verts.append(tuple(c - tilt * rz))
    top, bot = base, base + 1 + (lat - 1) * lon
    for k in range(lon):
        k2 = (k + 1) % lon
        faces.append([top, base + 1 + k2, base + 1 + k])
        uvs.append([(0, 0)] * 3)
        for i in range(lat - 2):
            r0 = base + 1 + i * lon
            r1 = r0 + lon
            faces.append([r0 + k, r0 + k2, r1 + k2, r1 + k])
            uvs.append([(0, 0)] * 4)
        last = base + 1 + (lat - 2) * lon
        faces.append([last + k, last + k2, bot])
        uvs.append([(0, 0)] * 3)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_trunk()
    build_crown()
    build_bunches()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True,
                              export_texcoords=True, export_normals=True, export_materials="EXPORT")
    for ob in bpy.data.objects:
        print(ob.name, len(ob.data.polygons), "muka")
    print("siap", OUT)


main()
