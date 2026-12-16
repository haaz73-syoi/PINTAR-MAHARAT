"""Animasi unta (dijalankan oleh unta.py selepas rangka siap; berkongsi pemboleh ubahnya).

Arah: unta menghadap -Y, kiri = +X, atas = Z, unit = meter permainan.
- Idle  : bernafas, leher memandang perlahan, ekor mengibas. Kaki kekal.
- Walk  : 'pace' (kaki kanan depan & belakang bersama), dibina daripada laluan tapak:
          tapak yang memijak kekal di tanah (tidak menggelongsor), IK membengkokkan lutut.
- Run   : pace laju dengan saat terapung.
- Kneel : berdiri -> lutut depan ke tanah -> kaki belakang dilipat -> baring.
          Dimainkan terbalik dalam permainan untuk bangun.
Cetak SYNC: jarak satu gelung Walk/Run (untuk Mounts.tsx).
"""
import math

import bpy
from mathutils import Quaternion, Vector

bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
pb = rig.pose.bones
for b in pb:
    b.rotation_mode = "QUATERNION"
rest = {b.name: b.matrix_local.copy() for b in arm.bones}
rest_dir = {b.name: (b.tail_local - b.head_local).normalized() for b in arm.bones}
LEN = {b.name: (b.tail_local - b.head_local).length for b in arm.bones}
ORDER = ["pelvis", "spine", "chest", "hump", "neck1", "neck2", "neck3", "head", "tail1", "tail2"]
for k in LEGS:
    ORDER += [f"top.{k}", f"mid.{k}", f"low.{k}", f"foot.{k}"]
GROUND_PAD = 0.03  # tapak (pad) di bawah sendi hujung kaki 'toe'


def upd():
    bpy.context.view_layer.update()


def set_world(name, q_world, head=None):
    upd()
    b = pb[name]
    h = b.head.copy() if head is None else head
    m = (q_world @ rest[name].to_quaternion()).to_matrix().to_4x4()
    m.translation = h
    b.matrix = m


def aim(name, d, twist=None):
    q = rest_dir[name].rotation_difference(d.normalized())
    set_world(name, q)


def qx(deg):
    return Quaternion((1, 0, 0), math.radians(deg))


def qy(deg):
    return Quaternion((0, 1, 0), math.radians(deg))


def qz(deg):
    return Quaternion((0, 0, 1), math.radians(deg))


def reset():
    for b in pb:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)


def body(pitch=0.0, roll=0.0, dz=0.0, dy=0.0, spine=0.0, neck=(0.0, 0.0, 0.0), head=0.0, tail=(0.0, 0.0),
         yaw_neck=0.0):
    """Badan: pitch (+ hidung turun) & roll (+ condong ke kiri) di pelvis; leher 3 ruas."""
    p0 = rest["pelvis"].to_translation()
    q = qy(roll) @ qx(-pitch)
    set_world("pelvis", q, p0 + Vector((0, dy, dz)))
    set_world("spine", q @ qx(-spine))
    set_world("chest", q @ qx(-spine * 1.5))
    set_world("hump", q @ qx(-spine))
    acc = q
    for i, n in enumerate(("neck1", "neck2", "neck3")):
        acc = acc @ qx(-neck[i]) @ qz(yaw_neck / 3)
        set_world(n, acc)
    set_world("head", acc @ qx(-head))
    set_world("tail1", q @ qx(tail[0]) @ qz(tail[1]))
    set_world("tail2", q @ qx(tail[0] * 1.4) @ qz(tail[1] * 1.6))


def plane_dir(name, ang):
    """Arah dalam satah sisi: ang darjah dari tegak ke bawah, + = ke depan (-Y).
    Komponen X rehat dikekalkan (bahu/pinggul lebih ke tengah daripada kaki)."""
    dx = rest_dir[name].x
    h = math.sqrt(max(0.0, 1 - dx * dx))
    a = math.radians(ang)
    return Vector((dx, -math.sin(a) * h, -math.cos(a) * h))


def rest_angle(name):
    d = rest_dir[name]
    return math.degrees(math.atan2(-d.y, -d.z))


