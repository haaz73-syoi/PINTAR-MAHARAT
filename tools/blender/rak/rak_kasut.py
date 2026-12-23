"""Shoe racks of Masjid Nabawi (low, by the pillars; tall, by the gates) and a pair of sandals.

The low rack follows the photographs of the masjid's own racks (three shelves, cream, a slanting
number board, Arabic over Western digits on the sides). The tall one is our own design in the same
style. The numbers are not in the model: the game writes them (src/world/madinah/ShoeRacks.tsx).

    python rak_kasut.py out.glb        (bpy; then compress, see README.md)

Three meshes: RakRendah, RakTinggi (origin on the floor, front towards three.js +z), Kasut.
"""
import math
import os
import sys

import bpy  # first: it brings bmesh
import bmesh
import numpy as np

OUT = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
T = .022
LOW = dict(W=1.12, D=.34, rows=3, rh=.19)
TALL = dict(W=1.0, D=.34, rows=6, rh=.20)


def mat(name, colour, rough, grain=(1, 1, 1), amount=.12):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    c, mp, no, mx = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping"), n.new("ShaderNodeTexNoise"), n.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mp.inputs["Scale"].default_value = grain
    no.inputs["Scale"].default_value = 9
    no.inputs["Detail"].default_value = 6
    ao, mul = n.new("ShaderNodeAmbientOcclusion"), n.new("ShaderNodeMix")
    ao.inputs["Distance"].default_value = .22
    ao.samples = 32
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs["Factor"].default_value = .6
    l.new(c.outputs["Object"], mp.inputs["Vector"])
    l.new(mp.outputs[0], no.inputs["Vector"])
    l.new(no.outputs["Fac"], mx.inputs["Factor"])
    mx.inputs["A"].default_value = (*[v * (1 - amount) for v in colour], 1)
    mx.inputs["B"].default_value = (*[min(1, v * (1 + amount)) for v in colour], 1)
    l.new(mx.outputs["Result"], mul.inputs["A"])
    l.new(ao.outputs["Color"], mul.inputs["B"])
    e = n.new("ShaderNodeEmission")
    l.new(mul.outputs["Result"], e.inputs["Color"])
    l.new(e.outputs[0], n["Material Output"].inputs["Surface"])
    return m


CREAM = mat("krem", (.86, .755, .57), .5, (1, 9, 9))
INNER = mat("dalam", (.74, .63, .47), .6, (1, 9, 9))
# Light leather: each pair in the game is tinted its own brown.
SOLE = mat("tapak", (.62, .56, .50), .8, (4, 4, 4), .2)
STRAP = mat("tali", (.80, .72, .64), .7, (4, 4, 4), .2)


