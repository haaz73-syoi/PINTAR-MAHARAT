"""Bedouin tent (bayt al-sha'r) for the caravan ground, built in Blender.

  python khemah.py <out folder> [preview.png]

The roof is a real cloth simulation: woven cloth laid over rows of poles, pinned at the pole heads
and pulled out by ropes, sagging under its own weight. Walls hang in folds whose arc length is the
cloth's own length (3d-cloth-material skill), so the weave never stretches.
Frame: x along the tent, front towards -y (three.js +z), z up, metres. Two sizes: 'besar', 'kecil'.
Writes khemah-<size>.glb (nodes: kain, sadu, kayu, barang; and kain-jauh for far away) and khemah.json
(solid parts in the three.js frame, for walking).
"""
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = sys.argv[1]
PREVIEW = sys.argv[2] if len(sys.argv) > 2 else None
R = random.Random(5)

SIZES = {
    # columns of poles (x), depth of the front and back rows, heights front / middle / back
    'besar': dict(cols=[-4.5, -1.5, 1.5, 4.5], front=-2.3, back=2.2, h=(2.2, 2.65, 1.65), divider=1.5),
    'kecil': dict(cols=[-3.0, 0.0, 3.0], front=-2.0, back=1.9, h=(2.15, 2.5, 1.6), divider=None),
}


# ---------- a small mesh builder ----------
class Mesh:
    def __init__(self):
        self.v, self.f, self.uv, self.col, self.smooth = [], [], [], [], []

    def grid(self, P, UV, col=(1, 1, 1), flip=False, wrap=False, smooth=True):
        """P[i][j] points, UV[i][j]; wrap joins the last j to the first (uv must then have one more j)."""
        n, m = len(P), len(P[0])
        b = len(self.v)
        for i in range(n):
            for j in range(m):
                self.v.append(P[i][j])
        for i in range(n - 1):
            for j in range(m if wrap else m - 1):
                k = (j + 1) % m
                q = [(i, j, j), (i, k, j + 1), (i + 1, k, j + 1), (i + 1, j, j)]
                if flip:
                    q = q[::-1]
                self.f.append([b + a * m + c for a, c, _ in q])
                self.uv.append([UV[a][d] for a, _, d in q])
                c = col(i, j) if callable(col) else col
                self.col.append(c)
                self.smooth.append(smooth)
        return b

    def tube(self, pts, r, sides=7, col=(1, 1, 1), caps=True, vscale=1.0):
        pts = [Vector(p) for p in pts]
        rad = r if callable(r) else (lambda t: r)
        P, UV, s = [], [], 0.0
        side = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if side is None:
                side = t.cross(Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))).normalized()
            side = (side - t * side.dot(t)).normalized()
            up = t.cross(side)
            if i:
                s += (p - pts[i - 1]).length
            q = rad(i / max(1, len(pts) - 1))
            P.append([p + (side * math.cos(a) + up * math.sin(a)) * q for a in [2 * math.pi * j / sides for j in range(sides)]])
            UV.append([(j / sides * 2 * math.pi * q * vscale, s * vscale) for j in range(sides + 1)])
        self.grid(P, UV, col, wrap=True, flip=True)
        if caps:
            for ring, rev in ((P[0], False), (P[-1], True)):
                b = len(self.v)
                self.v += ring
                f = list(range(b, b + sides))
                self.f.append(f[::-1] if rev else f)
                self.uv.append([(0, 0)] * sides)
                self.col.append(col if not callable(col) else col(0, 0))
                self.smooth.append(False)

    def lathe(self, at, profile, sides=20, col=(1, 1, 1), squash=1.0, turn=0.0, wobble=0.0):
        """profile: (radius, z) from the bottom up."""
        P, UV = [], []
        for i, (r, z) in enumerate(profile):
            ring = []
            for j in range(sides):
                a = 2 * math.pi * j / sides + turn
                q = r * (1 + wobble * math.sin(3 * a + at[0] * 9) + wobble * 0.6 * math.sin(5 * a + i))
                ring.append(Vector((at[0] + math.cos(a) * q, at[1] + math.sin(a) * q * squash, at[2] + z)))
            P.append(ring)
            UV.append([(j / sides, z) for j in range(sides + 1)])
        self.grid(P, UV, col, wrap=True)

    def cushion(self, at, size, turn, scale=1.0, tilt=0.0):
        """A stuffed bolster: a rounded box, its cloth in metres."""
        sx, sy, sz = [s / 2 for s in size]
        n, m = 13, 28
        ct, st = math.cos(turn), math.sin(turn)
        p_ = lambda c, e: math.copysign(abs(c) ** e, c)
        P, UV = [], []
        for i in range(n):
            a = -math.pi / 2 + math.pi * i / (n - 1)
            row = []
            for j in range(m):
                b = 2 * math.pi * j / m
                x = p_(math.sin(a), 0.55) * sx
                y = p_(math.cos(a), 0.45) * p_(math.cos(b), 0.7) * sy
                z = p_(math.cos(a), 0.45) * p_(math.sin(b), 0.7) * sz
                y2, z2 = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt)
                row.append(Vector((at[0] + x * ct - y2 * st, at[1] + x * st + y2 * ct, at[2] + sz + z2)))
            P.append(row)
            UV.append([((x_ := math.sin(a)) * sx / 2.4 * scale + 0.13 * turn, 0.5 + (j / m - 0.5) * 2 * (sy + sz) / 1.2 * scale) for j in range(m + 1)])
        self.grid(P, UV, wrap=True)

    def box(self, at, size, col, turn=0.0):
        sx, sy, sz = [s / 2 for s in size]
        c, s = math.cos(turn), math.sin(turn)
        V = [Vector((at[0] + x * c - y * s, at[1] + x * s + y * c, at[2] + z)) for x, y, z in
             [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz), (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz)]]
        for q in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            b = len(self.v)
            self.v += [V[k] for k in q]
            self.f.append([b, b + 1, b + 2, b + 3])
            self.uv.append([(0, 0), (1, 0), (1, 1), (0, 1)])
            self.col.append(col)
            self.smooth.append(False)

    def build(self, name, mat):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.v], [], self.f)
        me.uv_layers.new(name='UVMap')
        me.uv_layers[0].data.foreach_set('uv', [c for f in self.uv for uv in f for c in uv])
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        k = 0
        for f, c in zip(self.f, self.col):
            for _ in f:
                ca.data[k].color = (*[x ** 2.2 for x in c], 1)  # written as sRGB, stored linear
                k += 1
        me.polygons.foreach_set('use_smooth', self.smooth)
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        return ob


