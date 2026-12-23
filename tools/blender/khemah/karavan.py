"""The caravan tent of the game, made from the owner's Blender file (RAWI-Khemah-Karavan.blend).

  python -I karavan.py <RAWI-Khemah-Karavan.blend> <out folder>

The shapes, colours and places are the owner's; the file itself is never written to. This script only
gets it ready for the game: the studio (ground, lights) is left out, every colour goes into the
vertices, cloth gets UVs in metres for the weave, each point is shaded by how much sky it sees, and
three levels of detail are written (near, middle, far), two meshes each at most:
  kain    all that is woven: roof, walls, door curtains, rug, cushions, sacks, ropes
  barang  wood, clay, copper and lantern glass
The second UV set carries data, not a picture: in kain x = how far the wind moves it (y = 1 when it
moves up and down, 0 when along its normal); in barang x = 0 matt, 0.5 copper, 1 lantern glass.
A stone hearth is added in front (owner, 21 Dec 2026: a small fire at every tent).
Frame: front towards -y (three.js +z), metres. Also writes khemah.json, the solid parts for walking.
"""
import json
import math
import random
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

SRC, OUT = sys.argv[-2:]
R = random.Random(7)
TILE = 1.3  # metres of cloth in one picture of the weave
WOVEN = ('Bulu', 'Kain', 'Kusyen', 'Tenunan', 'Tali')
SHEET = ('Bumbung', 'Dinding', 'Penyingkap')
FIRE = (0.0, -4.0)

bpy.ops.wm.open_mainfile(filepath=SRC, use_scripts=False)
root = next(c for c in bpy.context.scene.collection.children if c.name.startswith('RAWI'))
SOURCE = [o for o in root.all_objects if o.type in ('MESH', 'CURVE')]


def box_of(o):
    b = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return [min(v[i] for v in b) for i in range(3)], [max(v[i] for v in b) for i in range(3)]


def kind(o):
    return o.name.split('.')[0]


def rgb(m):
    return tuple(next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value[:3])


def fetch(o, level):
    """One object as a mesh of its own, as light as this level wants it; None when it is left out."""
    k = kind(o)
    small = ('Rumbai', 'Jahitan', 'Lilitan', 'Corak', 'Jalur sulam', 'Pusat motif', 'Penggantung', 'Jeriji', 'Ikat guni')
    if level == 1 and k.startswith(small):
        return None
    if level == 2 and not k.startswith(SHEET):
        return None
    o = o.copy()
    o.data = o.data.copy()
    bpy.context.scene.collection.objects.link(o)
    flat = min(o.dimensions) < 0.055  # stitched stripes and slats: plain slabs
    for m in list(o.modifiers):
        if m.type == 'SOLIDIFY' or (m.type in ('BEVEL', 'WEIGHTED_NORMAL') and (level or flat)):
            o.modifiers.remove(m)
    if o.type == 'CURVE':
        o.data.bevel_resolution = 0 if k.startswith(('Rumbai', 'Jahitan')) or level else 1
        o.data.resolution_u = 2
    ratio = None
    if k.startswith(SHEET):
        if level:
            d = o.modifiers.new('d', 'DECIMATE')
            d.decimate_type, d.delimit = 'DISSOLVE', {'MATERIAL'}
            d.angle_limit = math.radians(9 if level == 1 else 38)
    elif k.startswith(('Lilitan', 'Corak')):
        ratio = 0.34
    elif k.startswith(('Tempayan', 'Guni', 'Dulang', 'Cawan', 'Ikatan')):
        ratio = 0.3 if level else 0.7
    if ratio:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = ratio
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    me.transform(o.matrix_world)
    if not me.materials:  # curves: the slots stay with the object
        for slot in o.material_slots:
            me.materials.append(slot.material)
    if level and not k.startswith(SHEET) and (k.startswith(('Tilam', 'Kusyen', 'Peti', 'Palang', 'Motif', 'Hamparan', 'Jalur'))):
        me.shade_flat()
    bpy.data.objects.remove(o)
    return me


