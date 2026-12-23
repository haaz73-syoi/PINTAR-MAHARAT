"""RAWI: unta kafilah pemilik -> model permainan berangka dan beranimasi.

Input: fail Blender pemilik (RAWI-Unta-Kafilah-V2.blend, model statik tanpa rangka).
Output: public/models/haiwan/unta.glb, satu fail untuk dua jenis unta:
  - 'Unta_Badan'  : badan, muka, kekang (semua unta)
  - 'Unta_Pelana' : pelana tunggangan yang dibina di sini (unta tunggangan)
  - 'Unta_Muatan' : kain, bakul dan bekal asal pemilik (unta muatan)
Animasi: Idle, Walk, Run (langkah 'pace': kaki sebelah yang sama bergerak bersama,
seperti unta sebenar), Kneel (berdiri -> melutut -> baring; dimainkan terbalik untuk bangun).
Nod kosong: 'Tempat_Duduk' (tempat penunggang, ikut tulang bonggol) dan
'Tali_Kekang' (hujung tali di kepala).

Rupa model asal tidak diubah: warna gradien bulu dibakar ke warna bucu (vertex colour),
badan diringankan (decimate), lengkung (curve) ditukar ke mesh.

Guna: python unta.py <unta.blend> <out.glb> [--save rig.blend]
"""
import math
import re
import sys

import bpy
import bmesh
from mathutils.bvhtree import BVHTree
from mathutils import Matrix, Quaternion, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SRC, DST = argv[0], argv[1]
SAVE = argv[argv.index("--save") + 1] if "--save" in argv else None
S = 0.75          # skala: bonggol 2.85 -> 2.14 m (unta Arab dewasa ~2.1 m)
FPS = 30

bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)
scene = bpy.context.scene
scene.frame_set(96)  # frame 96 = model lengkap (lihat nota MULA DI SINI)
scene.render.fps = FPS


def base(name):
    return re.sub(r"\.\d{3}$", "", name)


# ---------------------------------------------------------------- bersih
# Kumpul dahulu, baru padam: memadam empty '01 · Rangka bentuk' (skala 0 pada frame 96)
# sebelum anak-anaknya akan membesarkan semula lakaran tanah liat di atas badan.
drop = [o for o in bpy.data.objects
        if o.type in ("CAMERA", "LIGHT") or (o.parent and o.parent.name.startswith("01"))
        or o.name.startswith(("01", "Diorama", "Latar"))]
for o in drop:
    bpy.data.objects.remove(o, do_unlink=True)

HALTER = {"Kekang kulit pipi", "Jalur jahitan kekang", "Tali lilit hidung", "Butang loyang kekang"}
parts = {"body": [], "cargo": []}
for o in bpy.data.objects:
    if o.type not in ("MESH", "CURVE"):
        continue
    if o.type == "CURVE":
        o.data.resolution_u = min(o.data.resolution_u, 4)
        o.data.bevel_resolution = 0
    grp = o.parent.name if o.parent else ""
    if grp.startswith("03") and base(o.name) not in HALTER:
        parts["cargo"].append(o)
    else:
        parts["body"].append(o)

# kekalkan kedudukan dunia, buang ibu bapa (empty beranimasi skala)
dg = bpy.context.evaluated_depsgraph_get()
for o in parts["body"] + parts["cargo"]:
    mw = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = mw
for o in list(bpy.data.objects):
    if o.type == "EMPTY":
        bpy.data.objects.remove(o, do_unlink=True)
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)


def to_mesh(o):
    """Curve/modifier -> mesh sebenar (diterapkan), transform diterapkan."""
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    if o.type == "CURVE":
        bpy.ops.object.convert(target="MESH")
        o = bpy.context.view_layer.objects.active
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


for k in parts:
    parts[k] = [to_mesh(o) for o in parts[k]]

# ---------------------------------------------------------------- warna bulu -> warna bucu
# 'Bulu pasir madu' = ColorRamp atas koordinat Generated.z (kotak sempadan objek sendiri).
RAMP = None
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == "VALTORGB" and m.name == "Bulu pasir madu":
                RAMP = n.color_ramp