def material(name, tex=None, rough=0.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    if PREVIEW and tex:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(tex)
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1
        nt.links.new(t.outputs['Color'], mix.inputs['A'])
        nt.links.new(vc.outputs['Color'], mix.inputs['B'])
        nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    else:
        nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    return m


# ---------- the roof: a cloth simulation ----------
TILE = 1.3  # metres of cloth in one picture
EAVE = 0.34


def roof(spec, step=0.1):
    cols, h = spec['cols'], spec['h']
    x0, x1 = cols[0] - EAVE, cols[-1] + EAVE
    y0, y1 = spec['front'] - EAVE, spec['back'] + 0.12
    nx, ny = round((x1 - x0) / step) + 1, round((y1 - y0) / step) + 1
    xs, ys = np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)

    def height(y):
        z = np.interp(y, [spec['front'], 0, spec['back']], h)
        return z - max(0, spec['front'] - y) * 0.55 - max(0, y - spec['back']) * 0.6

    end = lambda x: -0.5 * max(0, cols[0] - x, x - cols[-1])
    verts = [(x, y, height(y) + end(x)) for y in ys for x in xs]
    faces = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    me = bpy.data.meshes.new('bumbung')
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('bumbung', me)
    bpy.context.collection.objects.link(ob)
    pin = ob.vertex_groups.new(name='pin')
    heads = [(cx, cy) for cx in cols for cy in (spec['front'], 0.0, spec['back'])]
    # Pole heads, and the back edge laced to the wall rope.
    ids = [k for k, (x, y, z) in enumerate(verts) if min(math.hypot(x - a, y - b) for a, b in heads) < 0.13 or y > spec['back'] - 0.02]
    pin.add(ids, 1.0, 'ADD')
    c = ob.modifiers.new('kain', 'CLOTH')
    s = c.settings
    s.quality, s.mass = 8, 0.5
    s.tension_stiffness = s.compression_stiffness = 40
    s.shear_stiffness, s.bending_stiffness = 12, 1.2
    s.tension_damping = s.compression_damping = 20
    s.air_damping = 2
    s.vertex_group_mass = 'pin'
    s.shrink_min = -0.022
    c.collision_settings.use_collision = False
    c.point_cache.frame_start, c.point_cache.frame_end = 1, 70
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, 70
    for f in range(1, 71):
        sc.frame_set(f)
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    co = np.empty(len(ev.vertices) * 3)
    ev.vertices.foreach_get('co', co)
    bpy.data.objects.remove(ob)
    G = co.reshape(ny, nx, 3)
    # The cloth's own metres along x and y (rest lengths), so the weave does not swim.
    U = (xs - x0)[None, :].repeat(ny, 0)
    V = (ys - y0)[:, None].repeat(nx, 1)
    return G, U, V


