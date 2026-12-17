"""Masjid Nabawi milik pemilik (RAWI-Masjid-Nabawi-90x78.blend) + gerbang Bab al-Salam (RAWI-Bab-Al-Salam.glb) -> game.

Guna:
  python -I masjid.py -- <masjid.blend> <gerbang.glb> <repo>

Hasil:
  public/models/masjid/masjid.glb        luar (sentiasa dilukis) + dalam (dilukis bila pemain dekat)
  public/models/masjid/gerbang.glb       satu gerbang lengkap (daun pintu berengsel), diulang di setiap pintu
  public/models/masjid/gerbang-jauh.glb  gerbang ringan untuk jarak jauh (tanpa daun pintu, candelier, kekisi)
  src/world/madinah/masjid-data.json     kotak perlanggaran, ketinggian lantai, kawasan berbumbung, pintu, lampu

Tiada bahagian reka bentuk dibuang: kamera, lampu studio dan lantai studio sahaja. Bab al-Salam yang
terbenam dalam fail masjid diganti dengan gerbang .glb terbaru (pemilik, 16 Dis 2026).
Koordinat Blender: x timur, y utara. Game: x timur, z selatan, pusat masjid di (0, -20).
"""
import json
import math
import os
import subprocess
import sys

import bpy
import bmesh  # noqa: E402  (bmesh hanya ada selepas bpy dimuat)
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, GATE_SRC, REPO = argv[0], argv[1], argv[2]
OUT = os.path.join(REPO, "public/models/masjid")
DATA = os.path.join(REPO, "src/world/madinah/masjid-data.json")
os.makedirs(OUT, exist_ok=True)
GAME_Z0 = -20.0  # pusat masjid dalam dunia game
HALF_X, HALF_Y = 44.3, 38.33  # muka luar dinding (diukur pada fail)
GATE_IN = 0.65  # asal gerbang 0.65 m ke dalam dari muka luar dinding (seperti Bab al-Salam asal)

# Pintu: id, sisi, kedudukan sepanjang dinding (m). Tiada pintu di selatan (dinding qiblat dan Hujrah).
GATES = [
    ("salam", "w", -23.0),
    ("rahmah", "w", 12.0),
    ("utara", "n", 0.0),
    ("utara_barat", "n", -16.75),
    ("utara_timur", "n", 16.75),
    ("nisa", "e", -12.0),  # sayap timur dewan, utara maqsurah (seperti Bab al-Nisa sebenar)
]
OUTWARD = {"w": (-1, 0), "e": (1, 0), "n": (0, 1), "s": (0, -1)}


def gate_matrix(side, at):
    nx, ny = OUTWARD[side]
    ang = math.atan2(ny, nx) + math.pi / 2  # gerbang .glb menghadap -y
    if side in "we":
        p = Vector((nx * (HALF_X - GATE_IN), at, 0.015))
    else:
        p = Vector((at, ny * (HALF_Y - GATE_IN), 0.015))
    return Matrix.Translation(p) @ Matrix.Rotation(ang, 4, "Z")


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def apply_all(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=m.name)
        except RuntimeError:
            o.modifiers.remove(m)


def area(o):
    return sum(p.area for p in o.data.polygons)


def lighten(o, collapse=None, tol=0.02):
    """Planar: buang bucu pada permukaan rata (tiada beza rupa). Collapse: hanya bentuk bulat yang padat.

    Jika luas permukaan berubah lebih daripada tol (bentuk rosak), mesh sebelumnya dikekalkan.
    """
    keep = o.data.copy()
    a0 = area(o)
    m = o.modifiers.new("rata", "DECIMATE")
    m.decimate_type = "DISSOLVE"
    m.angle_limit = math.radians(0.5)
    m.delimit = {"MATERIAL", "UV"}
    apply_all(o)
    planar = o.data.copy()
    if a0 and abs(area(o) - a0) / a0 > tol:
        print("RATA DIBATAL", o.name, round(a0), round(area(o)))
        o.data = keep
        planar = keep
    if collapse:
        m = o.modifiers.new("ringan", "DECIMATE")
        m.ratio = collapse
        m.use_collapse_triangulate = True
        apply_all(o)
        if a0 and abs(area(o) - a0) / a0 > tol:
            print("RINGAN DIBATAL", o.name, round(a0), round(area(o)))
            o.data = planar


# ------------------------------------------------------------------ masjid
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
sc.timeline_markers.clear()
LIGHTS = []
for o in list(sc.objects):
    if o.type == "LIGHT" and o.data.type == "AREA" and o.location.z < 12:
        LIGHTS.append([round(o.location.x, 2), round(o.location.z - 0.8, 2), round(GAME_Z0 - o.location.y, 2)])
