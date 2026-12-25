"""RAWI: Barq, kuda perang pemilik -> model permainan berangka dan beranimasi.

Input: RAWI-Barq.blend pemilik (kuda coklat berbelang putih, alas hijau bersulam, pelana kulit).
Output: public/models/haiwan/barq.glb, dengan nama mesh, bahan, tulang dan nod yang sama seperti
kuda.glb supaya permainan memakainya tanpa kod khas:
  - 'Kuda_Badan'  : badan, muka, telinga, kuku, surai, ekor
  - 'Kuda_Pelana' : alas, pelana, sanggurdi, tali dada, kekang, ladam
Animasi: Idle, Walk, Run, Rear daripada kuda_anim.py (sama seperti kuda putih). Pose menjulang
ialah putaran tulang kuda putih, dipindahkan ke badan Barq; tapak belakangnya kekal di tanah.

Tali kekang asal (kendali) dibuang kerana permainan melukisnya dari mulut ke tangan penunggang.

Dengan --putih: badan, surai, ekor, pelana dan gerak yang sama, berbulu putih bersih (kuda-putih.glb;
pemilik, 25 Dis 2026: "copy cara nak buat kuda warna coklat tu, apply dekat kuda warna putih").

Guna: python barq.py -- <RAWI-Barq.blend> <out.glb> [--putih] [--save rig.blend] [--noanim]
"""
import math
import os
import re
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SRC, DST = argv[0], argv[1]
SAVE = argv[argv.index("--save") + 1] if "--save" in argv else None
PUTIH = "--putih" in argv
HERE = os.path.dirname(os.path.abspath(__file__))
S = 1.022        # tempat duduknya setinggi tempat duduk kuda putih (1.68 m)
FPS = 30
XF = Matrix.Scale(S, 4) @ Matrix.Rotation(math.radians(-90), 4, "Z")   # +X -> -Y (hadapan)


def P(x, y, z):
    return XF @ Vector((x, y, z))


def base(name):
    return re.sub(r"\.\d{3}$", "", name)


bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)
scene = bpy.context.scene
scene.timeline_markers.clear()
scene.render.fps = FPS

# ---------------------------------------------------------------- bahagian yang dipakai
DROP = ("Cyclorama", "Tali kendali", "Kelim kendali", "Ikatan kendali", "Surai", "Jambul", "Ekor",
        "Bebola mata", "Iris", "Pupil", "Pantulan", "Kelopak", "Orbit", "Bulu mata", "Lubang tali")
HORSE_ONLY = ("BARQ", "Bibir", "Garis mulut", "Garis mahkota", "Kuku", "Lubang hidung", "Sayap hidung", "Telinga")
METAL_MATS = {"17   Loyang", "18   Ladam"}
# mata: tempatnya diambil sebelum bahagian asalnya dibuang
EYES = []
for o in bpy.data.objects:
    if o.type == "MESH" and o.name.startswith("Iris"):
        EYES.append(XF @ (sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)))
dada = next(o for o in bpy.data.objects if o.name.startswith("BARQ") and o.type == "MESH")
pig = dada.data.color_attributes["Pigmen"].data
KD = KDTree(len(dada.data.vertices))
for i, v in enumerate(dada.data.vertices):
    KD.insert(XF @ v.co, i)
KD.balance()
PIG = [tuple(d.color[:3]) for d in pig]

for o in list(bpy.data.objects):
    if o.type != "MESH" or o.name.startswith(DROP):
        if o.type != "ARMATURE":
            bpy.data.objects.remove(o, do_unlink=True)
        continue
    for m in list(o.modifiers):         # pose berdiri asal (tanpa lompatan), permukaan tanpa pembahagian
        if m.type in ("ARMATURE", "SUBSURF", "BEVEL"):
            o.modifiers.remove(m)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
baked = []
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.transform(XF)
    baked.append((o.name, me))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
objs = []
for name, me in baked:
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    objs.append(o)
BODY = next(o for o in objs if o.name.startswith("BARQ"))