def wall(m, path, top, seed, amp=0.075, hem=0.03, rise=10, step=0.07, pull=0.0):
    """A hanging wall along a ground path [(x,y)…]; top(s) gives the height it is laced to."""
    rr = random.Random(seed)
    pts = [Vector((*p, 0)) for p in path]
    segs = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    total = sum(segs)
    n = max(4, round(total / step))
    ph = [rr.uniform(0, 6.28) for _ in range(4)]
    P, UV = [], []
    cloth = 0.0
    prev = None
    for i in range(n + 1):
        s = total * i / n
        k, r = 0, s
        while k < len(segs) - 1 and r > segs[k]:
            r -= segs[k]
            k += 1
        t = (pts[k + 1] - pts[k]) / segs[k]
        base = pts[k] + t * r
        nrm = Vector((t.y, -t.x, 0))
        fold = math.sin(s * 9.5 + ph[0] + 0.8 * math.sin(s * 2.1 + ph[1])) + 0.35 * math.sin(s * 19 + ph[2]) + 0.6 * math.sin(s * 3.1 + ph[3])
        h = top(s / total, base)
        row, uvr = [], []
        here = base + nrm * fold * amp * 0.7
        if prev is not None:
            cloth += (here - prev).length
        prev = here
        for j in range(rise + 1):
            q = j / rise  # 0 at the ground
            grow = 0.25 + 0.75 * (1 - q) ** 0.8
            off = fold * amp * grow + 0.10 * (1 - q) ** 3 - pull * math.sin(math.pi * q) * 0.12
            row.append(base + nrm * off + Vector((0, 0, max(hem * (0.3 + 0.3 * fold) if j == 0 else 0, 0) + q * h)))
            uvr.append((cloth / TILE, q * h / TILE + 0.37))
        P.append(row)
        UV.append(uvr)
    m.grid(P, UV)
    m.tube([r[0] + Vector((0, 0, 0.012)) for r in P], 0.016, 5, caps=False, vscale=1 / TILE)
    return P


WOOD, DARKWOOD = (0.62, 0.50, 0.38), (0.45, 0.34, 0.25)
ROPE = (0.60, 0.48, 0.32)


