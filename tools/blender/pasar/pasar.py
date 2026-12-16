"""Lorong pasar milik pemilik (RAWI-Pasar-Madinah-V2.blend) -> game.

Guna:
  python -I pasar.py -- <pasar.blend> <repo>

Hasil:
  public/models/pasar/pasar.glb        lorong lengkap: tujuh kedai, kanopi, teduhan lorong, tempayan, pokok kurma
  src/world/madinah/pasar-data.json    lantai dan bahagian pejal (grid 25 cm), papan nama kedai

Dibuang: kamera, lampu studio dan tulisan papan nama (game menulisnya ikut bahasa pemain).
Koordinat yang disimpan ialah koordinat three.js setempat (x = x Blender, z = -y Blender);
game meletakkan lorong di zon pasar dan memusingkannya (src/world/madinah/pasar.ts).
"""
import json
import math
import os
import subprocess
import sys

import bpy
import bmesh  # noqa: F401  (bmesh hanya ada selepas bpy dimuat)
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, REPO = argv[0], argv[1]
OUT = os.path.join(REPO, "public/models/pasar")
DATA = os.path.join(REPO, "src/world/madinah/pasar-data.json")
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
sc.timeline_markers.clear()


def apply_all(o, dg):
    """Bekukan pengubah suai (tanpa operator: fail ini ada beribu objek)."""
    if not o.modifiers:
        return
    o.data = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()


def bbox(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return Vector(map(min, *pts)), Vector(map(max, *pts))


# Papan nama: kedudukan muka hadapan setiap papan (tulisan dilukis oleh game).
SHOPS = {
    "Kurma & Buah": "kurma",
    "Minyak Wangi": "minyak",
    "Kain & Sulaman": "kain",
    "Manuskrip": "manuskrip",
    "Daging": "daging",
    "Sayur & Herba": "sayur",
    "Tembikar": "tembikar",
}
signs = []
for name, sid in SHOPS.items():
    board = bpy.data.objects[f"Papan nama • {name}"]
    lo, hi = bbox(board)
    north = (lo.y + hi.y) / 2 > 0  # deret utara menghadap -y (ke lorong)
    face_y = lo.y - 0.006 if north else hi.y + 0.006
    signs.append({
        "id": sid,
        "x": round((lo.x + hi.x) / 2, 3),
        "y": round((lo.z + hi.z) / 2, 3),
        "z": round(-face_y, 3),
        "rotY": 0 if north else round(math.pi, 5),
        "w": round(hi.x - lo.x, 3),
        "h": round(hi.z - lo.z, 3),
    })

# Setiap kedai ialah anak kepada EMPTY "Modul • <kedai>" yang meletakkannya di lorong.
# Simpan kedudukan dunia dahulu, kemudian lepaskan induk, baru buang EMPTY;
# jika tidak, semua kedai jatuh bertindih di titik asal.
world = {o.name: o.matrix_world.copy() for o in sc.objects}
for o in sc.objects:
    if o.type == "MESH":
        o.parent = None
        o.matrix_world = world[o.name]
for o in list(sc.objects):
    if o.type in ("CAMERA", "LIGHT", "EMPTY", "FONT"):
        bpy.data.objects.remove(o)

meshes = [o for o in sc.objects if o.type == "MESH"]
dg0 = bpy.context.evaluated_depsgraph_get()
for o in meshes:
    o.hide_set(False)
    o.hide_viewport = False
    o.hide_render = False
    apply_all(o, dg0)
    names = [c.name for c in o.users_collection]
    o["atas"] = any(n.startswith(("Kanopi", "02 · Teduhan")) for n in names)

# ------------------------------------------------------------------ data perlanggaran (grid 0.25 m)
dg = bpy.context.evaluated_depsgraph_get()


def bvh(objs):
    verts, polys = [], []
    for o in objs:
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        base = len(verts)
        verts += [o.matrix_world @ v.co for v in m.vertices]
        polys += [[base + i for i in p.vertices] for p in m.polygons]
        e.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys)


