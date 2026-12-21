"""Aset Madinah pemilik (RAWI-Aset-Madinah, 21 Dis 2026) -> game.

Guna (bpy 5.3 sebagai modul Python; fail GLB tanpa mampatan meshopt, lihat nyahmampat.mjs):
  python -I aset.py -- <folder glb> <repo>

Hasil:
  public/models/aset-madinah/<id>.glb       model dekat (skala dan putaran sudah dibakar)
  public/models/aset-madinah/<id>-jauh.glb  model ringan untuk jarak jauh
  public/models/aset-madinah/kaktus.glb     kaktus (game menaburnya di atas pasir)
  src/world/madinah/aset-data.json          kedudukan, lantai (grid 0.5 m) dan kotak perlanggaran

Susun atur (keputusan pemilik, 21 Dis 2026): arah setiap tempat dari Masjid Nabawi dikekalkan, jarak
dipendekkan supaya semuanya muat dalam satu peta 800 x 800 m; Uhud dan Jabal Sila menjadi latar jauh.
Semua bangunan diskala 0.6 supaya Masjid Nabawi kekal paling besar. Lampu.glb tidak dipakai (pemilik
mahu pelita dan obor zaman dahulu, dibina dalam three.js). Parit-Khandaq-ilustrasi tidak dipasang: ia
keratan pengajaran dengan tanahnya sendiri, bukan lokasi (panduan.txt pemilik).

Koordinat Blender: x timur, y utara, z atas. Game: x timur, z selatan, y atas (z = -y).
"""
import json
import math
import os
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, REPO = argv[0], argv[1]
OUT = os.path.join(REPO, "public/models/aset-madinah")
DATA = os.path.join(REPO, "src/world/madinah/aset-data.json")
os.makedirs(OUT, exist_ok=True)

S = 0.6  # skala bangunan
CELL = 0.5  # grid lantai/perlanggaran (m dunia)

# Asal kumpulan dalam dunia game (x, z). Nabawi di (0, -20).
FATH = (-242.0, -190.0)
SYUHADA = (85.0, -345.0)

# id, fail, asal (x, z), y, putaran (darjah, rotZ dalam lokasi.csv), skala, jenis
#   bangunan: lantai diukur dari paras badan (bumbung tidak boleh dipijak)
#   bukit:    lantai ialah permukaan teratas (boleh didaki jika tidak terlalu curam)
#   latar:    pemandangan jauh, tiada perlanggaran
ASSETS = [
    ("quba", "01-Quba", (60.0, 300.0), 0.0, -3.7, S, "bangunan"),
    ("qiblatain", "02-Qiblatain", (-330.0, -205.0), 0.0, 3.4, S, "bangunan"),
    ("ghamamah", "03-Al-Ghamamah", (-245.0, 110.0), 0.0, 7.0, S, "bangunan"),
    ("abubakar", "04-Abu-Bakar", (-306.0, 66.0), 0.0, 9.0, S, "bangunan"),
    ("ali", "05-Ali-bin-Abi-Talib", (-307.0, -26.0), 0.0, -2.0, S, "bangunan"),
    ("syuhada", "06-Sayyid-al-Syuhada", SYUHADA, 0.0, -1.0, S, "bangunan"),
    ("pemanah", "Bukit-Pemanah", SYUHADA, 0.0, 0.0, S, "bukit"),
    ("fath", "07-Al-Fath", FATH, 2.2, 0.0, S, "bukit"),
    ("khandaq", "Masjid-Khandaq-konteks", FATH, 0.0, 0.0, S, "bangunan"),
    ("salman", "Salman-al-Farisi-konteks", FATH, 0.0, 0.0, S, "bangunan"),
    ("birali", "08-Bir-Ali", (-305.0, 280.0), 0.0, -1.7, S, "bangunan"),
    # Latar: Uhud jauh di utara (pinggir selatannya ~650 m dari Nabawi), Sila di barat laut di belakang al-Fath.
    ("uhud", "Jabal-Uhud", (SYUHADA[0] - 250.0, -560.0), 0.0, 0.0, 0.3, "latar"),
    ("sila", "Jabal-Sila", (-790.0, -470.0), -2.0, 25.0, 0.4, "latar"),
]


def tris(objs):
    return sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)


def area(objs):
    return sum(p.area for o in objs for p in o.data.polygons)


