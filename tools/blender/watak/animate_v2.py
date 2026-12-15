"""Re-animate a rigged RAWI character GLB: Idle, Walk and Run.

Why: the first Walk (rig_animate.py) rotated arm bones with Euler angles in
their own A-pose axes, so the arms swung out to the side instead of forward
and back, and running was only the walk played faster.

Here every limb is aimed at a direction given in the character's own frame
(forward = -Y, up = Z, the character's left = +X), so swings are always
forward/back. Walk and Run are built from foot paths (gait()): the standing
foot stays put on the ground, the swinging foot moves on one smooth arc, leg
IK bends the knees, and a tipping foot rolls on its heel or toe tip instead of
sinking. Arms swing against the legs; Run has bent elbows, a forward lean and
a flight.

Usage: python animate_v2.py rigged_in.glb out.glb
Prints the ground one Walk/Run loop covers, for Player.tsx foot sync.
"""
import math
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

src, dst = sys.argv[1], sys.argv[2]
FPS = 30

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
rig = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"][0]
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
rig.animation_data_create()
for t in list(rig.animation_data.nla_tracks):
    rig.animation_data.nla_tracks.remove(t)

scene = bpy.context.scene
scene.render.fps = FPS
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
pb = rig.pose.bones
rest = {b.name: b.matrix_local.copy() for b in rig.data.bones}
rest_dir = {b.name: (b.tail_local - b.head_local).normalized() for b in rig.data.bones}
ANKLE_Z = min(rig.data.bones["foot.L"].head_local.z, rig.data.bones["foot.R"].head_local.z)
for b in pb:
    b.rotation_mode = "QUATERNION"

ORDER = ["hips", "spine", "chest", "neck", "head",
         "shoulder.L", "upperarm.L", "forearm.L", "hand.L",
         "shoulder.R", "upperarm.R", "forearm.R", "hand.R",
         "thigh.L", "shin.L", "foot.L", "thigh.R", "shin.R", "foot.R"]


def limb_dir(forward_deg, out_deg, side):
    """Down, tilted forward (towards -Y) and out to the character's side (+X for L)."""
    f, o = math.radians(forward_deg), math.radians(out_deg)
    return Vector((side * math.sin(o), -math.sin(f) * math.cos(o), -math.cos(f) * math.cos(o))).normalized()


def euler_q(x=0.0, y=0.0, z=0.0):
    """Rotation in the character frame, degrees: x pitch (+ leans forward: the top goes
    towards -Y; for a foot, + points the toes down), y roll (+ tips the top towards the
    character's left), z turn (+ turns the right side forward)."""
    return (Quaternion((0, 0, 1), math.radians(z)) @ Quaternion((0, 1, 0), math.radians(y))
            @ Quaternion((1, 0, 0), math.radians(x)))


def swing_aim(name, forward_deg, out_deg, side):
    """Arm bones: first lower/raise the arm sideways (about the forward axis, so the
    palm keeps facing the body), then swing it forward/back about the side axis.
    A single shortest-arc turn would twist the palm outwards."""
    d = rest_dir[name]
    flat = Vector((d.x, 0, d.z)).normalized()
    side_q = flat.rotation_difference(limb_dir(0, out_deg, side))
    fwd_q = Quaternion((1, 0, 0), -math.radians(forward_deg))
    set_world(name, fwd_q @ side_q)


def set_world(name, q_world, offset=None):
    """Give a bone rotation q_world (applied to its rest orientation) in armature space."""
    bpy.context.view_layer.update()
    b = pb[name]
    head = b.head.copy() if offset is None else rest[name].to_translation() + offset
    m = (q_world @ rest[name].to_quaternion()).to_matrix().to_4x4()
    m.translation = head
    b.matrix = m


def aim(name, direction, extra=None):
    q = rest_dir[name].rotation_difference(direction)
    if extra is not None:
        q = extra @ q
    set_world(name, q)


def reset():
    for b in pb:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)