# Lantai: kain kanopi dan teduhan di atas kepala bukan lantai. Halangan: semua, supaya
# tiang kanopi menghalang; kainnya terlalu tinggi untuk disentuh oleh kuar 0.45-1.5 m.
FLOOR_BVH = bvh([o for o in meshes if not o.get("atas")])
BVH = bvh(meshes)

CELL = 0.25
X0, Y0 = -14.0, -9.25
NX, NY = int(28 / CELL), int(18.5 / CELL)
floor = [0] * (NX * NY)
block = [0] * (NX * NY)
top = [0.0] * (NX * NY)
DOWN = Vector((0, 0, -1))
for j in range(NY):
    y = Y0 + (j + 0.5) * CELL
    for i in range(NX):
        x = X0 + (i + 0.5) * CELL
        k = j * NX + i
        hit = FLOOR_BVH.ray_cast(Vector((x, y, 2.0)), DOWN, 4.0)
        fz = hit[0].z if hit[0] is not None else 0.0
        b = fz > 0.62
        if not b:
            for h in (0.45, 0.9, 1.5):
                if BVH.find_nearest(Vector((x, y, max(fz, 0) + h)), 0.17)[0] is not None:
                    b = True
                    break
        if b:
            block[k] = 1
            t = FLOOR_BVH.ray_cast(Vector((x, y, 20.0)), DOWN, 21.0)
            top[k] = t[0].z if t[0] is not None else 2.0
        floor[k] = max(0, min(250, round(fz * 100)))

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
        # Blender (x, y) -> three setempat (x, z = -y)
        boxes.append([round(bx0, 2), round(-by1, 2), round(bx1, 2), round(-by0, 2), round(max(h, 1.0), 2)])
        i = i1 + 1


def rle(a):
    out = []
    for v in a:
        if out and out[-1][0] == v:
            out[-1][1] += 1
        else:
            out.append([v, 1])
    return [x for p in out for x in p]


rows = [floor[j * NX + i] for j in range(NY - 1, -1, -1) for i in range(NX)]  # baris z setempat, -z dahulu
data = {
    "_nota": "Dijana oleh tools/blender/pasar/pasar.py. Jangan sunting dengan tangan. Koordinat three.js setempat.",
    "cell": CELL, "x0": X0, "z0": round(-(Y0 + NY * CELL), 3), "nx": NX, "nz": NY,
    "floor": rle(rows), "boxes": boxes, "signs": signs,
}
with open(DATA, "w") as f:
    json.dump(data, f, separators=(",", ":"))
print("DATA boxes", len(boxes), "bytes", os.path.getsize(DATA))

# ------------------------------------------------------------------ cantum ikut bahan dan eksport
for o in meshes:
    o.parent = None
by_mat = {}
for o in meshes:
    mats = {s.material.name for s in o.material_slots if s.material}
    by_mat.setdefault(sorted(mats)[0] if len(mats) == 1 else None, []).append(o)
merged = []
for key, objs in by_mat.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    j = bpy.context.active_object
    j.name = f"Pasar_{key or 'campur'}"
    merged.append(j)
bpy.ops.object.select_all(action="DESELECT")
for o in merged:
    o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print("OBJ", len(merged), "tris", sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in merged))
path = os.path.join(OUT, "pasar.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True,
                          export_apply=True, export_animations=False, export_extras=False,
                          export_cameras=False, export_lights=False, export_image_format="AUTO")
# Bahan rata digabung menjadi palet, mesh dicantum, geometri dimampatkan (meshopt).
subprocess.run(["npx", "--yes", "@gltf-transform/cli@4", "optimize", path, path, "--compress", "meshopt",
                "--texture-compress", "false", "--simplify", "false", "--flatten", "false", "--instance", "false"], check=True)
print("SIZE pasar.glb", os.path.getsize(path))
