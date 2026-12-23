"""RAWI: kuda putih pemilik -> model permainan berangka dan beranimasi.

Input: fail Blender pemilik (RAWI-Kuda-Putih-Menjulang-Lengkap.blend): model statik dalam
pose menjulang, lengkap dengan pelana, sanggurdi dan kekang. Tiada rangka.
Output: public/models/haiwan/kuda.glb
  - 'Kuda_Badan'  : badan, muka, surai, ekor, kuku (satu bahan, warna bucu)
  - 'Kuda_Pelana' : pelana, alas, sanggurdi, tali dada, kekang, ladam (kulit/kain + logam)
Animasi: Idle, Walk (empat rentak), Run (lari pecut/gallop), Rear (menjulang: pose asal pemilik,
dimainkan bila penunggang naik).
Nod kosong: 'Tempat_Duduk' (atas pelana, ikut tulang belakang) dan 'Tali_Kekang' (gelang besi
mulut, ikut kepala).

Cara: rangka dipasang ikut pose menjulang asal (sendi daripada keratan rentas badan), kulit
diberi berat automatik, kemudian rangka dipose berdiri dan pose itu dijadikan pose asas.
Pose menjulang disimpan dan menjadi klip 'Rear'. Rupa model tidak diubah selain itu:
warna bahan dibakar ke warna bucu, bahagian diringankan (decimate). Tali tangan (reins) asal
dibuang kerana tali dilukis oleh permainan (dari mulut ke tangan penunggang / ke tiang).

Guna: python kuda.py -- <kuda.blend> <out.glb> [--save rig.blend]
"""
import math
import re
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SRC, DST = argv[0], argv[1]
SAVE = argv[argv.index("--save") + 1] if "--save" in argv else None
S = 1.1     # skala: bahu (withers) ~1.4 -> ~1.55 m, kuda Arab dewasa
FPS = 30
# model asal menghadap +X; permainan (seperti unta): menghadap -Y, kiri = +X, atas = Z
XF = Matrix.Scale(S, 4) @ Matrix.Rotation(math.radians(-90), 4, "Z")


def P(x, y, z):
    """Koordinat model asal (pose menjulang) -> koordinat permainan."""
    return XF @ Vector((x, y, z))


def base(name):
    return re.sub(r"\.\d{3}$", "", name)


bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)
scene = bpy.context.scene
scene.timeline_markers.clear()   # penanda kamera pada garis masa (studio pemilik)
scene.render.fps = FPS
scene.frame_set(1)

# ---------------------------------------------------------------- bersih + mesh sebenar
for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT") or o.name.startswith(("Lantai", "Reins")):
        bpy.data.objects.remove(o, do_unlink=True)

dg = bpy.context.evaluated_depsgraph_get()
src = [o for o in bpy.data.objects if o.type == "MESH"]
baked = []
for o in src:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.transform(XF @ o.matrix_world)
    baked.append((o.name, me))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
objs = []
for name, me in baked:
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    objs.append(o)
BODY = next(o for o in objs if o.name.startswith("Badan"))

METAL_MATS = {"Loyang tuang", "Besi tempa", "Besi dipalu gelap"}
HORSE_ONLY = ("Badan", "Mata", "Pupil", "Kelopak", "Lubang hidung", "Garis bibir", "Telinga", "Lurah telinga",
              "Jambul", "Surai", "Ekor", "Kuku")


def base_colour(m):
    if m is None or not m.node_tree:
        return (0.8, 0.8, 0.8)
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED":
            return tuple(n.inputs["Base Color"].default_value[:3])
    return (0.8, 0.8, 0.8)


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


FUR = make_mat("Kuda", 0.6, 0.0)
LEATHER = make_mat("Kuda_Kulit", 0.62, 0.0)
METAL = make_mat("Kuda_Logam", 0.38, 0.75)

