"""Make a rigged RAWI character's hands smaller (the generated model's hands were
about 15% of its height, wrist to fingertip, so the arms read as long).

Every vertex the hand bone moves is pulled towards the wrist joint in proportion
to its hand weight, so the hand shrinks and the sleeve cuff (partly weighted to
the hand) blends into it without a seam. The hand bone is shortened to match.

Run after lebar_bahu.py and before animate_v2.py.

Usage: python kecil_tangan.py rigged_in.glb rigged_out.glb [scale=0.85]
"""
import sys

import bpy

src, dst = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 0.85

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

bones = rig.data.bones
to_rig = rig.matrix_world.inverted() @ body.matrix_world
from_rig = to_rig.inverted()
names = {g.index: g.name for g in body.vertex_groups}
for s in ("L", "R"):
    wrist = bones[f"hand.{s}"].head_local.copy()
    moved = 0
    for v in body.data.vertices:
        w = sum(e.weight for e in v.groups if names.get(e.group) == f"hand.{s}")
        if w <= 0:
            continue
        p = to_rig @ v.co
        k = 1 - (1 - SCALE) * min(1.0, w)
        v.co = from_rig @ (wrist + (p - wrist) * k)
        moved += 1
    print(f"{s}: hand vertices pulled in {moved}, scale {SCALE}")

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones[f"hand.{s}"]
    eb.tail = eb.head + (eb.tail - eb.head) * SCALE
    bpy.ops.object.mode_set(mode="OBJECT")

bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_image_format="WEBP",
                          export_image_quality=88, export_animations=False, export_skins=True)
print("exported", dst)