def two_bone(root, target, l1, l2, pole):
    """Sendi tengah bagi rantai dua tulang dari root ke target, membengkok ke arah pole."""
    t = target.copy()
    dv = t - root
    reach = 0.999 * (l1 + l2)
    d = min(dv.length, reach)
    u = dv.normalized()
    a = math.acos(max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    side = (pole - u * pole.dot(u)).normalized()
    j = root + l1 * (math.cos(a) * u + math.sin(a) * side)
    return j, root + u * d


def leg_ik(k, fet, top_shift, foot_ang):
    """Kaki k: tulang atas dihala ke arah sendi tengah rehat + anjakan top_shift (Y),
    kemudian IK dua tulang (mid, low) ke sendi fetlock 'fet'. Lutut depan (carpus) membengkok
    ke depan, buku lali belakang (hock) ke belakang. foot_ang: sudut tapak (darjah, + ke depan)."""
    upd()
    top = pb[f"top.{k}"]
    mid_rest = arm.bones[f"mid.{k}"].head_local
    tgt = mid_rest + Vector((0, top_shift, 0)) + (top.head - arm.bones[f"top.{k}"].head_local)
    aim(f"top.{k}", tgt - top.head)
    upd()
    root = pb[f"mid.{k}"].head.copy()
    pole = Vector((0, -1, 0.15)) if k.endswith("f") else Vector((0, 1, 0.1))
    j, end = two_bone(root, fet, LEN[f"mid.{k}"], LEN[f"low.{k}"], pole)
    aim(f"mid.{k}", j - root)
    aim(f"low.{k}", end - j)
    aim(f"foot.{k}", plane_dir(f"foot.{k}", foot_ang))


FET0 = {k: arm.bones[f"low.{k}"].tail_local.copy() for k in LEGS}   # fetlock rehat
FOOT_REST = {k: rest_angle(f"foot.{k}") for k in LEGS}
# kedudukan 'rumah' tapak: tengah antara kaki kiri & kanan sepasang (pose asal berlangkah)
HOME_Y = {}
for end in ("f", "b"):
    y = (FET0[f"L.{end}"].y + FET0[f"R.{end}"].y) / 2
    HOME_Y[f"L.{end}"] = HOME_Y[f"R.{end}"] = y


def key_all(frame):
    prev = getattr(key_all, "prev", {})
    for n in ORDER:
        b = pb[n]
        q = b.rotation_quaternion.copy()
        if n in prev and prev[n].dot(q) < 0:
            q.negate()
            b.rotation_quaternion = q
        prev[n] = q
        b.keyframe_insert("rotation_quaternion", frame=frame)
    pb["pelvis"].keyframe_insert("location", frame=frame)
    key_all.prev = prev


def bake(name, frames, fn, loop=True):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    for t in rig.animation_data.nla_tracks:
        t.mute = True  # trek lama tidak boleh menimpa pose semasa bake
    rig.animation_data.action = act
    upd()  # nilaian animasi pertama berlaku di sini, bukan pada frame 1
    key_all.prev = {}
    n = frames + 1
    for f in range(n):
        reset()
        fn((f % frames) / frames if loop else f / frames)
        upd()
        key_all(f + 1)
    for t in rig.animation_data.nla_tracks:
        t.mute = False
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 1, act)
    rig.animation_data.action = None
    print(f"anim {name}: {frames} frame")


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- Idle
def idle(u):
    w = 2 * math.pi * u
    body(dz=0.006 * math.sin(2 * w), spine=0.6 * math.sin(2 * w),
         neck=(2.5 * math.sin(w), -1.5 * math.sin(w), 0.0), head=-3 * math.sin(w + 0.6),
         yaw_neck=8 * math.sin(w), tail=(4 * math.sin(3 * w), 14 * math.sin(2 * w)))
    for k in LEGS:
        leg_ik(k, FET0[k], 0.0, FOOT_REST[k])


bake("Idle", 120, idle)


# ---------------------------------------------------------------- Walk / Run (pace)
def gait(D, beta, lift, bob, roll, neck_fwd, neck_pump, head_up, tail):
    """D: jarak satu gelung (dua langkah) dalam meter. beta: bahagian gelung tapak di tanah."""
    stance = D * beta  # jarak tapak bergerak ke belakang semasa memijak

    def foot(k, u):
        # u = 0 tapak mendarat (paling depan)
        ph = (u + (0.0 if k.startswith("R") else 0.5)) % 1.0
        home = HOME_Y[k]
        if ph < beta:  # memijak: bergerak ke belakang pada laju tetap
            y = home - stance / 2 + stance * (ph / beta)
            z = 0.0
            ang = 0.0
        else:          # mengayun: dari belakang ke depan, lengkung licin
            s = (ph - beta) / (1 - beta)
            e = s - math.sin(2 * math.pi * s) / (2 * math.pi)  # mula & akhir pada laju sifar relatif
            y = home + stance / 2 - stance * e
            z = lift * math.sin(math.pi * s) ** 1.5
            ang = (-35 if k.endswith("f") else -25) * math.sin(math.pi * s)
        return y, z, ang, ph

    def pose(u):
        w = 2 * math.pi * u
        # pace: badan berayun ke sisi yang memijak; naik turun dua kali segelung
        body(dz=-bob * math.cos(2 * w) - 0.01, roll=roll * math.sin(w), pitch=0.0,
             neck=(neck_fwd + neck_pump * math.cos(2 * w), -neck_fwd * 0.4, -neck_fwd * 0.3),
             head=head_up - neck_pump * math.cos(2 * w), yaw_neck=0.0,
             tail=(tail[0], tail[1] * math.sin(w)))
        for k in LEGS:
            y, z, ang, ph = foot(k, u)
            f0 = FET0[k]
            fet = Vector((f0.x, y, f0.z + z))
            shift = 0.45 * (y - HOME_Y[k])
            leg_ik(k, fet, shift, FOOT_REST[k] + ang)

    return pose