# ---------------------------------------------------------------- warna -> warna bucu 'Col'
# Bulu badan: atribut 'Warna Bulu' pemilik (per bucu). Bahan lain: warna asasnya.
# Kemudian bahan asal diganti: badan kuda satu bahan; kelengkapan dua (kulit/kain, logam).
for o in objs:
    me = o.data
    fur = me.color_attributes.get("Warna Bulu")
    furv = [tuple(d.color[:3]) for d in fur.data] if fur is not None else None
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    att = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    metal = []
    for p in me.polygons:
        m = me.materials[p.material_index] if me.materials else None
        metal.append(m is not None and m.name in METAL_MATS)
        c = base_colour(m)
        for li in p.loop_indices:
            if furv is not None and m is not None and m.name == "Bulu putih satin":
                c = furv[me.loops[li].vertex_index]
            att.data[li].color = (c[0], c[1], c[2], 1.0)
    me.color_attributes.active_color = att
    me.materials.clear()
    if base(o.name).startswith(HORSE_ONLY):
        me.materials.append(FUR)
        for p in me.polygons:
            p.material_index = 0
    else:
        me.materials.append(LEATHER)
        me.materials.append(METAL)
        for p, mt in zip(me.polygons, metal):
            p.material_index = 1 if mt else 0

# ---------------------------------------------------------------- kaki kanan depan: putar kuku ke depan
# Dalam pose menjulang kaki ini terlipat sehingga hujung kuku menghala ke belakang. Memutarnya
# dengan tulang akan memintal kulit pergelangan (kempis). Jadi bahagian bawah kaki dipusing
# 180 darjah pada paksi tegak tulang keringnya, beransur dari bawah lutut ke atas pergelangan.
def twist_lower_leg():
    axis = P(1.22, -0.2, 0)
    z_top, z_bot = 1.34 * S, 1.16 * S

    def ang(z):
        t = (z_top - z) / (z_top - z_bot)
        t = max(0.0, min(1.0, t))
        return math.pi * t * t * (3 - 2 * t)

    def turn(co, a):
        d = co - Vector((axis.x, axis.y, co.z))
        r = Matrix.Rotation(a, 3, "Z") @ d
        return Vector((axis.x + r.x, axis.y + r.y, co.z))

    me = BODY.data
    n = 0
    for v in me.vertices:
        c = v.co
        if c.z < z_top and (Vector((c.x, c.y)) - Vector((axis.x, axis.y))).length < 0.13 * S:
            v.co = turn(c, ang(c.z))
            n += 1
    for o in objs:
        if o.name.startswith(("Kuku", "Ladam", "Kepala paku")):
            cc = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
            if (Vector((cc.x, cc.y)) - Vector((axis.x, axis.y))).length < 0.13 * S and cc.z < z_top:
                for v in o.data.vertices:
                    v.co = turn(v.co, math.pi)
    me.update()
    print("kaki kanan depan dipusing:", n, "bucu")


twist_lower_leg()

# ---------------------------------------------------------------- ringankan
CNT = {}
for o in objs:
    n = len(o.data.polygons)
    nm = base(o.name)
    ratio = 0.2 if nm.startswith(("Ekor", "Surai", "Jambul")) else (0.3 if nm.startswith(HORSE_ONLY) else 0.12)
    target = 18000 if o == BODY else max(24, min(300, int(n * ratio)))
    CNT[base(o.name).split(" ")[0]] = CNT.get(base(o.name).split(" ")[0], 0) + min(n, target)
    if n > target:
        d = o.modifiers.new("ringan", "DECIMATE")
        d.ratio = target / n
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="ringan")