FUR = bpy.data.materials["Bulu pasir madu"]


def ramp(t):
    return RAMP.evaluate(max(0.0, min(1.0, t)))


for o in parts["body"] + parts["cargo"]:
    me = o.data
    attr = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    uses_fur = any(s.material == FUR for s in o.material_slots)
    zs = [v.co.z for v in me.vertices]
    z0, z1 = min(zs), max(zs)
    for poly in me.polygons:
        fur = o.material_slots[poly.material_index].material == FUR if o.material_slots else False
        for li in poly.loop_indices:
            if fur:
                z = me.vertices[me.loops[li].vertex_index].co.z
                c = ramp((z - z0) / max(1e-6, z1 - z0))
                attr.data[li].color = (c[0], c[1], c[2], 1.0)
            else:
                attr.data[li].color = (1, 1, 1, 1)
    me.color_attributes.active_color = attr
    if uses_fur:
        pass

# bahan bulu: warna asas putih x warna bucu (glTF COLOR_0)
bs = [n for n in FUR.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
for l in list(bs.inputs["Base Color"].links):
    FUR.node_tree.links.remove(l)
ca = FUR.node_tree.nodes.new("ShaderNodeVertexColor")
ca.layer_name = "Col"
FUR.node_tree.links.new(ca.outputs["Color"], bs.inputs["Base Color"])

BODY = [o for o in parts["body"] if o.name.startswith("Badan bersepadu")][0]

# ---------------------------------------------------------------- pelana tunggangan (baharu)
MATS = {m.name: m for m in bpy.data.materials}


def mat(name):
    return MATS[name]


def hump_top():
    me = BODY.data
    best = None
    for v in me.vertices:
        if -0.3 < v.co.y < 0.7 and abs(v.co.x) < 0.05 and (best is None or v.co.z > best.z):
            best = v.co.copy()
    return best


HUMP = hump_top()
print("bonggol", HUMP)

saddle = []


def blanket():
    """Kain pelana: jaring kemas yang disauk ke bonggol dari luar, berjalur seperti kain muatan."""
    order = ["Sulaman madu", "Sulam delima"] + ["Kain nila"] * 7 + ["Sulam delima", "Sulaman madu"]
    mats = list(dict.fromkeys(order))
    tree = BVHTree.FromPolygons([v.co.copy() for v in BODY.data.vertices], [list(p.vertices) for p in BODY.data.polygons])
    NY, NA = len(order) * 3, 48
    grid, vs = {}, []
    for i in range(NY + 1):
        dy = -0.55 + 1.1 * i / NY
        c = Vector((0, HUMP.y + dy, HUMP.z - 0.62 - 0.9 * dy * dy))      # garis bawah kain melengkung
        for j in range(NA + 1):
            a = math.pi * (j / NA - 0.5)
            d = Vector((math.sin(a), 0, math.cos(a)))
            hit = tree.ray_cast(c + d * 1.6, -d, 1.6)
            if hit[0] is not None:
                grid[i, j] = len(vs)
                vs.append(hit[0] + hit[1] * 0.03)
    fs, ms = [], []
    for i in range(NY):
        for j in range(NA):
            q = [grid.get(k) for k in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]
            if None in q:
                continue
            fs.append(q)
            edge = min(j, NA - 1 - j)
            n = "Sulaman madu" if edge == 0 or edge == 3 else "Sulam delima" if edge < 3 else order[i // 3]
            ms.append(mats.index(n))
    me = bpy.data.meshes.new("kain_pelana")
    me.from_pydata(vs, [], fs)
    for n in mats:
        me.materials.append(mat(n))
    for p, m in zip(me.polygons, ms):
        p.material_index = m
        p.use_smooth = True
    ob = bpy.data.objects.new("kain_pelana", me)
    scene.collection.objects.link(ob)
    if sum(p.normal.z for p in me.polygons) < 0:
        me.flip_normals()
    sol = ob.modifiers.new("tebal", "SOLIDIFY")
    sol.thickness = 0.014
    sol.offset = 1
    return ob


def prim(kind, name, loc, scale, rot=(0, 0, 0), m="Leather", **kw):
    if kind == "cyl":
        bpy.ops.mesh.primitive_cylinder_add(vertices=kw.get("v", 10), radius=1, depth=1, location=loc)
    elif kind == "sph":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=kw.get("v", 12), ring_count=kw.get("r", 8), radius=1, location=loc)
    elif kind == "box":
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    elif kind == "torus":
        bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=kw["minor"], major_segments=kw.get("v", 24),
                                         minor_segments=6, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.rotation_euler = rot
    o.data.materials.append(mat(m))
    if kind in ("sph", "torus", "cyl"):
        bpy.ops.object.shade_smooth()
    return o


def hump_z(dy):
    """Tinggi permukaan bonggol di tengah, dy dari puncak (unit model asal)."""
    best = 0.0
    for v in BODY.data.vertices:
        if abs(v.co.y - (HUMP.y + dy)) < 0.03 and abs(v.co.x) < 0.06:
            best = max(best, v.co.z)
    return best


saddle.append(blanket())
seat_z = HUMP.z + 0.075
SEAT_Y = HUMP.y + 0.02
# alas duduk: kusyen nila bertepi madu, terletak di atas kain di puncak bonggol
saddle.append(prim("sph", "kusyen", (0, SEAT_Y, seat_z), (0.3, 0.36, 0.07), m="Kain nila", v=20, r=10))
saddle.append(prim("torus", "tepi_kusyen", (0, SEAT_Y, seat_z - 0.005), (0.3, 0.36, 0.45), m="Sulaman madu",
                   minor=0.07))
# dua tiang kayu berkepala loyang di depan dan belakang tempat duduk (gaya pelana 'shadad')
for tag, dy in (("depan", -0.34), ("belakang", 0.38)):
    z0 = hump_z(dy) + 0.02
    top = seat_z + 0.24
    saddle.append(prim("cyl", f"tiang_{tag}", (0, HUMP.y + dy, (z0 + top) / 2), (0.035, 0.035, top - z0),
                       m="Chestnut"))
    saddle.append(prim("box", f"palang_{tag}", (0, HUMP.y + dy, z0 + 0.06), (0.42, 0.06, 0.05), m="Chestnut"))
    saddle.append(prim("sph", f"kepala_tiang_{tag}", (0, HUMP.y + dy, top + 0.03), (0.06, 0.06, 0.06),
                       m="Sulaman madu"))
saddle = [to_mesh(o) for o in saddle]
for o in saddle:
    me = o.data
    # The blanket is copied from the hump and already has "Col": a second layer would be
    # exported instead of the one flatten() fills (the blanket came out white).
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    attr = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for d in attr.data:
        d.color = (1, 1, 1, 1)
    me.color_attributes.active_color = attr
parts["saddle"] = saddle

# ---------------------------------------------------------------- ringankan
for o in parts["body"] + parts["cargo"] + parts["saddle"]:
    n = len(o.data.polygons)
    target = 18000 if o == BODY else (60 if n <= 200 else (120 if o in parts["cargo"] else 7000 if o.name.startswith("kain_pelana") else 400))
    if n > target:
        d = o.modifiers.new("ringan", "DECIMATE")
        d.ratio = target / n
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="ringan")