def tent(name, spec):
    kain, sadu, kayu, barang = Mesh(), Mesh(), Mesh(), Mesh()
    cols, h = spec['cols'], spec['h']
    F, B = spec['front'], spec['back']
    G, U, V = roof(spec)
    ny, nx, _ = G.shape
    pt = lambda j, i: Vector(G[j][i])
    P = [[pt(j, i) for i in range(nx)] for j in range(ny)]
    kain.grid(P, [[(U[j][i] / TILE, V[j][i] / TILE) for i in range(nx)] for j in range(ny)])
    # Rolled hem all round: the cloth has a thickness at its edges.
    ring = [P[0][i] for i in range(nx)] + [P[j][-1] for j in range(1, ny)] + [P[-1][i] for i in range(nx - 2, -1, -1)] + [P[j][0] for j in range(ny - 2, 0, -1)]
    kain.tube(ring + ring[:1], 0.02, 6, caps=False, vscale=1 / TILE)

    x_of = lambda x: (x - (cols[0] - EAVE)) / (cols[-1] - cols[0] + 2 * EAVE) * (nx - 1)
    y_of = lambda y: (y - (F - EAVE)) / (B + 0.12 - F + EAVE) * (ny - 1)

    def roof_z(x, y):
        i, j = min(nx - 1.001, max(0, x_of(x))), min(ny - 1.001, max(0, y_of(y)))
        a, b = int(i), int(j)
        u, v = i - a, j - b
        return (G[b][a][2] * (1 - u) + G[b][a + 1][2] * u) * (1 - v) + (G[b + 1][a][2] * (1 - u) + G[b + 1][a + 1][2] * u) * v

    # Walls: the back and both sides; the front stays open.
    L, Rr = cols[0], cols[-1]
    wall(kain, [(Rr, B), (L, B)], lambda t, p: roof_z(p.x, B) - 0.01, 3)
    wall(kain, [(L, B), (L, F + 0.35)], lambda t, p: roof_z(L, p.y) - 0.01, 4)
    wall(kain, [(Rr, F + 0.35), (Rr, B)], lambda t, p: roof_z(Rr, p.y) - 0.01, 6)
    solids = [
        ((L + Rr) / 2, B, Rr - L + 0.3, 0.3, 2.0),
        (L, (F + B) / 2 + 0.15, 0.3, B - F, 2.2),
        (Rr, (F + B) / 2 + 0.15, 0.3, B - F, 2.2),
    ]
    if name == 'kecil':
        # One front corner is let down against the wind, its edge pulled aside.
        wall(kain, [(L, F), (L + 1.5, F - 0.05)], lambda t, p: roof_z(p.x, F) - 0.01, 9, amp=0.09, pull=1)
        solids.append((L + 0.75, F, 1.5, 0.3, 2.0))

    # Poles: each leans a little, wrapped where the cloth sits, a wooden pad under the cloth.
    for ci, cx in enumerate(cols):
        for ri, cy in enumerate((F, 0.0, B)):
            top = Vector((cx, cy, h[ri] - 0.012))
            foot = Vector((cx + R.uniform(-0.07, 0.07), cy + (-0.10 if ri == 0 else 0.0) + R.uniform(-0.05, 0.05), -0.12))
            n = 9
            line = []
            for k in range(n):
                t = k / (n - 1)
                line.append(foot.lerp(top, t) + Vector((math.sin(t * 5 + cx) * 0.012, math.sin(t * 4 + cx * 2) * 0.012, 0)) * (1 - t))
            r0 = R.uniform(0.042, 0.052)
            kayu.tube(line, lambda t: r0 * (1.08 - 0.25 * t), 9, WOOD, vscale=0.9)
            kayu.tube([top + Vector((-0.16, 0, -0.012)), top + Vector((0.16, 0, -0.012))], 0.026, 7, DARKWOOD, vscale=0.9)
            for w in range(3):
                z = h[ri] - 0.10 - w * 0.022
                c = foot.lerp(top, (z + 0.12) / (h[ri] + 0.12))
                barang.tube([c + Vector((math.cos(a) * 0.052, math.sin(a) * 0.052, 0.004 * math.sin(a))) for a in [2 * math.pi * k / 10 for k in range(11)]], 0.010, 5, ROPE, caps=False)
            if ri < 2 and 0 < ci < len(cols) - 1:
                solids.append((cx, cy, 0.22, 0.22, 1.0))
            elif ri == 0:
                solids.append((cx, cy, 0.22, 0.22, 1.0))

    # Guy ropes and pegs: slack ropes, a spliced knot, a peg driven in at a slant.
    def guy(a, out, reach):
        a = Vector(a)
        d = Vector((*out, 0)).normalized()
        foot = Vector((a.x + d.x * reach, a.y + d.y * reach, 0.09))
        line = []
        for k in range(13):
            t = k / 12
            p = a.lerp(foot, t)
            p.z -= 0.10 * math.sin(math.pi * t)
            line.append(p)
        barang.tube(line, 0.0125, 5, ROPE, caps=False)
        for k in range(3):
            q = line[2 + 0].lerp(line[3], k * 0.3)
            barang.tube([q - d * 0.03, q + d * 0.03], 0.022, 6, (0.5, 0.39, 0.25))
        kayu.tube([foot - d * 0.13 + Vector((0, 0, -0.22)), foot + d * 0.05 + Vector((0, 0, 0.09))], lambda t: 0.018 + 0.014 * t, 7, DARKWOOD, vscale=0.9)

    for cx in cols:
        guy((cx, F - 0.02, h[0]), (R.uniform(-0.12, 0.12), -1), 1.75)
        guy((cx, B + 0.02, h[2]), (R.uniform(-0.12, 0.12), 1), 1.5)
    for cy, hh in ((F, h[0]), (0, h[1]), (B, h[2])):
        guy((L - 0.02, cy, hh), (-1, -0.35 if cy < 0 else 0.35 if cy > 0 else 0), 1.6 + hh * 0.2)
        guy((Rr + 0.02, cy, hh), (1, -0.35 if cy < 0 else 0.35 if cy > 0 else 0), 1.6 + hh * 0.2)

    # ---- inside ----
    div = spec['divider']
    right = div if div else Rr - 0.25

    def rug(cx, cy, w, d, turn, v0, v1, seed):
        """A rug lying on uneven ground, w along the pattern (2.4 m of picture), d across it."""
        rr = random.Random(seed)
        a, b = rr.uniform(0, 6), rr.uniform(0, 6)
        n, m_ = 26, 16
        c, s = math.cos(turn), math.sin(turn)
        P, UV = [], []
        for i in range(n + 1):
            row, uvr = [], []
            for j in range(m_ + 1):
                x, y = (i / n - 0.5) * w, (j / m_ - 0.5) * d
                z = 0.022 + 0.010 * math.sin(x * 3.1 + a) * math.sin(y * 3.7 + b)
                edge = i in (0, n) or j in (0, m_)
                row.append(Vector((cx + x * c - y * s, cy + x * s + y * c, 0.002 if edge else z)))
                uvr.append((x / 2.4, v0 + (v1 - v0) * j / m_))
            P.append(row)
            UV.append(uvr)
        sadu.grid(P, UV)
        # Fringe at both ends: bundles of warp threads.
        for e in (-1, 1):
            for k in range(int(d / 0.045)):
                y = -d / 2 + 0.02 + k * 0.045
                x = e * w / 2
                q = lambda ox, oy, z: Vector((cx + (x + ox) * c - (y + oy) * s, cy + (x + ox) * s + (y + oy) * c, z))
                j = rr.uniform(-0.012, 0.012)
                barang.tube([q(0, 0, 0.012), q(e * 0.05, j, 0.012), q(e * 0.11, j * 2.4, 0.007)], 0.006, 3, (0.80, 0.70, 0.52), caps=False)

    mid = (L + right) / 2
    span = right - L - 0.5
    rug(mid, 0.55, span, 2.1, 0.0, 0.0, 1.0, 1)
    rug(mid - span * 0.22, -1.05, span * 0.52, 1.05, 0.03, 0.235, 0.765, 2)
    rug(mid + span * 0.29, -1.0, span * 0.40, 0.95, -0.05, 0.0, 0.42, 3)
    # Bolsters along the back and one end, one to lean on between them.
    k = 0
    x = L + 0.75
    while x < right - 0.5:
        sadu.cushion((x, B - 0.42, 0.03), (0.82, 0.32, 0.34), R.uniform(-0.05, 0.05), 1.0, 0.12)
        x += 0.93
        k += 1
    sadu.cushion((L + 0.45, 0.75, 0.03), (0.80, 0.30, 0.32), math.pi / 2 + 0.05)
    sadu.cushion((L + 0.47, -0.25, 0.03), (0.80, 0.30, 0.32), math.pi / 2 - 0.06)
    sadu.cushion((mid + 0.35, 0.95, 0.03), (0.52, 0.34, 0.30), 0.35, 0.8)

    if div:
        # The woven curtain between the guests' side and the family's side.
        P, UV = [], []
        y0, y1 = -1.55, B - 0.05
        n = 56
        s_ = 0.0
        for i in range(n + 1):
            y = y0 + (y1 - y0) * i / n
            f = math.sin(y * 9 + 1.5 * math.sin(y * 1.3)) * 0.05
            row, uvr = [], []
            top = min(1.72, roof_z(div, y) - 0.12) - 0.05 * abs(math.sin((y - y0) * 2.05))
            s_ += math.hypot((y1 - y0) / n, 0.03)
            for j in range(10):
                q = j / 9
                row.append(Vector((div + f * (1.1 - 0.7 * q), y, 0.03 + q * (top - 0.03))))
                uvr.append((s_ / 2.4, q * (top / 1.2) * 0.72 + 0.0))
            P.append(row)
            UV.append(uvr)
        sadu.grid(P, UV)
        barang.tube([Vector((div, y0 + (y1 - y0) * i / 24, P[min(n, round(i / 24 * n))][-1].z + 0.01)) for i in range(25)], 0.014, 5, ROPE, caps=False)
        solids.append((div, (y0 + y1) / 2, 0.24, y1 - y0, 1.0))
        # The family's side: grain sacks, folded blankets, jars, a churn skin on its tripod.
        for sx_, sy_, r, hh in ((3.95, 1.65, 0.33, 0.62), (3.25, 1.72, 0.30, 0.55), (4.02, 0.92, 0.31, 0.58)):
            sack(barang, (sx_, sy_), r, hh)
        solids.append((3.65, 1.4, 1.4, 1.2, 0.7))
        for q in range(5):
            sadu.cushion((2.15, 1.72, 0.02 + q * 0.12), (0.95, 0.55, 0.15), R.uniform(-0.05, 0.05), 0.9)
        jar(barang, (4.02, -0.35), 0.23, 0.62)
        jar(barang, (3.98, -0.95), 0.18, 0.45)
        rug(3.0, -0.2, 1.7, 1.2, math.pi / 2, 0.235, 0.765, 8)
        # Churn: three poles tied at the top, the skin hung between.
        t0 = Vector((3.0, -1.45, 1.35))
        for a in (0.3, 2.4, 4.5):
            kayu.tube([Vector((3.0 + math.cos(a) * 0.5, -1.45 + math.sin(a) * 0.5, -0.05)), t0 + Vector((math.cos(a), math.sin(a), 0)) * -0.06 + Vector((0, 0, 0.1))], 0.022, 7, WOOD, vscale=0.9)
        skin(barang, (3.0, -1.45, 0.78))
        solids.append((3.0, -1.45, 0.7, 0.7, 0.8))
    else:
        sack(barang, (2.5, 1.35), 0.31, 0.58)
        sack(barang, (2.52, 0.65), 0.28, 0.50)
        jar(barang, (2.55, -0.05), 0.21, 0.56)
        solids.append((2.5, 0.75, 0.7, 1.8, 0.7))

    # A camel saddle set down by the front pole, and a waterskin on the pole.
    saddle(kayu, sadu, barang, (cols[-2] + 1.05, F + 0.35))
    skin(barang, (L + 0.02, F - 0.17, 0.95), 0.75)
    # Serving things on a round copper tray: the pot and small cups.
    tray = (mid - 0.35, -0.35)
    COPPER, BRASS = (0.62, 0.36, 0.20), (0.66, 0.49, 0.22)
    barang.lathe((*tray, 0.045), [(0.0, 0), (0.29, 0), (0.33, 0.022), (0.335, 0.026), (0.325, 0.028), (0.285, 0.008), (0, 0.008)], 32, COPPER)
    pot(barang, (tray[0] + 0.02, tray[1] + 0.06, 0.055), BRASS)
    for a in (0.2, 1.1, 3.6, 4.5, 5.3):
        barang.lathe((tray[0] + math.cos(a) * 0.21, tray[1] + math.sin(a) * 0.21, 0.054), [(0, 0), (0.018, 0), (0.030, 0.022), (0.036, 0.046), (0.032, 0.046), (0.024, 0.02), (0, 0.012)], 14, (0.78, 0.72, 0.62))

    # ---- the hearth in front ----
    hx, hy = mid, F - 1.55
    for i in range(13):
        a = 2 * math.pi * i / 13 + R.uniform(-0.08, 0.08)
        stone(barang, (hx + math.cos(a) * 0.50, hy + math.sin(a) * 0.50), R.uniform(0.10, 0.15))
    n = 18
    barang.lathe((hx, hy, 0), [(0.46, 0.004), (0.36, 0.03), (0.18, 0.055), (0.0, 0.065)], n, lambda i, j: (0.17, 0.155, 0.145) if i < 1 else (0.085, 0.075, 0.07) if i < 2 else (0.36, 0.33, 0.31), wobble=0.04)
    for i in range(6):
        a = 2 * math.pi * i / 6 + 0.3
        kayu.tube([Vector((hx + math.cos(a) * 0.43, hy + math.sin(a) * 0.43, 0.05)), Vector((hx - math.cos(a + 0.3) * 0.05, hy - math.sin(a + 0.3) * 0.05, 0.17 + 0.02 * i))], lambda t: 0.036 - 0.008 * t, 7, (0.13, 0.10, 0.085), vscale=0.9)
    pot(barang, (hx + 0.34, hy + 0.20, 0.10), (0.16, 0.14, 0.13), 1.15)
    solids.append((hx, hy, 0.95, 0.95, 0.5))
    # Firewood stacked beside it.
    for i in range(9):
        lv, k = (0, i) if i < 4 else (1, i - 4) if i < 7 else (2, i - 7)
        y = hy + 0.1 + k * 0.085 + lv * 0.043
        kayu.tube([Vector((hx + 0.95 + R.uniform(-0.05, 0.05), y, 0.045 + lv * 0.075)), Vector((hx + 1.6 + R.uniform(-0.08, 0.08), y + R.uniform(-0.02, 0.02), 0.045 + lv * 0.075))], R.uniform(0.034, 0.044), 7, (0.50, 0.40, 0.31), vscale=0.9)

    # The roof once more with few triangles, for far away.
    jauh = Mesh()
    st = 4
    ji, ii = list(range(0, ny - 1, st)) + [ny - 1], list(range(0, nx - 1, st)) + [nx - 1]
    jauh.grid([[P_(G, j, i) for i in ii] for j in ji], [[(U[j][i] / TILE, V[j][i] / TILE) for i in ii] for j in ji])
    for path, top in (([(Rr, B), (L, B)], lambda t, p: roof_z(p.x, B)), ([(L, B), (L, F + 0.35)], lambda t, p: roof_z(L, p.y)), ([(Rr, F + 0.35), (Rr, B)], lambda t, p: roof_z(Rr, p.y))):
        a, b = Vector((*path[0], 0)), Vector((*path[1], 0))
        n = round((b - a).length / 0.35)
        rows = []
        for i in range(n + 1):
            p = a.lerp(b, i / n)
            nr = Vector(((b - a).y, -(b - a).x, 0)).normalized()
            p = p + nr * (0.05 * (-1) ** i)
            rows.append([p, p + Vector((0, 0, top(0, p)))])
        jauh.grid(rows, [[(i * 0.35 / TILE, 0.37), (i * 0.35 / TILE, 0.37 + 2 / TILE)] for i in range(n + 1)])

    return kain, sadu, kayu, barang, jauh, solids, (hx, hy)