print('muka ikut jenis', sorted(CNT.items(), key=lambda x: -x[1])[:25])
# ---------------------------------------------------------------- sendi (pose menjulang)
# Diukur pada keratan rentas badan asal (sesi 16 Dis 2026). R = sisi dekat kamera asal (y<0).
J0 = {
    "pelvis": (-0.35, 0, 1.15), "spine": (0.0, 0, 1.25), "chest": (0.35, 0, 1.42),
    "neck1": (0.5, 0, 1.62), "neck2": (0.55, 0, 1.95), "neck3": (0.6, 0, 2.25),
    "head": (0.62, 0, 2.52), "snout": (1.08, 0, 2.36),
    "top.R.b": (-0.30, -0.16, 1.08), "mid.R.b": (-0.03, -0.2, 0.78), "low.R.b": (-0.38, -0.2, 0.52),
    "fet.R.b": (-0.29, -0.2, 0.15), "toe.R.b": (-0.23, -0.2, 0.03),
    "top.L.b": (-0.25, 0.16, 1.1), "mid.L.b": (0.07, 0.2, 0.76), "low.L.b": (-0.24, 0.2, 0.48),
    "fet.L.b": (-0.16, 0.2, 0.15), "toe.L.b": (-0.1, 0.2, 0.03),
    "top.R.f": (0.6, -0.17, 1.58), "mid.R.f": (0.63, -0.22, 1.40), "low.R.f": (1.19, -0.2, 1.38),
    "fet.R.f": (1.21, -0.2, 1.13), "toe.R.f": (1.1, -0.2, 1.02),
    "top.L.f": (0.62, 0.17, 1.6), "mid.L.f": (0.8, 0.22, 1.45), "low.L.f": (1.36, 0.19, 1.51),
    "fet.L.f": (1.47, 0.19, 1.29), "toe.L.f": (1.55, 0.19, 1.17),
    "stir.R": (-0.12, -0.24, 1.47), "stir_end.R": (-0.18, -0.46, 1.03),
    "stir.L": (-0.12, 0.24, 1.47), "stir_end.L": (-0.18, 0.46, 1.03),
}
J = {k: P(*v) for k, v in J0.items()}
SEAT0 = P(-0.13, 0, 1.6)        # tengah lekuk pelana (antara cantle dan pommel)
BIT0 = P(0.97, 0, 2.31)         # gelang besi mulut

# Ekor: garis tengah daripada helaian ekor (keratan ikut tinggi)
tail_v = [v.co for o in objs if o.name.startswith("Ekor") for v in o.data.vertices]
TAIL = []
for z in (1.12, 0.85, 0.55, 0.25):
    pts = [p for p in tail_v if abs(p.z - z * S) < 0.04 * S]
    TAIL.append(sum(pts, Vector()) / len(pts))
TAIL[0] = TAIL[0].lerp(J["pelvis"], 0.15)
LEGS = ["L.f", "R.f", "L.b", "R.b"]

arm = bpy.data.armatures.new("KudaRig")
rig = bpy.data.objects.new("Kuda", arm)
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
bone("tail1", TAIL[0], TAIL[1], "pelvis")
bone("tail2", TAIL[1], TAIL[2], "tail1", True)
bone("tail3", TAIL[2], TAIL[3], "tail2", True)
for k in LEGS:
    par = "chest" if k.endswith("f") else "pelvis"
    bone(f"top.{k}", J[f"top.{k}"], J[f"mid.{k}"], par)
    bone(f"mid.{k}", J[f"mid.{k}"], J[f"low.{k}"], f"top.{k}", True)
    bone(f"low.{k}", J[f"low.{k}"], J[f"fet.{k}"], f"mid.{k}", True)
    bone(f"foot.{k}", J[f"fet.{k}"], J[f"toe.{k}"], f"low.{k}", True)
for s in ("L", "R"):
    bone(f"stir.{s}", J[f"stir.{s}"], J[f"stir_end.{s}"], "spine")
bpy.ops.object.mode_set(mode="OBJECT")
BONES = [b.name for b in arm.bones]

# ---------------------------------------------------------------- kulit (skin)
bpy.ops.object.select_all(action="DESELECT")
BODY.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
weighted = sum(1 for v in BODY.data.vertices if any(g.weight > 0.01 for g in v.groups))
print("badan: bucu berberat", weighted, "/", len(BODY.data.vertices))
# Sanggurdi bukan sebahagian badan
for s in ("L", "R"):
    g = BODY.vertex_groups.get(f"stir.{s}")
    if g:
        BODY.vertex_groups.remove(g)


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (a + ab * t - p).length


def nearest_bone(p, allowed):
    return min(allowed, key=lambda n: seg_dist(p, arm.bones[n].head_local, arm.bones[n].tail_local))


def bind(o, allowed, per_vertex=False):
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


def transfer(o):
    """Berat disalin daripada kulit badan terdekat (pelana, alas, tali dada, surai)."""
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
    mod = o.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    o.parent = rig