# ---------------------------------------------------------------- skala ke meter permainan
for o in parts["body"] + parts["cargo"] + parts["saddle"]:
    o.data.transform(Matrix.Scale(S, 4))
    o.data.update()
HUMP = HUMP * S


def P(x, y, z):
    return Vector((x, y, z)) * S


# ---------------------------------------------------------------- rangka
# Arah: unta menghadap -Y, kiri unta = +X, atas = Z. Sendi daripada keratan kaki
# (tools: probe di sesi 16 Dis 2026). Kaki kanan (-X) di hadapan dalam pose asal.
FOOT = {"R.f": (-0.29, -0.552), "L.f": (0.29, -0.364), "R.b": (-0.29, 0.628), "L.b": (0.29, 0.814)}
J = {
    "pelvis": P(0, 1.02, 2.0), "spine": P(0, 0.35, 2.08), "chest": P(0, -0.3, 2.02), "neck1": P(0, -0.78, 1.92),
    "neck2": P(0, -1.0, 2.12), "neck3": P(0, -1.12, 2.46), "head": P(0, -1.12, 2.78), "snout": P(0, -1.7, 2.64),
    "tail1": P(0.03, 1.17, 1.95), "tail2": P(0.07, 1.2, 1.62), "tail3": P(0.12, 1.23, 1.25),
    "hump": P(0, HUMP.y / S, 2.3), "hump_end": P(0, HUMP.y / S, 2.85),
}
for k, (fx, fy) in FOOT.items():
    s, end = k.split(".")
    sx = 1 if s == "L" else -1
    if end == "f":
        J[f"top.{k}"] = P(0.17 * sx, -0.62, 1.98)
        J[f"mid.{k}"] = P(fx, fy + 0.05, 1.45)     # siku
        J[f"low.{k}"] = P(fx, fy - 0.02, 0.95)     # lutut depan (carpus)
    else:
        J[f"top.{k}"] = P(0.2 * sx, 1.0, 1.98)
        J[f"mid.{k}"] = P(fx, fy + 0.06, 1.38)     # lutut belakang (stifle)
        J[f"low.{k}"] = P(fx, fy + 0.19, 0.93)     # buku lali (hock)
    J[f"fet.{k}"] = P(fx, fy, 0.2)
    J[f"toe.{k}"] = P(fx, fy - 0.13, 0.04)

