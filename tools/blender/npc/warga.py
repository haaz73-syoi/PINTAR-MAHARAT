"""RAWI: warga Madinah (Imran, Maryam, Nabil, Sulaiman) daripada fail Blender pemilik -> NPC permainan.

Fail pemilik ialah patung studio: 0.8-1.2 juta segi tiga setiap watak, bahan prosedural, tiada rangka.
Skrip ini mengekalkan rupanya dan menjadikannya boleh berjalan:
  1. bentuk ringan dibuat daripada bahagian asal (janggut dan kening kekal helaian, bukan cat);
  2. warna, sulaman, jahitan, lipatan dan tenunan asal dibakar ke tekstur (warna, normal, logam/kasar);
  3. rangka 19 tulang yang sama dengan Hamzah + 10 tulang jubah, supaya kain memberi laluan kepada kaki.
Gerak (jalan, berdiri, berbual, kerja kebun) dibuat selepas ini oleh warga_gerak.py.

Guna: python -I warga.py Imran.blend keluar/ [saiz tekstur, lalai 2048]
Output: keluar/<nama>-rangka.glb (L0, L1, L2 + rangka, 2 unit tinggi seperti Hamzah), <nama>-topeng.png
"""
import heapq
import importlib.util
import json
import math
import os
import re
import sys
import time

import bpy
import bmesh  # selepas bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

SRC, OUT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
NAME = sys.argv[4] if len(sys.argv) > 4 else os.path.basename(SRC).split(".")[0].split("-")[-1].lower()
TIGA = NAME in ("hitam", "purdah", "gading")  # tiga wanita ikut rujukan pemilik, dibina di atas badan Maryam (gaya.py)
WANITA = TIGA or NAME == "maryam"
os.makedirs(OUT, exist_ok=True)
T0 = time.time()


def say(*a):
    print(f"[{NAME} {time.time() - T0:5.0f}s]", *a, flush=True)


bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)
scene = bpy.context.scene
base = lambda n: re.sub(r"\.\d{3}$", "", n)  # noqa: E731

# ---------------------------------------------------------------- bahagian
# corak nama -> (kumpulan bakar, segi tiga setiap satu; 0 = hanya dibakar ke tekstur, -1 = dibuang)
PARTS = [
    (r"Wajah dan leher", "kepala", 5200), (r"Mata • iris", "mata", 420), (r"Kening, misai", "rambut", 0),
    (r"Kopiah", "serban", 520), (r"Lilitan \d+", "serban", 640), (r"Ekor serban", "serban", 640),
    (r"Tudung", "serban", 9800), (r"Kelim tudung muka", "serban", 720), (r"Kelim tudung", "serban", -1),
    (r"Anak tudung", "anak", 1000), (r"Kelim anak", "anak", 280), (r"Purdah", "purdah", 1500),
    (r"Kaftan", "luar", 5200), (r"Sayap", "sayap", 1700),
    (r"Khimar", "serban", 2600), (r"Selubung", "serban", 3200), (r"Jumbai", "serban", 14),
    (r"Tepi serban|Sulam hujung|Sulam kopiah|Tenunan tepi", "serban", 0),
    (r"Jubah •", "jubah", 6000), (r"Kolar", "jubah", 320), (r"Lapik dalam", "", -1),
    (r"Kelim • bawah", "jubah", 220), (r"Butang", "jubah", 36),
    (r"Belah baju|Pita kolar|Sulaman tegak", "jubah", 0),
    (r"(Abaya|Bisht)\.00[12]", "luar", 520), (r"Abaya|Bisht", "luar", 5600),
    (r"Kelim luar", "luar", 260), (r"Sulaman bisht|Jalinan benang", "luar", 0),
    (r"Lengan", "lengan", 1500), (r"Manset", "lengan", 240), (r"Sulam lengan|Pucuk rebung", "lengan", 0),
    (r"Selendang", "selendang", 3000), (r"Draperi", "selendang", 900), (r"Kelim lilit|Tenun bawah", "selendang", 280),
    (r"Bengkung", "pinggang", 900), (r"Tali pinggang", "pinggang", 320),
    (r"Tenunan|Jahitan tali|Kepala tali|Pengancing|Paku keling", "pinggang", 0),
    (r"Tangan", "tangan", 1500), (r"Kasut kulit", "kaki", 620), (r"Tapak •", "kaki", 90), (r"Seluar", "kaki", 200),
    (r"Tali kasut|Jahit tapak", "kaki", 0), (r"Jahitan tapak", "", -1),
    # barang: beg, botol, kitab, gulungan, kerongsang
    (r"Kerongsang", "barang", 130), (r"Permata", "barang", 70), (r"Butir", "barang", 10), (r"Manik", "barang", 24),
    (r"Minyak wangi", "barang", 170), (r"Leher botol", "barang", 24), (r"Penyumbat", "barang", 60),
    (r"Tali kulit", "barang", 240), (r"Rambu|Rantai|Gantung botol", "barang", 14),
    (r"Beg • tali|Beg • |Kitab • |Pengikat|Bekas pena|Gelang|Cincin|Qalam|Mata qalam|Teras|Gulungan", "barang", 60),
    (r"Bingkai|Kerawang|Gancu|Piping|Paku|Jahitan|Lapis kertas|Penyelaras|Lingkaran loyang|Sulam kitab|Jidar", "barang", 0),
]


def part_of(o):
    if o.name.startswith("Bingkai") and NAME == "maryam" and max((o.matrix_world @ Vector(c)).z for c in o.bound_box) > 1.5:
        return "serban", 0  # jalur di tepi khimar
    for pat, g, n in PARTS:
        if re.match(pat, o.name):
            return g, n
    say("TIDAK DIKENALI", o.name)
    return "", -1


for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT") or "studio" in o.name:
        bpy.data.objects.remove(o, do_unlink=True)
if NAME == "maryam":  # bahu lebih kecil dan tudung labuh (permintaan pemilik)
    spec = importlib.util.spec_from_file_location("tudung", os.path.join(os.path.dirname(os.path.abspath(__file__)), "tudung.py"))
    tudung = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(tudung)
    tudung.bentuk(say)
if TIGA:
    spec = importlib.util.spec_from_file_location("gaya", os.path.join(os.path.dirname(os.path.abspath(__file__)), "gaya.py"))
    gaya = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(gaya)
    gaya.bentuk(NAME, say)
KAIN = re.compile("Tudung|Purdah|Kaftan|Sayap|Jubah • jahit" if TIGA else "Tudung")  # UV kain sendiri: satu kepingan, benang lurus
high = []
for o in list(bpy.data.objects):
    if o.type not in ("MESH", "CURVE"):
        continue
    g, n = part_of(o)
    if n < 0:
        bpy.data.objects.remove(o, do_unlink=True)
        continue
    o["g"], o["n"] = g, n
    high.append(o)
# Kasut asal berdiri selangkah (sebelah ke depan): disamakan supaya langkah kiri dan kanan sama.
mid_y = {}
for side in (-1, 1):
    f = [o for o in high if o["g"] == "kaki" and not o.name.startswith("Seluar")]
    f = [o for o in f if side * sum((o.matrix_world @ Vector(c)).x for c in o.bound_box) > 0]
    shoe = next(o for o in f if o.name.startswith("Kasut"))
    mid_y[side] = (f, sum((shoe.matrix_world @ Vector(c)).y for c in shoe.bound_box) / 8)
goal = (mid_y[-1][1] + mid_y[1][1]) / 2
for f, y in mid_y.values():
    for o in f:
        o.matrix_world = Matrix.Translation((0, goal - y, 0)) @ o.matrix_world
bpy.context.view_layer.update()

# ---------------------------------------------------------------- bentuk ringan
dg = bpy.context.evaluated_depsgraph_get()
tris = lambda me: sum(len(p.vertices) - 2 for p in me.polygons)  # noqa: E731