P_ = lambda G, j, i: Vector(G[j][i])


def sack(m, at, r, h):
    c = (0.62, 0.50, 0.34)
    prof = [(0.0, 0.0), (r * 0.82, 0.0), (r * 1.0, h * 0.14), (r * 1.04, h * 0.36), (r * 0.98, h * 0.60), (r * 0.80, h * 0.80), (r * 0.42, h * 0.92), (r * 0.17, h * 0.97), (r * 0.15, h * 1.0), (r * 0.30, h * 1.09), (r * 0.26, h * 1.10), (0.0, h * 1.02)]
    m.lathe((*at, 0.0), prof, 22, c, wobble=0.045)
    m.tube([Vector((at[0] + math.cos(a) * r * 0.18, at[1] + math.sin(a) * r * 0.18, h * 0.985)) for a in [2 * math.pi * k / 12 for k in range(13)]], 0.012, 5, ROPE, caps=False)


def jar(m, at, r, h):
    prof = [(0, 0), (r * 0.45, 0), (r * 0.72, h * 0.12), (r * 0.98, h * 0.38), (r * 1.0, h * 0.52), (r * 0.84, h * 0.72), (r * 0.50, h * 0.85), (r * 0.42, h * 0.91), (r * 0.52, h * 0.985), (r * 0.52, h), (r * 0.40, h * 0.99), (r * 0.34, h * 0.88), (0, h * 0.8)]
    m.lathe((*at, 0), prof, 24, lambda i, j: (0.10, 0.07, 0.05) if i > 10 else (0.58, 0.36, 0.23) if i not in (4, 5) else (0.52, 0.31, 0.20))
    for a in (0.4, 0.4 + math.pi):
        c, s = math.cos(a), math.sin(a)
        m.tube([Vector((at[0] + c * q * r, at[1] + s * q * r, z * h)) for q, z in ((0.46, 0.92), (0.80, 0.94), (0.95, 0.84), (0.86, 0.70))], r * 0.09, 6, (0.55, 0.34, 0.22), caps=False)