# ---------------------------------------------------------------- sanggurdi dipendekkan
# Dalam permainan kaki penunggang lebih tinggi dan ke depan. Tali dipendekkan supaya, apabila sanggurdi
# berayun ke depan (mounts.ts, STIRRUP_SWING), tapaknya tepat di bawah kaki; besinya dipusing menghadap kaki.
UP, IN, TOP, IRON_TOP = 0.136 * S, 0.05 * S, 1.6 * S, 1.073 * S
for o in objs:
    n = base(o.name)
    if n.startswith(("Sanggurdi", "Tapak sanggurdi", "Sambungan")):
        for sd in (1, -1):
            mid = P(0.121, 0.44 * sd, 0)
            r = Matrix.Rotation(math.radians(55 * sd), 3, "Z")
            for v in o.data.vertices:
                if v.co.x * sd > 0:
                    d = r @ Vector((v.co.x - mid.x, v.co.y - mid.y, 0))
                    v.co = Vector((mid.x + d.x - IN * sd, mid.y + d.y, v.co.z + UP))
    elif n.startswith(("Kulit sanggurdi", "Jahitan kulit", "Gesper kulit")):
        for v in o.data.vertices:
            k = (TOP - v.co.z) / (TOP - IRON_TOP)
            v.co.x -= math.copysign(IN * k, v.co.x)
            v.co.z += UP * k

# Pelana dirapatkan ke badan di tempat kaki penunggang (jubah menutup kulitnya, bukan ditembusi).
# Setiap lapisan dikecilkan jaraknya dari badan, jadi susunan lapisan kekal.
CLOSE = 0.68
wall = BVHTree.FromPolygons([v.co.copy() for v in BODY.data.vertices], [tuple(f.vertices) for f in BODY.data.polygons])


def ramp(x, a, b):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


for o in objs:
    if base(o.name).startswith(HORSE_ONLY + ("Sanggurdi", "Tapak sanggurdi", "Sambungan", "Tali dada", "Kelim dada")):
        continue
    strap = base(o.name).startswith(("Kulit sanggurdi", "Jahitan kulit", "Gesper kulit"))
    for v in o.data.vertices:
        ahead = -v.co.y
        w = ramp(ahead, -0.2, 0.02) * (1 - ramp(ahead, 0.42, 0.62)) * ramp(v.co.z, 0.98, 1.12) * (1 - ramp(v.co.z, 1.56, 1.7))
        if strap:       # hujung bawahnya kekal pada besi sanggurdi
            w *= ramp(v.co.z, 1.24, 1.46)
        if w <= 0 or abs(v.co.x) < 0.05:
            continue
        sd = math.copysign(1, v.co.x)
        hit = wall.ray_cast(Vector((2 * sd, v.co.y, v.co.z)), Vector((-sd, 0, 0)))[0]
        gap = abs(v.co.x) - abs(hit.x) if hit else 0
        if 0 < gap < 0.2:
            v.co.x -= sd * gap * CLOSE * w