def only(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def new_obj(name, me):
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def light_copy(o, n):
    """Salinan tanpa solidify (kain satu lapis) dan tanpa subsurf berat, diringankan ke n segi tiga."""
    saved = [(m, m.show_viewport) for m in o.modifiers]
    for m in o.modifiers:
        if m.type == "SOLIDIFY" and not o.name.startswith(("Beg", "Kitab")):
            m.show_viewport = False
        if m.type == "SUBSURF":
            m.show_viewport = False
    old = None
    if o.type == "CURVE":
        old = (o.data.resolution_u, o.data.bevel_resolution)
        o.data.resolution_u, o.data.bevel_resolution = 2, 0
    d = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d)
    me.transform(o.matrix_world)
    for m, v in saved:
        m.show_viewport = v
    if old:
        o.data.resolution_u, o.data.bevel_resolution = old
    c = new_obj("R " + o.name, me)
    t = tris(me)
    if t > n:
        only(c)
        md = c.modifiers.new("d", "DECIMATE")
        md.ratio = n / t
        bpy.ops.object.modifier_apply(modifier="d")
    c["g"], c["src"] = o["g"], o.name
    if KAIN.match(o.name):
        for uv in [u.name for u in c.data.uv_layers if u.name != "UV"]:
            c.data.uv_layers.remove(c.data.uv_layers[uv])
    else:
        for uv in list(c.data.uv_layers):
            c.data.uv_layers.remove(uv)
        c.data.uv_layers.new(name="UV")
    c.data.polygons.foreach_set("use_smooth", [True] * len(c.data.polygons))
    return c


low = [light_copy(o, o["n"]) for o in high if o["n"] > 0]
say("bentuk ringan", len(low), "bahagian,", sum(tris(o.data) for o in low), "segi tiga")

# ---- janggut, misai, kening: helaian asal dijadikan reben nipis, di atas isi janggut
hair = next(o for o in high if o["g"] == "rambut")
V = np.array([hair.matrix_world @ v.co for v in hair.data.vertices]).reshape(-1, 5, 3, 3)
ca = hair.data.color_attributes["Warna"]
col = np.empty(len(ca.data) * 4)
ca.data.foreach_get("color", col)
col = col.reshape(-1, 4)[:, :3]
if ca.domain == "CORNER":
    li = np.empty(len(hair.data.loops), int)
    hair.data.loops.foreach_get("vertex_index", li)
    vc = np.zeros((len(hair.data.vertices), 3))
    vc[li] = col
    col = vc
col = col.reshape(-1, 15, 3).mean(1)
ring = V.mean(2)  # helai, 5 titik, xyz
rad = np.linalg.norm(V - ring[:, :, None], axis=3).mean(2)
face = next(o for o in high if o["g"] == "kepala")
fz = [(face.matrix_world @ v.co) for v in face.data.vertices]
eyes = [o for o in high if o["g"] == "mata"]
eye_z = sum((o.matrix_world @ Vector(c)).z for o in eyes for c in o.bound_box) / 8 / len(eyes)
eye_y = sum((o.matrix_world @ Vector(c)).y for o in eyes for c in o.bound_box) / 8 / len(eyes)
brow = ring[:, 0, 2] > eye_z - 0.005
centre = np.array([0, eye_y + 0.09, eye_z - 0.04])
order = np.arange(len(ring))
keep = np.where(brow, order % 2 == 0, order % 4 == 0) if not WANITA else (order % 2 == 0) & (abs(ring[..., 0]).max(1) < 0.0500)  # hujung kening tidak melepasi anak tudung
wide = np.where(brow, 1.6, 2.5)
K = np.nonzero(keep)[0]
pick = [0, 2, 4]
P = ring[K][:, pick]
along = np.gradient(P, axis=1)
along /= np.linalg.norm(along, axis=2, keepdims=True) + 1e-9
outw = P - centre
outw[:, :, 2] *= 0.5
outw /= np.linalg.norm(outw, axis=2, keepdims=True)
sidew = np.cross(along, outw)
sidew /= np.linalg.norm(sidew, axis=2, keepdims=True) + 1e-9
w = np.maximum(rad[K][:, pick] * wide[K, None], 0.00018)
w[:, 2] *= 0.45
hv = np.stack([P - sidew * w[..., None], P + sidew * w[..., None]], 2).reshape(-1, 3)  # helai*3*2
hf = []
for i in range(len(K)):
    a = i * 6
    hf += [(a, a + 1, a + 3, a + 2), (a + 2, a + 3, a + 5, a + 4)]