WALK_F, RUN_F = 34, 20
WALK_D, RUN_D = 2.0 * WALK_F / FPS, 7.0 * RUN_F / FPS   # 2 m/s dan 7 m/s
bake("Walk", WALK_F, gait(WALK_D, 0.62, 0.13, 0.018, 2.5, 4.0, 2.5, -2.0, (8, 10)))
bake("Run", RUN_F, gait(RUN_D, 0.42, 0.30, 0.045, 3.5, 16.0, 4.0, -8.0, (20, 6)))
print(f"SYNC walk_loop_m={WALK_D:.3f} run_loop_m={RUN_D:.3f}")


# ---------------------------------------------------------------- Kneel (berdiri -> baring)
def chain_points(k, angs):
    """Titik sendi (relatif sendi atas) daripada sudut dunia setiap ruas."""
    pts, p = [], Vector((0, 0, 0))
    for n, a in zip((f"top.{k}", f"mid.{k}", f"low.{k}", f"foot.{k}"), angs):
        p = p + plane_dir(n, a) * LEN[n]
        pts.append(p.copy())
    return pts


REST_ANG = {k: [rest_angle(f"{s}.{k}") for s in ("top", "mid", "low", "foot")] for k in LEGS}
# Pose kunci (sudut dunia, darjah, + = ruas menghala ke depan dari sendi atasnya)
KNEEL_F = [10, 72, -62, -150]     # lutut depan di tanah, kaki bawah terlipat ke belakang
COUCH_F = [18, 84, -96, -160]     # baring: lengan depan mendatar ke depan, kaki bawah di bawahnya
COUCH_B = [42, -96, 94, 150]      # baring: peha ke depan, betis ke belakang di tanah, kaki bawah ke depan
KEYS = [  # (t, depan, belakang, leher(3), kepala)
    (0.00, "rest", "rest", (0, 0, 0), 0),
    (0.32, KNEEL_F, "rest", (18, -6, -4), 6),
    (0.62, KNEEL_F, COUCH_B, (6, -10, -6), 2),
    (0.88, COUCH_F, COUCH_B, (-4, -8, -4), -4),
    (1.00, COUCH_F, COUCH_B, (-4, -8, -4), -4),
]


def lerp_angs(a, b, t):
    return [x + (y - x) * t for x, y in zip(a, b)]


def kneel(u):
    for i in range(len(KEYS) - 1):
        t0, *_ = KEYS[i]
        t1, *_ = KEYS[i + 1]
        if t0 <= u <= t1:
            break
    t = smooth((u - t0) / max(1e-6, t1 - t0))
    A, B = KEYS[i], KEYS[i + 1]
    angs = {}
    for k in LEGS:
        j = 1 if k.endswith("f") else 2
        a = REST_ANG[k] if A[j] == "rest" else A[j]
        b = REST_ANG[k] if B[j] == "rest" else B[j]
        angs[k] = lerp_angs(a, b, t)
    neck = tuple(x + (y - x) * t for x, y in zip(A[3], B[3]))
    head = A[4] + (B[4] - A[4]) * t
    # tinggi sendi atas yang diperlukan supaya titik terendah setiap kaki di tanah
    need = {}
    for k in LEGS:
        pts = chain_points(k, angs[k])
        need[k] = -min(p.z for p in pts) + GROUND_PAD
    top0 = {k: arm.bones[f"top.{k}"].head_local for k in LEGS}
    hF = (need["L.f"] + need["R.f"]) / 2
    hB = (need["L.b"] + need["R.b"]) / 2
    yF = (top0["L.f"].y + top0["R.f"].y) / 2
    yB = (top0["L.b"].y + top0["R.b"].y) / 2
    zF = (top0["L.f"].z + top0["R.f"].z) / 2
    zB = (top0["L.b"].z + top0["R.b"].z) / 2
    p0 = rest["pelvis"].to_translation()
    # putaran pada kepala pelvis: z' = zp + dz + dy*sin(phi) + dzr*cos(phi) (phi + hidung turun)
    s = ((hF - hB) - (zF - zB)) / (yF - yB)
    phi = math.asin(max(-0.6, min(0.6, s)))
    dzF = hB - (p0.z + (yB - p0.y) * math.sin(phi) + (zB - p0.z) * math.cos(phi))
    body(pitch=-math.degrees(phi), dz=dzF, neck=neck, head=head, tail=(10 * t if u > 0.6 else 0, 0))
    for k in LEGS:
        for n, a in zip(("top", "mid", "low", "foot"), angs[k]):
            aim(f"{n}.{k}", plane_dir(f"{n}.{k}", a))


bake("Kneel", 75, kneel, loop=False)
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- eksport
rig.animation_data.action = None
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_yup=True, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True, export_apply=False,
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False,
                          export_extras=False, export_cameras=False, export_lights=False)
print("exported", DST)