def pose(p, hips_dz=0.0):
    """p: dict of angles for one frame."""
    reset()
    set_world("hips", euler_q(y=p.get("hip_roll", 0.0), z=p["hip_turn"]), Vector((0, 0, hips_dz)))
    set_world("spine", euler_q(x=p["lean"], z=0))
    set_world("chest", euler_q(x=p["lean"] * 1.3 + p["breath"], z=p["chest_turn"]))
    set_world("neck", euler_q(x=p["lean"] * 0.6, z=p["chest_turn"] * 0.6))
    set_world("head", euler_q(x=-p["lean"] * 0.4, z=0))
    for s, side in (("L", 1), ("R", -1)):
        set_world(f"shoulder.{s}", euler_q(x=p["lean"] * 1.3, z=p["chest_turn"]))
        arm = p[f"arm.{s}"]
        swing_aim(f"upperarm.{s}", arm, p["arm_out"], side)
        fore = arm + p[f"elbow.{s}"]
        fore_out = p["arm_out"] * 0.6 - p.get(f"cross.{s}", 0.0)  # forearm swings in across the body
        swing_aim(f"forearm.{s}", fore, fore_out, side)
        # a relaxed hand: the wrist drops a little and the palm turns in towards the body,
        # instead of carrying straight on from the forearm (which reads as a long, reaching arm)
        swing_aim(f"hand.{s}", fore - p.get("hand_drop", 0.0), fore_out - p.get("hand_in", 0.0), side)
        tilt = p[f"ankle.{s}"]  # + toes up
        if f"ik.{s}" in p:
            lift, ahead = leg_ik(s, p[f"ik.{s}"])
            # The ankle had to rise to stay in reach: a standing foot (or one about to
            # land) tips further about the heel (foot ahead) or the toe tip (foot behind)
            # so that point stays where it was planned, instead of hovering.
            if lift > 1e-5 and p[f"keep.{s}"]:
                c = "heel" if (tilt > 0 or (tilt == 0 and ahead)) else "toe"
                tilt = solve_tilt(s, c, lift, tilt)
        else:
            thigh = p[f"thigh.{s}"]
            aim(f"thigh.{s}", limb_dir(thigh, 2.5, side))
            aim(f"shin.{s}", limb_dir(thigh - p[f"knee.{s}"], 2.5, side))
        # The foot keeps its rest shape, tilted by the ankle angle.
        set_world(f"foot.{s}", euler_q(x=-tilt))


# Leg joints (hip, knee, ankle) and lengths, for the leg IK below.
LEG = {}
for _s in ("L", "R"):
    _th, _sh, _ft = (rig.data.bones[f"{n}.{_s}"] for n in ("thigh", "shin", "foot"))
    LEG[_s] = {"l1": (_sh.head_local - _th.head_local).length,
               "l2": (_ft.head_local - _sh.head_local).length,
               "hip": _th.head_local.copy(), "ankle": _ft.head_local.copy()}
    # aim joint to joint (the bone tails need not sit exactly on the next joint)
    rest_dir[f"thigh.{_s}"] = (_sh.head_local - _th.head_local).normalized()
    rest_dir[f"shin.{_s}"] = (_ft.head_local - _sh.head_local).normalized()
REST_HIP_H = LEG["R"]["hip"].z - LEG["R"]["ankle"].z  # hip joint above the ankle, standing
REACH = LEG["R"]["l1"] + LEG["R"]["l2"]


def _contacts():
    """Heel and toe tip of each foot (the sole's back and front ends), from the
    vertices the foot bone moves most, relative to the ankle (armature space)."""
    body = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
    to_rig = rig.matrix_world.inverted() @ body.matrix_world
    out = {}
    for s in ("L", "R"):
        g = body.vertex_groups[f"foot.{s}"].index
        pts = []
        for v in body.data.vertices:
            w = {e.group: e.weight for e in v.groups}
            if w.get(g, 0) > 0.5 and w[g] >= max(w.values()):
                pts.append(to_rig @ v.co)
        ground = min(q.z for q in pts)
        sole = [q for q in pts if q.z < ground + 0.015]
        a = LEG[s]["ankle"]
        heel = max(sole, key=lambda q: q.y)
        toe = min(sole, key=lambda q: q.y)
        out[s] = {"heel": Vector((0, heel.y - a.y, ground - a.z)),
                  "toe": Vector((0, toe.y - a.y, ground - a.z))}
    return out