def wind(k, p):
    """How far this point moves in the wind (0..1), and whether it is the roof."""
    if k.startswith(('Bumbung', 'Rumbai', 'Jahitan')):
        slack = abs(math.sin(math.pi * p.x / 3.5)) if abs(p.x) < 3.5 else 0.0
        return 0.55 * slack * min(1.0, abs(p.y) / 0.8), 1.0
    if k.startswith('Dinding'):
        return max(0.0, math.sin(math.pi * min(1.0, max(0.0, (p.z - 0.1) / 2.0)))) * (0.0 if abs(abs(p.y) - 2.35) < 0.15 and abs(p.x) > 3.4 else 1.0), 0.0
    if k.startswith('Penyingkap'):
        return max(0.0, 1.0 - abs(p.z - 0.25) / 0.7) * min(1.0, max(0.0, (3.4 - abs(p.x)) / 0.5)), 0.0
    return 0.0, 0.0


def dress(me, k):
    """Colours, weave UVs and the data UVs."""
    cols = [rgb(m) for m in me.materials]
    names = [m.name for m in me.materials]
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    uv, data = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='Data')
    for p in me.polygons:
        c, n = cols[p.material_index], names[p.material_index]
        a = max(range(3), key=lambda i: abs(p.normal[i]))
        slope = 1 / max(0.3, abs(p.normal.z)) if a == 2 else 1
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            ca.data[li].color = (*c, 1)
            uv.data[li].uv = ((v.y if a == 0 else v.x) / TILE, (v.y * slope if a == 2 else v.z) / TILE)
            if n.startswith(WOVEN):
                w, up = wind(k, v)
                data.data[li].uv = (w, 1 - up)  # the exporter turns v over
            else:
                data.data[li].uv = (0.5 if n.startswith('Tembaga') else 1.0 if n.startswith('Kaca') else 0.0, 1)
    me.materials.clear()


def hearth(level):
    """A ring of stones, ash and half-burnt wood."""
    out = []

    def add(kindof, col, at, scale, turn=(0, 0, 0), **k):
        getattr(bpy.ops.mesh, f'primitive_{kindof}_add')(location=at, rotation=turn, **k)
        o = bpy.context.object
        o.scale = scale
        bpy.context.view_layer.update()
        me = o.data.copy()
        me.transform(o.matrix_world)
        bpy.data.objects.remove(o)
        m = bpy.data.materials.new('Batu')
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*col, 1)
        me.materials.append(m)
        me.shade_smooth()
        out.append((me, 'Unggun'))

    rs = random.Random(11)
    for i in range(12):
        a = 2 * math.pi * i / 12 + rs.uniform(-0.08, 0.08)
        g = rs.uniform(0.16, 0.27)
        r = rs.uniform(0.11, 0.155)
        add('ico_sphere', (g, g * 0.86, g * 0.7), (FIRE[0] + math.cos(a) * 0.5, FIRE[1] + math.sin(a) * 0.5, 0.055), (r * rs.uniform(0.95, 1.25), r, r * 0.78), (0, 0, a), subdivisions=1 if level else 2, radius=1)
    add('cylinder', (0.035, 0.03, 0.027), (*FIRE, 0.012), (1, 1, 1), vertices=14, radius=0.44, depth=0.03)
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.3
        add('cylinder', (0.055, 0.036, 0.024), (FIRE[0] + math.cos(a) * 0.2, FIRE[1] + math.sin(a) * 0.2, 0.12), (1, 1, 1), (0, math.radians(68), a + math.pi), vertices=6, radius=0.036, depth=0.46)
    return out


