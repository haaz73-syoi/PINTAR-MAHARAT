"""Madinah at golden hour, seen through a stone arch. Rendered headless with Cycles."""
import bpy, bmesh, math, random, sys
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RES_X = int(args[0]) if args else 960
SAMPLES = int(args[1]) if len(args) > 1 else 32
OUT = args[2] if len(args) > 2 else 'madinah.png'

random.seed(7)
rng = np.random.default_rng(7)
sc = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
col = sc.collection

SUN = Vector((0.85, -0.45, 0.10)).normalized()


# ---------- helpers ----------
def mesh_obj(name, verts, faces, mat=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.validate()
    if smooth:
        me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


class Batch:
    """Collects many boxes/prims into one mesh (fast to build and render)."""

    def __init__(self):
        self.v, self.f = [], []

    def add(self, verts, faces):
        o = len(self.v)
        self.v += [tuple(p) for p in verts]
        self.f += [tuple(i + o for i in fc) for fc in faces]

    def box(self, x0, y0, z0, x1, y1, z1):
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
             (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        self.add(v, f)

    def cyl(self, x, y, z0, z1, r0, r1, n=8):
        v = []
        for z, r in ((z0, r0), (z1, r1)):
            for i in range(n):
                a = 2 * math.pi * i / n
                v.append((x + r * math.cos(a), y + r * math.sin(a), z))
        f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        f.append(tuple(range(n - 1, -1, -1)))
        f.append(tuple(range(n, 2 * n)))
        self.add(v, f)

    def lathe(self, x, y, z, prof, n=16):
        v = []
        for (r, h) in prof:
            for i in range(n):
                a = 2 * math.pi * i / n
                v.append((x + r * math.cos(a), y + r * math.sin(a), z + h))
        f = []
        for j in range(len(prof) - 1):
            for i in range(n):
                a, b = j * n + i, j * n + (i + 1) % n
                f.append((a, b, b + n, a + n))
        self.add(v, f)

    def build(self, name, mat, smooth=False):
        return mesh_obj(name, self.v, self.f, mat, smooth)


def material(name, color, rough=0.9, noise_scale=0.0, vary=0.0, bump=0.0, emit=None, emit_strength=0.0, metal=0.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    p = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    c = (*color, 1)
    if vary > 0:
        nz = nt.nodes.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = noise_scale
        nz.inputs['Detail'].default_value = 8
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = tuple(max(0, k * (1 - vary)) for k in color) + (1,)
        ramp.color_ramp.elements[1].color = tuple(min(1, k * (1 + vary * 0.5)) for k in color) + (1,)
        nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])
        if bump > 0:
            b = nt.nodes.new('ShaderNodeBump')
            b.inputs['Strength'].default_value = bump
            nz2 = nt.nodes.new('ShaderNodeTexNoise')
            nz2.inputs['Scale'].default_value = noise_scale * 6
            nz2.inputs['Detail'].default_value = 10
            nt.links.new(nz2.outputs['Fac'], b.inputs['Height'])
            nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    else:
        p.inputs['Base Color'].default_value = c
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = emit_strength
    return m


def two_centred_arch(cx, w, z0, spring, n=24, r=0.85):
    """Outline (x, z) of a pointed arch opening, counter-clockwise."""
    half = w / 2
    R = w * r
    pts = [(cx - half, z0), (cx + half, z0)]
    # right arc: centre at (cx + half - R), sweeps from 0 up to the apex
    cR = cx + half - R
    apex_a = math.acos((cx - cR) / R)
    for i in range(n + 1):
        a = apex_a * i / n
        pts.append((cR + R * math.cos(a), spring + R * math.sin(a)))
    cL = cx - half + R
    for i in range(n, -1, -1):
        a = math.pi - apex_a * i / n
        pts.append((cL + R * math.cos(a), spring + R * math.sin(a)))
    # drop duplicate apex
    out = []
    for p in pts:
        if not out or (abs(out[-1][0] - p[0]) > 1e-4 or abs(out[-1][1] - p[1]) > 1e-4):
            out.append(p)
    return out


def prism(name, outline, y0, y1):
    """Extrude an (x, z) outline along y."""
    n = len(outline)
    v = [(x, y0, z) for x, z in outline] + [(x, y1, z) for x, z in outline]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    ob = mesh_obj(name, v, f)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def cut(target, cutters_coll):
    # One modifier per cutter: overlapping cutters in one collection confuse the solver.
    for c in cutters_coll.objects:
        mod = target.modifiers.new('cut', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.operand_type = 'OBJECT'
        mod.object = c
        try:
            mod.solver = 'EXACT'
        except TypeError:
            pass


def cutter_collection(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


def move_to(ob, c):
    for uc in list(ob.users_collection):
        uc.objects.unlink(ob)
    c.objects.link(ob)


# ---------- materials ----------
M_SAND = material('sand', (0.66, 0.42, 0.24), 0.95, 0.02, 0.25, 0.25)
M_BRICK = material('mudbrick', (0.62, 0.40, 0.24), 0.92, 0.6, 0.22, 0.35)
M_STONE = material('stone', (0.58, 0.40, 0.24), 0.85, 1.6, 0.35, 0.6)
M_ROCK = material('uhud', (0.45, 0.24, 0.15), 0.95, 0.004, 0.4, 0.0)
M_DARK = material('opening', (0.05, 0.035, 0.03), 1.0)
M_TRUNK = material('trunk', (0.28, 0.19, 0.12), 0.95, 4.0, 0.3, 0.6)
M_FROND = material('frond', (0.13, 0.20, 0.06), 0.7, 3.0, 0.35)
M_LAMP = material('lamp', (1.0, 0.7, 0.35), 0.5, emit=(1.0, 0.62, 0.25), emit_strength=6)
M_BRASS = material('brass', (0.55, 0.38, 0.16), 0.35, metal=1.0)
M_ROBE = material('robe', (0.80, 0.74, 0.62), 0.95, 8, 0.2)
M_ROBE2 = material('robe2', (0.32, 0.36, 0.33), 0.95, 8, 0.2)
M_SKIN = material('skin', (0.45, 0.30, 0.22), 0.7)

FLOOR = 40.0
CAM = Vector((-0.4, 0.5, FLOOR + 2.6))

# ---------- ground ----------
def terrain():
    n = 160
    size = 9000
    xs = np.linspace(-size / 2, size / 2, n)
    v, f = [], []
    for j, y in enumerate(np.linspace(-800, size - 800, n)):
        for i, x in enumerate(xs):
            d = max(0.0, (y - 1600) / 2600)
            h = math.sin(x * 0.004 + y * 0.002) * 3 + math.sin(x * 0.011) * 1.5
            h += d * 8 * (math.sin(x * 0.0021 + 1) + 1)
            v.append((x, y, h - 0.4))
    for j in range(n - 1):
        for i in range(n - 1):
            a = j * n + i
            f.append((a, a + 1, a + n + 1, a + n))
    mesh_obj('desert', v, f, M_SAND, smooth=True)


terrain()


# Mount Uhud: a long, ridged, reddish massif.
def mountains():
    nx, ny = 220, 60
    v, f = [], []
    for j in range(ny):
        t = j / (ny - 1)
        for i in range(nx):
            s = i / (nx - 1)
            x = -2600 + s * 6400
            y = 2900 + t * 1200
            prof = math.sin(math.pi * t) ** 0.8
            ridge = 0.6 + 0.4 * math.sin(s * 9.0 + 1.3) * math.sin(s * 3.1)
            ridge += 0.18 * math.sin(s * 41) + 0.08 * math.sin(s * 97 + t * 7)
            envelope = math.sin(math.pi * min(1, max(0, (s - 0.05) / 0.9))) ** 0.6
            h = 520 * prof * ridge * envelope + rng.normal(0, 6)
            v.append((x, y, max(h, 0) - 2))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            f.append((a, a + 1, a + nx + 1, a + nx))
    mesh_obj('uhud', v, f, M_ROCK, smooth=True)


mountains()


# ---------- city ----------
houses = Batch()
windows = Batch()
lit = Batch()
MOSQUE = (115, 360)


def near_mosque(x, y):
    return abs(x - MOSQUE[0]) < 75 and abs(y - MOSQUE[1]) < 62


placed = 0
while placed < 1400:
    x = rng.uniform(-500, 1100)
    y = rng.uniform(90, 1400)
    if near_mosque(x, y):
        continue
    # density falls away from the mosque
    d = math.hypot((x - MOSQUE[0]) / 1.4, y - MOSQUE[1])
    if rng.random() < d / 900:
        continue
    placed += 1
    w = rng.uniform(7, 16)
    dpt = rng.uniform(7, 16)
    h = rng.uniform(4, 9) * (1.3 if rng.random() < 0.15 else 1)
    houses.box(x - w / 2, y - dpt / 2, -1, x + w / 2, y + dpt / 2, h)
    # parapet
    houses.box(x - w / 2, y - dpt / 2, h, x + w / 2, y - dpt / 2 + 0.4, h + 0.7)
    houses.box(x - w / 2, y + dpt / 2 - 0.4, h, x + w / 2, y + dpt / 2, h + 0.7)
    houses.box(x - w / 2, y - dpt / 2, h, x - w / 2 + 0.4, y + dpt / 2, h + 0.7)
    houses.box(x + w / 2 - 0.4, y - dpt / 2, h, x + w / 2, y + dpt / 2, h + 0.7)
    # small windows and a door on the face toward the viewer
    for k in range(int(w // 4)):
        wx = x - w / 2 + 2 + k * 4 + rng.uniform(-0.5, 0.5)
        if wx > x + w / 2 - 1.2:
            break
        wz = h * 0.62
        target = lit if rng.random() < 0.12 else windows
        target.box(wx - 0.45, y - dpt / 2 - 0.08, wz - 0.7, wx + 0.45, y - dpt / 2 + 0.05, wz + 0.7)
    if rng.random() < 0.5:
        windows.box(x - 0.8, y - dpt / 2 - 0.08, -0.5, x + 0.8, y - dpt / 2 + 0.05, 2.6)

houses.build('houses', M_BRICK)
windows.build('windows', M_DARK)
lit.build('lit windows', M_LAMP)


# ---------- the mosque (modest: walled courtyard, colonnade, four slender minarets) ----------
def mosque():
    mx, my = MOSQUE
    W, D, H = 110, 95, 12
    b = Batch()
    t = 2.0
    b.box(mx - W / 2, my - D / 2, -1, mx + W / 2, my - D / 2 + t, H)  # front wall
    b.box(mx - W / 2, my + D / 2 - t, -1, mx + W / 2, my + D / 2, H)
    b.box(mx - W / 2, my - D / 2, -1, mx - W / 2 + t, my + D / 2, H)
    b.box(mx + W / 2 - t, my - D / 2, -1, mx + W / 2, my + D / 2, H)
    # prayer hall roof (back third) on columns
    b.box(mx - W / 2, my + D / 6, H - 1.2, mx + W / 2, my + D / 2, H)
    for i in range(12):
        for j in range(3):
            cx = mx - W / 2 + 5 + i * (W - 10) / 11
            cy = my + D / 6 + 4 + j * 10
            b.cyl(cx, cy, 0, H - 1.2, 0.7, 0.6, 8)
    # crenellations on the front wall
    for i in range(int(W // 3)):
        x0 = mx - W / 2 + i * 3
        b.box(x0 + 0.5, my - D / 2, H, x0 + 2.0, my - D / 2 + t, H + 1.3)
    # four minarets at the corners
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx = mx + sx * (W / 2 - 1)
            cy = my + sy * (D / 2 - 1)
            b.box(cx - 3, cy - 3, -1, cx + 3, cy + 3, 22)
            b.box(cx - 3.6, cy - 3.6, 22, cx + 3.6, cy + 3.6, 23)
            b.cyl(cx, cy, 23, 36, 2.3, 2.0, 8)
            b.cyl(cx, cy, 36, 37, 3.0, 3.0, 8)
            b.cyl(cx, cy, 37, 42, 1.6, 1.5, 8)
            b.lathe(cx, cy, 42, [(1.9, 0), (1.9, 0.5), (1.6, 1.6), (0.9, 2.8), (0.15, 4.0), (0.0, 4.6)], 12)
    ob = b.build('mosque', M_STONE)
    # gateway arches in the front wall
    cc = cutter_collection('mosque_cutters')
    for i in range(-2, 3):
        o = prism(f'gate{i}', two_centred_arch(mx + i * 8, 4.5 if i else 6.5, 0, 6 if i else 7), my - D / 2 - 1, my - D / 2 + t + 1)
        move_to(o, cc)
    cut(ob, cc)
    # warm light inside the gates
    g = Batch()
    g.box(mx - 22, my - D / 2 + t + 0.4, 0, mx + 22, my - D / 2 + t + 0.6, 9)
    g.build('mosque glow', M_LAMP)


mosque()


# ---------- palms ----------
def frond_mesh(b, base, yaw, pitch, length, width):
    seg, across = 10, 5
    v0 = len(b.v)
    dirv = Vector((math.cos(yaw) * math.cos(pitch), math.sin(yaw) * math.cos(pitch), math.sin(pitch)))
    side = Vector((-math.sin(yaw), math.cos(yaw), 0))
    verts = []
    for s in range(seg + 1):
        t = s / seg
        droop = -t * t * length * 0.55
        spine = base + dirv * (t * length) + Vector((0, 0, droop))
        w = width * math.sin(math.pi * min(1, t * 1.15)) * (1 - 0.35 * t)
        for a in range(across):
            u = a / (across - 1) * 2 - 1
            p = spine + side * (u * w) + Vector((0, 0, -abs(u) * w * 0.45))
            verts.append(p)
    faces = []
    for s in range(seg):
        for a in range(across - 1):
            i = s * across + a
            faces.append((i, i + 1, i + across + 1, i + across))
    b.add(verts, faces)


trunks = Batch()
fronds = Batch()


def palm(x, y, h, lean=0.0, lean_dir=0.0, scale=1.0, z0=0.0):
    segs = 8
    prev = None
    top = None
    for k in range(segs):
        t0, t1 = k / segs, (k + 1) / segs
        off0 = lean * h * t0 * t0
        off1 = lean * h * t1 * t1
        x0 = x + math.cos(lean_dir) * off0
        y0 = y + math.sin(lean_dir) * off0
        x1 = x + math.cos(lean_dir) * off1
        y1 = y + math.sin(lean_dir) * off1
        r0 = 0.32 * scale * (1 - 0.3 * t0)
        r1 = 0.32 * scale * (1 - 0.3 * t1)
        # rings: a slightly wider band at each joint
        trunks.cyl((x0 + x1) / 2, (y0 + y1) / 2, z0 + h * t0, z0 + h * t1, r0 * 1.05, r1, 7)
        top = Vector((x1, y1, z0 + h))
    n = 16
    for i in range(n):
        yaw = 2 * math.pi * i / n + rng.uniform(-0.15, 0.15)
        pitch = rng.uniform(0.15, 0.75) if i % 2 else rng.uniform(-0.1, 0.35)
        frond_mesh(fronds, top, yaw, pitch, rng.uniform(4.2, 5.6) * scale, 0.75 * scale)


# groves around the city and the oasis
for _ in range(520):
    x = rng.uniform(-900, 1200)
    y = rng.uniform(80, 1800)
    if near_mosque(x, y):
        continue
    palm(x, y, rng.uniform(9, 15), rng.uniform(0, 0.08), rng.uniform(0, 6.28), rng.uniform(0.9, 1.25))
# nearer palms that frame the view
palm(10.5, 16.0, 13.0, 0.05, 2.6, 1.2, z0=FLOOR - 9)
palm(-2.0, 22.0, 12.0, 0.04, 0.6, 1.1, z0=FLOOR - 9.5)

trunks.build('trunks', M_TRUNK)
fronds.build('fronds', M_FROND, smooth=True)


# ---------- the terrace and the arch we look through ----------


room = Batch()
room.box(-14, -8, -1, 14, 9, FLOOR)  # terrace block the room stands on
room.box(-14, -8, FLOOR + 9.2, 14, 7.2, FLOOR + 10.0)  # ceiling
room.box(-14, -8, FLOOR, 14, -7.0, FLOOR + 9.2)  # back wall
room.box(-14, -8, FLOOR, -12.8, 7.2, FLOOR + 9.2)  # side wall
room.box(12.8, -8, FLOOR, 14, 7.2, FLOOR + 9.2)
room.build('room', M_STONE)

# the front wall with a tall pointed arch, a recessed frame and a second opening
wall = Batch()
wall.box(-14, 5.6, FLOOR, 14, 7.2, FLOOR + 9.2)
wall_ob = wall.build('front wall', M_STONE)
cc = cutter_collection('arch_cutters')
ARCH_CX, ARCH_W, SPRING = 2.5, 7.0, 3.0
o = prism('arch', two_centred_arch(ARCH_CX, ARCH_W, FLOOR - 0.1, FLOOR + SPRING, r=0.6), 5.0, 8.0)
move_to(o, cc)
o = prism('arch frame', two_centred_arch(ARCH_CX, ARCH_W + 0.9, FLOOR - 0.1, FLOOR + SPRING, r=0.6), 5.0, 5.85)
move_to(o, cc)
# carved panels on the wall to the left (shallow recesses)
for k, (px, pz0, pz1) in enumerate([(-3.2, FLOOR + 0.6, FLOOR + 4.4), (-3.2, FLOOR + 4.8, FLOOR + 7.8)]):
    o = prism(f'panel{k}', [(px - 0.7, pz0), (px + 0.7, pz0), (px + 0.7, pz1), (px - 0.7, pz1)], 5.0, 5.75)
    move_to(o, cc)
cut(wall_ob, cc)
# columns standing in the arch jambs, with capitals
cols = Batch()
for sx in (-1, 1):
    cx = ARCH_CX + sx * (ARCH_W / 2 + 0.05)
    cols.cyl(cx, 5.45, FLOOR, FLOOR + SPRING - 0.7, 0.26, 0.24, 16)
    cols.box(cx - 0.4, 5.05, FLOOR, cx + 0.4, 5.85, FLOOR + 0.45)
    cols.lathe(cx, 5.45, FLOOR + SPRING - 0.7, [(0.26, 0), (0.33, 0.25), (0.45, 0.55), (0.45, 0.7)], 16)
cols.build('columns', M_STONE, smooth=True)

# a balustrade-free ledge beyond the arch, then the drop to the city
ledge = Batch()
ledge.box(-14, 7.2, FLOOR - 0.4, 14, 7.8, FLOOR)
ledge.build('ledge', M_STONE)


# the lantern hanging in the arch
def lantern(x, y, z):
    b = Batch()
    b.lathe(x, y, z, [(0.0, 0.55), (0.06, 0.5), (0.2, 0.38), (0.22, 0.3)], 8)
    b.lathe(x, y, z, [(0.18, -0.35), (0.22, -0.3), (0.22, -0.25)], 8)
    for i in range(8):
        a = 2 * math.pi * i / 8
        b.cyl(x + 0.2 * math.cos(a), y + 0.2 * math.sin(a), z - 0.3, z + 0.32, 0.015, 0.015, 4)
    b.cyl(x, y, z - 0.6, z - 0.35, 0.0, 0.1, 8)
    b.cyl(x, y, z + 0.55, z + 3.0, 0.012, 0.012, 4)  # chain
    b.build('lantern frame', M_BRASS)
    g = Batch()
    g.cyl(x, y, z - 0.28, z + 0.3, 0.18, 0.18, 8)
    g.build('lantern glass', M_LAMP)
    L = bpy.data.lights.new('lantern light', 'POINT')
    L.energy = 60
    L.color = (1.0, 0.62, 0.3)
    L.shadow_soft_size = 0.15
    lo = bpy.data.objects.new('lantern light', L)
    lo.location = (x, y, z)
    col.objects.link(lo)


lantern(ARCH_CX + 2.3, 6.4, FLOOR + 3.4)


# three young travellers walking out toward the city
def traveller(x, y, robe, h=1.45, turban=True, face=0.0):
    b = Batch()
    b.lathe(x, y, 0, [(0.26, 0), (0.25, 0.4), (0.21, 0.9), (0.17, 1.15), (0.1, 1.2)], 16)
    b.lathe(x, y, 1.2, [(0.06, 0), (0.11, 0.05), (0.12, 0.15), (0.1, 0.25), (0.0, 0.3)], 12)
    if turban:
        b.lathe(x, y, 1.38, [(0.0, 0.0), (0.13, 0.0), (0.14, 0.06), (0.12, 0.12), (0.0, 0.15)], 12)
    ob = b.build('traveller', robe, smooth=True)
    ob.location.z = FLOOR
    ob.scale = (1, 1, h / 1.45)
    return ob


# a satchel of scrolls by the door
sc_b = Batch()
for i in range(4):
    sc_b.cyl(-0.9 + i * 0.16, 5.0, FLOOR, FLOOR + 0.12, 0.06, 0.06, 8)
sc_b.build('scrolls', M_ROBE)

# ---------- light & sky ----------
world = bpy.data.worlds.new('dusk')
sc.world = world
nt = world.node_tree
sky = nt.nodes.new('ShaderNodeTexSky')
sky.sky_type = 'MULTIPLE_SCATTERING'
sky.sun_elevation = math.asin(SUN.z)
sky.sun_rotation = math.atan2(-SUN.x, SUN.y)
sky.sun_disc = True
sky.air_density = 1.2
sky.aerosol_density = 3.0
bg = [n for n in nt.nodes if n.type == 'BACKGROUND'][0]
bg.inputs['Strength'].default_value = 0.28
nt.links.new(sky.outputs[0], bg.inputs[0])

sun = bpy.data.lights.new('sun', 'SUN')
sun.energy = 5.0
sun.color = (1.0, 0.6, 0.32)
sun.angle = math.radians(1.2)
so = bpy.data.objects.new('sun', sun)
so.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler()
col.objects.link(so)

# ---------- camera ----------
cam = bpy.data.cameras.new('cam')
cam.lens = 20
cam.clip_end = 12000
co = bpy.data.objects.new('cam', cam)
co.location = CAM
target = CAM + Vector((0, 1, math.tan(math.radians(-9))))
co.rotation_euler = (target - CAM).to_track_quat('-Z', 'Y').to_euler()
col.objects.link(co)
sc.camera = co

# ---------- bake the boolean cuts, then drop the cutters ----------
dg = bpy.context.evaluated_depsgraph_get()
for ob in list(bpy.data.objects):
    if ob.type == 'MESH' and any(m.name == 'cut' for m in ob.modifiers):
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        old = ob.data
        ob.modifiers.clear()
        ob.data = me
        bpy.data.meshes.remove(old)
for c in [c for c in bpy.data.collections if c.name.endswith('cutters')]:
    for o in list(c.objects):
        bpy.data.objects.remove(o)
    bpy.data.collections.remove(c)

# ---------- render ----------
sc.render.engine = 'CYCLES'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.render.resolution_x = RES_X
sc.render.resolution_y = int(RES_X * 9 / 16)
sc.render.resolution_percentage = 100
try:
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Punchy'
except TypeError as e:
    print('view', e)
sc.view_layers[0].use_pass_mist = True
world.mist_settings.start = 60
world.mist_settings.depth = 3000
world.mist_settings.falloff = 'QUADRATIC'
# compositor: distance haze from the mist pass, then a soft bloom
ng = bpy.data.node_groups.new('comp', 'CompositorNodeTree')
ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
sc.compositing_node_group = ng
sc.render.use_compositing = True
try:
    sc.render.compositor_device = 'CPU'
except Exception as e:
    print('dev', e)
rl = ng.nodes.new('CompositorNodeRLayers')
mix = ng.nodes.new('ShaderNodeMix')
mix.data_type = 'RGBA'
mix.blend_type = 'MIX'
mr = ng.nodes.new('ShaderNodeMapRange')
mr.inputs['To Max'].default_value = 0.72
ng.links.new(rl.outputs['Mist'], mr.inputs['Value'])
ng.links.new(mr.outputs['Result'], mix.inputs['Factor'])
ng.links.new(rl.outputs['Image'], mix.inputs[6])
mix.inputs[7].default_value = (1.05, 0.62, 0.40, 1)
glare = ng.nodes.new('CompositorNodeGlare')
try:
    glare.inputs['Type'].default_value = 'Bloom'
except Exception as e:
    print('glare type', e)
glare.inputs['Threshold'].default_value = 1.0
glare.inputs['Strength'].default_value = 0.6
ng.links.new(mix.outputs[2], glare.inputs['Image'])
out = ng.nodes.new('NodeGroupOutput')
ng.links.new(glare.outputs['Image'], out.inputs[0])
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('DONE', sc.render.filepath)
