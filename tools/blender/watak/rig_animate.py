"""Add a simple humanoid armature to the textured Hamzah mesh, auto-weight it,
make Idle + Walk actions and export a rigged GLB.
Usage: python rig_animate.py in.glb out.glb"""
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
# joints measured on the 640x960 front reference (pixels) -> metres
S = H / (946 - 13)


def P(px, py, depth=0.0):
    # image left is the character's right (-X)
    return Vector(((px - 317.5) * S, depth, (946 - py) * S))


J = {
    "hips": P(317, 430), "spine": P(317, 330), "chest": P(317, 240), "neck": P(317, 190),
    "head": P(317, 165), "head_end": P(317, 20),
    "shoulder.R": P(285, 215), "upperarm.R": P(250, 228), "forearm.R": P(178, 325),
    "hand.R": P(108, 425), "hand_end.R": P(72, 500),
    "thigh.R": P(287, 445), "shin.R": P(272, 680), "foot.R": P(240, 885), "toe.R": P(232, 930, -0.08),
}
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