arm = bpy.data.armatures.new("UntaRig")
rig = bpy.data.objects.new("Unta", arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.edit_bones


def bone(name, h, t, parent=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = h, t
    b.roll = 0
    if parent:
        b.parent = eb[parent]
        b.use_connect = connect
    return b


bone("pelvis", J["pelvis"], J["spine"])
bone("spine", J["spine"], J["chest"], "pelvis", True)
bone("chest", J["chest"], J["neck1"], "spine", True)
bone("neck1", J["neck1"], J["neck2"], "chest", True)
bone("neck2", J["neck2"], J["neck3"], "neck1", True)
bone("neck3", J["neck3"], J["head"], "neck2", True)
bone("head", J["head"], J["snout"], "neck3", True)
bone("tail1", J["tail1"], J["tail2"], "pelvis")
bone("tail2", J["tail2"], J["tail3"], "tail1", True)
bone("hump", J["hump"], J["hump_end"], "spine")
for k in FOOT:
    par = "chest" if k.endswith("f") else "pelvis"
    bone(f"top.{k}", J[f"top.{k}"], J[f"mid.{k}"], par)
    bone(f"mid.{k}", J[f"mid.{k}"], J[f"low.{k}"], f"top.{k}", True)
    bone(f"low.{k}", J[f"low.{k}"], J[f"fet.{k}"], f"mid.{k}", True)
    bone(f"foot.{k}", J[f"fet.{k}"], J[f"toe.{k}"], f"low.{k}", True)
bpy.ops.object.mode_set(mode="OBJECT")
BONES = [b.name for b in arm.bones]
LEGS = list(FOOT)

# ---------------------------------------------------------------- kulit (skin)
# Badan: berat automatik (bone heat). Bahagian kecil: satu tulang terdekat.
bpy.ops.object.select_all(action="DESELECT")
BODY.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
weighted = sum(1 for v in BODY.data.vertices if any(g.weight > 0.01 for g in v.groups))
print("badan: bucu berberat", weighted, "/", len(BODY.data.vertices))


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (a + ab * t - p).length


def nearest_bone(p, allowed):
    best, bd = None, 1e9
    for n in allowed:
        b = arm.bones[n]
        d = seg_dist(p, b.head_local, b.tail_local)
        if d < bd:
            best, bd = n, d
    return best


def bind(o, allowed=None, per_vertex=False):
    allowed = allowed or BONES
    groups = {n: o.vertex_groups.new(name=n) for n in BONES}
    if per_vertex:
        for v in o.data.vertices:
            groups[nearest_bone(v.co, allowed)].add([v.index], 1.0, "REPLACE")
    else:
        c = sum((v.co for v in o.data.vertices), Vector()) / max(1, len(o.data.vertices))
        groups[nearest_bone(c, allowed)].add([v.index for v in o.data.vertices], 1.0, "REPLACE")
    mod = o.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    o.parent = rig


TORSO = ["pelvis", "spine", "chest", "hump"]
for o in parts["body"]:
    if o == BODY:
        continue
    nm = base(o.name)
    if nm.startswith("Ekor") or nm.startswith("Rumbai ekor"):
        bind(o, ["tail1", "tail2"], per_vertex=True)
    elif nm.startswith(("Kalos",)):
        bind(o, [f"mid.{k}" for k in LEGS if k.endswith("f")] + [f"low.{k}" for k in LEGS if k.endswith("f")])
    elif nm.startswith(("Jari kaki", "Kuku kecil")):
        bind(o, [f"foot.{k}" for k in LEGS])
    elif nm.startswith(("Kekang kulit pipi", "Jalur jahitan kekang")):
        bind(o, ["head", "neck3"], per_vertex=True)
    else:
        bind(o, ["head"])
for o in parts["cargo"] + parts["saddle"]:
    bind(o, ["hump"] if o in parts["saddle"] else ["hump", "spine", "pelvis", "chest"])


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    return o


def base_colour(m):
    if m is None or not m.node_tree:
        return (0.8, 0.8, 0.8)
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            return tuple(n.inputs["Base Color"].default_value[:3])
    return (0.8, 0.8, 0.8)


# rupa: mata, kulit, bulu, bentuk kaki
exec(open(__file__.replace("unta.py", "rupa.py")).read())
exec(open(__file__.replace("unta.py", "unta_rupa.py")).read())

BODY.name = "Unta_Badan"
body = join([BODY] + [o for o in parts["body"] if o != BODY], "Unta_Badan")
cargo = join(parts["cargo"], "Unta_Muatan")
sad = join(parts["saddle"], "Unta_Pelana")
# Satu bahan sahaja bagi muatan dan pelana: warna setiap bahan asal dipindah ke warna bucu.
def flatten(o):
    me = o.data
    att = me.color_attributes["Col"]
    for p in me.polygons:
        m = me.materials[p.material_index] if me.materials else None
        if m == FUR:
            continue
        c = base_colour(m)
        for li in p.loop_indices:
            att.data[li].color = (c[0], c[1], c[2], 1.0)
    me.materials.clear()
    me.materials.append(KIT)
    for p in me.polygons:
        p.material_index = 0


for o in (body, cargo, sad):
    if o != body:
        flatten(o)
    print(o.name, "muka", len(o.data.polygons), "bahan", len(o.data.materials))

# nod untuk permainan
seat = bpy.data.objects.new("Tempat_Duduk", None)
scene.collection.objects.link(seat)
seat.parent = rig
seat.parent_type = "BONE"
seat.parent_bone = "hump"
seat.matrix_world = Matrix.Translation(Vector((0, SEAT_Y * S, (seat_z + 0.07) * S)))
rein = bpy.data.objects.new("Tali_Kekang", None)
scene.collection.objects.link(rein)
rein.parent = rig
rein.parent_type = "BONE"
rein.parent_bone = "head"
rein.matrix_world = Matrix.Translation(P(0, -1.46, 2.66))

print("REST_OK")
exec(open(__file__.replace("unta.py", "unta_anim.py")).read())
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=SAVE)