HEAD_PARTS = ("Mata", "Pupil", "Kelopak", "Lubang hidung", "Garis bibir", "Telinga", "Lurah telinga",
              "Jambul", "Tali pipi", "Jahitan tali pipi", "Tali rentas kepala", "Pita hidung", "Rivet",
              "Gelang bit", "Batang bit")
STIRRUP = ("Bingkai sanggurdi", "Tapak sanggurdi", "Tali sanggurdi", "Palang cengkaman",
           "Penanda lubang tali", "Gesper sanggurdi")
TRUNK = ["pelvis", "spine", "chest", "neck1"]
FEET = [f"foot.{k}" for k in LEGS]
horse, tack = [BODY], []
for o in objs:
    if o == BODY:
        continue
    nm = base(o.name)
    (horse if nm.startswith(HORSE_ONLY) else tack).append(o)
    if nm.startswith("Ekor"):
        bind(o, ["tail1", "tail2", "tail3"], per_vertex=True)
    elif nm.startswith("Surai"):
        transfer(o)
    elif nm.startswith("Tali bawah rahang"):
        bind(o, ["neck3", "head"], per_vertex=True)
    elif nm.startswith(HEAD_PARTS):
        bind(o, ["head"])
    elif nm.startswith(("Kuku", "Ladam", "Kepala paku")):
        bind(o, FEET)
    elif nm.startswith(STIRRUP):
        c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
        bind(o, ["stir.L" if c.x > 0 else "stir.R"])
    else:
        transfer(o)

# ---------------------------------------------------------------- pose berdiri
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
pb = rig.pose.bones
for b in pb:
    b.rotation_mode = "QUATERNION"
REAR = {b.name: b.matrix_local.copy() for b in arm.bones}     # pose menjulang (rehat asal)
rest_dir = {b.name: (b.tail_local - b.head_local).normalized() for b in arm.bones}
LEN = {b.name: (b.tail_local - b.head_local).length for b in arm.bones}


def upd():
    bpy.context.view_layer.update()


def set_world(name, q_world, head=None):
    upd()
    b = pb[name]
    h = b.head.copy() if head is None else head
    m = (q_world @ REAR[name].to_quaternion()).to_matrix().to_4x4()
    m.translation = h
    b.matrix = m


def aim(name, d):
    set_world(name, rest_dir[name].rotation_difference(d.normalized()))


def sag(ang, dx=0.0):
    """Arah dalam satah sisi: ang darjah dari tegak ke bawah, + = ke depan (-Y)."""
    a = math.radians(ang)
    h = math.sqrt(max(0.0, 1 - dx * dx))
    return Vector((dx, -math.sin(a) * h, -math.cos(a) * h))


def pitch_q(deg):
    """+ = hidung turun (putar pada paksi X: -Y -> -Z)."""
    return Quaternion((1, 0, 0), math.radians(deg))


# Sudut berdiri ruas atas, tengah, bawah (dari tegak ke bawah, + ke depan). Kuku: tapak kuku
# asal sudah rata; kuku belakang menghala ke depan (kekal), kuku depan terlipat menghala ke
# belakang dalam pose menjulang -> diputar 180 darjah pada paksi tegak.
STAND = {"f": [-32, 0, 2], "b": [38, -42, 3]}
STANDS = {k: list(STAND[k[-1]]) for k in LEGS}


def hoof_q(k):
    """Putaran (dunia) yang meletakkan kuku k rata di tanah dengan hujungnya ke depan (-Y).
    Tapak: paksi varians terkecil ladam (menjauhi kuku). Hujung: dari atas kuku ke tapak,
    diunjur pada satah tapak (dinding depan kuku condong, tumit tegak)."""
    side = "dekat" if k.startswith("R") else "jauh"
    end = "Hadapan" if k.endswith("f") else "Belakang"
    shoe = next(o for o in objs if o.name.startswith("Ladam") and end in o.name and side in o.name)
    hoof = next(o for o in objs if o.name.startswith("Kuku") and end in o.name and side in o.name)
    sv = [v.co for v in shoe.data.vertices]
    sc_ = sum(sv, Vector()) / len(sv)
    cov = Matrix(((0.0,) * 3,) * 3)
    for v in sv:
        d = v - sc_
        for i in range(3):
            for j in range(3):
                cov[i][j] += d[i] * d[j]
    # paksi varians terkecil: kuasa songsang ringkas
    n = Vector((0.3, 0.2, 1.0))
    inv = cov.inverted_safe()
    for _ in range(50):
        n = (inv @ n).normalized()
    hv = [v.co for v in hoof.data.vertices]
    hc = sum(hv, Vector()) / len(hv)
    if n.dot(sc_ - hc) < 0:
        n = -n
    top = [v for v in hv if (v - hc).dot(-n) > 0]
    tc = sum(top, Vector()) / len(top)
    t = sc_ - tc
    t = (t - n * t.dot(n)).normalized()
    src = Matrix((t, n.cross(t), n)).transposed()
    tgt = Matrix((Vector((0, -1, 0)), Vector((0, 0, -1)).cross(Vector((0, -1, 0))), Vector((0, 0, -1)))).transposed()
    return (tgt @ src.inverted()).to_quaternion()