def apply_mods(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def decimate(o, kind, value, tol):
    """Ringankan satu mesh; jika luas permukaan berubah lebih daripada tol, mesh asal dikekalkan."""
    keep = o.data.copy()
    a0 = area([o])
    m = o.modifiers.new("ringan", "DECIMATE")
    if kind == "rata":
        m.decimate_type = "DISSOLVE"
        m.angle_limit = math.radians(value)
        m.delimit = {"MATERIAL", "UV"}
    else:
        m.ratio = value
        m.use_collapse_triangulate = True
    apply_mods(o)
    if a0 and abs(area([o]) - a0) / a0 > tol:
        print("  DIBATAL", kind, o.name, round(a0), round(area([o])))
        o.data = keep


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name + ".glb"))
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    return objs


def place(objs, rot_deg, scale):
    """Bakar skala dan putaran (sekitar asal pin) ke dalam bucu."""
    M = Matrix.Rotation(math.radians(rot_deg), 4, "Z") @ Matrix.Scale(scale, 4)
    for o in objs:
        o.parent = None
        o.matrix_world = M @ o.matrix_world
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def export(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True,
                              export_apply=True, export_animations=False, export_extras=False,
                              export_cameras=False, export_lights=False, export_image_format="WEBP")
    subprocess.run(["npx", "--yes", "@gltf-transform/cli@4", "optimize", path, path, "--compress", "meshopt",
                    "--texture-compress", "false", "--simplify", "false", "--join", "false", "--flatten", "false",
                    "--instance", "false"], check=True, stdout=subprocess.DEVNULL)
    return os.path.getsize(path)


def bounds(objs):
    lo = Vector((1e9,) * 3)
    hi = Vector((-1e9,) * 3)
    for o in objs:
        for v in o.data.vertices:
            lo = Vector(map(min, lo, v.co))
            hi = Vector(map(max, hi, v.co))
    return lo, hi