gate_coll = bpy.data.collections["03 • Bab al-Salam"]
for o in list(gate_coll.all_objects):
    bpy.data.objects.remove(o)
for o in list(sc.objects):
    if o.type in ("CAMERA", "LIGHT", "EMPTY", "FONT") or (o.type == "MESH" and o.dimensions.x > 500):
        bpy.data.objects.remove(o)

INSIDE_COLLS = ("04 • Dewan", "05 • Maqsurah", "06 • Wuduk", "10 • Karpet")
meshes = [o for o in sc.objects if o.type == "MESH"]
for o in meshes:
    o.hide_set(False)
    o.hide_viewport = False
    o.hide_render = False
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    apply_all(o)
    o["dalam"] = any(c.name.startswith(INSIDE_COLLS) for c in o.users_collection)
    o["maqsurah"] = any(c.name.startswith("05 • Maqsurah") for c in o.users_collection)
    o["kanopi"] = any(c.name.startswith("08 • KANOPI") for c in o.users_collection)

# Kotak maqsurah: pagar menjadi sempadan, kawasan dalamnya tidak boleh dimasuki.
mq = [o for o in meshes if o.get("maqsurah") and "kekisi" in o.name.lower()]
lo = Vector((1e9,) * 3)
hi = Vector((-1e9,) * 3)
for o in mq:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        lo = Vector(map(min, lo, w))
        hi = Vector(map(max, hi, w))
# Pagar di depan; di belakangnya hingga dinding qiblat ialah kamar yang tidak dimasuki.
MAQSURAH = (lo.x, -HALF_Y + 1.5, hi.x, hi.y)
print("MAQSURAH", [round(v, 2) for v in MAQSURAH])

# Bukaan dinding untuk gerbang baharu: celah 9.9 m setinggi dinding, seperti bukaan Bab al-Salam asal.
for gid, side, at in GATES:
    if gid == "salam":
        continue
    nx, ny = OUTWARD[side]
    bpy.ops.mesh.primitive_cube_add(size=1)
    cut = bpy.context.active_object
    cut.name = f"potong_{gid}"
    depth = 1.6 + 1.0
    centre_in = (HALF_X if side in "we" else HALF_Y) - 1.6 / 2 + 0.5
    if side in "we":
        cut.location = (nx * centre_in, at, 6)
        cut.scale = (depth, 9.9, 14)
    else:
        cut.location = (at, ny * centre_in, 6)
        cut.scale = (9.9, depth, 14)
    bpy.context.view_layer.update()
    clo = Vector(map(min, *[cut.matrix_world @ Vector(c) for c in cut.bound_box]))
    chi = Vector(map(max, *[cut.matrix_world @ Vector(c) for c in cut.bound_box]))
    for o in meshes:
        if o.get("dalam") or o.get("kanopi"):
            continue
        olo = Vector(map(min, *[o.matrix_world @ Vector(c) for c in o.bound_box]))
        ohi = Vector(map(max, *[o.matrix_world @ Vector(c) for c in o.bound_box]))
        if any(olo[i] > chi[i] or ohi[i] < clo[i] for i in range(3)):
            continue
        # Belah mesh pada sempadan celah (tanpa boolean: dinding modular tidak tertutup), kemudian buang
        # muka di dalam celah. Sisi celah ditutup oleh tiang batu dan lorong gerbang.
        b = bmesh.new()
        b.from_mesh(o.data)
        b.transform(o.matrix_world)
        for axis in range(3):
            for v in (clo[axis], chi[axis]):
                no = Vector((0, 0, 0))
                no[axis] = 1
                co = Vector((0, 0, 0))
                co[axis] = v
                geom = b.verts[:] + b.edges[:] + b.faces[:]
                bmesh.ops.bisect_plane(b, geom=geom, plane_co=co, plane_no=no, dist=1e-4)
        dead = [f for f in b.faces if all(clo[i] - 1e-3 <= f.calc_center_median()[i] <= chi[i] + 1e-3 for i in range(3))]
        if dead:
            bmesh.ops.delete(b, geom=dead, context="FACES")
        b.transform(o.matrix_world.inverted())
        b.to_mesh(o.data)
        b.free()
        print("potong", gid, o.name, len(dead))
    bpy.data.objects.remove(cut)

before = sum(tris(o) for o in meshes)
for o in meshes:
    n = tris(o)
    # Lampu gantung, menara dan tiang bulat: padat dengan segi tiga kecil yang tidak kelihatan.
    heavy = any(k in o.name for k in ("lampu gantung", "Menara", "tiang, arked", "Serambi", "Mihrab", "Palma"))
    lighten(o, 0.5 if heavy and n > 20000 else None)
after = sum(tris(o) for o in meshes)
print(f"TRIS masjid {before} -> {after}")

