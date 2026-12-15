"""Add a simple humanoid armature to a textured RAWI character mesh, auto-weight it,
make Idle + Walk actions and export a rigged GLB (animate_v2.py then replaces the actions).
Usage: python rig_animate.py in.glb out.glb [joints.json]

joints.json: {"box": [left, top, right, bottom], "joints": {name: [px, py] or [px, py, depth]}}
with joint pixels measured on the front reference image (character's right side only;
the left side is mirrored). Without it, the Hamzah v0 joints (640x960 image) are used."""
import json
import math
import sys

import bpy
from mathutils import Vector

src, dst = sys.argv[1], sys.argv[2]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
body = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0005)
bpy.ops.object.mode_set(mode="OBJECT")

H = max(Vector(c).z for c in body.bound_box)
if len(sys.argv) > 3:
    cfg = json.load(open(sys.argv[3]))
    BOX = cfg["box"]
    JPX = cfg["joints"]
else:
    BOX = [0, 13, 635, 946]
    JPX = {
        "hips": [317, 430], "spine": [317, 330], "chest": [317, 240], "neck": [317, 190],
        "head": [317, 165], "head_end": [317, 20],
        "upperarm.R": [250, 228], "forearm.R": [178, 325], "hand.R": [108, 425], "hand_end.R": [72, 500],
        "thigh.R": [287, 445], "shin.R": [272, 680], "foot.R": [240, 885], "toe.R": [232, 930, -0.08],
    }
LEFT, TOP, RIGHT, BOTTOM = BOX
S = H / (BOTTOM - TOP)
CX = (LEFT + RIGHT) / 2