CONTACT = _contacts()
print("sole: heel %.3f behind, toe tip %.3f ahead of the ankle, ankle %.3f up (model units)"
      % (CONTACT["R"]["heel"].y, -CONTACT["R"]["toe"].y, -CONTACT["R"]["heel"].z))


def tilt_q(tilt):
    """Foot rotation for tilt degrees, + toes up (same as euler_q(x=-tilt))."""
    return Quaternion((1, 0, 0), math.radians(-tilt))


def rocker(s, tilt):
    """Ankle offset that keeps the heel (tilt > 0) or toe tip (tilt < 0) where it was
    with the foot flat, so a tipping foot rolls on the ground instead of sinking."""
    if tilt == 0:
        return Vector((0, 0, 0))
    r = CONTACT[s]["heel" if tilt > 0 else "toe"]
    return r - tilt_q(tilt) @ r


def solve_tilt(s, c, lift, tilt0):
    """Tilt (+ toes up) that brings contact point c back down by lift (the ankle was
    lifted that much more than planned at tilt0); only ever tips further, at most 45°."""
    r = CONTACT[s][c]
    sign = 1 if c == "heel" else -1
    z0 = (tilt_q(tilt0) @ r).z

    def height(t):
        return lift + (tilt_q(sign * t) @ r).z - z0

    lo, hi = abs(tilt0), 45.0
    if height(hi) > 0:
        return sign * hi
    if height(lo) <= 0:
        return sign * lo
    for _ in range(40):
        mid = (lo + hi) / 2
        if height(mid) > 0:
            lo = mid
        else:
            hi = mid
    return sign * hi