def pot(m, at, col, k=1.0):
    """The long-spouted metal pot."""
    prof = [(0, 0), (0.062, 0), (0.078, 0.02), (0.080, 0.05), (0.066, 0.095), (0.044, 0.125), (0.040, 0.14), (0.055, 0.165), (0.057, 0.170), (0.044, 0.185), (0.020, 0.215), (0.009, 0.232), (0.013, 0.243), (0.0, 0.255)]
    m.lathe(at, [(r * k, z * k) for r, z in prof], 24, col)
    x, y, z = at
    m.tube([Vector((x + a * k, y, z + b * k)) for a, b in ((-0.062, 0.075), (-0.095, 0.115), (-0.135, 0.165), (-0.165, 0.172))], lambda t: (0.020 - 0.012 * t) * k, 8, col)
    m.tube([Vector((x + a * k, y, z + b * k)) for a, b in ((0.050, 0.155), (0.100, 0.160), (0.115, 0.125), (0.100, 0.075), (0.074, 0.045))], 0.0065 * k, 6, col)


def skin(m, at, k=1.0):
    """A goatskin water bag, neck and legs tied."""
    x, y, z = at
    c = (0.20, 0.125, 0.075)
    line = [Vector((x - 0.34 * k, y, z + 0.20 * k)), Vector((x - 0.27 * k, y, z + 0.10 * k)), Vector((x - 0.14 * k, y, z - 0.01 * k)), Vector((x, y, z - 0.05 * k)), Vector((x + 0.14 * k, y, z - 0.01 * k)), Vector((x + 0.25 * k, y, z + 0.09 * k)), Vector((x + 0.31 * k, y, z + 0.19 * k)), Vector((x + 0.35 * k, y, z + 0.25 * k))]
    r = [0.02, 0.075, 0.125, 0.14, 0.13, 0.085, 0.03, 0.035]
    m.tube(line, lambda t: r[round(t * 7)] * k, 12, c)
    for a in (line[0], line[6]):
        m.tube([a, Vector((x, y, z + 0.62 * k))], 0.007, 4, ROPE, caps=False)


