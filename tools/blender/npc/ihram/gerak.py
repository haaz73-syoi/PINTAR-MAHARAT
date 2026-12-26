"""RAWI: gerak lelaki berihram: berjalan (cara Hamzah), berdiri, berdoa, dan solat sunat dua rakaat yang lengkap.

Rangka, cara berjalan dan alat sendi diambil terus daripada ../../watak/animate_v2.py (tidak diubah).
Dalam solat, jari kaki kekal di tempatnya: lutut turun di depannya, dahi dan tapak tangan sampai ke lantai.
Turutan dan tempoh gerak solat: semakan pemilik.

Guna: python -I gerak.py <nama>-rangka.glb <nama>-gerak.glb <nama>.json Idle,Walk,Doa
Lelaki yang bertawaf: Idle,Walk,Doa. Lelaki yang solat (kedua-dua bahu ditutup): Idle,Doa,Duduk,Solat.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

SRC, DST, INFO = sys.argv[1:4]
KLIP = sys.argv[4].split(",")
info = json.load(open(INFO))
WALKER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "watak", "animate_v2.py")
kod = open(WALKER).read().split("WALK_FRAMES, RUN_FRAMES = ")[0]
sys.argv = ["animate_v2.py", SRC, DST]
exec(compile(kod, WALKER, "exec"))
MESHES = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in MESHES:
    for m in o.modifiers:
        m.show_viewport = False
ALL = ORDER + ["finger.L", "finger.R"]
AL = {s: ((rig.data.bones[f"forearm.{s}"].head_local - rig.data.bones[f"upperarm.{s}"].head_local).length,
          (rig.data.bones[f"hand.{s}"].head_local - rig.data.bones[f"forearm.{s}"].head_local).length) for s in "LR"}
for s in "LR":  # sendi ke sendi
    rest_dir[f"upperarm.{s}"] = (rig.data.bones[f"forearm.{s}"].head_local - rig.data.bones[f"upperarm.{s}"].head_local).normalized()
    rest_dir[f"forearm.{s}"] = (rig.data.bones[f"hand.{s}"].head_local - rig.data.bones[f"forearm.{s}"].head_local).normalized()


def bingkai(d, p):
    d = Vector(d).normalized()
    p = Vector(p)
    p = (p - d * p.dot(d)).normalized()
    return Matrix((d, p, d.cross(p))).transposed()


# arah tapak tangan ketika rehat: genggam memusingkan jari ke arah tapak tangan
TAPAK = {s: Vector(info["genggam"][s]).cross(rest_dir[f"hand.{s}"]).normalized() for s in "LR"}


def lengan(s, wrist, pole, jari, tapak, grip):
    """Dua sendi lengan sampai ke `wrist`, siku ke arah `pole`; jari dan tapak tangan menghala ke arah yang diberi."""
    bpy.context.view_layer.update()
    a = pb[f"upperarm.{s}"].head.copy()
    l1, l2 = AL[s]
    v = Vector(wrist) - a
    d = max(abs(l1 - l2) + 0.02, min(v.length, 0.995 * (l1 + l2)))
    u = v.normalized()
    k = math.acos(max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    p = Vector(pole)
    p = (p - u * p.dot(u)).normalized()
    el = a + l1 * (math.cos(k) * u + math.sin(k) * p)
    w = a + u * d
    aim(f"upperarm.{s}", (el - a).normalized())
    f = (w - el).normalized()
    q0 = rest_dir[f"forearm.{s}"].rotation_difference(f)
    qh = (bingkai(jari, tapak) @ bingkai(rest_dir[f"hand.{s}"], TAPAK[s]).transposed()).to_quaternion()
    # sebahagian pusingan pergelangan dibawa oleh lengan bawah, supaya kulit tidak terpulas di satu tempat
    r = qh @ q0.inverted()
    t = 2 * math.atan2(Vector((r.x, r.y, r.z)).dot(f), r.w)
    t = math.atan2(math.sin(t), math.cos(t))
    set_world(f"forearm.{s}", Quaternion(f, t * 0.55) @ q0)
    set_world(f"hand.{s}", qh)
    set_world(f"finger.{s}", qh @ Quaternion(Vector(info["genggam"][s]), math.radians(grip)))


def letak(p):
    """Satu pose penuh daripada nombor: pinggul, badan, kaki, lengan."""
    reset()
    h = rest["hips"].to_translation()
    set_world("hips", euler_q(x=p["pinggul"]), Vector((0, p["hy"], p["hz"])) - Vector((0, h.y, h.z)))
    set_world("spine", euler_q(x=p["pinggang"]))
    set_world("chest", euler_q(x=p["dada"]))
    set_world("neck", euler_q(x=p["leher"], z=p["toleh"] * 0.45))
    set_world("head", euler_q(x=p["kepala"], z=p["toleh"]))
    for s, side in (("L", 1), ("R", -1)):
        set_world(f"shoulder.{s}", euler_q(x=p["dada"]))
        leg_ik(s, Vector((side * p["kx"], p["ky"], p["kz"])))
        set_world(f"foot.{s}", euler_q(x=p["kaki"]))
        x, y, z = p[f"w{s}"]
        lengan(s, (x, y, z), p[f"p{s}"], p[f"j{s}"], p[f"t{s}"], p[f"g{s}"])


# ---------------------------------------------------------------- ukuran daripada rangka
A0 = LEG["R"]["ankle"]
L1, L2 = LEG["R"]["l1"], LEG["R"]["l2"]
KX = 0.088
HIP_OFF = rest["hips"].to_translation().z - LEG["R"]["hip"].z  # pinggul di atas sendi paha
FY = abs(CONTACT["R"]["toe"].y)
KZ = FY * 0.94                                   # buku lali apabila berdiri di hujung jari kaki
KY = A0.y - FY + 0.02
LUT = 0.058                                      # lutut di lantai (tebal lutut)
KNEE_Y = KY - math.sqrt(L2 ** 2 - (KZ - LUT) ** 2)
BY = rest["hips"].to_translation().y
HEAD = np.array([(rig.matrix_world.inverted() @ MESHES[0].matrix_world @ v.co)[:] + (1,) for v in MESHES[0].data.vertices
                 if any(g.group == MESHES[0].vertex_groups["head"].index and g.weight > 0.9 for g in v.groups)])


def simetri(w, pole, jari, tapak, g):
    m = lambda v: (-v[0], v[1], v[2])  # noqa: E731
    return {"wL": w, "wR": m(w), "pL": pole, "pR": m(pole), "jL": jari, "jR": m(jari), "tL": tapak, "tR": m(tapak), "gL": g, "gR": g}


def berdiri(**k):
    p = dict(hy=BY, hz=rest["hips"].to_translation().z - 0.012, pinggul=0, pinggang=0, dada=1, leher=2, kepala=4, toleh=0, kx=KX, ky=A0.y, kz=A0.z, kaki=0)
    p.update(k)
    return p


SH = rest["upperarm.L"].to_translation()
LENGAN_L = sum(AL["L"])
SISI = simetri((SH.x + 0.115, SH.y - 0.07, SH.z - LENGAN_L * 0.965), (0.3, 1, 0), (0.05, -0.18, -1), (-1, -0.15, 0), 22)
# bersedekap: tangan kanan di atas tangan kiri, di bawah dada
DADA_Y = BY - 0.165
SEDEKAP = {"wL": (0.085, DADA_Y - 0.030, SH.z - 0.375), "wR": (-0.045, DADA_Y - 0.075, SH.z - 0.365), "pL": (1, 0.25, -0.5), "pR": (-1, 0.25, -0.5),
           "jL": (-1, -0.10, 0.02), "jR": (1, -0.02, -0.12), "tL": (0.05, 1, 0.1), "tR": (0.05, 1, 0.1), "gL": 12, "gR": 24}
TELINGA = rest["head"].to_translation().z + 0.035
TAKBIR = simetri((SH.x + 0.055, BY - 0.13, TELINGA - 0.10), (0.9, 0.2, -1), (0.02, -0.12, 1), (0, -1, -0.1), 4)
HZ_LUTUT = LUT + L1 * 0.995 + HIP_OFF
berlutut = berdiri(hy=KNEE_Y + 0.05, hz=HZ_LUTUT, pinggul=6, pinggang=8, dada=12, kepala=14, leher=12, ky=KY, kz=KZ, kaki=84,
                   **simetri((0.20, KNEE_Y - 0.03, LUT + 0.62), (0.8, 0.5, 0), (0, -0.4, -1), (-1, 0, 0), 14))


def rukuk():
    b = 84
    hy, hz = BY + 0.13, rest["hips"].to_translation().z - 0.05
    kn = 0.29 * 2 * 1.03
    return berdiri(hy=hy, hz=hz, pinggul=58, pinggang=80, dada=b, leher=b - 2, kepala=b - 6,
                   **simetri((KX + 0.035, BY - 0.115, kn + 0.075), (1, 0.3, 0), (0.10, -0.35, -1), (-0.25, 1, -0.2), 26))


def duduk(**k):
    hz = KZ + 0.105
    p = berdiri(hy=KNEE_Y + math.sqrt(L1 ** 2 - (hz - HIP_OFF - LUT) ** 2) * 0.985, hz=hz, pinggul=-2, pinggang=2, dada=5, leher=8, kepala=14, ky=KY, kz=KZ, kaki=84,
                **simetri((0.115, KNEE_Y + 0.135, LUT + 0.115), (1, 0.6, 0.1), (-0.02, -1, -0.16), (0, 0, -1), 10))
    p.update(k)
    return p


def sujud():
    t = math.radians(13)
    hy, hz = KNEE_Y + L1 * math.sin(t), LUT + L1 * math.cos(t) + HIP_OFF * 0.4
    p = berdiri(hy=hy, hz=hz, pinggul=70, pinggang=96, dada=112, leher=112, kepala=112, ky=KY, kz=KZ, kaki=84, **simetri((0.2, 0, 0.1), (1, 0, 1), (0, -1, 0), (0, 0, -1), 0))

    def dahi(q):
        letak(q)
        bpy.context.view_layer.update()
        m = np.array(pb["head"].matrix @ rig.data.bones["head"].matrix_local.inverted())
        z = HEAD @ m.T
        i = z[:, 2].argmin()
        return z[i]
    lo, hi = 90.0, 140.0  # badan ditundukkan sehingga dahi sampai ke lantai
    for _ in range(18):
        b = (lo + hi) / 2
        p.update(pinggul=b * 0.64, pinggang=b * 0.86, dada=b, leher=b + 2, kepala=b + 4)
        if dahi(p)[2] > 0.006:
            lo = b
        else:
            hi = b
    y = dahi(p)[1]
    p.update(simetri((0.235, y + 0.135, 0.050), (1, 0.35, 0.55), (-0.05, -1, -0.03), (0, 0, -1), 0))
    print("sujud: badan %.0f darjah, dahi di y %.2f, tangan %.2f" % (b, y, y + 0.135))
    return p


DOA_TANGAN = lambda y, z: simetri((0.125, y, z), (0.7, 0.35, -1), (-0.10, -0.72, 0.62), (0, 0.62, 0.72), 14)  # noqa: E731
S0, S1, S2, S3 = berdiri(**SISI), berdiri(**TAKBIR), berdiri(kepala=15, leher=8, **SEDEKAP), rukuk()
S4, S5, S6, S7 = berdiri(kepala=10, **SISI), berlutut, sujud(), duduk()
S8, S9 = duduk(toleh=-62, kepala=8), duduk(toleh=62, kepala=8)
hip_d = duduk()
SD = duduk(kepala=6, leher=4, **DOA_TANGAN(hip_d["hy"] - 0.30, hip_d["hz"] + 0.40))
RAKAAT = [(6.4, S2), (1.3, S3), (2.7, S3), (1.2, S4), (1.2, S4), (1.0, S5), (0.95, S6), (3.0, S6), (1.1, S7), (1.8, S7), (1.0, S6), (2.8, S6)]
TURUT = [(0, S0), (1.5, S0), (0.9, S1), (0.5, S1), (0.9, S2)] + RAKAAT + [(0.95, S5), (1.35, S2)] + RAKAAT
TURUT += [(1.1, S7), (7.0, S7), (1.0, S8), (1.0, S8), (1.5, S9), (1.0, S9), (0.9, S7), (1.1, SD), (9.0, SD), (1.0, S7), (1.0, S5), (1.3, S0)]
MASA = np.cumsum([t for t, _ in TURUT])


def campur(a, b, k):
    out = {}
    for n in a:
        if isinstance(a[n], (tuple, list)):
            out[n] = tuple(x + (y - x) * k for x, y in zip(a[n], b[n]))
        else:
            out[n] = a[n] + (b[n] - a[n]) * k
    return out


def solat(t):
    i = min(int(np.searchsorted(MASA, t, side="right")), len(MASA) - 1)
    t0, t1 = MASA[i - 1], MASA[i]
    k = (t - t0) / max(t1 - t0, 1e-6)
    p = campur(TURUT[i - 1][1], TURUT[i][1], k * k * k * (k * (6 * k - 15) + 10))
    b = math.sin(t * 2 * math.pi / 3.6)  # nafas
    p["dada"] += 0.7 * b
    return p


def bake3(name, frames, pose_at, every=1):
    if name not in KLIP:
        return
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    prev = {}
    for f in range(0, frames + 1, every):
        pose_at(f % frames)
        bpy.context.view_layer.update()
        for n in ALL:
            b = pb[n]
            q = b.rotation_quaternion.copy()
            if n in prev and prev[n].dot(q) < 0:
                q.negate()
                b.rotation_quaternion = q
            prev[n] = q
            b.keyframe_insert("rotation_quaternion", frame=f + 1)
        pb["hips"].keyframe_insert("location", frame=f + 1)
    for fc in (act.fcurves if hasattr(act, "fcurves") else [c for la in act.layers for st in la.strips for bg in st.channelbags for c in bg.fcurves]):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 1, act)
    rig.animation_data.action = None
    print(name, frames, "bingkai")


def biasa(params, frames, grip=(24, 24)):
    def at(f):
        p = params(2 * math.pi * f / frames)
        if "hips_dz" in p:
            pose(p, p["hips_dz"])
        else:
            pose(p)
            pose(p, ground_offset())
        bpy.context.view_layer.update()
        for s, g in zip("LR", grip):
            q = (pb[f"hand.{s}"].matrix @ rig.data.bones[f"hand.{s}"].matrix_local.inverted()).to_quaternion()
            set_world(f"finger.{s}", q @ Quaternion(Vector(info["genggam"][s]), math.radians(g)))
    return at


def doa(ph):
    b = math.sin(ph)
    return berdiri(dada=0.5 + 0.8 * b, kepala=-3 + 3 * math.sin(ph + 1), leher=-1, toleh=2 * math.sin(ph), **DOA_TANGAN(BY - 0.32, SH.z - 0.235 + 0.006 * b))


def duduk_doa(ph):
    b = math.sin(ph)
    return dict(SD, dada=5 + 0.8 * b, kepala=5 + 3 * math.sin(ph + 1))


JUMLAH = int(math.ceil(MASA[-1] * 30 / 10) * 10)
MASA = MASA * (JUMLAH / 30 / MASA[-1])
bake3("Idle", 90, biasa(idle_params, 90))
bake3("Walk", 32, biasa(gait(D=1.5, beta=0.60, lift=0.045, bob=0.030, h_mid=0.965, B=13, elbow0=9, elbow1=15, arm_out=8, lean=2, turn=5,
                             sway=1.8, arm_bias=-3, arm_lag=0.04, cross=6, hand_drop=6, hand_in=8, foot_x=0.085), 32))
bake3("Doa", 150, lambda f: letak(doa(2 * math.pi * f / 150)), 2)
bake3("Duduk", 150, lambda f: letak(duduk_doa(2 * math.pi * f / 150)), 2)
bake3("Solat", JUMLAH, lambda f: letak(solat(f / 30)), 5)
bpy.ops.object.mode_set(mode="OBJECT")
for o in MESHES:
    for m in o.modifiers:
        m.show_viewport = True
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_image_format="AUTO", export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True, export_attributes=True)
print("eksport", DST, "| solat", JUMLAH, "bingkai")