hm = bpy.data.meshes.new("rambut")
hm.from_pydata(hv.tolist(), [], hf)
ribbons = new_obj("R rambut", hm)
ribbons["g"], ribbons["src"] = "reben", "Kening"
hm.uv_layers.new(name="UV")
hair_n = np.repeat(outw.reshape(-1, 3), 2, 0)
# 32 petak warna, ikut terang helaian
SW = 32
lum = col @ np.array([0.21, 0.72, 0.07])
rank = np.argsort(np.argsort(lum[K]))
sw = (rank * SW // len(K)).astype(int)
swatch = np.array([col[K][sw == i].mean(0) if (sw == i).any() else col.mean(0) for i in range(SW)])
say("helaian", len(ring), "->", len(K), "reben")

if (~brow).sum() > 800:  # isi janggut di bawah helaian
    bi = np.nonzero(~brow)[0]
    pts = ring[bi].reshape(-1, 3)
    me = bpy.data.meshes.new("isi")
    vv = V[bi].reshape(-1, 3)
    n = len(bi)
    ff = []
    for i in range(n):
        for r in range(4):
            for k in range(3):
                a, b = i * 15 + r * 3 + k, i * 15 + r * 3 + (k + 1) % 3
                ff.append((a, b, b + 3, a + 3))
    me.from_pydata(vv.tolist(), [], ff)
    isi = new_obj("R isi janggut", me)
    only(isi)
    # helaian ditebalkan dahulu supaya menjadi satu isi, kemudian dilicinkan
    r = isi.modifiers.new("s", "SOLIDIFY")
    r.thickness, r.offset = 0.0025, 1
    r = isi.modifiers.new("r", "REMESH")
    r.mode, r.voxel_size = "VOXEL", 0.0035
    r = isi.modifiers.new("l", "SMOOTH")
    r.factor, r.iterations = 0.5, 6
    r = isi.modifiers.new("d", "DECIMATE")
    r.ratio = 1.0
    bpy.context.view_layer.update()
    t = tris(isi.evaluated_get(bpy.context.evaluated_depsgraph_get()).data)
    r.ratio = min(1.0, 1300 / t)
    for m in list(isi.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    # masuk sedikit supaya helaian berada di luar
    for v in isi.data.vertices:
        v.co -= v.normal * 0.0042
    isi["g"], isi["src"] = "rambut", "Kening"
    isi.data.uv_layers.new(name="UV")
    isi.data.polygons.foreach_set("use_smooth", [True] * len(isi.data.polygons))
    low.append(isi)
    say("isi janggut", tris(isi.data))

# ---------------------------------------------------------------- UV
WEIGHT = {"kepala": 2.6, "mata": 2.2, "rambut": 1.6, "barang": 1.5, "pinggang": 1.25, "kaki": 0.8, "tangan": 1.2, "serban": 1.1, "anak": 1.3, "purdah": 1.3, "luar": 1.25 if TIGA else 1.0, "sayap": 1.25}


def cyl_uv(o, origin, axis, cut):
    """UV silinder keliling paksi; sambungan di arah `cut` (belakang atau sebelah dalam lengan)."""
    axis = axis.normalized()
    e1 = (cut - axis * cut.dot(axis)).normalized()
    e2 = axis.cross(e1)
    me, uv = o.data, o.data.uv_layers["UV"].data
    co = [v.co - origin for v in me.vertices]
    ang = [math.atan2(c.dot(e2), c.dot(e1)) / (2 * math.pi) % 1.0 for c in co]
    rad_ = sum(math.hypot(c.dot(e1), c.dot(e2)) for c in co) / len(co)
    for p in me.polygons:
        us = [ang[i] for i in p.vertices]
        if max(us) - min(us) > 0.5:
            us = [u + 1 if u < 0.5 else u for u in us]
        for li_, i, u in zip(p.loop_indices, p.vertices, us):
            uv[li_].uv = (u * 2 * math.pi * rad_, co[i].dot(axis))


def head_uv(o):
    """Kepala: satu kepingan, dibelah di belakang (dari tengkuk ke ubun-ubun), supaya muka tiada sambungan."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    back = [v for v in bm.verts if v.is_boundary]
    start = min(back or bm.verts, key=lambda v: v.co.z * 4 + abs(v.co.x) * 6 - v.co.y * 3)
    end = min(bm.verts, key=lambda v: -v.co.z + abs(v.co.x) * 4 + abs(v.co.y - centre[1] + 0.05) * 1.5)
    dist, prev, q = {start: 0.0}, {}, [(0.0, 0, start)]
    k = 0
    while q:
        d, _, v = heapq.heappop(q)
        if v is end:
            break
        if d > dist[v]:
            continue
        for e in v.link_edges:
            u = e.other_vert(v)
            nd = d + e.calc_length() * (1 + 40 * abs(u.co.x) + (30 if u.co.y < centre[1] else 0))
            if nd < dist.get(u, 1e9):
                dist[u], prev[u] = nd, (v, e)
                k += 1
                heapq.heappush(q, (nd, k, u))
    v = end
    while v in prev:
        v, e = prev[v]
        e.seam = True
    bm.to_mesh(o.data)
    bm.free()
    only(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0.0)
    bpy.ops.object.mode_set(mode="OBJECT")


def smart_uv(o):
    only(o)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.0)
    bpy.ops.object.mode_set(mode="OBJECT")


def centroid(o):
    return sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)


def find(prefix, side=0):
    r = [o for o in low if o["src"].startswith(prefix) and (side == 0 or centroid(o).x * side > 0)]
    return r[0] if r else None


robe = find("Jubah")
rb = centroid(robe)
ARM = {}
for side, s in ((-1, "R"), (1, "L")):
    sl, cu, ha = find("Lengan", side), find("Manset", side), find("Tangan", side)
    wrist = centroid(cu)
    top = max(v.co.z for v in sl.data.vertices)
    up = [v.co for v in sl.data.vertices if v.co.z > top - 0.13]
    sh = sum(up, Vector()) / len(up)
    ax = (sh - wrist).normalized()
    L_ = (sh - wrist).length
    m = [v.co for v in sl.data.vertices if abs((v.co - wrist).dot(ax) - 0.5 * L_) < 0.03]
    el = sum(m, Vector()) / len(m)
    tip = min((v.co for v in ha.data.vertices), key=lambda c: c.z).copy()
    ARM[s] = {"sh": sh, "el": el, "wr": wrist, "tip": tip}
for o in low:
    n, g = o["src"], o["g"]
    if KAIN.match(n):
        pass
    elif re.match(r"Jubah|(Abaya|Bisht)$", n):
        cyl_uv(o, Vector((rb.x, rb.y, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)))
    elif re.match(r"Bengkung|Tali pinggang|Kolar", n):
        c = centroid(o)
        cyl_uv(o, Vector((c.x, c.y, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)))
    elif re.match(r"Lengan|Manset", n):
        a = ARM["R" if centroid(o).x < 0 else "L"]
        cyl_uv(o, a["wr"], a["sh"] - a["wr"], Vector((-a["wr"].x, 0, 0)))
    elif g == "kepala":
        head_uv(o)
    else:
        smart_uv(o)

# skala setiap bahagian ikut luas sebenar dan kepentingannya
for o in low:
    me, uv = o.data, o.data.uv_layers["UV"].data
    a3 = sum(p.area for p in me.polygons)
    a2 = 0.0
    for p in me.polygons:
        q = [uv[i].uv for i in p.loop_indices]
        a2 += abs(sum(q[i].x * q[(i + 1) % len(q)].y - q[(i + 1) % len(q)].x * q[i].y for i in range(len(q)))) / 2
    f = math.sqrt(a3 / max(a2, 1e-12)) * WEIGHT.get(o["g"], 1.0)
    for d in uv:
        d.uv = d.uv * f
bpy.ops.object.select_all(action="DESELECT")
for o in low:
    o.select_set(True)
bpy.context.view_layer.objects.active = low[0]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=0.0022, shape_method="AABB")
bpy.ops.object.mode_set(mode="OBJECT")
STRIP = 0.02  # jalur bawah untuk petak warna rambut
for o in low:
    for d in o.data.uv_layers["UV"].data:
        d.uv = (d.uv.x, STRIP + d.uv.y * (1 - STRIP))
ruv = ribbons.data.uv_layers["UV"].data
for i in range(len(K)):
    for li_ in range(i * 8, i * 8 + 8):
        ruv[li_].uv = ((sw[i] + 0.5) / SW, STRIP * 0.45)
say("UV siap")

# ---------------------------------------------------------------- bakar
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.render.bake.use_selected_to_active = True
scene.render.bake.use_clear = False
scene.render.bake.margin = 0
scene.render.bake.cage_extrusion = 0.012
scene.render.bake.max_ray_distance = 0.034
scene.view_settings.view_transform = "Standard"
# Kain yang boleh bertukar warna dalam permainan: jubah luar (merah) dan kain kedua (hijau).
MAIN = {"imran": ("jubah",), "maryam": ("lapis", "jubah"), "nabil": ("jubah",), "sulaiman": ("lapis",)}.get(NAME, ("jubah",))
SECOND = {"imran": ("lapis",), "maryam": ("selendang",), "nabil": ("selendang",), "sulaiman": ("jubah",)}.get(NAME, ("selendang",))


def klass(n):
    if n.startswith("Kulit • "):
        return (0, 0, 1)
    if n.endswith(tuple("• " + s for s in MAIN)):
        return (1, 0, 0)
    if n.endswith(tuple("• " + s for s in SECOND)):
        return (0, 1, 0)
    return (0, 0, 0)


mats = [m for m in bpy.data.materials if m.node_tree and any(n.type == "BSDF_PRINCIPLED" for n in m.node_tree.nodes)]
nodes = {}
for m in mats:
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    em = t.nodes.new("ShaderNodeEmission")
    for lk in list(b.inputs["Alpha"].links):
        t.links.remove(lk)
    b.inputs["Alpha"].default_value = 1
    for k in ("Subsurface Weight", "Transmission Weight"):
        if k in b.inputs:
            b.inputs[k].default_value = 0
    nodes[m.name] = (t, b, out, em)


def shade(kind):
    for n, (t, b, out, em) in nodes.items():
        c = em.inputs["Color"]
        for lk in list(c.links):
            t.links.remove(lk)
        if kind == "normal":
            t.links.new(b.outputs[0], out.inputs[0])
            continue
        if kind == "warna":
            src = b.inputs["Base Color"]
            if src.links:
                t.links.new(src.links[0].from_socket, c)
            else:
                c.default_value = src.default_value
        elif kind == "topeng":
            c.default_value = (*klass(n), 1)
        else:
            r = b.inputs["Roughness"]
            c.default_value = (0, 0.85 if n.startswith("Bulu") else r.default_value, b.inputs["Metallic"].default_value, 1)
        t.links.new(em.outputs[0], out.inputs[0])


# Bahagian asal satu kumpulan digabungkan (bentuk penuh, bahan asal): sinar mencari satu objek, bukan tujuh puluh.
dg = bpy.context.evaluated_depsgraph_get()
joined = []
for g in sorted({o["g"] for o in high}):
    parts = []
    for o in [o for o in high if o["g"] == g]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.transform(o.matrix_world)
        parts.append(new_obj("H " + o.name, me))
    bpy.ops.object.select_all(action="DESELECT")
    for c in parts:
        c.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j["g"] = g
    joined.append(j)
for o in high:
    bpy.data.objects.remove(o, do_unlink=True)
high = joined
GROUPS = sorted({o["g"] for o in low})
targets = {}
for g in GROUPS:  # satu objek setiap kumpulan
    objs = [o for o in low if o["g"] == g]
    copies = []
    for o in objs:
        c = o.copy()
        c.data = o.data.copy()
        scene.collection.objects.link(c)
        copies.append(c)
    bpy.ops.object.select_all(action="DESELECT")
    for c in copies:
        c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    if len(copies) > 1:
        bpy.ops.object.join()
    targets[g] = bpy.context.view_layer.objects.active
for o in low + [ribbons]:
    o.hide_render = True
bake_mat = bpy.data.materials.new("bakar")
bake_mat.use_nodes = True
tex = bake_mat.node_tree.nodes.new("ShaderNodeTexImage")
bake_mat.node_tree.nodes.active = tex
for t in targets.values():
    t.data.materials.clear()
    t.data.materials.append(bake_mat)


def bake(kind, size, samples):
    im = bpy.data.images.new(kind, size, size, alpha=True, float_buffer=True, is_data=True)
    im.generated_color = (0, 0, 0, 0)
    tex.image = im
    shade(kind)
    scene.cycles.samples = samples
    for g, t in targets.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in high:  # hanya kumpulan ini dimuatkan: jauh lebih cepat
            o.hide_render = o["g"] != g
            o.select_set(o["g"] == g)
        for q in targets.values():
            q.hide_render = q is not t
        t.select_set(True)
        bpy.context.view_layer.objects.active = t
        # kain tudung berlapis rapat: sinar bermula dekat, supaya tidak terkena lipatan di sebelahnya
        near = WANITA and g in ("serban", "anak", "purdah")
        mid = TIGA and g in ("jubah", "luar", "sayap", "lengan")
        scene.render.bake.cage_extrusion, scene.render.bake.max_ray_distance = (0.0034, 0.0085) if near else (0.007, 0.018) if mid else (0.012, 0.034)
        t1 = time.time()
        bpy.ops.object.bake(type="NORMAL" if kind == "normal" else "EMIT")
        if time.time() - t1 > 6:
            say("  lambat:", g, round(time.time() - t1, 1))
    px = np.empty(size * size * 4, np.float32)
    im.pixels.foreach_get(px)
    say("dibakar", kind, size)
    return px.reshape(size, size, 4)


def ambient(size, samples):
    """Bayang lembut di celah kain (bekas serban, bawah selendang), daripada bentuk ringan sendiri."""
    im = bpy.data.images.new("ao", size, size, alpha=True, float_buffer=True, is_data=True)
    im.generated_color = (0, 0, 0, 0)
    tex.image = im
    for o in high:
        o.hide_render = True
    for t in targets.values():
        t.hide_render = False
    scene.world = scene.world or bpy.data.worlds.new("w")
    scene.world.light_settings.distance = 0.14
    scene.render.bake.use_selected_to_active = False
    scene.cycles.samples = samples
    for t in targets.values():
        only(t)
        bpy.ops.object.bake(type="AO")
    px = np.empty(size * size * 4, np.float32)
    im.pixels.foreach_get(px)
    say("dibakar ao")
    return px.reshape(size, size, 4)


def spread(px):
    """Isi semua ruang kosong dengan warna jiran terdekat (tarik-tolak), supaya sambungan tidak kelihatan."""
    a = (px[..., 3:4] > 0.5).astype(np.float32)
    levels = [(px[..., :3] * a, a)]
    while levels[-1][0].shape[0] > 1:
        c, w_ = levels[-1]
        h = c.shape[0] // 2
        cs, ws = c.reshape(h, 2, h, 2, 3).sum((1, 3)), w_.reshape(h, 2, h, 2, 1).sum((1, 3))
        k = np.maximum(ws, 1e-6)
        levels.append((cs / k * np.minimum(ws, 1), np.minimum(ws, 1)))
    c = levels[-1][0]
    for cc, ww in reversed(levels[:-1]):
        c = cc + np.repeat(np.repeat(c, 2, 0), 2, 1) * (1 - ww)
    px[..., :3] = c
    return px


def save(px, name, srgb):
    h, w_ = px.shape[:2]
    v = np.clip(px[..., :3], 0, 1)
    if srgb:
        v = np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
    im = bpy.data.images.new(name, w_, h, alpha=False, is_data=True)
    im.pixels.foreach_set(np.concatenate([v, np.ones((h, w_, 1))], 2).astype(np.float32).ravel())
    p = os.path.join(OUT, f"{NAME}-{name}.png")
    im.filepath_raw, im.file_format = p, "PNG"
    im.save()
    return p


C = bake("warna", SIZE, 4)
N = bake("normal", SIZE, 1)
R = bake("kasar", SIZE // 2, 1)
M = bake("topeng", SIZE // 4, 4)
A = ambient(SIZE // 2, 24)
say("liputan", {g: round(float((C[..., 3] > 0.5).mean()), 3) for g in ("semua",)})
N[N[..., 2] < 0.62, 3] = 0  # sinar terkena sebelah dalam lapisan lain: normal itu dibuang dan diisi daripada jirannya
for px in (C, N, R, M, A):
    spread(px)
A2 = np.repeat(np.repeat(A[..., 0], 2, 0), 2, 1)
C[..., :3] *= (0.5 + 0.5 * np.clip(A2, 0, 1))[..., None]
sh = int(STRIP * SIZE * 0.9)
for i in range(SW):
    C[:sh, i * SIZE // SW:(i + 1) * SIZE // SW, :3] = swatch[i]
N[:sh, :, :3] = (0.5, 0.5, 1)
R[: sh // 2, :, :3] = (0, 0.85, 0)
M[: max(1, sh // 4), :, :3] = 0
files = {"warna": save(C, "warna", True), "normal": save(N, "normal", False), "kasar": save(R, "kasar", False)}
save(M, "topeng", False)

# ---------------------------------------------------------------- satukan, satu bahan
for t in targets.values():
    bpy.data.objects.remove(t, do_unlink=True)
for o in high:
    bpy.data.objects.remove(o, do_unlink=True)
mat = bpy.data.materials.new("Warga")
mat.use_nodes = True
nt = mat.node_tree
bs = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")


def img(key, srgb):
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(files[key])
    n.image.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    return n


nt.links.new(img("warna", True).outputs[0], bs.inputs["Base Color"])
nm = nt.nodes.new("ShaderNodeNormalMap")
nt.links.new(img("normal", False).outputs[0], nm.inputs["Color"])
nt.links.new(nm.outputs[0], bs.inputs["Normal"])
sp = nt.nodes.new("ShaderNodeSeparateColor")
nt.links.new(img("kasar", False).outputs[0], sp.inputs[0])
nt.links.new(sp.outputs[1], bs.inputs["Roughness"])
nt.links.new(sp.outputs[2], bs.inputs["Metallic"])
mat.use_backface_culling = False

# ---------------------------------------------------------------- jari
# Tangan asal terkangkang lebar (gaya studio): jari dirapatkan, dan satu engsel di pangkal jari untuk menggenggam.
FING = {}
for s, side in (("R", -1), ("L", 1)):
    o, a = find("Tangan", side), ARM[s]
    P_ = np.array([v.co for v in o.data.vertices])
    wr = np.array(a["wr"])
    far = P_[np.argsort(np.linalg.norm(P_ - wr, axis=1))[-len(P_) // 5:]].mean(0)
    al = (far - wr) / np.linalg.norm(far - wr)
    q = P_ - wr
    flat = q - np.outer(q @ al, al)
    _, _, vt = np.linalg.svd(flat - flat.mean(0), full_matrices=False)
    wide_ = vt[0] - al * (vt[0] @ al)
    wide_ /= np.linalg.norm(wide_)
    L_ = (q @ al).max()
    t = np.clip((q @ al / L_ - 0.42) / 0.4, 0, 1)
    mid_ = (q[q @ al > 0.35 * L_] @ wide_).mean()
    d = q @ wide_ - mid_
    P_ -= np.outer(d * t * 0.42, wide_)
    for v, c in zip(o.data.vertices, P_):
        v.co = c
    knuckle = wr + al * L_ * 0.56 + wide_ * mid_ * 0.8
    # tapak tangan menghadap badan: genggam = hujung jari bergerak ke dalam
    ax = np.cross(wide_, al)
    if ax[0] * side > 0:
        wide_ = -wide_
    a["tip"] = Vector(wr + al * L_ * 0.55 + wide_ * 0)
    FING[s] = {"head": Vector(knuckle), "tail": Vector(wr + al * L_), "al": Vector(al), "wr": Vector(wr), "L": L_, "axis": Vector(wide_)}

# ---------------------------------------------------------------- rangka (nama tulang sama dengan Hamzah)
allv = [v.co for o in low for v in o.data.vertices]
TALL = max(c.z for c in allv)
FLOOR = min(c.z for c in allv)
shoe = {s: find("Kasut", k) for s, k in (("R", -1), ("L", 1))}
SX = {s: sum(v.co.x for v in o.data.vertices) / len(o.data.vertices) for s, o in shoe.items()}
heel = max(v.co.y for v in shoe["R"].data.vertices)
toe = min(v.co.y for v in shoe["R"].data.vertices)
body_y = rb.y
sash = find("Bengkung") or find("Tali pinggang")
WAIST = centroid(sash).z if sash else 0.585 * TALL
J = {"hips": (0, body_y, 0.545 * TALL), "spine": (0, body_y, 0.63 * TALL), "chest": (0, body_y, 0.73 * TALL)}
neck_z = min(v.co.z for v in find("Wajah").data.vertices) + 0.05
J["neck"] = (0, body_y + 0.005, neck_z)
J["head"] = (0, body_y, eye_z - 0.075)
J["head_end"] = (0, body_y, TALL)
arm_data = bpy.data.armatures.new("WargaRig")
rig = new_obj("WargaRig", arm_data)
only(rig)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = Vector(head), Vector(tail)
    if parent:
        b.parent, b.use_connect = eb[parent], connect


for a, b, p in (("hips", "spine", None), ("spine", "chest", "hips"), ("chest", "neck", "spine"), ("neck", "head", "chest"), ("head", "head_end", "neck")):
    bone(a, J[a], J[b], p, p is not None)
LEGJ = {}
for s, side in (("L", 1), ("R", -1)):
    a = ARM[s]
    ankle = Vector((SX[s], heel - 0.075, 0.062 * TALL))
    hip = Vector((side * 0.085, body_y, 0.525 * TALL))
    knee = Vector(((hip.x * 0.45 + ankle.x * 0.55), (hip.y + ankle.y) / 2 - 0.02, 0.29 * TALL))
    toe_p = Vector((SX[s], toe + 0.03, 0.02))
    LEGJ[s] = (hip, knee, ankle, toe_p)
    bone(f"shoulder.{s}", Vector(J["neck"]) + Vector((0, 0, -0.05)), a["sh"], "chest")
    bone(f"upperarm.{s}", a["sh"], a["el"], f"shoulder.{s}", True)
    bone(f"forearm.{s}", a["el"], a["wr"], f"upperarm.{s}", True)
    bone(f"hand.{s}", a["wr"], a["tip"], f"forearm.{s}", True)
    bone(f"finger.{s}", FING[s]["head"], FING[s]["tail"], f"hand.{s}")
    bone(f"thigh.{s}", hip, knee, "hips")
    bone(f"shin.{s}", knee, ankle, f"thigh.{s}", True)
    bone(f"foot.{s}", ankle, toe_p, f"shin.{s}", True)
SKIRT = 10
hem = min(v.co.z for v in robe.data.vertices)
outer = find("Abaya") or find("Bisht") or robe
ring_r = {}
for k in range(SKIRT):
    th = 2 * math.pi * k / SKIRT  # 0 = depan (-Y), berpusing ke kiri watak (+X)
    d = Vector((math.sin(th), -math.cos(th), 0))
    pr = []
    for f in (0.0, 0.25, 0.5, 0.75):  # jejari jubah dalam pada empat aras (keliman ke atas)
        z = hem + (WAIST - hem) * f
        best = [(v.co - Vector((0, body_y, 0))).dot(d) for v in robe.data.vertices
                if abs(v.co.z - z) < 0.05 and (v.co - Vector((0, body_y, v.co.z))).normalized().dot(d) > 0.95]
        pr.append(sum(best) / len(best) if best else 0.2)
    ring_r[k] = pr
    bone(f"skirt.{k}", Vector((0, body_y, WAIST - 0.02)) + d * 0.15, Vector((0, body_y, hem)) + d * pr[0], "hips")
# kain yang tergantung bebas (dua hujung selendang makcik, purdah) ada tulang sendiri
TALI = {"gading": {"kain.L": ((0.085, -0.13, 1.33), (0.095, -0.20, 0.93)), "kain.R": ((-0.085, -0.13, 1.33), (-0.095, -0.20, 0.93))},
        "purdah": {"kain.D": ((0, -0.13, 1.40), (0, -0.20, 1.07))}}.get(NAME, {})
for n, (a, b) in TALI.items():
    bone(n, a, b, "chest")
for b in eb:
    b.roll = 0
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- pemberat


def ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


NECK_Z, HEAD_Z = J["neck"][2], J["head"][2]


def torso(c):
    """Badan ikut ketinggian, dan kain di bawah bengkung ikut dua tulang jubah terdekat."""
    s = 1 - ss(WAIST - 0.17, WAIST - 0.01, c.z)
    w = {}
    if s > 0:
        th = math.atan2(c.x, -(c.y - body_y)) % (2 * math.pi)
        u = th / (2 * math.pi) * SKIRT
        k = int(u) % SKIRT
        f = u - int(u)
        w[f"skirt.{k}"] = s * (1 - f)
        w[f"skirt.{(k + 1) % SKIRT}"] = s * f
    r = 1 - s
    if r > 0:
        a = ss(WAIST - 0.04, WAIST + 0.09, c.z)
        b = ss(J["chest"][2] - 0.06, J["chest"][2] + 0.08, c.z)
        w["hips"] = r * (1 - a)
        w["spine"] = r * a * (1 - b)
        w["chest"] = r * a * b
    return w


def over_arm(w, c, top):
    """Kain di bahu: sebahagian mengikut lengan atas supaya lengan tidak menembusinya."""
    s = "L" if c.x > 0 else "R"
    sh_ = ARM[s]["sh"]
    f = top * ss(abs(sh_.x) - 0.02, abs(sh_.x) + 0.12, abs(c.x)) * (1 - ss(sh_.z - 0.02, sh_.z + 0.09, c.z) * 0.6)
    w = {k: v * (1 - f) for k, v in w.items()}
    w[f"upperarm.{s}"] = w.get(f"upperarm.{s}", 0) + f
    return w


def arm_w(c, s):
    a = ARM[s]
    e = ss(0.42, 0.60, (a["sh"] - c).dot((a["sh"] - a["wr"]).normalized()) / (a["sh"] - a["wr"]).length)
    t = ss(-0.03, 0.09, (a["sh"] - c).dot((a["sh"] - a["el"]).normalized()))
    return {"chest": (1 - t) * 0.65, f"shoulder.{s}": (1 - t) * 0.35, f"upperarm.{s}": t * (1 - e), f"forearm.{s}": t * e}


def neck_w(c, lo=None, hi=None):
    a = ss((lo or NECK_Z) - 0.03, (lo or NECK_Z) + 0.05, c.z)
    b = ss((hi or HEAD_Z) - 0.05, (hi or HEAD_Z) + 0.02, c.z)
    return {"chest": 1 - a, "neck": a * (1 - b), "head": a * b}


def weigh(o, c, mid):
    n, g = o["src"], o["g"]
    s = "L" if mid.x > 0 else "R"
    if g in ("reben", "rambut", "mata"):
        return {"head": 1}
    if g in ("kepala", "anak"):
        # dagu dan janggut di depan ikut kepala; leher di belakangnya melentur
        front = ss(body_y - 0.02, body_y - 0.09, c.y) if False else (1 - ss(body_y - 0.10, body_y - 0.04, c.y))
        w = neck_w(c)
        h = max(w["head"], front * ss(NECK_Z + 0.0, NECK_Z + 0.05, c.z))
        r = 1 - h
        t = w["chest"] + w["neck"] or 1
        return {"head": h, "neck": r * w["neck"] / t, "chest": r * w["chest"] / t}
    if n.startswith("Purdah"):  # di muka ikut kepala, di bawah dagu tergantung di dada
        up, k = ss(1.36, 1.47, c.z), 0.85 * (1 - ss(1.16, 1.40, c.z)) * (1 - ss(0.045, 0.085, abs(c.x)))
        return {"head": up, "neck": (1 - up) * (1 - k) * 0.35, "chest": (1 - up) * (1 - k) * 0.65, "kain.D": (1 - up) * k}
    if n.startswith("Sayap"):
        return arm_w(c, s)
    if DRAPE and (n.startswith(("Tudung", "Kelim tudung")) or (g == "barang" and mid.z > 1.2)):
        return DRAPE(mid if g == "barang" else c)
    if n.startswith(("Khimar", "Selubung", "Ekor serban", "Jumbai")):
        w = neck_w(c, NECK_Z + (0.02 if n.startswith("Khimar") else 0.0), HEAD_Z)
        return over_arm(w, c, 0.35) if n.startswith(("Selubung", "Jumbai")) else w
    if g == "serban":
        return {"head": 1}
    if g == "lengan":
        return {f"forearm.{s}": 1} if n.startswith("Manset") else arm_w(c, s)
    if g == "tangan":
        a = ARM[s]
        t = ss(-0.015, 0.03, (a["wr"] - c).dot((a["wr"] - a["tip"]).normalized()))
        k = FING[s]
        u = ss(0.50, 0.66, (c - k["wr"]).dot(k["al"]) / k["L"])
        return {f"forearm.{s}": 1 - t, f"hand.{s}": t * (1 - u), f"finger.{s}": t * u}
    if g == "kaki":
        hip, knee, ankle, _ = LEGJ[s]
        if not n.startswith("Seluar"):
            t = ss(ankle.z - 0.015, ankle.z + 0.05, c.z)
            return {f"foot.{s}": 1 - t, f"shin.{s}": t}
        t = ss(knee.z - 0.06, knee.z + 0.06, c.z)
        return {f"shin.{s}": 1 - t, f"thigh.{s}": t}
    if g == "selendang":
        return over_arm(torso(Vector((c.x, c.y, max(c.z, J["chest"][2] + 0.02)))), c, 0.45)
    if g == "barang" and not n.startswith(("Tali kulit", "Jahitan")):
        w = torso(mid)  # barang keras: seluruhnya bergerak sebagai satu
        return over_arm(w, mid, 0.45) if mid.z > J["chest"][2] else w
    if g == "luar" or g == "jubah":
        return over_arm(torso(c), c, 0.35) if c.z > J["chest"][2] else torso(c)
    return torso(c)


DRAPE = None
DALAM_ = re.compile(r"Sulaman|Jalinan|Butang|Jahitan|Pita")


def trim(o, test):
    """Buang muka yang menepati ujian; pulangkan bilangannya."""
    bad = [p.index for p in o.data.polygons if test(p)]
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in bad], context="FACES")
    bm.to_mesh(o.data)
    bm.free()
    return len(bad)


def drape():
    """Tudung: setiap titik kain mengikut apa yang ada di bawahnya (kepala, badan, atau lengan), kemudian dilicinkan
    di sepanjang kain. Lapisan yang bertindih mendapat pemberat yang sama, jadi lengan mengangkat kain, bukan menembusinya."""
    cloth = find("Tudung")
    sleeves = [o for o in low if o["g"] in ("lengan", "sayap")]
    core = [o for o in low if o["g"] in ("luar", "jubah")]

    def tree(objs):
        pts = [v.co.copy() for o in objs for v in o.data.vertices]
        t = KDTree(len(pts))
        for i, p in enumerate(pts):
            t.insert(p, i)
        t.balance()
        return t

    arm, trunk = tree(sleeves), tree(core)
    names_ = ["head", "neck", "chest"] + [f"{b}.{s}" for b in ("shoulder", "upperarm", "forearm") for s in "LR"]
    names_ += (["hips", "spine"] + [f"skirt.{k}" for k in range(SKIRT)] + list(TALI)) if TIGA else []
    at = {n: i for i, n in enumerate(names_)}
    co = [v.co.copy() for v in cloth.data.vertices]
    W = np.zeros((len(co), len(names_)))
    for i, p in enumerate(co):
        up = ss(NECK_Z - 0.03, HEAD_Z + 0.03, p.z)
        # tepi kain di muka dan dagu bergerak tepat bersama muka
        up = max(up, (1 - ss(body_y - 0.10, body_y - 0.04, p.y)) * ss(NECK_Z - 0.005, NECK_Z + 0.045, p.z))
        nk = (1 - up) * ss(NECK_Z - 0.10, NECK_Z + 0.02, p.z) * 0.5
        q, _, ds = arm.find(p)
        dt = trunk.find(p)[2]
        f = ss(-0.030, 0.030, dt - ds) * (1 - up) * (1 - ss(NECK_Z - 0.12, NECK_Z - 0.02, p.z))
        if TIGA:  # kain labuh: di bawah tangan ia jatuh bersama jubah, bukan bersama lengan
            f *= ss(0.45, 0.80, p.z)
        W[i, 0], W[i, 1], W[i, 2] = up, nk * (1 - f), (1 - up - nk) * (1 - f)
        if TIGA:
            r, W[i, 2] = W[i, 2], 0
            t = f"kain.{'L' if p.x > 0 else 'R'}"
            if t in TALI and p.y < body_y - 0.05:  # hujung selendang di depan dada
                h = 0.85 * r * (1 - ss(1.12, 1.30, p.z))
                W[i, at[t]] += h
                r -= h
            for k, x in torso(p).items():
                W[i, at[k]] += r * x
        for k, x in arm_w(q, "L" if q.x > 0 else "R").items():
            W[i, at[k]] += f * x
    W /= W.sum(1, keepdims=True)
    E = np.array([e.vertices for e in cloth.data.edges])
    deg = np.bincount(E.ravel(), minlength=len(co))[:, None]
    for _ in range(10):
        s_ = np.zeros_like(W)
        np.add.at(s_, E[:, 0], W[E[:, 1]])
        np.add.at(s_, E[:, 1], W[E[:, 0]])
        W = 0.5 * W + 0.5 * s_ / np.maximum(deg, 1)
    if TIGA:  # kain disimulasi dengan tangan terbuka sedikit; bahagian labuhnya dirapatkan ke tempat tangan ketika berdiri
        robe_ = BVHTree.FromPolygons([v.co for o in core for v in o.data.vertices], sum(
            [[tuple(i + sum(len(q.data.vertices) for q in core[:n_]) for i in p.vertices) for p in o.data.polygons] for n_, o in enumerate(core)], []))
        turun = {}
        for s_, sd in (("L", 1), ("R", -1)):
            a = ARM[s_]
            ke = lambda depan, luar, sd=sd: Vector((math.sin(math.radians(luar)) * sd, -math.sin(math.radians(depan)), -math.cos(math.radians(depan)))).normalized()  # noqa: E731
            turun[s_] = a["sh"] + ke(2, 9) * (a["el"] - a["sh"]).length + ke(14, 5) * (a["wr"] - a["el"]).length - a["wr"]
        ikut = W[:, [at[f"{b}.{s}"] for b in ("upperarm", "forearm") for s in "LR"]].sum(1)
        P0 = np.array(co)
        G_ = np.zeros((len(co), 3))
        for i, p in enumerate(co):
            m = ss(0.09, 0.27, abs(p.x)) * (1 - ikut[i]) * (1 - ss(0.95, 1.18, p.z))
            t = turun["L" if p.x > 0 else "R"]
            G_[i] = (t.x * m, t.y * m, 0)
        for n_ in range(25):  # digerakkan sebagai satu kain: licin, dan tidak pernah masuk ke dalam jubah
            if n_ in (12, 18, 24):
                for i in np.nonzero(abs(G_).max(1) > 1e-4)[0]:
                    q, c = Vector(P0[i] + G_[i]), Vector((0, body_y, P0[i][2]))
                    d = (q - c).normalized()
                    hit = robe_.ray_cast(c + d * 0.6, -d, 0.6)[0]
                    if hit is not None and (q - c).length < (hit - c).length + 0.014:
                        G_[i] = np.array(hit + d * 0.014) - P0[i]
                if n_ == 24:
                    break
            s_ = np.zeros_like(G_)
            np.add.at(s_, E[:, 0], G_[E[:, 1]])
            np.add.at(s_, E[:, 1], G_[E[:, 0]])
            G_ = 0.5 * G_ + 0.5 * s_ / np.maximum(deg, 1)
        for i, q in enumerate(P0 + G_):
            cloth.data.vertices[i].co = q
            co[i] = Vector(q)
    skin_ = KDTree(len(co))
    for i, p in enumerate(co):
        skin_.insert(p, i)
    skin_.balance()

    count = {}
    for p in cloth.data.polygons:
        for e in p.edge_keys:
            count[e] = count.get(e, 0) + 1
    edge = {i for e, n_ in count.items() if n_ == 1 for i in e}
    rim = KDTree(len(edge))
    for i in edge:
        rim.insert(co[i], i)
    rim.balance()

    # lengan baju yang tersorok di bawah kain dinipiskan: ruang untuk bergerak tanpa menyentuh kain
    bvh = BVHTree.FromPolygons(co, [tuple(p.vertices) for p in cloth.data.polygons])
    for o in sleeves:
        if o["src"].startswith(("Manset", "Sayap")):
            continue
        a = ARM["L" if centroid(o).x > 0 else "R"]
        ax = (a["wr"] - a["sh"]).normalized()
        u = np.array([(v.co - a["sh"]).dot(ax) for v in o.data.vertices])
        cen = [Vector(a["sh"] + ax * x) for x in u]
        hit = np.array([bvh.ray_cast(v.co + (v.co - c).normalized() * 0.001, (v.co - c).normalized(), 0.12)[0] is not None for v, c in zip(o.data.vertices, cen)], float)
        grid_ = np.linspace(u.min(), u.max(), 24)
        cov = np.array([np.average(hit, weights=np.exp(-0.5 * ((u - g_) / 0.025) ** 2) + 1e-9) for g_ in grid_])
        k = np.interp(u, grid_, cov) ** 1.5
        for v, x, m in zip(o.data.vertices, k, u):
            c = a["sh"] + ax * m
            v.co = c + (v.co - c) * (1 - 0.24 * x)
        # bahagian yang jauh di bawah kain tidak pernah kelihatan: dibuang, supaya tidak boleh tersembul di siku
        gone = np.array([h > 0 and rim.find(v.co)[2] > 0.045 for v, h in zip(o.data.vertices, hit)])
        say("lengan ditutup kain", round(float(cov.max()), 2), "muka dibuang", trim(o, lambda p: all(gone[i] for i in p.vertices)))
    # begitu juga badan jubah, sulaman dan tali beg di bawah kain; bakinya di tepi kain ditolak masuk sedikit
    # hujung tudung gading tergantung bebas: baju di belakangnya kelihatan dari sisi, jadi tidak dipotong atau ditolak
    cut, BAWAH = 0, 1.37 if NAME == "gading" else 0.55 if TIGA else 0.80
    for o in low:
        if o["g"] in ("serban", "anak", "purdah", "kepala", "lengan", "tangan") or re.match(r"Kerongsang|Permata|Butir|Manik", o["src"]):
            continue
        cover = {}
        for v in o.data.vertices:
            if v.co.z > BAWAH:
                d = Vector((v.co.x, v.co.y - body_y, 0))
                if d.length > 0.02 and bvh.ray_cast(v.co - d.normalized() * 0.004, d.normalized(), 0.12)[0] is not None:
                    cover[v.index] = (rim.find(v.co)[2], d.normalized())
        cut += trim(o, lambda p, c=cover: all(i in c and c[i][0] > 0.045 for i in p.vertices))
        if o["src"].startswith("Tali kulit") or DALAM_.match(o["src"]):
            for v in o.data.vertices:
                d = Vector((v.co.x, v.co.y - body_y, 0)).normalized()
                if v.co.z > 0.80 and bvh.ray_cast(v.co - d * 0.004, d, 0.12)[0] is not None:
                    v.co -= d * 0.009 * ss(0.006, 0.030, rim.find(v.co)[2])
        elif TIGA and o in core:  # lipatan jubah di bawah kain diratakan ke dalam: tidak boleh mencelah ketika bergerak
            for v in o.data.vertices:
                d = Vector((v.co.x, v.co.y - body_y, 0))
                if v.co.z > (BAWAH if NAME == "gading" else 0.25) and bvh.ray_cast(v.co - d.normalized() * 0.015, d.normalized(), 0.16)[0] is not None:
                    v.co -= d * min(0.16, 0.030 / max(d.length, 0.05)) * ss(0.0, 0.040, rim.find(v.co)[2])
    for o in [o for o in low if o["src"].startswith("Purdah")]:  # tepi purdah di bawah khimar
        ok = {v.index for v in o.data.vertices if bvh.ray_cast(v.co, Vector((v.co.x * 0.6, v.co.y - body_y, 0)).normalized(), 0.12)[0] is not None and rim.find(v.co)[2] > 0.045}
        cut += trim(o, lambda p, ok=ok: all(i in ok for i in p.vertices))
    for o in [o for o in low if not o.data.polygons]:  # habis tersorok
        low.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
    say("bahagian tersorok di bawah tudung, muka dibuang", cut)
    return lambda c: dict(zip(names_, W[skin_.find(c)[1]]))


if find("Tudung"):
    DRAPE = drape()


def buang_dalam(dalam, luar, lebih):
    """Baju dalam yang jauh dari tepi dan belahan baju luar tidak pernah kelihatan: dibuang."""
    V_, F_ = [], []
    for o in luar:
        k = len(V_)
        V_ += [v.co.copy() for v in o.data.vertices]
        F_ += [tuple(i + k for i in p.vertices) for p in o.data.polygons]
    bvh = BVHTree.FromPolygons(V_, F_)
    count = {}
    for f in F_:
        for a, b in zip(f, f[1:] + f[:1]):
            e = (min(a, b), max(a, b))
            count[e] = count.get(e, 0) + 1
    edge = {i for e, k in count.items() if k == 1 for i in e}
    rim = KDTree(len(edge))
    for i in edge:
        rim.insert(V_[i], i)
    rim.balance()
    n = 0
    for o in dalam:
        ok = {}
        for v in o.data.vertices:  # tertutup jika sinar ke luar, sedikit ke atas dan ke bawah, semuanya terkena kain
            d = v.normal.copy()
            # jarak ke belahan diukur menyusur kain sahaja: ruang antara dua lapis kain tidak dikira
            tepi = any((q - v.co - d * (q - v.co).dot(d)).length < 0.075 for q, _, _ in rim.find_range(v.co, 0.25))
            ok[v.index] = not tepi and all(bvh.ray_cast(v.co - d * 0.002, (d + Vector((0, 0, z))).normalized(), 0.25)[0] is not None for z in lebih)
        n += trim(o, lambda p, ok=ok: all(ok[i] for i in p.vertices))
    say("baju dalam yang tertutup, muka dibuang", n)


if NAME == "gading":
    buang_dalam([o for o in low if o["src"].startswith("Jubah")], [o for o in low if o["src"].startswith("Kaftan")], (-1.2, -0.5, 0, 0.6))
    buang_dalam([o for o in low if re.match(r"Lengan", o["src"])], [o for o in low if o["src"].startswith("Sayap")], (-1.6, -0.6, 0, 0.6))

# barang keras yang bersentuhan (beg dan paku, botol dan tutup) berkongsi satu titik pemberat
rigid = [o for o in low if o["g"] == "barang" and not o["src"].startswith("Tali kulit")]
mids = {o.name: centroid(o) for o in low + [ribbons]}
boxes = {}
for o in rigid:
    xs = [[v.co[i] for v in o.data.vertices] for i in range(3)]
    boxes[o.name] = ([min(x) - 0.012 for x in xs], [max(x) + 0.012 for x in xs])
seen = set()
for o in rigid:
    if o.name in seen:
        continue
    grp, todo = [], [o]
    seen.add(o.name)
    while todo:
        a = todo.pop()
        grp.append(a)
        for b in rigid:
            if b.name not in seen and all(boxes[a.name][0][i] < boxes[b.name][1][i] and boxes[b.name][0][i] < boxes[a.name][1][i] for i in range(3)):
                seen.add(b.name)
                todo.append(b)
    big = max(grp, key=lambda q: sum(p.area for p in q.data.polygons))
    for a in grp:
        mids[a.name] = mids[big.name]
names = [b.name for b in arm_data.bones]
for o in low + [ribbons]:
    vg = {n: o.vertex_groups.new(name=n) for n in names}
    for v in o.data.vertices:
        w = sorted(((k, x) for k, x in weigh(o, v.co, mids[o.name]).items() if x > 0.004), key=lambda r: -r[1])[:4]
        t = sum(x for _, x in w)
        for k, x in w:
            vg[k].add([v.index], x / t, "REPLACE")
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.hide_render = False

# ---------------------------------------------------------------- tiga aras perincian
ribbons["mark"] = 1
at = ribbons.data.attributes.new("hn", "FLOAT_VECTOR", "POINT")
at.data.foreach_set("vector", hair_n.ravel())
# Kaki di sebelah dalam jubah tidak pernah kelihatan: dibuang, supaya lutut tidak boleh menembusi kain.
for o in low:
    if o["src"].startswith("Seluar"):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, hem + 0.2), plane_no=(0, 0, 1), clear_outer=True)
        bm.to_mesh(o.data)
        bm.free()
# Tanda pada bucu: beg, gulungan, botol dan kitab, supaya permainan boleh menyoroknya pada sesetengah orang.
for o in low:
    a = o.data.attributes.new("_barang", "FLOAT", "POINT")
    carried = o["g"] == "barang" and not re.match(r"Kerongsang|Permata|Butir|Manik", o["src"])
    a.data.foreach_set("value", [1.0 if carried else 0.0] * len(o.data.vertices))
bpy.ops.object.select_all(action="DESELECT")
for o in low + [ribbons]:
    o.select_set(True)
bpy.context.view_layer.objects.active = low[0]
bpy.ops.object.join()
L0 = bpy.context.view_layer.objects.active
L0.name = L0.data.name = "L0"
for a in list(L0.data.color_attributes):  # sisa daripada fail asal; warna sudah dalam tekstur
    L0.data.color_attributes.remove(a)


def custom_normals(o):
    """Reben rambut memantulkan cahaya seperti janggut penuh, bukan seperti kad."""
    me = o.data
    hn = np.zeros(len(me.vertices) * 3)
    if "hn" in me.attributes:
        me.attributes["hn"].data.foreach_get("vector", hn)
    hn = hn.reshape(-1, 3)
    cn = np.empty(len(me.loops) * 3)
    me.corner_normals.foreach_get("vector", cn)
    cn = cn.reshape(-1, 3)
    li_ = np.empty(len(me.loops), int)
    me.loops.foreach_get("vertex_index", li_)
    isr = np.linalg.norm(hn, axis=1) > 0.5
    cn[isr[li_]] = hn[li_][isr[li_]]
    if "hn" in me.attributes:
        me.attributes.remove(me.attributes["hn"])
    me.normals_split_custom_set(cn.tolist())


def lod(name, n, drop_ribbons):
    c = L0.copy()
    c.data = L0.data.copy()
    c.name = c.data.name = name
    scene.collection.objects.link(c)
    if drop_ribbons:
        bm = bmesh.new()
        bm.from_mesh(c.data)
        lay = bm.verts.layers.float_vector["hn"]
        # kening dikekalkan (mata jauh kelihatan kosong tanpanya)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v[lay].length > 0.5 and v.co.z < eye_z], context="VERTS")
        bm.to_mesh(c.data)
        bm.free()
    only(c)
    md = c.modifiers.new("d", "DECIMATE")
    md.ratio = n / tris(c.data)
    bpy.ops.object.modifier_apply(modifier="d")
    return c


L1 = lod("L1", 9000, True)
L2 = lod("L2", 2200, True)
S = 2.0 / (TALL - FLOOR)  # sama unit dengan Hamzah: tinggi 2
XF = Matrix.Scale(S, 4) @ Matrix.Translation((0, 0, -FLOOR))
for o in (L0, L1, L2):
    custom_normals(o)
    o.data.transform(XF)
    for v in o.vertex_groups:
        pass
rig.data.transform(XF)
for o in (L0, L1, L2):
    o.parent = rig
    md = o.modifiers.new("rig", "ARMATURE")
    md.object = rig
def mean_luma(ch):
    """Terang purata warna asal kawasan kain ini, supaya warna lain boleh dipadankan dalam permainan."""
    m = np.repeat(np.repeat(M[..., ch], 4, 0), 4, 1) > 0.9
    return round(float((C[..., :3] @ np.array([0.2126, 0.7152, 0.0722]))[m].mean()), 4) if m.any() else 0.2


json.dump({"terang": [mean_luma(0), mean_luma(1), mean_luma(2)], "tinggi": round(TALL - FLOOR, 4), "skala": round((TALL - FLOOR) / 2, 4),
           "pinggang": (WAIST - 0.02 - FLOOR) * S, "kelim": (hem - FLOOR) * S, "y": body_y * S,
           "genggam": {k: list(v["axis"]) for k, v in FING.items()},
           "jejari": {k: [r * S for r in v] for k, v in ring_r.items()}},
          open(os.path.join(OUT, f"{NAME}.json"), "w"))
for o in list(bpy.data.objects):
    if o not in (rig, L0, L1, L2):
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{NAME}-rangka.glb"), export_format="GLB", export_image_format="AUTO",
                          export_skins=True, export_animations=False, export_yup=True, export_attributes=True)
say("L0", tris(L0.data), "L1", tris(L1.data), "L2", tris(L2.data), "tinggi", round(TALL - FLOOR, 3))