def dallah(level):
    """The long-spouted coffee pot (dallah): a polished one on the tray, a sooty one by the fire."""
    prof = [(0.062, 0), (0.078, 0.02), (0.080, 0.05), (0.066, 0.095), (0.044, 0.125), (0.040, 0.14), (0.055, 0.165), (0.057, 0.170), (0.044, 0.185), (0.020, 0.215), (0.009, 0.232), (0.013, 0.243), (0.004, 0.255)]
    spout = [(-0.062, 0.075), (-0.095, 0.115), (-0.135, 0.165), (-0.172, 0.176)]
    handle = [(0.050, 0.155), (0.100, 0.160), (0.115, 0.125), (0.100, 0.075), (0.074, 0.045)]
    sides = 10 if level else 20
    out = []
    for name, at, turn, k, col in (
        ('Tembaga dallah', (-1.31, 0.94, 0.30), 0.7, 1.15, (0.62, 0.36, 0.12)),
        ('Tembaga dallah jelaga', (FIRE[0] + 0.33, FIRE[1] + 0.62, 0.0), 2.3, 1.05, (0.10, 0.065, 0.04)),
    ):
        bm = bmesh.new()

        def skin(rings, wrap=True):
            vs = [[bm.verts.new(p) for p in r] for r in rings]
            for a, b in zip(vs, vs[1:]):
                for j in range(len(a)):
                    bm.faces.new((a[j], a[(j + 1) % len(a)], b[(j + 1) % len(a)], b[j]))
            bm.faces.new(vs[0][::-1])
            bm.faces.new(vs[-1])

        def tube(line, radius, n):
            rings = []
            for i, (x, z) in enumerate(line):
                p, q = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
                dx, dz = q[0] - p[0], q[1] - p[1]
                d = math.hypot(dx, dz)
                nx, nz = -dz / d, dx / d
                r = radius(i / (len(line) - 1))
                rings.append([Vector((x + nx * r * math.cos(a), r * math.sin(a), z + nz * r * math.cos(a))) for a in (2 * math.pi * j / n for j in range(n))])
            skin(rings)

        skin([[Vector((r * math.cos(a), r * math.sin(a), z)) for a in (2 * math.pi * j / sides for j in range(sides))] for r, z in prof])
        tube(spout, lambda t: 0.021 - 0.012 * t, 5 if level else 9)
        tube(handle, lambda t: 0.0075, 4 if level else 7)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.transform(Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(k, 4))
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*col, 1)
        me.materials.append(m)
        me.shade_smooth()
        out.append((me, 'Dallah'))
    return out


def join(parts, name):
    obs = []
    for me in parts:
        o = bpy.data.objects.new(name, me)
        scene.collection.objects.link(o)
        obs.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    return o


def shade(obs, strength=0.45, rays=26):
    """Darken every point by how little sky it sees (kept in the colours)."""
    vs, fs = [], []
    for o in obs:
        b = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        fs += [[b + k for k in p.vertices] for p in o.data.polygons]
    b = len(vs)
    vs += [Vector(p) for p in ((-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0))]
    fs.append([b, b + 1, b + 2, b + 3])
    tree = BVHTree.FromPolygons(vs, fs)
    dirs = []
    for i in range(rays):
        z = 1 - (i + 0.5) / rays
        a = i * 2.39996
        dirs.append(Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)))
    for o in obs:
        me = o.data
        light = []
        for v in me.vertices:
            q = v.normal.to_track_quat('Z', 'Y')
            best = 0.0
            for side in (1, -1) if o.name.startswith('kain') else (1,):
                s = 0.0
                for d in dirs:
                    hit = tree.ray_cast(v.co + v.normal * side * 0.012, q @ d * side, 2.6)
                    s += 1.0 if hit[0] is None else min(1.0, hit[3] / 2.6) * 0.55
                best = max(best, s / rays)
            light.append(1 - strength * (1 - best))
        ca = me.color_attributes['Col']
        for lp in me.loops:
            k, c = light[lp.vertex_index], ca.data[lp.index].color
            ca.data[lp.index].color = (c[0] * k, c[1] * k, c[2] * k, 1)