FOOT_Q = {k: hoof_q(k) for k in LEGS}
print("putaran kuku:", {k: round(math.degrees(q.angle)) for k, q in FOOT_Q.items()})
PAD = 0.04 * S    # sendi 'toe' di atas tapak ladam


def foot_vec(k):
    n = f"foot.{k}"
    return FOOT_Q[k] @ (arm.bones[n].tail_local - arm.bones[n].head_local)


def leg_points(k):
    pts, p = [], Vector()
    for seg, a in zip(("top", "mid", "low"), STANDS[k]):
        p = p + sag(a) * LEN[f"{seg}.{k}"]
        pts.append(p.copy())
    pts.append(p + foot_vec(k))
    return pts


need = {k: -min(p.z for p in leg_points(k)) + PAD for k in LEGS}
# kaki depan yang lebih panjang: bahunya dicondongkan sedikit lagi supaya lututnya kekal lurus
long_, short_ = sorted(("L.f", "R.f"), key=lambda k: -need[k])
STANDS[long_][0] = -math.degrees(math.acos(math.cos(math.radians(STAND["f"][0])) - (need[long_] - need[short_]) / LEN[f"top.{long_}"]))
print("sudut bahu", long_, round(STANDS[long_][0], 1))
need = {k: -min(p.z for p in leg_points(k)) + PAD for k in LEGS}
hip_h = min(need["L.b"], need["R.b"])   # kaki lebih panjang membengkok sedikit
sh_h = min(need["L.f"], need["R.f"])
p0 = arm.bones["pelvis"].head_local.copy()
hipm = (J["top.L.b"] + J["top.R.b"]) / 2
shm = (J["top.L.f"] + J["top.R.f"]) / 2


def trunk(phi):
    """Putar batang badan (pelvis) phi darjah pada kepala pelvis; pinggul pada tinggi hip_h."""
    q = pitch_q(phi)
    hip = p0 + q @ (hipm - p0)
    sh = p0 + q @ (shm - p0)
    dz = hip_h - hip.z
    return q, dz, sh.z + dz


lo, hi = -20.0, 80.0          # + = hidung turun: bahu makin rendah
for _ in range(60):
    mid = (lo + hi) / 2
    if trunk(mid)[2] > sh_h:
        lo = mid
    else:
        hi = mid
PHI = (lo + hi) / 2
q_trunk, DZ, _ = trunk(PHI)
print(f"pose berdiri: batang badan {PHI:.1f} darjah, pinggul {hip_h:.2f} m, bahu {sh_h:.2f} m")


def stand_body(neck=(2.0, 0.0, 0.0), head=8.0):
    set_world("pelvis", q_trunk, p0 + Vector((0, 0, DZ)))
    set_world("spine", q_trunk)
    set_world("chest", q_trunk)
    acc = q_trunk
    for i, n in enumerate(("neck1", "neck2", "neck3")):
        acc = acc @ pitch_q(neck[i])
        set_world(n, acc)
    set_world("head", acc @ pitch_q(head))
    for n, a in (("tail1", -28), ("tail2", -16), ("tail3", -8)):
        aim(n, sag(a))
    for s in ("L", "R"):
        aim(f"stir.{s}", Vector((0.12 if s == "L" else -0.12, 0, -1)))