def bvh_of(objs):
    verts, polys = [], []
    for o in objs:
        base = len(verts)
        verts += [v.co.copy() for v in o.data.vertices]
        polys += [[base + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(verts, polys)


def rle(a):
    out = []
    for v in a:
        if out and out[-1][0] == v:
            out[-1][1] += 1
        else:
            out.append([v, 1])
    return [x for p in out for x in p]


DOWN = Vector((0, 0, -1))
NONE = -1  # sel tanpa model: tanah biasa


def measure(objs, kind, y0, gx, gz):
    """Grid lantai + kotak perlanggaran, dalam koordinat dunia game (asal model di (gx, y0, gz))."""
    bvh = bvh_of(objs)
    lo, hi = bounds(objs)
    X0 = math.floor(lo.x / CELL) * CELL
    Y0 = math.floor(lo.y / CELL) * CELL
    NX = int(math.ceil((hi.x - X0) / CELL))
    NY = int(math.ceil((hi.y - Y0) / CELL))
    floor = [NONE] * (NX * NY)
    block = [0] * (NX * NY)
    top = [0.0] * (NX * NY)
    start = 2.2 if kind == "bangunan" else hi.z + 5
    for j in range(NY):
        y = Y0 + (j + 0.5) * CELL
        for i in range(NX):
            x = X0 + (i + 0.5) * CELL
            k = j * NX + i
            hit = bvh.ray_cast(Vector((x, y, start)), DOWN, start - lo.z + 1)
            if hit[0] is None:
                continue
            fz = max(hit[0].z, 0.0 if kind == "bangunan" else hit[0].z)
            floor[k] = round(max(fz + y0, 0.0) * 100)  # bahagian yang terbenam: tanah biasa
            b = kind == "bangunan" and hit[0].z > 1.6
            if not b:
                # Di bukit, paras bawah dilangkau supaya anak tangga dan cerun landai boleh didaki.
                for h in ((0.45, 0.95, 1.6) if kind == "bangunan" else (1.0, 1.6)):
                    near = bvh.find_nearest(Vector((x, y, fz + h)), 0.2)
                    if near[0] is not None:
                        b = True
                        break
            if b:
                block[k] = 1
                t = bvh.ray_cast(Vector((x, y, hi.z + 2)), DOWN, hi.z - lo.z + 4)
                top[k] = (t[0].z if t[0] is not None else fz + 2) + y0
    # Terlalu curam untuk dipijak: beza lantai dengan jiran > 0.55 m (bukit dan pelantar batu).
    for j in range(NY):
        for i in range(NX):
            k = j * NX + i
            if floor[k] == NONE or block[k]:
                continue
            for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ii, jj = i + di, j + dj
                n = floor[jj * NX + ii] if 0 <= ii < NX and 0 <= jj < NY else NONE
                nf = 0 if n == NONE else n  # tiada model: tanah biasa (paras 0)
                if abs(nf - floor[k]) > 55:
                    block[k] = 1
                    top[k] = max(floor[k], nf) / 100 + 0.2
                    break
    # Kotak: sel tersekat digabung menjadi segi empat (baris dahulu, kemudian ke bawah).
    boxes = []
    used = [0] * (NX * NY)
    for j in range(NY):
        i = 0
        while i < NX:
            k = j * NX + i
            if not block[k] or used[k]:
                i += 1
                continue
            i1 = i
            while i1 + 1 < NX and block[j * NX + i1 + 1] and not used[j * NX + i1 + 1]:
                i1 += 1
            j1 = j
            while j1 + 1 < NY and all(block[(j1 + 1) * NX + q] and not used[(j1 + 1) * NX + q] for q in range(i, i1 + 1)):
                j1 += 1
            h = 0.0
            for jj in range(j, j1 + 1):
                for q in range(i, i1 + 1):
                    used[jj * NX + q] = 1
                    h = max(h, top[jj * NX + q])
            bx0, bx1 = X0 + i * CELL, X0 + (i1 + 1) * CELL
            by0, by1 = Y0 + j * CELL, Y0 + (j1 + 1) * CELL
            boxes.append([round(gx + bx0, 2), round(gz - by1, 2), round(gx + bx1, 2), round(gz - by0, 2), round(max(h, 1.0), 2)])
            i = i1 + 1
    # Grid dalam susunan game: baris z (utara ke selatan), lajur x.
    rows = [floor[j * NX + i] for j in range(NY - 1, -1, -1) for i in range(NX)]
    grid = {"x0": round(gx + X0, 3), "z0": round(gz - (Y0 + NY * CELL), 3), "nx": NX, "nz": NY, "floor": rle(rows)}
    return grid, boxes, sum(block)


out = {"_nota": "Dijana oleh tools/blender/aset-madinah/aset.py. Jangan sunting dengan tangan.", "cell": CELL, "items": []}
for aid, name, (gx, gz), y0, rot, scale, kind in ASSETS:
    print("==", aid, name)
    objs = load(name)
    place(objs, rot, scale)
    for o in objs:
        apply_mods(o)
    t0 = tris(objs)
    lo, hi = bounds(objs)
    item = {"id": aid, "kind": kind, "pos": [gx, y0, gz],
            "box": [round(gx + lo.x, 2), round(gz - hi.y, 2), round(gx + hi.x, 2), round(gz - lo.y, 2), round(y0 + hi.z, 2)]}
    if kind != "latar":
        grid, boxes, nblock = measure(objs, kind, y0, gx, gz)
        item["grid"] = grid
        item["boxes"] = boxes
        print("  grid", grid["nx"], "x", grid["nz"], "tersekat", nblock, "kotak", len(boxes))
    # Dekat: buang bucu pada permukaan rata, kemudian ringankan sedikit bentuk bulat (kubah, pokok)
    # hanya jika luas permukaannya hampir tidak berubah.
    for o in objs:
        decimate(o, "rata", 0.5, 0.01)
        if kind == "bangunan":
            decimate(o, "collapse", 0.45, 0.03)
    t1 = tris(objs)
    if kind == "latar":
        # Latar: tidak diringankan lagi. Setiap segi tiga gunung berwarna sendiri (tidak bersambung),
        # jadi "collapse" melubangkannya.
        size = export(objs, os.path.join(OUT, aid + ".glb"))
        print("  tris", t0, "->", tris(objs), "bytes", size)
    elif kind == "bukit":
        size = export(objs, os.path.join(OUT, aid + ".glb"))
        print("  tris", t0, "->", t1, "bytes", size)
    else:
        size = export(objs, os.path.join(OUT, aid + ".glb"))
        # Jauh: jauh lebih kasar (dilihat dari jauh sahaja).
        for o in objs:
            decimate(o, "collapse", 0.12, 0.2)
        size_far = export(objs, os.path.join(OUT, aid + "-jauh.glb"))
        item["far"] = True
        print("  tris", t0, "->", t1, "jauh", tris(objs), "bytes", size, size_far)
    out["items"].append(item)

# Kaktus: satu model kecil, ditabur oleh game.
objs = load("Kaktus")
place(objs, 0.0, 1.0)
for o in objs:
    apply_mods(o)
    decimate(o, "collapse", 0.35, 0.1)
print("== kaktus tris", tris(objs), "bytes", export(objs, os.path.join(OUT, "kaktus.glb")))
lo, hi = bounds(objs)
out["kaktus"] = {"r": round(max(hi.x - lo.x, hi.y - lo.y) / 2, 2), "h": round(hi.z, 2)}

with open(DATA, "w") as f:
    json.dump(out, f, separators=(",", ":"))
print("DATA bytes", os.path.getsize(DATA))