# ------------------------------------------------------------------ gerbang (untuk dilukis dan untuk perlanggaran)
def load_gate():
    before_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=GATE_SRC)
    return [o for o in bpy.data.objects if o not in before_objs]


gate_objs = load_gate()


def plaque_without_number():
    """Papan asal pemilik tertulis "BAB AL-SALAM • 01". Pemilik (17 Dis 2026): buang "• 01", kekalkan
    reka bentuk. Baris Latin dipadam dengan warna latar dan "BAB AL-SALAM" diletak semula di tengah."""
    import numpy as np
    img = next(i for i in bpy.data.images if i.name.startswith("plaque"))
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1].copy()  # baris 0 = atas
    bg = px[270, 120].copy()
    block = px[260:292, 180:478].copy()  # "BAB AL-SALAM" sahaja (x 184..473)
    px[260:292, 175:600] = bg  # padam seluruh baris, termasuk "• 01" (x 506..583)
    px[260:292, 235:533] = block  # pusat papan x = 384
    img.pixels[:] = px[::-1].ravel()
    img.update()
    img.pack()


plaque_without_number()
gtris0 = sum(tris(o) for o in gate_objs if o.type == "MESH")
GATE_COLLAPSE = {"Lorong": 0.4, "Batu luar": 0.5, "Kekisi": 0.5, "Candelier": 0.4, "Gerbang luar": 0.6, "Bingkai": 0.6}
for o in gate_objs:
    if o.type == "MESH":
        lighten(o, next((r for k, r in GATE_COLLAPSE.items() if o.name.startswith(k)), None))
print(f"TRIS gerbang {gtris0} -> {sum(tris(o) for o in gate_objs if o.type == 'MESH')}")


def export(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True,
                              export_apply=True, export_animations=False, export_extras=False,
                              export_cameras=False, export_lights=False, export_image_format="AUTO")


export(gate_objs, os.path.join(OUT, "gerbang.glb"))

# Gerbang jauh: badan batu sahaja, lebih ringan.
far = [o for o in gate_objs if o.type == "MESH" and not any(k in o.name for k in ("Daun pintu", "Candelier", "Kekisi", "Papan", "Plat"))]
copies = []
for o in far:
    c = o.copy()
    c.data = o.data.copy()
    c.parent = None
    c.matrix_world = o.matrix_world
    sc.collection.objects.link(c)
    # Dilihat dari jauh sahaja: boleh lebih kasar.
    lighten(c, 0.25, tol=0.12)
    copies.append(c)
export(copies, os.path.join(OUT, "gerbang-jauh.glb"))
for c in copies:
    bpy.data.objects.remove(c)

# Salinan gerbang di setiap pintu, hanya untuk kiraan perlanggaran (daun pintu dikira berasingan oleh game).
ray_gates = []
src_meshes = [o for o in gate_objs if o.type == "MESH" and "Daun pintu" not in o.name]
for gid, side, at in GATES:
    M = gate_matrix(side, at)
    for o in src_meshes:
        c = o.copy()
        c.data = o.data
        c.parent = None
        c.matrix_world = M @ o.matrix_world
        sc.collection.objects.link(c)
        ray_gates.append(c)
for o in gate_objs:
    o.hide_set(True)

# ------------------------------------------------------------------ data perlanggaran (grid 0.25 m)
dg = bpy.context.evaluated_depsgraph_get()


def bvh_of(objs):
    verts, polys = [], []
    for o in objs:
        e = o.evaluated_get(dg)
        m = e.to_mesh()
        base = len(verts)
        mw = o.matrix_world
        verts += [mw @ v.co for v in m.vertices]
        polys += [[base + i for i in p.vertices] for p in m.polygons]
        e.to_mesh_clear()
    return BVHTree.FromPolygons(verts, polys)


solid_objs = [o for o in meshes if not o.get("kanopi")] + ray_gates
BVH = bvh_of(solid_objs)
CELL = 0.25
X0, Y0 = -46.0, -40.5
NX, NY = int(92 / CELL), int(81 / CELL)
floor = [0] * (NX * NY)
roof = [0] * (NX * NY)
block = [0] * (NX * NY)
top = [0.0] * (NX * NY)
DOWN = Vector((0, 0, -1))
UP = Vector((0, 0, 1))
for j in range(NY):
    y = Y0 + (j + 0.5) * CELL
    for i in range(NX):
        x = X0 + (i + 0.5) * CELL
        k = j * NX + i
        hit = BVH.ray_cast(Vector((x, y, 2.0)), DOWN, 3.0)
        fz = hit[0].z if hit[0] is not None else 0.0
        inside_mq = MAQSURAH[0] < x < MAQSURAH[2] and MAQSURAH[1] < y < MAQSURAH[3]
        b = fz > 0.62 or inside_mq
        if not b:
            for h in (0.45, 0.9, 1.5):
                near = BVH.find_nearest(Vector((x, y, fz + h)), 0.17)
                if near[0] is not None:
                    b = True
                    break
        if b:
            block[k] = 1
            t = BVH.ray_cast(Vector((x, y, 45.0)), DOWN, 46.0)
            top[k] = t[0].z if t[0] is not None else 3.0
        floor[k] = max(0, min(250, round(fz * 100)))
        r = BVH.ray_cast(Vector((x, y, fz + 2.3)), UP, 22.0)
        roof[k] = 1 if r[0] is not None else 0