def leg_ik(s, target):
    """Bend the leg so the ankle reaches target (armature space), knee pointing forward.
    If the target is out of reach, the ankle is lifted straight up until it is reachable
    (reads as the heel or toes rolling off the ground)."""
    bpy.context.view_layer.update()
    hip = pb[f"thigh.{s}"].head.copy()
    l1, l2 = LEG[s]["l1"], LEG[s]["l2"]
    reach = 0.997 * (l1 + l2)
    t = target.copy()
    flat2 = (t.x - hip.x) ** 2 + (t.y - hip.y) ** 2
    if (t - hip).length > reach and flat2 < reach ** 2:
        t.z = hip.z - math.sqrt(reach ** 2 - flat2)
    d_vec = t - hip
    d = min(d_vec.length, reach)
    u = d_vec.normalized()
    a = math.acos(max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
    fwd = Vector((0, -1, 0))
    side = (fwd - u * fwd.dot(u)).normalized()
    knee = hip + l1 * (math.cos(a) * u + math.sin(a) * side)
    ankle = hip + u * d
    aim(f"thigh.{s}", (knee - hip).normalized())
    aim(f"shin.{s}", (ankle - knee).normalized())
    return t.z - target.z, target.y < hip.y


def ground_offset():
    bpy.context.view_layer.update()
    lowest = min(pb["foot.L"].head.z, pb["foot.R"].head.z)
    return ANKLE_Z - lowest


def bake(action_name, frames, params):
    act = bpy.data.actions.new(action_name)
    act.use_fake_user = True
    rig.animation_data.action = act
    prev = {}
    track = []
    for f in range(frames + 1):
        phase = 2 * math.pi * (f % frames) / frames
        p = params(phase)
        if "hips_dz" in p:
            pose(p, p["hips_dz"])
        else:  # idle: lower the hips until a foot stands on the ground
            pose(p)
            pose(p, ground_offset())
        bpy.context.view_layer.update()
        track.append((pb["foot.L"].head.copy(), pb["foot.R"].head.copy()))
        for name in ORDER:
            b = pb[name]
            q = b.rotation_quaternion.copy()
            if name in prev and prev[name].dot(q) < 0:
                q.negate()
                b.rotation_quaternion = q
            prev[name] = q
            b.keyframe_insert("rotation_quaternion", frame=f + 1)
        pb["hips"].keyframe_insert("location", frame=f + 1)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = action_name
    tr.strips.new(action_name, 1, act)
    rig.animation_data.action = None
    low = min(min(a.z, b.z) for a, b in track) - ANKLE_Z
    high = max(min(a.z, b.z) for a, b in track) - ANKLE_Z
    print(f"{action_name}: {frames} frames; lower foot from {1000 * low:.1f} to {1000 * high:.1f} mm "
          "off the ground (model units)")


def wrap01(u):
    return u - math.floor(u)


def bump(u, centre, width):
    """Smooth periodic bump on u in [0, 1)."""
    d = wrap01(u - centre + 0.5) - 0.5
    return math.exp(-0.5 * (d / width) ** 2)


def gait(D, beta, lift, bob, h_mid, B, elbow0, elbow1, arm_out, lean, turn, arm_bias=0.0, sway=0.0,
         run=False, toe_up=10.0, toe_down=15.0, back=0.06, rise=3.0, fall=5.0,
         arm_lag=0.0, cross=0.0, hand_drop=0.0, hand_in=0.0, foot_x=None):
    """A walk or run cycle built from foot paths.

    D: ground covered per loop (two steps), model units. beta: part of the loop a foot
    is on the ground (walk > 0.5, run < 0.5). The standing foot slides back at exactly
    the walking speed (so it stays put in the world), the swinging foot travels forward
    on a smooth curve that starts and ends at that same speed, and leg IK bends the
    knees to reach them. A tipping foot rolls on its heel or toe tip (rocker()). The
    hips bob on a smooth curve: highest over the standing foot for a walk, lowest there
    for a run (and highest in the air). No curve has a corner.
    u = 0 is this leg's heel strike; the left leg is half a loop behind the right.
    back: the foot lands this much nearer under the body than it leaves behind it.
    foot_x: ankle distance from the middle (model units). The model's rest stance puts the
    ankles well outside the hips (a wide A-pose stance), which reads as straddling;
    people put their feet down nearly under the hips, a little closer when running.
    Arms: upper arm swings B either side of arm_bias (- = back), arm_lag (part of a loop)
    behind the legs like a loose pendulum; the elbow bends elbow0 at the back, elbow0 +
    elbow1 at the front, and the forearm comes in across the body by cross at the front."""
    S = beta * D
    peak = rise / (rise + fall)  # w^rise (1-w)^fall is largest here

    def tilt(u):
        return (toe_up * bump(u, -0.02, 0.06) - toe_down * bump(u, beta + 0.02, 0.07)
                + 6 * bump(u, beta + (1 - beta) * 0.5, 0.12))

    def hips_dz(uR):
        g = math.cos(4 * math.pi * (uR - beta / 2))     # 1 over either standing foot
        h = h_mid * REACH + (bob * (1 - g) / 2 if run else -bob * (1 - g) / 2)
        return h - REST_HIP_H

    def foot(s, u):
        return planned(s, u) + Vector((0, 0, kick(u)))

    def planned(s, u):
        rest = LEG[s]["ankle"] + rocker(s, tilt(u))
        if u < beta:
            y, z = -S / 2 + back + S * (u / beta), 0.0
        else:
            w = (u - beta) / (1 - beta)
            m = S / beta * (1 - beta)  # stance speed, in units of the swing's length
            # quintic: starts and ends at the stance speed with no acceleration, so the foot
            # leaves and meets the ground without a jerk
            y = back + ((1 - 10 * w ** 3 + 15 * w ** 4 - 6 * w ** 5) * (S / 2)
                        + (w - 6 * w ** 3 + 8 * w ** 4 - 3 * w ** 5) * m
                        + (-4 * w ** 3 + 7 * w ** 4 - 3 * w ** 5) * m
                        + (10 * w ** 3 - 15 * w ** 4 + 6 * w ** 5) * (-S / 2))
            # lift peaks early in the swing (the knee folds right after toe-off). A walk
            # (fall 5) settles softly onto the heel; a run (fall < 2) comes down at speed,
            # so the landing foot does not hover and the flight shows.
            z = lift * (w / peak) ** rise * ((1 - w) / (1 - peak)) ** fall
        x = rest.x if foot_x is None else rest.x - LEG[s]["ankle"].x + (foot_x if s == "L" else -foot_x)
        return Vector((x, rest.y + y, rest.z + z))

    # Right after toe-off the foot is still far behind and the leg cannot reach it on
    # the planned path, so it has to rise (the heel kicks up). Lifting it only as much
    # as needed, frame by frame, drops the foot again as soon as it comes into reach and
    # it rises a second time on the planned arc. So hold each needed lift and let it
    # fade slowly: one smooth arc. Only the first half of the swing; the second half
    # tips the foot instead (pose()).
    reach = 0.985 * REACH  # a little short: the hips also turn and roll
    grid = [beta + (1 - beta) * 0.5 * i / 120 for i in range(121)]
    need = []
    for u in grid:
        t = planned("R", u)
        hip = LEG["R"]["hip"] + Vector((0, 0, hips_dz(u)))
        flat2 = (t.x - hip.x) ** 2 + (t.y - hip.y) ** 2
        need.append(max(0.0, hip.z - math.sqrt(max(reach ** 2 - flat2, 0.0)) - t.z))
    width = 0.06

    def kick(u):
        if not beta <= u <= grid[-1]:
            return 0.0
        return max(n * math.exp(-0.5 * ((u - v) / width) ** 2) for v, n in zip(grid, need) if v <= u)

    def params(ph):
        uR = ph / (2 * math.pi)
        p = {"lean": lean, "breath": 0.0, "arm_out": arm_out, "hand_drop": hand_drop, "hand_in": hand_in}
        for s, off in (("R", 0.0), ("L", 0.5)):
            u = wrap01(uR + off)
            p[f"ik.{s}"] = foot(s, u)
            p[f"ankle.{s}"] = tilt(u)
            p[f"keep.{s}"] = u < beta or u > beta + 0.5 * (1 - beta)  # standing, or landing
            x = math.pi / 2 + 2 * math.pi * (u - arm_lag)  # thigh furthest forward at heel strike
            arm = -B * math.sin(x)                       # against the same-side leg
            p[f"arm.{s}"] = arm + arm_bias
            e = (arm / max(B, 1) + 1) / 2               # 0 arm back .. 1 arm forward
            e = e * e * (3 - 2 * e)                     # eased: the elbow opens and folds softly
            p[f"elbow.{s}"] = elbow0 + elbow1 * e
            p[f"cross.{s}"] = cross * e
        p["hips_dz"] = hips_dz(uR)
        x = math.pi / 2 + 2 * math.pi * uR
        p["hip_turn"] = turn * math.sin(x) * 0.5
        p["chest_turn"] = -turn * math.sin(x)
        p["hip_roll"] = -sway * math.cos(x)             # the swinging leg's hip drops a little
        return p
    return params


def idle_params(ph):
    b = math.sin(ph)
    p = {"lean": 0.5, "breath": 1.4 * b, "arm_out": 8 + 0.6 * b, "hip_turn": 0, "chest_turn": 0,
         "hand_drop": -4, "hand_in": 6}
    for s in ("L", "R"):
        p.update({f"thigh.{s}": 0, f"knee.{s}": 3, f"ankle.{s}": 0, f"arm.{s}": 2, f"elbow.{s}": 9 + b})
    return p


WALK_FRAMES, RUN_FRAMES = 32, 24  # keys per loop
WALK_D, RUN_D = 1.5, 3.2          # ground per loop (two steps), model units
print("leg reach %.3f, hip height %.3f (model units)" % (REACH, REST_HIP_H))
bake("Idle", 90, idle_params)
bake("Walk", WALK_FRAMES, gait(D=WALK_D, beta=0.58, lift=0.05, bob=0.035, h_mid=0.96, B=18, elbow0=8,
                               elbow1=22, arm_out=9, lean=3, turn=6, sway=2.0, arm_bias=-6,
                               arm_lag=0.04, cross=6, hand_drop=8, hand_in=12, foot_x=0.085))
bake("Run", RUN_FRAMES, gait(D=RUN_D, beta=0.30, lift=0.20, bob=0.045, h_mid=0.89, B=40, elbow0=72, elbow1=35,
                             arm_out=10, lean=13, turn=10, arm_bias=-24, sway=1.5, run=True,
                             toe_up=6.0, toe_down=20.0, back=0.1, rise=2.0, fall=1.5,
                             arm_lag=0.03, cross=20, hand_drop=20, hand_in=10, foot_x=0.07))

bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_image_format="WEBP",
                          export_image_quality=88, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True)
print(f"SYNC walk_loop_m={WALK_D:.3f} run_loop_m={RUN_D:.3f} (model units per loop; x MODEL_SCALE in Player.tsx)")
print("exported", dst)
