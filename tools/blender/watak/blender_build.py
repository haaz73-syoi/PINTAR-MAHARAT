"""Route A: build a stylised Hamzah entirely from code in Blender (no AI), export GLB.
Usage: python blender_build.py out.glb"""
import math
import sys

import bpy  # noqa: I001  (bpy must load before bmesh)
import bmesh
from mathutils import Vector

out = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, rgb, rough=0.8, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    return m


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


M = {
    "robe": mat("Robe", srgb("#e2d3b8")), "skin": mat("Skin", srgb("#d9a37c"), 0.6),
    "hair": mat("Hair", srgb("#2a1d16"), 0.55), "cap": mat("Cap", srgb("#efe8da")),
    "sash": mat("Sash", srgb("#b4532a")), "leather": mat("Leather", srgb("#7a4528"), 0.55),
    "eye": mat("Eye", srgb("#1b120d"), 0.2), "white": mat("EyeWhite", srgb("#f6f1ea"), 0.3),
}


def obj_from_bm(name, bm, material, smooth=True, subsurf=1):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = smooth
    if subsurf:
        o.modifiers.new("s", "SUBSURF").levels = subsurf
    return o


def lathe(name, profile, material, segs=40, scale_y=0.78, subsurf=1):
    """profile: list of (radius, z) from bottom to top."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * scale_y * math.sin(2 * math.pi * i / segs), z))
                for i in range(segs)]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            bm.faces.new((a[i], a[(i + 1) % segs], b[(i + 1) % segs], b[i]))
    return obj_from_bm(name, bm, material, subsurf=subsurf)


def tube(name, pts, radii, material, segs=16, subsurf=1):
    """sweep circles along a polyline."""
    bm = bmesh.new()
    rings = []
    for i, (p, r) in enumerate(zip(pts, radii)):
        p = Vector(p)
        d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        u = d.orthogonal().normalized()
        v = d.cross(u)
        rings.append([bm.verts.new(p + r * (math.cos(a) * u + math.sin(a) * v))
                      for a in (2 * math.pi * k / segs for k in range(segs))])
    for a, b in zip(rings, rings[1:]):
        for k in range(segs):
            bm.faces.new((a[k], a[(k + 1) % segs], b[(k + 1) % segs], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return obj_from_bm(name, bm, material, subsurf=subsurf)


def sphere(name, loc, scale, material, subsurf=1):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1)
    o = obj_from_bm(name, bm, material, subsurf=subsurf)
    o.location, o.scale = loc, scale
    return o


H = 1.62  # Hamzah, 14 years old
# robe: flared hem, waist, chest, shoulders, collar
lathe("Robe", [(0.30, 0.10), (0.29, 0.25), (0.25, 0.55), (0.20, 0.85), (0.185, 0.93), (0.20, 1.05),
               (0.21, 1.20), (0.19, 1.30), (0.10, 1.355), (0.065, 1.38), (0.06, 1.42)], M["robe"])
# sash wrapped at waist + hanging end with fringe
lathe("Sash", [(0.198, 0.86), (0.205, 0.90), (0.205, 0.97), (0.198, 1.0)], M["sash"], scale_y=0.8, subsurf=1)
tube("SashEnd", [(-0.08, -0.17, 0.93), (-0.09, -0.19, 0.80), (-0.095, -0.21, 0.62)], [0.04, 0.045, 0.045], M["sash"])
for i in range(7):
    tube(f"Fringe{i}", [(-0.13 + i * 0.013, -0.215, 0.62), (-0.13 + i * 0.013, -0.215, 0.57)], [0.005, 0.004], M["sash"], segs=6, subsurf=0)
# sleeves (wide) + hands, A-pose
for s in (1, -1):
    sh = Vector((0.19 * s, 0, 1.30))
    el = Vector((0.33 * s, 0.0, 1.08))
    wr = Vector((0.43 * s, -0.02, 0.88))
    tube(f"Sleeve{s}", [sh, el, wr], [0.075, 0.07, 0.085], M["robe"])
    sphere(f"Hand{s}", wr + Vector((0.025 * s, -0.01, -0.07)), (0.04, 0.03, 0.065), M["skin"])
    # legs/feet + sandals
    sphere(f"Foot{s}", (0.1 * s, -0.04, 0.05), (0.05, 0.11, 0.04), M["skin"])
    sphere(f"Sole{s}", (0.1 * s, -0.04, 0.015), (0.06, 0.125, 0.015), M["leather"])
    tube(f"Strap{s}", [(0.1 * s - 0.055, -0.08, 0.05), (0.1 * s, -0.11, 0.085), (0.1 * s + 0.055, -0.08, 0.05)],
         [0.012, 0.012, 0.012], M["leather"], segs=8)
    tube(f"Shin{s}", [(0.1 * s, 0, 0.06), (0.1 * s, 0, 0.16)], [0.04, 0.042], M["skin"])
# neck, head, face
tube("Neck", [(0, 0, 1.36), (0, 0, 1.45)], [0.045, 0.045], M["skin"])
head = sphere("Head", (0, -0.005, 1.53), (0.105, 0.11, 0.125), M["skin"])
for s in (1, -1):
    sphere(f"EyeW{s}", (0.04 * s, -0.095, 1.545), (0.024, 0.012, 0.027), M["white"])
    sphere(f"Eye{s}", (0.04 * s, -0.104, 1.543), (0.014, 0.008, 0.017), M["eye"])
    tube(f"Brow{s}", [(0.02 * s, -0.103, 1.585), (0.065 * s, -0.095, 1.583)], [0.006, 0.005], M["hair"], segs=6, subsurf=0)
    sphere(f"Ear{s}", (0.105 * s, 0.0, 1.53), (0.015, 0.025, 0.035), M["skin"])
sphere("Nose", (0, -0.115, 1.515), (0.014, 0.02, 0.022), M["skin"])
# hair: lumpy curls around the cap line
import random
random.seed(4)
for i in range(46):
    a = random.uniform(-math.pi, math.pi)
    z = random.uniform(1.56, 1.64)
    if -2.2 < a < -0.95 and z < 1.6:  # keep forehead/face clear (front is -Y)
        z = 1.615
    r = 0.112
    sphere(f"Curl{i}", (r * math.cos(a), r * 1.05 * math.sin(a), z), (0.035, 0.035, 0.03), M["hair"], subsurf=0)
# taqiyah
lathe("Taqiyah", [(0.112, 1.615), (0.113, 1.65), (0.10, 1.68), (0.06, 1.70), (0.0, 1.705)], M["cap"], scale_y=1.02)

# merge into one object (keeps material slots)
for o in bpy.context.scene.objects:
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
for o in list(bpy.context.scene.objects):
    bpy.context.view_layer.objects.active = o
    for m in o.modifiers:
        bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.transform_apply(location=True, scale=True, rotation=True)
bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
o.name = "HamzahBlender"
print("tris", sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB")
print("exported", out)
