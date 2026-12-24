"""RAWI: gerak warga Madinah. Jalan dan berdiri = cara Hamzah (tools/blender/watak/animate_v2.py, tidak diubah);
di sini ditambah tulang jubah, gerak berbual dan kerja kebun.

Jubah: sepuluh tulang keliling pinggang. Pada setiap bingkai, setiap tulang dibuka keluar cukup-cukup supaya
lutut, betis dan buku lali kekal di dalam kain, kemudian dilicinkan ikut masa dan ikut keliling.

Guna: python -I warga_gerak.py <nama>-rangka.glb <nama>-gerak.glb <nama>.json <animate_v2.py>
"""
import json
import math
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

SRC, DST, INFO, WALKER = sys.argv[1:5]
info = json.load(open(INFO))
code = open(WALKER).read().split("WALK_FRAMES, RUN_FRAMES = ")[0]
sys.argv = ["animate_v2.py", SRC, DST]
exec(compile(code, WALKER, "exec"))  # rangka, pose(), gait(), bake() yang sama dengan Hamzah

MESHES = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in MESHES:  # model tidak perlu dikira semula pada setiap tulang: jauh lebih cepat
    for m in o.modifiers:
        m.show_viewport = False
SKIRT = 10
PIVOT, HEM, BY = info["pinggang"], info["kelim"], info["y"]
RAD = {int(k): v for k, v in info["jejari"].items()}
DIRS = [Vector((math.sin(2 * math.pi * k / SKIRT), -math.cos(2 * math.pi * k / SKIRT), 0)) for k in range(SKIRT)]
SKIRTS = [f"skirt.{k}" for k in range(SKIRT)]
TALI = [b.name for b in rig.data.bones if b.name.startswith("kain.")]  # hujung selendang dan purdah yang tergantung bebas
TIGA = any(n in INFO for n in ("hitam", "purdah", "gading"))  # tiga wanita: berjalan dan berlari tepat seperti Hamzah


def rest_radius(k, z):
    f = max(0.0, min(0.999, (z - HEM) / (PIVOT - HEM))) * 4
    r = RAD[k]
    i = min(int(f), 3)
    a, b = r[i], r[min(i + 1, 3)]
    return a + (b - a) * (f - i)


def leg_points():
    """Titik kaki yang mesti kekal di dalam jubah: (kedudukan, tebal)."""
    out = []
    for s in ("L", "R"):
        h, k, a = pb[f"thigh.{s}"].head.copy(), pb[f"shin.{s}"].head.copy(), pb[f"foot.{s}"].head.copy()
        out += [(h.lerp(k, 0.45), 0.115), (h.lerp(k, 0.75), 0.11), (k + Vector((0, -0.02, 0)), 0.115), (k.lerp(a, 0.35), 0.105),
                (k.lerp(a, 0.7), 0.09), (a + Vector((0, 0, 0.05)), 0.075)]
        f = pb[f"foot.{s}"]
        out.append((f.head.lerp(f.tail, 0.45) + Vector((0, 0, 0.03)), 0.05))
    return out


def shoe_samples():
    """Titik sebenar kasut dan kaki seluar: (tulang, kedudukan rehat), supaya jubah dibuka mengikutnya."""
    o = next(m for m in MESHES if m.name.startswith("L0"))
    name = {g.index: g.name for g in o.vertex_groups}
    m = rig.matrix_world.inverted() @ o.matrix_world
    out = {}
    for v in list(o.data.vertices)[::3]:
        w = sorted(((g.weight, name[g.group]) for g in v.groups), reverse=True)
        if w and w[0][1].startswith(("foot", "shin")):
            out.setdefault(w[0][1], []).append((*(m @ v.co), 1.0))
    return {k: np.array(p) for k, p in out.items()}


SHOES = shoe_samples()


def upright():
    """Pusingan pinggul keliling paksi tegak sahaja: kain jatuh lurus walaupun badan membongkok."""
    q = (pb["hips"].matrix @ rig.data.bones["hips"].matrix_local.inverted()).to_quaternion()
    f = q @ Vector((0, -1, 0))
    return Quaternion((0, 0, 1), math.atan2(f.x, -f.y))