def saddle(kayu, sadu, barang, at):
    x, y = at
    for sx in (-0.26, 0.26):
        for s in (-1, 1):
            kayu.tube([Vector((x + sx, y + s * 0.30, 0.0)), Vector((x + sx, y + s * 0.05, 0.50)), Vector((x + sx, y - s * 0.03, 0.62))], 0.028, 7, DARKWOOD, vscale=0.9)
    for s in (-1, 1):
        for q in (0.35, 0.75):
            kayu.tube([Vector((x - 0.33, y + s * 0.30 * (1 - q * 0.83), 0.5 * q)), Vector((x + 0.33, y + s * 0.30 * (1 - q * 0.83), 0.5 * q))], 0.022, 7, WOOD, vscale=0.9)
    P, UV = [], []
    for i in range(9):
        X = x - 0.2 + 0.4 * i / 8
        prof = [(-0.36, 0.05), (-0.26, 0.24), (-0.14, 0.44), (0.0, 0.50), (0.14, 0.44), (0.26, 0.24), (0.36, 0.05)]
        P.append([Vector((X, y + a, b + 0.012 * math.sin(i * 1.7))) for a, b in prof])
        UV.append([(i * 0.05 / 2.4 * 4, k / 6) for k in range(7)])
    sadu.grid(P, UV, flip=True)