stand_body()
def two_bone(root, target, l1, l2, pole):
    dv = target - root
    d = min(dv.length, 0.999 * (l1 + l2))
    u = dv.normalized()
    a = math.acos(max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    side = (pole - u * pole.dot(u)).normalized()
    j = root + l1 * (math.cos(a) * u + math.sin(a) * side)
    return j, root + u * d


for k in LEGS:
    aim(f"top.{k}", sag(STANDS[k][0]))
    upd()
    root = pb[f"mid.{k}"].head.copy()
    pts = leg_points(k)
    fv = foot_vec(k)
    top_head = pb[f"top.{k}"].head
    fet = top_head + pts[2]
    fet.z = PAD - fv.z                         # kuku tepat di tanah
    pole = Vector((0, -1, 0)) if k.endswith("f") else Vector((0, 1, 0))
    j, end = two_bone(root, fet, LEN[f"mid.{k}"], LEN[f"low.{k}"], pole)
    aim(f"mid.{k}", j - root)
    aim(f"low.{k}", end - j)
    set_world(f"foot.{k}", FOOT_Q[k])
upd()
# tengahkan: titik tengah empat kuku di asalan (0, 0)
toes = [pb[f"foot.{k}"].tail for k in LEGS]
c = sum(toes, Vector()) / 4
shift = Vector((-c.x, -c.y, 0))
pb["pelvis"].location = pb["pelvis"].location + (pb["pelvis"].bone.matrix_local.to_3x3().inverted() @ shift)
upd()
print("kuku:", [tuple(round(x, 3) for x in pb[f"foot.{k}"].tail) for k in LEGS])


# nod untuk permainan: kedudukan berdiri = titik asal dibawa oleh tulangnya
def carried(p, bname):
    return pb[bname].matrix @ arm.bones[bname].matrix_local.inverted() @ p


SEAT = carried(SEAT0, "spine")
BIT = carried(BIT0, "head")
# pose menjulang dalam bingkai berdiri: kaki belakang kekal di tempat kaki belakang berdiri
hind_std = (pb["foot.L.b"].tail + pb["foot.R.b"].tail) / 2
hind_rear = (J["toe.L.b"] + J["toe.R.b"]) / 2
REAR_SHIFT = Vector((hind_std.x - hind_rear.x, hind_std.y - hind_rear.y, 0))

# ---------------------------------------------------------------- jadikan pose berdiri pose asas
bpy.ops.object.mode_set(mode="OBJECT")
for o in [x for x in scene.objects if x.type == "MESH"]:
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
        bpy.ops.object.modifier_apply(modifier="Armature")
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
bpy.ops.pose.select_all(action="SELECT")
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode="OBJECT")
for o in [x for x in scene.objects if x.type == "MESH"]:
    mod = o.modifiers.new("Armature", "ARMATURE")
    mod.object = rig


# ---------------------------------------------------------------- rupa (mata, kulit, bulu, surai, ekor)
import os
exec(open(__file__.replace("kuda.py", "rupa.py")).read())
exec(open(__file__.replace("kuda.py", "kuda_rupa.py")).read())


# ---------------------------------------------------------------- gabung
def join(group, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in group:
        o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    return o


body = join(horse, "Kuda_Badan")
tack_obj = join(tack, "Kuda_Pelana")
for o in (body, tack_obj):
    print(o.name, "muka", len(o.data.polygons), "bahan", [m.name for m in o.data.materials])

# nod untuk permainan
seat = bpy.data.objects.new("Tempat_Duduk", None)
scene.collection.objects.link(seat)
seat.parent = rig
seat.parent_type = "BONE"
seat.parent_bone = "spine"
seat.matrix_world = Matrix.Translation(SEAT + Vector((0, 0, 0.05)))
rein = bpy.data.objects.new("Tali_Kekang", None)
scene.collection.objects.link(rein)
rein.parent = rig
rein.parent_type = "BONE"
rein.parent_bone = "head"
rein.matrix_world = Matrix.Translation(BIT)
print("REST_OK")
_anim = __file__.replace("kuda.py", "kuda_anim.py")
if os.path.exists(_anim) and "--noanim" not in argv:
    exec(open(_anim).read())
if SAVE:
    bpy.ops.wm.save_as_mainfile(filepath=SAVE)