def openings():
    """Sudut (darjah) setiap tulang jubah pada pose sekarang."""
    bpy.context.view_layer.update()
    hips = pb["hips"].matrix @ rig.data.bones["hips"].matrix_local.inverted()
    pts = leg_points()
    out = []
    for k, d0 in enumerate(DIRS):
        d = (upright() @ d0)
        d.z = 0
        d.normalize()
        o = hips @ Vector((0, BY, PIVOT))
        need = 0.0
        for p, r in pts:
            q = p - o
            depth = -q.z
            if depth < 0.12 or p.z < HEM - 0.03:
                continue
            along = q.x * d.x + q.y * d.y
            off = abs(q.x * d.y - q.y * d.x)
            if along <= 0 or off > 0.24:
                continue
            fall = max(0.0, 1 - (off / 0.24) ** 2)
            rr = rest_radius(k, p.z)
            gap = (along + r) * fall ** 0.5 - rr
            if gap > 0:
                need = max(need, math.degrees(math.atan2(rr - 0.15 + gap, depth) - math.atan2(rr - 0.15, depth)))
        out.append(need)
    # kasut dan kaki seluar yang sebenar: dua tulang jubah di kiri kanannya mesti terbuka cukup
    P = np.concatenate([p @ np.array(pb[b].matrix @ rig.data.bones[b].matrix_local.inverted()).T for b, p in SHOES.items()])[:, :3]
    q = P - np.array(hips @ Vector((0, BY, PIVOT)))
    ok = (P[:, 2] > HEM - 0.03) & (-q[:, 2] > 0.12)
    P, q = P[ok], q[ok]
    r, az = np.hypot(q[:, 0], q[:, 1]) + 0.045, np.arctan2(q[:, 1], q[:, 0])
    for k, d0 in enumerate(DIRS):
        d = upright() @ d0
        off = np.degrees(np.abs((az - math.atan2(d.y, d.x) + math.pi) % (2 * math.pi) - math.pi))
        for i in np.nonzero(off < 60)[0]:
            rr = rest_radius(k, P[i, 2])
            gap = r[i] * (1 if off[i] <= 37 else 1 - ((off[i] - 37) / 23) ** 2 * 0.4) - rr
            if gap > 0:
                out[k] = max(out[k], math.degrees(math.atan2(rr - 0.15 + gap, -q[i, 2]) - math.atan2(rr - 0.15, -q[i, 2])))
    return out


def soften(A):
    """Licin ikut masa (gelung) dan keliling, tidak pernah kurang daripada yang diperlukan dengan ketara."""
    A = np.array(A)
    n = len(A)
    peak = np.max([np.roll(A, s, 0) for s in range(-1, 2)], 0)
    ker = np.exp(-0.5 * (np.arange(-4, 5) / 1.8) ** 2)
    ker /= ker.sum()
    T = sum(w * np.roll(peak, s, 0) for w, s in zip(ker, range(-4, 5))) if n > 9 else peak
    side = np.maximum(np.roll(T, 1, 1), np.roll(T, -1, 1))
    T = np.maximum(T, 0.26 * side + 0.15 * T if TIGA else 0.55 * side + 0.25 * T)  # jubah tiga wanita lembut: hanya depan dan belakang terbuka
    return np.maximum(T, A)