def make_mat(name, rough, metallic):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = [n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metallic
    vc = m.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    m.node_tree.links.new(vc.outputs["Color"], bs.inputs["Base Color"])
    return m


FUR = make_mat("Kuda", 0.5, 0.0)
LEATHER = make_mat("Kuda_Kulit", 0.58, 0.0)
METAL = make_mat("Kuda_Logam", 0.34, 0.75)
TINT = {}        # warna bahan asal setiap objek (telinga ada dua bahan: luar dan dalam)
for o in objs:
    me = o.data
    cols = [tuple(m.diffuse_color[:3]) for m in me.materials]
    metal = any(m.name in METAL_MATS for m in me.materials)
    TINT[o] = cols
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    att = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for p in me.polygons:
        c = cols[min(p.material_index, len(cols) - 1)]
        for li in p.loop_indices:
            att.data[li].color = (*c, 0.0)
    me.color_attributes.active_color = att
    me.materials.clear()
    if base(o.name).startswith(HORSE_ONLY):
        me.materials.append(FUR)
    else:
        me.materials.append(LEATHER)
        me.materials.append(METAL)
    idx = 1 if metal and not base(o.name).startswith(HORSE_ONLY) else 0
    for p in me.polygons:
        p.material_index = idx

# ---------------------------------------------------------------- ringankan
KEEP = {"BARQ": 21000, "Alas pelana": 3000, "Duduk": 1500, "Kepak kulit": 2200, "Telinga": 420, "Kuku": 260,
        "Sanggurdi": 300, "Tenunan melintang": 60, "Tenunan memanjang": 90, "Kelim luar": 180, "Tali perut": 170,
        "Lubang hidung": 200, "Sayap hidung": 200, "Pita dahi": 220, "Kekang hidung": 220, "Busur pelana": 260,
        "Penyandar": 260, "Ladam": 110, "Kusyen lutut": 160, "Tali dada": 200, "Tali pipi": 150, "Bibir": 140,
        "Garis mulut": 120, "Cincin": 120, "Loket": 90, "Roset loyang": 60, "Kulit sanggurdi": 150, "Jahitan": 110}
for o in objs:
    me = o.data
    tri = sum(len(p.vertices) - 2 for p in me.polygons)
    want = next((n for k, n in KEEP.items() if o.name.startswith(k)), 34)
    if tri > want:
        d = o.modifiers.new("ringan", "DECIMATE")
        d.ratio = want / tri
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
            bpy.ops.object.modifier_apply(modifier="ringan")
    for p in o.data.polygons:
        p.use_smooth = True

# ---------------------------------------------------------------- rangka (nama tulang seperti kuda putih)
NECK = [(0.76, 0, 1.33), (0.86, 0, 1.56), (0.96, 0, 1.75), (1.10, 0, 1.90)]   # sendi pertama rendah: tekak tidak berlipat bila leher turun
J = {"pelvis": (-0.55, 0, 1.34), "spine": (-0.18, 0, 1.31), "chest": (0.22, 0, 1.31),
     "neck1": NECK[0], "neck2": NECK[1], "neck3": NECK[2], "head": NECK[3], "snout": (1.53, 0, 1.42),
     "tail1": (-0.88, 0, 1.42), "tail2": (-1.059, 0, 1.18), "tail3": (-1.12, 0, 0.82), "tail_end": (-1.2, 0, 0.45)}
for s, y in (("L", 1), ("R", -1)):
    for seg, (x, z) in zip(("top", "mid", "low", "fet", "toe"),
                           ((0.676, 1.172), (0.507, 0.867), (0.55, 0.513), (0.526, 0.201), (0.653, 0.015))):
        J[f"{seg}.{s}.f"] = (x, 0.155 * y, z)
    for seg, (x, z) in zip(("top", "mid", "low", "fet", "toe"),
                           ((-0.635, 1.34), (-0.522, 0.968), (-0.779, 0.615), (-0.72, 0.2), (-0.588, 0.015))):
        J[f"{seg}.{s}.b"] = (x, 0.165 * y, z)
J = {k: P(*v) for k, v in J.items()}
LEGS = ["L.f", "R.f", "L.b", "R.b"]
arm = bpy.data.armatures.new("KudaRig")
rig = bpy.data.objects.new("Kuda", arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, h, t, parent=None, connect=False):
    b = arm.edit_bones.new(name)
    b.head, b.tail, b.roll = h, t, 0
    if parent:
        b.parent = arm.edit_bones[parent]
        b.use_connect = connect


chain = ["pelvis", "spine", "chest", "neck1", "neck2", "neck3", "head", "snout"]
for i, n in enumerate(chain[:-1]):
    bone(n, J[n], J[chain[i + 1]], chain[i - 1] if i else None, i > 0)
bone("tail1", J["tail1"], J["tail2"], "pelvis")
bone("tail2", J["tail2"], J["tail3"], "tail1", True)
bone("tail3", J["tail3"], J["tail_end"], "tail2", True)
for k in LEGS:
    bone(f"top.{k}", J[f"top.{k}"], J[f"mid.{k}"], "chest" if k.endswith("f") else "pelvis")
    bone(f"mid.{k}", J[f"mid.{k}"], J[f"low.{k}"], f"top.{k}", True)
    bone(f"low.{k}", J[f"low.{k}"], J[f"fet.{k}"], f"mid.{k}", True)
    bone(f"foot.{k}", J[f"fet.{k}"], J[f"toe.{k}"], f"low.{k}", True)
for s, y in (("L", 1), ("R", -1)):
    h = P(0.10, 0.33 * y, 1.58)          # kuda_anim menghala sanggurdi ke (±0.12, 0, -1)
    bone(f"stir.{s}", h, h + Vector((0.12 * y, 0, -1)).normalized() * 0.55, "spine")
bpy.ops.object.mode_set(mode="OBJECT")
BONES = [b.name for b in arm.bones]
print("paksi X tulang spine", [round(x, 3) for x in arm.bones["spine"].x_axis])
SEAT = P(-0.01, 0, 1.645)
BIT = P(1.42, 0, 1.455)

# ---------------------------------------------------------------- kulit (skin)
bpy.ops.object.select_all(action="DESELECT")
BODY.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
print("badan: bucu berberat", sum(1 for v in BODY.data.vertices if any(g.weight > 0.01 for g in v.groups)),
      "/", len(BODY.data.vertices))
for s in ("L", "R"):
    BODY.vertex_groups.remove(BODY.vertex_groups[f"stir.{s}"])


def ease_joint(centre, radius, times):
    """Meratakan berat di sekeliling satu sendi supaya kulit melentur, bukan berlipat."""
    me = BODY.data
    near = [[] for _ in me.vertices]
    for e in me.edges:
        a, b = e.vertices
        near[a].append(b)
        near[b].append(a)
    w = [{g.group: g.weight for g in v.groups if g.weight > 1e-4} for v in me.vertices]
    ids = [(v.index, 1 - (v.co - centre).length / radius) for v in me.vertices if (v.co - centre).length < radius]
    for _ in range(times):
        new = {}
        for i, k in ids:
            k = min(1.0, k * 2.5) * 0.6
            m = {g: x * (1 - k) for g, x in w[i].items()}
            for j in near[i]:
                for g, x in w[j].items():
                    m[g] = m.get(g, 0) + x * k / len(near[i])
            new[i] = m
        for i, m in new.items():
            w[i] = m
    for i, _ in ids:
        top = sorted(w[i].items(), key=lambda t: -t[1])[:4]
        total = sum(x for _, x in top)
        for g in [g.group for g in me.vertices[i].groups]:
            BODY.vertex_groups[g].remove([i])
        for g, x in top:
            BODY.vertex_groups[g].add([i], x / total, "REPLACE")


ease_joint(J["neck1"], 0.42, 10)
ease_joint(J["head"], 0.24, 12)


def attach(o):
    o.modifiers.new("Armature", "ARMATURE").object = rig
    o.parent = rig


def bind(o, allowed):
    c = sum((v.co for v in o.data.vertices), Vector()) / max(1, len(o.data.vertices))

    def far(n):
        a, b = arm.bones[n].head_local, arm.bones[n].tail_local
        t = max(0.0, min(1.0, (c - a).dot(b - a) / (b - a).length_squared))
        return (a.lerp(b, t) - c).length
    o.vertex_groups.new(name=min(allowed, key=far)).add(range(len(o.data.vertices)), 1.0, "REPLACE")
    attach(o)


def transfer(o):
    """Berat disalin daripada kulit badan terdekat."""
    for n in BONES:
        o.vertex_groups.new(name=n)
    m = o.modifiers.new("dt", "DATA_TRANSFER")
    m.object = BODY
    m.use_vert_data = True
    m.data_types_verts = {"VGROUP_WEIGHTS"}
    m.vert_mapping = "POLYINTERP_NEAREST"
    m.layers_vgroup_select_src = "ALL"
    m.layers_vgroup_select_dst = "NAME"
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
        bpy.ops.object.modifier_apply(modifier=m.name)
    attach(o)


STIRRUP = ("Sanggurdi", "Tapak sanggurdi", "Kulit sanggurdi", "Sambungan", "Jahitan kulit", "Gesper kulit")
SADDLE = ("Duduk", "Busur", "Penyandar", "Pinggir sadel", "Alas", "Kepak", "Kusyen", "Tenunan", "Sulaman",
          "Sempadan", "Mata sulaman", "Paku tempa", "Roset loyang", "Tengah", "Kelim luar", "Jahitan")
horse, tack = [BODY], []
for o in objs:
    if o == BODY:
        continue
    n, c = base(o.name), sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
    (horse if n.startswith(HORSE_ONLY) else tack).append(o)
    if n.startswith(("Kuku", "Ladam", "Garis mahkota", "Paku")) and not n.startswith("Paku tempa"):
        bind(o, [f"foot.{k}" for k in LEGS])
    elif n.startswith(STIRRUP):
        bind(o, ["stir.L" if c.x > 0 else "stir.R"])
    elif c.y < P(1.02, 0, 0).y:         # semua di depan leher: kekang, bibir, hidung, telinga
        bind(o, ["head"])
    elif n.startswith(("Tali dada", "Kelim dada", "Rivet dada", "Loket", "Mata loket")):
        bind(o, ["chest"])
    elif n.startswith(SADDLE):
        bind(o, ["spine"])              # pelana keras: tidak melentur bila bahu bergerak
    else:
        transfer(o)

exec(open(os.path.join(HERE, "rupa.py")).read())
exec(open(os.path.join(HERE, "barq_rupa.py")).read())


# ---------------------------------------------------------------- gabung
def join(group, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in group:
        o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    print(name, "segi tiga", sum(len(p.vertices) - 2 for p in o.data.polygons), [m.name for m in o.data.materials])


join(horse, "Kuda_Badan")
join(tack, "Kuda_Pelana")
for name, b, at in (("Tempat_Duduk", "spine", SEAT + Vector((0, 0, 0.05))), ("Tali_Kekang", "head", BIT)):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.parent, e.parent_type, e.parent_bone = rig, "BONE", b
    e.matrix_world = Matrix.Translation(at)

# ---------------------------------------------------------------- pose menjulang kuda putih -> Barq
# Putaran setiap tulang (dunia, berdiri -> menjulang) yang diukur pada kuda.glb: w, x, y, z.
TURN = {
    "pelvis": (0.95954, -0.28157, 0, 0), "spine": (0.95954, -0.28157, 0, 0), "chest": (0.95954, -0.28157, 0, 0),
    "neck1": (0.95448, -0.29827, 0, 0), "neck2": (0.95448, -0.29827, 0, 0), "neck3": (0.95448, -0.29827, 0, 0),
    "head": (0.93135, -0.36413, 0, 0),
    "top.L.f": (0.63934, -0.75141, -0.10368, -0.12605), "mid.L.f": (0.63913, -0.7616, 0.08973, -0.05845),
    "low.L.f": (0.98888, -0.12847, 0.00045, -0.07491), "foot.L.f": (0.98754, 0.1328, -0.0161, -0.08288),
    "top.R.f": (0.9281, -0.34403, 0.12073, 0.07544), "mid.R.f": (0.74319, -0.66888, -0.01388, -0.00875),
    "low.R.f": (0.99737, -0.07108, 0.00154, -0.0144), "foot.R.f": (0.99952, 0.02836, -0.00026, -0.01266),
    "tail1": (0.99257, 0.12169, 0, 0), "tail2": (0.99917, -0.04072, 0, 0), "tail3": (0.98489, 0.17177, 0, 0),
    "stir.L": (1, 0, 0, 0), "stir.R": (1, 0, 0, 0),
}
PELVIS_MOVE = Vector((0, 0.1016, -0.1322))
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
pb = rig.pose.bones
for b in pb:
    b.rotation_mode = "QUATERNION"


def turn(n, q, head=None):
    bpy.context.view_layer.update()
    m = (q @ arm.bones[n].matrix_local.to_quaternion()).to_matrix().to_4x4()
    m.translation = pb[n].head.copy() if head is None else head
    pb[n].matrix = m


def aim_at(n, d):
    r = arm.bones[n].tail_local - arm.bones[n].head_local
    turn(n, r.rotation_difference(d))


turn("pelvis", Quaternion(TURN["pelvis"]), arm.bones["pelvis"].head_local + PELVIS_MOVE)
for n in BONES:
    if n in TURN and n != "pelvis":
        turn(n, Quaternion(TURN[n]))
for k in ("L.b", "R.b"):                # kaki belakang: tapak kekal di tempat ia berdiri
    aim_at(f"top.{k}", arm.bones[f"mid.{k}"].head_local + PELVIS_MOVE * 0.6 - pb[f"top.{k}"].head)
    bpy.context.view_layer.update()
    a, c = pb[f"mid.{k}"].head.copy(), arm.bones[f"low.{k}"].tail_local
    l1, l2 = arm.bones[f"mid.{k}"].length, arm.bones[f"low.{k}"].length
    d = min((c - a).length, 0.999 * (l1 + l2))
    u = (c - a).normalized()
    w = math.acos(max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    side = Vector((0, 1, 0.1))
    side = (side - u * side.dot(u)).normalized()
    j = a + l1 * (math.cos(w) * u + math.sin(w) * side)
    aim_at(f"mid.{k}", j - a)
    aim_at(f"low.{k}", a + u * d - j)
    turn(f"foot.{k}", Quaternion())
bpy.context.view_layer.update()
REAR = {b.name: b.matrix.copy() for b in pb}
REAR_SHIFT = Vector()
for k in LEGS:
    print("menjulang", k, [round(x, 2) for x in pb[f"foot.{k}"].tail])
for b in pb:
    b.matrix_basis = Matrix()
bpy.ops.object.mode_set(mode="OBJECT")
if "--noanim" not in argv:
    exec(open(os.path.join(HERE, "kuda_anim.py")).read())
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=SAVE)