# Joints sit in the middle of the body front-to-back (the feet push the bounding box forward).
mid = sorted((body.matrix_world @ v.co).y for v in body.data.vertices if 0.45 * H < (body.matrix_world @ v.co).z < 0.75 * H)
DEPTH0 = mid[len(mid) // 2] if mid else 0.0


def P(px, py, depth=0.0):
    # image left is the character's right (-X)
    return Vector(((px - CX) * S, DEPTH0 + depth, (BOTTOM - py) * S))


J = {k: P(*v) for k, v in JPX.items()}
for k in list(J):
    if k.endswith(".R"):
        v = J[k]
        J[k[:-2] + ".L"] = Vector((-v.x, v.y, v.z))

arm_data = bpy.data.armatures.new("HamzahRig")
rig = bpy.data.objects.new("HamzahRig", arm_data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = head, tail
    if parent:
        b.parent = eb[parent]
        b.use_connect = connect
    return b


bone("hips", J["hips"], J["spine"])
bone("spine", J["spine"], J["chest"], "hips", True)
bone("chest", J["chest"], J["neck"], "spine", True)
bone("neck", J["neck"], J["head"], "chest", True)
bone("head", J["head"], J["head_end"], "neck", True)
for s in ("L", "R"):
    bone(f"shoulder.{s}", J["neck"] + Vector((0, 0, -0.06)), J[f"upperarm.{s}"], "chest")
    bone(f"upperarm.{s}", J[f"upperarm.{s}"], J[f"forearm.{s}"], f"shoulder.{s}", True)
    bone(f"forearm.{s}", J[f"forearm.{s}"], J[f"hand.{s}"], f"upperarm.{s}", True)
    bone(f"hand.{s}", J[f"hand.{s}"], J[f"hand_end.{s}"], f"forearm.{s}", True)
    bone(f"thigh.{s}", J[f"thigh.{s}"], J[f"shin.{s}"], "hips")
    bone(f"shin.{s}", J[f"shin.{s}"], J[f"foot.{s}"], f"thigh.{s}", True)
    bone(f"foot.{s}", J[f"foot.{s}"], J[f"toe.{s}"], f"shin.{s}", True)
for b in eb:
    b.roll = 0
bpy.ops.object.mode_set(mode="OBJECT")

bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")


def stiffen_feet(below=0.04, above=0.03):
    """Automatic weights give the heel half to the shin (the foot bone points forward
    and down, so the heel is nearer the shin), and the heel then sinks into the ground
    when the knee bends. Make the shoe move with the foot alone: everything lower than
    `below` under the ankle belongs to the foot, blending back to the automatic weights
    by `above` over the ankle. Only touches vertices weighted to that leg alone."""
    to_rig = rig.matrix_world.inverted() @ body.matrix_world
    for s in ("L", "R"):
        foot = body.vertex_groups[f"foot.{s}"]
        leg = {body.vertex_groups[n].index for n in (f"foot.{s}", f"shin.{s}") if n in body.vertex_groups}
        ankle_z = rig.data.bones[f"foot.{s}"].head_local.z
        for v in body.data.vertices:
            ws = {e.group: e.weight for e in v.groups if e.weight > 1e-4}
            if not ws or not set(ws) <= leg or foot.index not in ws:
                continue
            t = ((to_rig @ v.co).z - (ankle_z - below)) / (below + above)
            if t >= 1:
                continue
            t = max(0.0, t)
            f = 1 - t * t * (3 - 2 * t)  # how much of the vertex the foot takes over
            total = sum(ws.values())
            for gi, w in ws.items():
                new = (1 - f) * w / total + (f if gi == foot.index else 0)
                body.vertex_groups[gi].add([v.index], new, "REPLACE")


stiffen_feet()
groups = {g.index: g.name for g in body.vertex_groups}
weighted = sum(1 for v in body.data.vertices if any(g.weight > 0.01 for g in v.groups))
print("weighted verts", weighted, "of", len(body.data.vertices), "groups", len(groups))

# ---------- animation ----------
scene = bpy.context.scene
scene.render.fps = 30
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
pb = rig.pose.bones
for b in pb:
    b.rotation_mode = "XYZ"


def key(frame, rots, loc=None):
    for name, (x, y, z) in rots.items():
        b = pb[name]
        b.rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
        b.keyframe_insert("rotation_euler", frame=frame)
    if loc is not None:
        pb["hips"].location = loc
        pb["hips"].keyframe_insert("location", frame=frame)


def new_action(name):
    for b in pb:
        b.rotation_euler = (0, 0, 0)
        b.location = (0, 0, 0)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    return act


# arms down a little from the A-pose so idle looks relaxed (bone local X/Z axes)
ARMS = {"upperarm.R": (0, 0, -28), "upperarm.L": (0, 0, 28)}

# Idle: 60 frames breathing + small sway
idle = new_action("Idle")
for f, t in [(1, 0), (31, 1), (61, 0)]:
    key(f, {"chest": (2 * t, 0, 0), "spine": (0, 0, 1.2 * t - 0.6), "head": (-2 * t, 0, 0),
            **{k: (v[0], v[1], v[2] + (1.5 * t if v[2] < 0 else -1.5 * t)) for k, v in ARMS.items()},
            "forearm.R": (0, 0, -6), "forearm.L": (0, 0, 6)})

# Walk: 32-frame loop
walk = new_action("Walk")
for i in range(5):
    f = 1 + i * 8
    ph = math.pi * i / 2  # 0, 90, 180, 270, 360 deg
    sw = math.sin(ph)
    up = abs(math.cos(ph))
    key(f, {
        "thigh.R": (-24 * sw, 0, 0), "thigh.L": (24 * sw, 0, 0),
        "shin.R": (18 * max(0, math.sin(ph + math.pi / 2)) + 6, 0, 0),
        "shin.L": (18 * max(0, math.sin(ph - math.pi / 2)) + 6, 0, 0),
        "upperarm.R": (20 * sw, 0, -28), "upperarm.L": (-20 * sw, 0, 28),
        "forearm.R": (-10, 0, -6), "forearm.L": (-10, 0, 6),
        "spine": (3, 4 * sw, 0), "chest": (0, -6 * sw, 0), "head": (0, 3 * sw, 0),
    }, loc=(0, 0.025 * up, 0))
for act in (idle, walk):
    for fc in act.fcurves if hasattr(act, "fcurves") else []:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
bpy.ops.object.mode_set(mode="OBJECT")

# push both actions to NLA so the exporter writes both as animations
rig.animation_data.action = None
for act in (idle, walk):
    tr = rig.animation_data.nla_tracks.new()
    tr.name = act.name
    tr.strips.new(act.name, 1, act)

bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_image_format="WEBP",
                          export_image_quality=88, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True)
print("exported", dst)