def solids():
    """Walls, poles and goods to walk round: x, z, width, depth, height (three.js frame)."""
    out = [[0, -2.4, 7.2, 0.22, 2.2], [-3.6, 0, 0.22, 4.8, 2.2], [3.6, 0, 0.22, 4.8, 2.2], [-3.3, 2.4, 0.6, 0.2, 2.1], [3.3, 2.4, 0.6, 0.2, 2.1]]

    def around(keep, top):
        bs = [box_of(o) for o in SOURCE if keep(o)]
        x0, y0 = min(b[0][0] for b in bs), min(b[0][1] for b in bs)
        x1, y1 = max(b[1][0] for b in bs), max(b[1][1] for b in bs)
        out.append([(x0 + x1) / 2, -(y0 + y1) / 2, x1 - x0, y1 - y0, top])

    for o in SOURCE:
        lo, hi = box_of(o)
        mid = (lo[0] + hi[0]) / 2
        if kind(o).startswith('Tiang') and abs(mid) < 1:
            around(lambda q, o=o: q is o, 1.0)
        if kind(o).startswith('Tempayan'):
            around(lambda q, o=o: q is o, 0.6)
    around(lambda o: kind(o).startswith('Tilam tempat'), 0.4)
    around(lambda o: kind(o) == 'Tilam sisi' and box_of(o)[1][0] < 0, 0.4)
    around(lambda o: kind(o) == 'Tilam sisi' and box_of(o)[0][0] > 0, 0.4)
    around(lambda o: kind(o).startswith('Dulang'), 0.4)
    around(lambda o: kind(o).startswith('Peti'), 0.5)
    around(lambda o: kind(o).startswith('Guni'), 0.5)
    out.append([FIRE[0], -FIRE[1], 1.1, 1.1, 0.4])
    return [[round(v, 3) for v in s] for s in out]


rug = box_of(next(o for o in SOURCE if kind(o).startswith('Hamparan')))
json.dump({
    'solids': solids(),
    'fire': [FIRE[0], -FIRE[1]],
    'half': [3.6, 2.4, 2.4],
    'rug': [rug[0][0], -rug[1][1], rug[1][0], -rug[0][1], 0.075],
}, open(f'{OUT}/khemah.json', 'w'), indent=1)

scene = bpy.data.scenes.new('Eksport')
built = {}
for level in (0, 1, 2):
    bpy.context.window.scene = next(s for s in bpy.data.scenes if s.name != 'Eksport') if bpy.context.window else None
    got = [(m, kind(o)) for o in SOURCE for m in [fetch(o, level)] if m]
    if level < 2:
        got += hearth(level)
        got += dallah(level)
    kain, barang = [], []
    for me, k in got:
        if not me.materials:
            raise SystemExit(f'no material: {k}, {len(me.polygons)} faces')
        woven = me.materials[0].name.startswith(WOVEN)
        dress(me, k)
        (kain if woven else barang).append(me)
    bpy.context.window.scene = scene
    built[level] = [join(kain, f'kain-{level}')] + ([join(barang, f'barang-{level}')] if barang else [])
for level, obs in built.items():
    shade(obs)
mat = bpy.data.materials.new('Khemah')
mat.use_nodes = True
vc = mat.node_tree.nodes.new('ShaderNodeVertexColor')
vc.layer_name = 'Col'
mat.node_tree.links.new(vc.outputs['Color'], mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
bpy.ops.object.select_all(action='DESELECT')
for obs in built.values():
    for o in obs:
        o.data.materials.append(mat)
        o.data.uv_layers.active_index = 0
        o.select_set(True)
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
bpy.ops.export_scene.gltf(filepath=f'{OUT}/khemah-asal.glb', export_format='GLB', export_yup=True, use_selection=True, use_active_scene=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_image_format='NONE')
