"""Widen a rigged RAWI character's shoulders (front view looked too narrow).

Each arm (its bones and every vertex the arm bones move) slides outwards by
`delta`; the top of the torso between the neck and the shoulder joint stretches
to follow, fading out down the chest and up the neck, so the head, neck, waist
and robe keep their size. The texture stays on its vertices (it stretches a
little over the shoulders).

Run after rig_animate.py and before animate_v2.py (which rebuilds the clips on
the new bones).

Usage: python lebar_bahu.py rigged_in.glb rigged_out.glb [scale=1.2]
scale: shoulder width (joint to joint) multiplier.
"""
import sys

import bpy
from mathutils import Vector

src, dst = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.2

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
rig = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"][0]
body = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
if rig.animation_data:
    rig.animation_data.action = None
    for t in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(t)
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


bones = rig.data.bones
to_rig = rig.matrix_world.inverted() @ body.matrix_world
from_rig = to_rig.inverted()
names = {g.index: g.name for g in body.vertex_groups}
moved = 0
for s, sign in (("L", 1), ("R", -1)):
    joint = bones[f"upperarm.{s}"].head_local
    x_sh, z_sh = abs(joint.x), joint.z
    delta = (SCALE - 1) * x_sh
    x_neck = 0.4 * x_sh                  # the neck stays as it is
    z_low, z_full = z_sh - 0.24, z_sh - 0.04  # chest: no change below z_low
    z_top, z_head = z_sh + 0.04, bones["head"].head_local.z
    arm = {f"upperarm.{s}", f"forearm.{s}", f"hand.{s}"}
    for v in body.data.vertices:
        p = to_rig @ v.co
        if p.x * sign <= 0:
            continue
        a = sum(e.weight for e in v.groups if names.get(e.group) in arm)
        a = min(1.0, a)
        r = smooth((abs(p.x) - x_neck) / (x_sh - x_neck))
        f = smooth((p.z - z_low) / (z_full - z_low)) * (1 - smooth((p.z - z_top) / (z_head - z_top)))
        d = delta * (a + (1 - a) * r * f)
        if d > 1e-6:
            v.co = from_rig @ (p + Vector((sign * d, 0, 0)))
            moved += 1
    print(f"{s}: shoulder joint x {x_sh:.3f} -> {x_sh + delta:.3f} (model units)")

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    shift = Vector((sign * delta, 0, 0))
    for n in (f"upperarm.{s}", f"forearm.{s}", f"hand.{s}"):
        eb[n].head += shift
        eb[n].tail += shift
    eb[f"shoulder.{s}"].tail += shift
    bpy.ops.object.mode_set(mode="OBJECT")
print("vertices moved", moved, "of", len(body.data.vertices))

bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_image_format="WEBP",
                          export_image_quality=88, export_animations=False, export_skins=True)
print("exported", dst)