def prism(poly, t0, t1, m, axis, bevel=.004):
    """A polygon pushed along an axis."""
    put = {"y": lambda a, b, t: (a, t, b), "x": lambda a, b, t: (t, a, b), "z": lambda a, b, t: (a, b, t)}[axis]
    k = len(poly)
    vs = [put(a, b, t) for t in (t0, t1) for a, b in poly]
    fs = [list(range(k)), list(range(2 * k - 1, k - 1, -1))] + [[i, i + k, (i + 1) % k + k, (i + 1) % k] for i in range(k)]
    me = bpy.data.meshes.new("p")
    me.from_pydata(vs, [], fs)
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    if bevel:
        sharp = [e for e in b.edges if e.calc_face_angle(0) > .6]
        bmesh.ops.bevel(b, geom=sharp, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
    b.to_mesh(me)
    b.free()
    me.materials.append(m)
    o = bpy.data.objects.new("p", me)
    bpy.context.collection.objects.link(o)
    return o


def box(x0, x1, y0, y1, z0, z1, m, bevel=.004):
    return prism([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y0, y1, m, "y", bevel)


def join(parts, name, size):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.006)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth_by_angle(angle=.6)
    return bake(o, size)


def bake(o, size):
    img = bpy.data.images.new(o.name, size, size)
    for s in o.material_slots:
        n = s.material.node_tree.nodes
        t = n.new("ShaderNodeTexImage")
        t.image = img
        n.active = t
    bpy.ops.object.bake(type="EMIT", margin=6)
    img.filepath_raw = os.path.abspath(OUT)[:-4] + f"-{o.name}.png"
    img.file_format = "PNG"
    img.save()
    m = bpy.data.materials.new(o.name)
    m.use_nodes = True
    n = m.node_tree.nodes
    t = n.new("ShaderNodeTexImage")
    t.image = img
    m.node_tree.links.new(t.outputs[0], n["Principled BSDF"].inputs["Base Color"])
    n["Principled BSDF"].inputs["Roughness"].default_value = .8 if o.name == "Kasut" else .45
    o.data.materials.clear()
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.material_index = 0
    return o


def rack(name, W, D, rows, rh, size):
    H, w = .05 + rows * rh + T, W / 2
    parts = []
    for s in (-1, 1):
        x = (-w, -w + T) if s < 0 else (w - T, w)
        parts.append(prism([(-D / 2, 0), (D / 2, 0), (D / 2, H + .03), (-D / 2, H + .03)], *x, CREAM, "x"))
    for r in range(rows + 1):
        z = .05 + r * rh
        parts.append(box(-w + T, w - T, -D / 2 + .006, D / 2 - .012, z, z + T, CREAM))
        if r < rows:  # a low lip holds the shoes in
            parts.append(box(-w + T, w - T, -D / 2 + .006, -D / 2 + .02, z + T - .002, z + T + .014, CREAM, .003))
    parts.append(box(-w + T, w - T, -D / 2 + .03, D / 2 - .012, 0, .05, INNER, 0))
    parts.append(box(-w + T, w - T, D / 2 - .012, D / 2, .05, H, INNER, 0))
    parts.append(prism([(-w + T, H), (w - T, H), (w - T, H + .07), (w * .62, H + .2), (-w * .62, H + .2), (-w + T, H + .07)],
                       D / 2 - .03, D / 2, CREAM, "y"))
    return join(parts, name, size)


def sandals():
    parts = []
    for sx in (-1, 1):
        ring = []
        for i in range(16):
            a = i * math.pi / 8
            half = .040 * (1 + .12 * math.cos(a)) * math.sin(a) * (1 if math.cos(a) > -.1 else .86)
            ring.append((half - sx * .004 * math.cos(a), .125 * math.cos(a)))
        # y towards the back: the toes point out of the rack (-y)
        new = [prism([(x, -y) for x, y in ring], 0, .010, SOLE, "z", 0),
               prism([(x * .95, -y * .97) for x, y in ring], .010, .017, STRAP, "z", .002)]
        for y0, wide, high in ((-.055, .027, .046), (-.016, .022, .053), (.078, .016, .058)):
            arc = [(.040 * math.cos(t), .012 + high * math.sin(t)) for t in [math.pi * i / 7 for i in range(8)]]
            inner = [(a * .9, b - .004) for a, b in reversed(arc)]
            new.append(prism(arc + inner, y0 - wide / 2, y0 + wide / 2, STRAP, "y", 0))
        # the strap between the toes and over the instep
        new.append(box(-.005, .005, -.088, -.05, .040, .046, STRAP, 0))
        new.append(box(-.005, .005, -.092, -.086, .015, .046, STRAP, 0))
        for o in new:
            o.location.x = sx * .053
        parts += new
    bpy.context.view_layer.update()
    for o in parts:
        o.data.transform(o.matrix_world)
        o.location = (0, 0, 0)
    return join(parts, "Kasut", 512)


sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = 8
sc.cycles.device = "CPU"
made = [rack("RakRendah", **LOW, size=1024)]
made[0].hide_render = True
made.append(rack("RakTinggi", **TALL, size=1024))
made[1].hide_render = True
made.append(sandals())
bpy.ops.object.select_all(action="DESELECT")
for o in made:
    o.hide_render = False
    o.select_set(True)
    print(o.name, "tris", sum(len(p.vertices) - 2 for p in o.data.polygons), "size", np.round(o.dimensions, 3))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_animations=False, export_image_format="AUTO")