# Kotak: gabung sel tersekat menjadi segi empat (baris dahulu, kemudian ke bawah).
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
        # Blender (x, y) -> game (x, z = Z0 - y)
        bx0, bx1 = X0 + i * CELL, X0 + (i1 + 1) * CELL
        by0, by1 = Y0 + j * CELL, Y0 + (j1 + 1) * CELL
        boxes.append([round(bx0, 2), round(GAME_Z0 - by1, 2), round(bx1, 2), round(GAME_Z0 - by0, 2), round(max(h, 1.0), 2)])
        i = i1 + 1


def rle(a):
    out = []
    for v in a:
        if out and out[-1][0] == v:
            out[-1][1] += 1
        else:
            out.append([v, 1])
    return [x for p in out for x in p]


# Grid dalam susunan game: baris z (utara ke selatan), lajur x.
def game_rows(a):
    return [a[j * NX + i] for j in range(NY - 1, -1, -1) for i in range(NX)]


gates_out = []
for gid, side, at in GATES:
    M = gate_matrix(side, at)
    p = M.translation
    rot = math.atan2(M[1][0], M[0][0])
    # Blender rotZ -> game rotY: sama nilai (y utara -> -z)
    gates_out.append({"id": gid, "x": round(p.x, 3), "z": round(GAME_Z0 - p.y, 3), "rotY": round(rot, 5)})
data = {
    "_nota": "Dijana oleh tools/blender/masjid/masjid.py. Jangan sunting dengan tangan.",
    "cell": CELL, "x0": X0, "z0": round(GAME_Z0 - (Y0 + NY * CELL), 3), "nx": NX, "nz": NY,
    "floor": rle(game_rows(floor)), "roof": rle(game_rows(roof)),
    "boxes": boxes, "gates": gates_out, "lights": LIGHTS,
    "maqsurah": [round(MAQSURAH[0], 2), round(GAME_Z0 - MAQSURAH[3], 2), round(MAQSURAH[2], 2), round(GAME_Z0 - MAQSURAH[1], 2)],
}
with open(DATA, "w") as f:
    json.dump(data, f, separators=(",", ":"))
print("DATA boxes", len(boxes), "bytes", os.path.getsize(DATA))
for o in ray_gates + gate_objs:
    try:
        bpy.data.objects.remove(o)
    except ReferenceError:
        pass

# ------------------------------------------------------------------ cantum ikut bahan, luar / dalam
def merge(group, prefix):
    by_mat = {}
    for o in group:
        mats = {s.material.name for s in o.material_slots if s.material}
        key = sorted(mats)[0] if len(mats) == 1 else None
        by_mat.setdefault(key, []).append(o)
    out = []
    for key, objs in by_mat.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        j = bpy.context.active_object
        j.name = f"{prefix}_{key or 'campur'}"
        out.append(j)
    return out


meshes = [o for o in sc.objects if o.type == "MESH"]
for o in meshes:
    o.parent = None
g_luar = [o for o in meshes if not o.get("dalam")]
g_dalam = [o for o in meshes if o.get("dalam")]
luar = merge(g_luar, "Luar")
dalam = merge(g_dalam, "Dalam")
bpy.ops.object.select_all(action="DESELECT")
for o in luar + dalam:
    o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print("OBJ luar", len(luar), "dalam", len(dalam), "tris", sum(tris(o) for o in luar), sum(tris(o) for o in dalam))
export(luar + dalam, os.path.join(OUT, "masjid.glb"))
# Mampatkan geometri (meshopt): three.js membacanya terus. Nod luar/dalam dan daun pintu kekal berasingan.
for f in ("masjid.glb", "gerbang.glb", "gerbang-jauh.glb"):
    path = os.path.join(OUT, f)
    subprocess.run(["npx", "--yes", "@gltf-transform/cli@4", "optimize", path, path, "--compress", "meshopt",
                    "--texture-compress", "false", "--simplify", "false", "--join", "false", "--flatten", "false",
                    "--instance", "false"], check=True)
    print("SIZE", f, os.path.getsize(path))
