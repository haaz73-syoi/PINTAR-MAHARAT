"""Animasi kuda (dijalankan oleh kuda.py selepas pose berdiri dijadikan pose asas; berkongsi
pemboleh ubahnya: rig, arm, LEGS, REAR, REAR_SHIFT, FPS, DST, S).

Arah: kuda menghadap -Y, kiri = +X, atas = Z, unit = meter permainan.
- Idle : bernafas, kepala dan leher bergerak perlahan, ekor mengibas.
- Walk : jalan empat rentak (kiri belakang, kiri depan, kanan belakang, kanan depan).
- Run  : lari pecut (gallop) kaki depan kanan mendahului, dengan saat terapung.
- Rear : berdiri -> pose menjulang asal pemilik -> kaki depan mengayun -> turun semula.
Tapak yang memijak kekal di tanah (tidak menggelongsor); IK membengkokkan sendi.
Cetak SYNC: jarak satu gelung Walk/Run (untuk mounts.ts).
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


def hier(names):
    """Ibu bapa dahulu."""
    out = []
    def depth(n):
        d, b = 0, arm.bones[n]
        while b.parent:
            d, b = d + 1, b.parent
        return d
    return sorted(names, key=depth)


ORDER = hier([b.name for b in arm.bones])


def upd():
    bpy.context.view_layer.update()


def set_world(name, q_world, head=None):
    upd()
    b = pb[name]
    h = b.head.copy() if head is None else head
    m = (q_world @ rest[name].to_quaternion()).to_matrix().to_4x4()
    m.translation = h
    b.matrix = m


def aim(name, d):
    set_world(name, rest_dir[name].rotation_difference(d.normalized()))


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


def stirrups(swing=0.0):
    for s in ("L", "R"):
        aim(f"stir.{s}", Vector((0.12 if s == "L" else -0.12, swing, -1)))


def body(pitch=0.0, roll=0.0, dz=0.0, dy=0.0, spine=0.0, neck=(0.0, 0.0, 0.0), head=0.0,
         tail=(0.0, 0.0), yaw_neck=0.0):
    """Badan: pitch (+ hidung turun) & roll (+ condong ke kiri) di pelvis; leher 3 ruas."""
    p0 = rest["pelvis"].to_translation()
    q = qy(roll) @ qx(pitch)
    set_world("pelvis", q, p0 + Vector((0, dy, dz)))
    set_world("spine", q @ qx(spine))
    set_world("chest", q @ qx(spine * 1.5))
    acc = q @ qx(spine * 1.5)
    for i, n in enumerate(("neck1", "neck2", "neck3")):
        acc = acc @ qx(neck[i]) @ qz(yaw_neck / 3)
        set_world(n, acc)
    set_world("head", acc @ qx(head))
    for i, n in enumerate(("tail1", "tail2", "tail3")):
        set_world(n, q @ qx(tail[0] * (1 + 0.4 * i)) @ qz(tail[1] * (1 + 0.6 * i)))
    stirrups()


def plane_dir(name, ang):
    """Arah dalam satah sisi: ang darjah dari tegak ke bawah, + = ke depan (-Y).
    Komponen X rehat dikekalkan."""
    dx = rest_dir[name].x
    h = math.sqrt(max(0.0, 1 - dx * dx))
    a = math.radians(ang)
    return Vector((dx, -math.sin(a) * h, -math.cos(a) * h))


def two_bone(root, target, l1, l2, pole):
    dv = target - root
    d = min(dv.length, 0.999 * (l1 + l2))
    u = dv.normalized()
    a = math.acos(max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    side = (pole - u * pole.dot(u)).normalized()
    j = root + l1 * (math.cos(a) * u + math.sin(a) * side)
    return j, root + u * d


def leg_ik(k, fet, top_shift, flex):
    """Kaki k: tulang atas dihala ke sendi tengah rehat + anjakan top_shift (Y), kemudian IK dua
    tulang ke sendi fetlock 'fet'. Lutut depan (carpus) membengkok ke depan, hock ke belakang.
    flex: kuku dilipat (darjah, + tapak menghala ke belakang)."""
    upd()
    top = pb[f"top.{k}"]
    mid_rest = arm.bones[f"mid.{k}"].head_local
    tgt = mid_rest + Vector((0, top_shift, 0)) + (top.head - arm.bones[f"top.{k}"].head_local)
    aim(f"top.{k}", tgt - top.head)
    upd()
    root = pb[f"mid.{k}"].head.copy()
    pole = Vector((0, -1, 0.1)) if k.endswith("f") else Vector((0, 1, 0.1))
    j, end = two_bone(root, fet, LEN[f"mid.{k}"], LEN[f"low.{k}"], pole)
    aim(f"mid.{k}", j - root)
    aim(f"low.{k}", end - j)
    set_world(f"foot.{k}", qx(flex))


FET0 = {k: arm.bones[f"low.{k}"].tail_local.copy() for k in LEGS}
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
    for f in range(frames + 1):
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
    body(dz=0.006 * math.sin(2 * w), spine=0.5 * math.sin(2 * w),
         neck=(2.0 * math.sin(w), -1.5 * math.sin(w), 0.0), head=-3 * math.sin(w + 0.6),
         yaw_neck=7 * math.sin(w), tail=(3 * math.sin(2 * w), 12 * math.sin(3 * w)))
    for k in LEGS:
        leg_ik(k, FET0[k], 0.0, 0.0)


bake("Idle", 120, idle)


# ---------------------------------------------------------------- Walk / Run
def gait(D, beta, land, lift, flex, bob, pitch_amp, roll, neck_fwd, neck_pump, head_up, tail, nods=2):
    """D: jarak satu gelung (m). beta: bahagian gelung tapak di tanah. land: bila setiap kaki
    mendarat (0..1). lift/flex: tinggi angkat (m) dan lipatan kuku (darjah), depan & belakang."""
    stance = D * beta

    def foot(k, u):
        ph = (u - land[k]) % 1.0
        home = HOME_Y[k]
        f = k.endswith("f")
        if ph < beta:
            y = home - stance / 2 + stance * (ph / beta)
            return y, 0.0, 0.0, ph
        s = (ph - beta) / (1 - beta)
        e = s - math.sin(2 * math.pi * s) / (2 * math.pi)
        y = home + stance / 2 - stance * e
        z = (lift[0] if f else lift[1]) * math.sin(math.pi * s) ** 1.3
        ang = (flex[0] if f else flex[1]) * math.sin(math.pi * min(1.0, s * 1.15)) ** 0.8
        return y, z, ang, ph

    def pose(u):
        w = 2 * math.pi * u
        body(dz=-bob * math.cos(nods * w) - 0.008, roll=roll * math.sin(w),
             pitch=pitch_amp * math.sin(w - 0.6),
             neck=(neck_fwd + neck_pump * math.cos(nods * w), -neck_fwd * 0.3, -neck_fwd * 0.2),
             head=head_up - neck_pump * 0.6 * math.cos(nods * w),
             tail=(tail[0], tail[1] * math.sin(w)))
        for k in LEGS:
            y, z, ang, ph = foot(k, u)
            f0 = FET0[k]
            fet = Vector((f0.x, y, f0.z + z))
            shift = 0.42 * (y - HOME_Y[k])
            leg_ik(k, fet, shift, ang)

    return pose


WALK_F, RUN_F = 27, 12
WALK_D, RUN_D = 2.0 * WALK_F / FPS, 11.0 * RUN_F / FPS     # 2 m/s dan 11 m/s
WALK_LAND = {"L.b": 0.0, "L.f": 0.25, "R.b": 0.5, "R.f": 0.75}
RUN_LAND = {"L.b": 0.0, "R.b": 0.1, "L.f": 0.27, "R.f": 0.37}
bake("Walk", WALK_F, gait(WALK_D, 0.62, WALK_LAND, (0.14, 0.12), (70, 45), 0.012, 0.0, 1.5,
                          2.0, 3.0, 0.0, (6, 8), nods=2))
bake("Run", RUN_F, gait(RUN_D, 0.3, RUN_LAND, (0.36, 0.26), (115, 70), 0.05, 5.0, 2.0,
                        8.0, 7.0, -4.0, (12, 6), nods=1))
print(f"SYNC walk_loop_m={WALK_D:.3f} run_loop_m={RUN_D:.3f}")


# ---------------------------------------------------------------- Rear (pose asal pemilik)
reset()
upd()
for n in ORDER:
    m = REAR[n].copy()
    m.translation = m.translation + REAR_SHIFT
    pb[n].matrix = m
    upd()
REAR_Q = {n: pb[n].rotation_quaternion.copy() for n in ORDER}
REAR_LOC = pb["pelvis"].location.copy()
reset()


def rear(u):
    up = smooth(u / 0.3)
    down = smooth((1.0 - u) / 0.36)
    w = min(up, down)
    for n in ORDER:
        pb[n].rotation_quaternion = Quaternion().slerp(REAR_Q[n], w)
    pb["pelvis"].location = REAR_LOC * w
    upd()
    # kaki depan mengayun semasa di udara
    hold = smooth((u - 0.22) / 0.1) * smooth((0.72 - u) / 0.1)
    for i, k in enumerate(("L.f", "R.f")):
        a = 22 * hold * math.sin(2 * math.pi * (u - 0.25) * 3.0 + i * 1.6)
        b = pb[f"low.{k}"]
        b.rotation_quaternion = b.rotation_quaternion @ Quaternion((1, 0, 0), math.radians(a))
        m = pb[f"mid.{k}"]
        m.rotation_quaternion = m.rotation_quaternion @ Quaternion((1, 0, 0), math.radians(-a * 0.5))
    upd()
    stirrups()


bake("Rear", 78, rear, loop=False)
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- eksport
rig.animation_data.action = None
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_yup=True, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True, export_apply=False,
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False,
                          export_extras=False, export_cameras=False, export_lights=False)
print("exported", DST)