def stone(m, at, r):
    c = R.uniform(0.40, 0.56)
    n = 9
    sq = R.uniform(0.75, 1.1)
    m.lathe((*at, -0.02), [(r * 0.75, 0), (r * 1.0, r * 0.45), (r * 0.85, r * 0.9), (r * 0.45, r * 1.15), (0, r * 1.18)], n, (c, c * 0.88, c * 0.74), sq, R.uniform(0, 6), 0.10)


# ---------- shade: how much open sky each point sees ----------
def shade(obs, strength, rays=26):
    vs, fs = [], []
    for o in obs:
        b = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        fs += [[b + k for k in p.vertices] for p in o.data.polygons]
    b = len(vs)
    vs += [Vector((-20, -20, 0)), Vector((20, -20, 0)), Vector((20, 20, 0)), Vector((-20, 20, 0))]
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
            n = v.normal
            best = 0.0
            q = n.to_track_quat('Z', 'Y')
            for side in ((1, -1) if o.name.startswith('kain') else (1,)):
                s = 0
                for d in dirs:
                    w = q @ d * side
                    hit = tree.ray_cast(v.co + n * side * 0.012, w, 2.6)
                    s += 1.0 if hit[0] is None else min(1.0, hit[3] / 2.6) * 0.55
                best = max(best, s / rays)
            light.append(1 - strength * (1 - best))
        ca = me.color_attributes['Col']
        for lp in me.loops:
            k = light[lp.vertex_index]
            c = ca.data[lp.index].color
            ca.data[lp.index].color = (c[0] * k, c[1] * k, c[2] * k, 1)


def main():
    info = {}
    for name, spec in SIZES.items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        kain, sadu, kayu, barang, jauh, solids, fire = tent(name, spec)
        mats = {
            'kain': material('Kain', f'{OUT}/khemah_bulu_diff.webp', 0.95),
            'sadu': material('Sadu', f'{OUT}/khemah_sadu_diff.webp', 0.92),
            'kayu': material('Kayu', None, 0.85),
            'barang': material('Barang', None, 0.8),
        }
        obs = [m.build(n, mats[n]) for n, m in (('kain', kain), ('sadu', sadu), ('kayu', kayu), ('barang', barang))]
        shade(obs, 0.5)
        far = jauh.build('kain-jauh', mats['kain'])
        far.hide_render = True
        info[name] = {
            # three.js frame: z = -y
            'solids': [[round(x, 3), round(-y, 3), round(w, 3), round(d, 3), hh] for x, y, w, d, hh in solids],
            'fire': [round(fire[0], 3), round(-fire[1], 3)],
            'half': [round(spec['cols'][-1], 3), round(-spec['front'], 3), round(spec['back'], 3)],
            'roof': [min(spec['h']), max(spec['h'])],
        }
        print(name, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs + [far]})
        bpy.ops.object.select_all(action='DESELECT')
        bpy.ops.export_scene.gltf(filepath=f'{OUT}/khemah-{name}-asal.glb', export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_image_format='NONE')
        if PREVIEW:
            preview(name)
    json.dump(info, open(f'{OUT}/khemah.json', 'w'), indent=1)


def preview(name):
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=60)
    g = bpy.context.object
    m = bpy.data.materials.new('pasir')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.55, 0.40, 0.25, 1)
    g.data.materials.append(m)
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN'))
    sun.data.energy, sun.rotation_euler = 4, (0.8, 0.25, 0.5)
    sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.68, 0.9, 1)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    cam.data.lens = 30
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = 14, False
    sc.render.resolution_x, sc.render.resolution_y = 760, 460
    sc.view_settings.view_transform = 'AgX'
    for tag, at, to in (('luar', (-6.5, -9.5, 3.2), (0.3, 0, 0.9)), ('dalam', (-0.6, -4.6, 1.7), (-0.4, 1.5, 0.75))):
        cam.location = at
        cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{PREVIEW}-{name}-{tag}.png'
        bpy.ops.render.render(write_still=True)


main()