def bake2(name, frames, params, poser=None, sway=0.0, kibar=0.8):
    """Seperti bake() Hamzah, ditambah tulang jubah."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    prev, opens = {}, []

    def put(f):
        p = params(2 * math.pi * (f % frames) / frames)
        if poser:
            poser(p)
        elif "hips_dz" in p:
            pose(p, p["hips_dz"])
        else:
            pose(p)
            pose(p, ground_offset())
        bpy.context.view_layer.update()

    for f in range(frames):
        put(f)
        opens.append(openings())
    A = soften(opens)
    for f in range(frames + 1):
        put(f)
        hips_q = upright()
        grip = params(2 * math.pi * (f % frames) / frames).get("grip", (26, 26))
        for s, g in zip(("L", "R"), grip):
            hq = (pb[f"hand.{s}"].matrix @ rig.data.bones[f"hand.{s}"].matrix_local.inverted()).to_quaternion()
            set_world(f"finger.{s}", hq @ Quaternion(Vector(info["genggam"][s]), math.radians(g)))
        for k, d in enumerate(DIRS):
            axis = Vector((0, 0, 1)).cross(d)  # + = kain keluar
            a = A[f % frames][k] + sway * math.sin(2 * math.pi * (f % frames) / frames + k * 0.7)
            set_world(SKIRTS[k], hips_q @ Quaternion(axis, -math.radians(a)))
        for i, n in enumerate(TALI):  # jatuh tegak dan berayun perlahan selepas badan, sentiasa menjauhi dada
            ph = 2 * math.pi * (f % frames) / frames * (2 if name in ("Walk", "Run") else 1)
            a = kibar * (1.15 + math.sin(ph - 1.1 - i * 0.6))
            set_world(n, hips_q @ Quaternion(Vector((0, 0, 1)).cross(Vector((0, -1, 0))), -math.radians(a)) @ Quaternion((0, 1, 0), math.radians(kibar * 0.5 * math.sin(ph / 2 - 0.6))))
        bpy.context.view_layer.update()
        for n in ORDER + ["finger.L", "finger.R"] + SKIRTS + TALI:
            b = pb[n]
            q = b.rotation_quaternion.copy()
            if n in prev and prev[n].dot(q) < 0:
                q.negate()
                b.rotation_quaternion = q
            prev[n] = q
            b.keyframe_insert("rotation_quaternion", frame=f + 1)
        pb["hips"].keyframe_insert("location", frame=f + 1)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 1, act)
    rig.animation_data.action = None
    print(name, frames, "bingkai; bukaan jubah terbesar %.1f darjah" % A.max())


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def keyed(ph, table):
    """Nilai licin antara kunci (bahagian gelung 0..1, nilai...)."""
    u = ph / (2 * math.pi) % 1
    for (a, va), (b, vb) in zip(table, table[1:]):
        if a <= u <= b:
            t = ease((u - a) / (b - a))
            return [x + (y - x) * t for x, y in zip(va, vb)]
    return table[-1][1]


def work_pose(p):
    """Berdiri setempat, badan membongkok di pinggul, lutut sedikit bengkok, lengan dihala bebas.
    arms: kiri/kanan (depan darjah, keluar, siku, silang)."""
    reset()
    lean, knee = p["lean"], p.get("knee", 4)
    drop = (1 - math.cos(math.radians(knee))) * REACH * 0.55
    back = math.sin(math.radians(lean)) * p.get("back", 0.10)
    set_world("hips", euler_q(x=lean * 0.35, z=p.get("turn", 0) * 0.4), Vector((0, back, -drop)))
    set_world("spine", euler_q(x=lean * 0.75, z=p.get("turn", 0) * 0.7))
    set_world("chest", euler_q(x=lean + p.get("breath", 0), z=p.get("turn", 0)))
    set_world("neck", euler_q(x=lean * 0.8 + p.get("nod", 0) * 0.5, z=p.get("look", 0) * 0.5))
    set_world("head", euler_q(x=lean * 0.55 + p.get("nod", 0), z=p.get("look", 0)))
    for s, side in (("L", 1), ("R", -1)):
        set_world(f"shoulder.{s}", euler_q(x=lean, z=p.get("turn", 0)))
        fwd, out, elbow, cross = p[f"arms.{s}"]
        swing_aim(f"upperarm.{s}", fwd, out, side)
        swing_aim(f"forearm.{s}", fwd + elbow, out * 0.5 - cross, side)
        swing_aim(f"hand.{s}", fwd + elbow + p.get("wrist", 0), out * 0.3 - cross, side)
        foot_y = p.get(f"step.{s}", 0.0)
        a = LEG[s]["ankle"]
        leg_ik(s, Vector((a.x * 0.9, a.y + foot_y, a.z)))
        set_world(f"foot.{s}", euler_q(x=0))


def talk(ph):
    b = math.sin(ph)
    # tangan kanan bergerak ketika bercakap, kiri santai di depan
    f, e, n = keyed(ph, [(0, (6, 14, 0)), (0.18, (22, 62, 2)), (0.32, (18, 50, -2)), (0.46, (26, 68, 3)), (0.62, (14, 40, 0)), (0.8, (6, 14, 1)), (1, (6, 14, 0))])
    return {"lean": 1 + 0.6 * b, "breath": 1.2 * b, "nod": n, "look": 5 * b, "turn": 2 * b, "knee": 4,
            "arms.R": (f, 9, e, 10 * ease((e - 14) / 40)), "arms.L": (5, 9, 14 + 2 * b, 4), "wrist": -4}


def fold(ph):
    """Penjaga gerai: kedua-dua tangan bertemu di depan perut."""
    b = math.sin(ph)
    return {"lean": 1.5 + 0.5 * b, "breath": 1.3 * b, "nod": 1.5 * math.sin(ph + 1), "look": 9 * math.sin(ph), "turn": 1.5 * b, "knee": 4,
            "arms.R": (10, 10, 66 + b, 40), "arms.L": (12, 10, 62 + b, 42), "wrist": 4, "grip": (34, 34)}


def hoe(ph):
    """Mencangkul: angkat, hayun turun, tarik."""
    lean, f, e = keyed(ph, [(0, (24, 62, 26)), (0.34, (6, 108, 42)), (0.42, (6, 110, 44)), (0.60, (34, 62, 10)), (0.72, (36, 54, 8)), (1, (24, 62, 26))])
    return {"lean": lean, "nod": 8, "knee": 14 + lean * 0.3, "back": 0.12, "turn": -8,
            "arms.R": (f, 6, e, 20), "arms.L": (f - 12, 6, e + 6, 16), "wrist": 0, "grip": (80, 80), "step.R": 0.10, "step.L": -0.12}


def sort_dates(ph):
    """Menyusun kurma di tikar: membongkok, tangan bergilir."""
    a, b = math.sin(2 * ph), math.sin(2 * ph + math.pi)
    ea, eb_ = ease((a + 1) / 2), ease((b + 1) / 2)
    return {"lean": 60 + 1.5 * math.sin(ph), "nod": -6, "grip": (30 + 35 * ea, 30 + 35 * eb_), "look": 6 * math.sin(ph), "knee": 30, "back": 0.16, "turn": 4 * math.sin(2 * ph),
            "arms.R": (12 + 14 * ea, 8, 16 + 14 * ea, 8 * ea), "arms.L": (12 + 14 * eb_, 8, 16 + 14 * eb_, 8 * eb_), "wrist": -6}


def carry(ph):
    """Memegang bakul di depan, menunggu di tangga."""
    b = math.sin(ph)
    return {"lean": -2 + 0.4 * b, "breath": 1.2 * b, "nod": -16 + 3 * b, "look": 6 * b, "knee": 4,
            "arms.R": (22, 12, 58 + b, 18), "arms.L": (22, 12, 58 + b, 18), "wrist": 10, "grip": (62, 62)}


bake2("Idle", 90, idle_params, sway=0.35)
bake2("Walk", 32, gait(D=1.5, beta=0.58, lift=0.05, bob=0.035, h_mid=0.96, B=18 if TIGA else 15, elbow0=8, elbow1=22, arm_out=9, lean=3, turn=6,
                       sway=2.0, arm_bias=-6, arm_lag=0.04, cross=6, hand_drop=8, hand_in=12, foot_x=0.085), sway=1.4 if TIGA else 0.8, kibar=2.2)
if TIGA:
    bake2("Run", 24, gait(D=3.2, beta=0.30, lift=0.20, bob=0.045, h_mid=0.89, B=40, elbow0=72, elbow1=35, arm_out=10, lean=13, turn=10,
                          arm_bias=-24, sway=1.5, run=True, toe_up=6.0, toe_down=20.0, back=0.1, rise=2.0, fall=1.5, arm_lag=0.03,
                          cross=20, hand_drop=20, hand_in=10, foot_x=0.07), sway=2.0, kibar=6)
bake2("Talk", 150, talk, work_pose, 0.35)
bake2("Fold", 120, fold, work_pose, 0.35)
bake2("Hoe", 66, hoe, work_pose, 0.5)
bake2("Sort", 120, sort_dates, work_pose, 0.4)
bake2("Carry", 120, carry, work_pose, 0.35)
bpy.ops.object.mode_set(mode="OBJECT")
for o in MESHES:
    for m in o.modifiers:
        m.show_viewport = True
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_image_format="AUTO", export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True, export_attributes=True)
print("eksport", DST)
