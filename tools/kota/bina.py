"""
Enam kota pemilik (pek RAWI-Kota) -> fail ringan untuk game.

  python tools/kota/bina.py <folder blender/ dalam pek> <0..5> <folder keluar>

0 Kufah, 1 Makkah, 2 Basrah, 3 Damsyik, 4 Fustat, 5 Baghdad.

The pack's own build.py is run as it is (same seeds, same shapes, same collision boxes); only what
happens to each piece on its way out is changed here:
  * trees, boats, hills, roads, river and ground are written down as places, not as triangles: the
    game draws them with its own HD palms, living water, sand and rock;
  * the walls of the houses get rounded corners and hand-laid unevenness;
  * every face keeps its palette colour in the vertices, so a whole place needs a handful of
    materials, and carries how much sky it sees (baked soft shade), so corners and arcades are deep;
  * round things are shaded round.
Out come <id>.glb (to be packed with meshopt by siap.sh) and <id>.json (places, boxes, markers).
The pack itself is never written to: work on a copy of its blender/ folder.
"""
import json
import math
import random
import struct
import sys
import time
from collections import defaultdict
from pathlib import Path

import numpy as np

SRC = Path(sys.argv[1]).resolve()
J = int(sys.argv[2])
OUT = Path(sys.argv[3]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
ID = ['kufah', 'makkah', 'basrah', 'damsyik', 'fustat', 'baghdad'][J]
T0 = time.time()

# ---------------------------------------------------------------- the pack's builder, up to its first place

text = (SRC / 'build.py').read_text()
head, _ = text.split('\nplaces()\nservices()\nsurrounds()\n')
sys.argv = ['build.py', '--', str(J), 'draft']
ns = {'__file__': str(SRC / 'build.py'), '__name__': 'kota'}
exec(compile(head, 'build.py', 'exec'), ns)

PALETTE = {}
for row in ns['palette'].splitlines():
    name, h = row.split()
    PALETTE[name] = tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))

# What each colour is made of. (roughness, metal, glow) for the things of the "serba" family.
PLASTER = 'lime white chalk shade tile oat earth baked marl clay brick slate ash red rose pearl ochre blush dirt sand band ridge rock roof copper'.split()
WOOD = 'cedar door walnut'.split()
CLOTH = set('wine jade indigo awn honey saffron pine teal lapis ochre oat chalk pearl blush carpet reed black night'.split())
SHINY = {'gold': (0.34, 0.8, 0), 'bronze': (0.42, 0.7, 0), 'glass': (0.22, 0.1, 0.35), 'lamp': (0.6, 0, 1), 'jade': (0.38, 0, 0), 'pine': (0.45, 0, 0), 'teal': (0.36, 0, 0), 'lapis': (0.78, 0, 0), 'aqua': (0.35, 0, 0), 'onyx': (0.3, 0, 0)}
FAMILY = {n: ('plaster' if n in PLASTER else 'kayu' if n in WOOD else 'serba') for n in PALETTE}
# The pack paints some jars in the colour of window glass; a jar does not light up at night.
PALETTE['kaca'] = PALETTE['glass']
SHINY['kaca'] = (0.3, 0, 0)
FAMILY['kaca'] = 'serba'
FAMILY['path'] = 'lantai'
FAMILY['carpet'] = 'karpet'
FAMILY['black'] = FAMILY['night'] = 'kain'
FAMILY['reed'] = 'kain'
FAMILY['water'] = FAMILY['pool'] = 'air'

ctx = []  # what is being built now: 'kain' cloth, 'tikar' all cloth, 'rumah' a house of the lanes
tint = [1.0, 1.0, 1.0]
element = 0
places = {}
trees, boats, roads, houses, hills, lamps, rooms, mosques, seats, stalls, awnings, rocks, waters, jars = ([] for _ in range(14))
buildup = {}
rng = random.Random(97 + J)  # our own dice: the pack's stay untouched


def world(x, y, z=0.0):
    """A point of the piece being built, in the city (glTF: x east, y up, z south)."""
    X, Y, Z = ns['pt'](x, y, z)
    px, py = ns['pos'] if 'pos' in ns else (0, 0)
    return [round(X + px, 4), round(Z, 4), round(-(Y + py), 4)]


def turn():
    return ns['O'][3]


def add(m, v, f, smooth=False):
    global element
    element += 1
    if m == 'glass' and 'tempayan' in ctx:
        m = 'kaca'
    fam = FAMILY[m]
    if ctx and ctx[-1] == 'tikar':
        fam = 'kain'
    elif ctx and ctx[-1] == 'kain' and m in CLOTH:
        fam = 'kain'
    elif ctx and ctx[-1] == 'rumah' and fam == 'plaster' and m not in ('chalk', 'band'):
        fam = 'lumpur'
    pts = [ns['pt'](*p) for p in v]
    ns['buf'][ns['layer']][0].append((m, fam, pts, [tuple(q) for q in f], smooth, tuple(tint), element))


ns['add'] = add
raw = {k: ns[k] for k in 'box rod lathe cyl bulb slab ribbon panel dome shade matsit study bedroom booth jar camp canoe tree hill rock homestead lantern chandelier mosque room road pave classroom desk rack store holy tome hard rounded castle'.split()}


quiet = 0


def swallowed(fn, *a, **k):
    """Runs one of the pack's functions for its dice and its boxes, and keeps none of its triangles."""
    global quiet
    keep = ns['buf']
    ns['buf'] = defaultdict(lambda: ([], [], [], []))
    quiet += 1
    try:
        fn(*a, **k)
    finally:
        ns['buf'] = keep
        quiet -= 1


def within(kind, fn):
    def go(*a, **k):
        ctx.append(kind)
        try:
            return fn(*a, **k)
        finally:
            ctx.pop()

    return go


# ---- round things are round

def lathe(m, x, y, z, profile, n=24, s=False, phase=0):
    big = max(r for _, r in profile)
    # Shafts of twelve sides become true rounds; an eight-sided drum stays eight-sided.
    if n == 12 and big >= 1.2:
        n, phase = 28, 0
    elif n == 12 and big >= 0.5:
        n, phase = 16, 0
    raw['lathe'](m, x, y, z, profile, n, s or n >= 12 or big < 0.6, phase)


def rod(m, p, q, r, n=6, end=None):
    raw_rod(m, p, q, r, n, end)


def raw_rod(m, p, q, r, n, end):
    from mathutils import Vector

    a, b = Vector(p), Vector(q)
    v = (b - a).normalized()
    t = v.orthogonal().normalized()
    u = v.cross(t)
    tau = 2 * math.pi
    verts = [pos + rad * (t * math.cos(tau * i / n) + u * math.sin(tau * i / n)) for pos, rad in [(a, r), (b, end if end is not None else r)] for i in range(n)]
    add(m, verts, [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], True)


ns['lathe'] = lathe
ns['rod'] = rod

# ---- cloth

ns['shade'] = within('kain', raw['shade'])
ns['matsit'] = within('tikar', raw['matsit'])
ns['bedroom'] = within('kain', raw['bedroom'])


def study(x, y, n=6):
    ax, ay, az = world(x, y, 0.09)
    ring = []
    for j in range(n):
        a = j * 2 * math.pi / n
        with ns['at'](x, y):
            ring.append(world(math.sin(a) * 2.42, math.cos(a) * 1.79, 0.225))
    seats.append({'at': [ax, ay, az], 'ring': ring, 'zone': ns.get('zone')})
    within('kain', ring_of_study)(x, y, n)


def ring_of_study(x, y, n):
    """The pack's ring of cushions and book rests, with the cushions high enough for people to sit on
    (40 cm, as in the game's tents) and the rests moved inwards to leave room for their feet."""
    at, box = ns['at'], ns['box']
    with at(x, y):
        ns['matsit'](0, 0, 6.8, 5.1, 'carpet')
        for j in range(n):
            a = j * 2 * math.pi / n
            with at(math.sin(a) * 2.42, math.cos(a) * 1.79, 0.1, -a):
                box('wine', 0, 0, 0, 0.82, 0.53, 0.37)
                box('blush', 0, 0, 0.365, 0.77, 0.49, 0.035)
                for t in [-1, 1]:
                    ns['rod']('cedar', (0.23 * t, -1.02, 0), (-0.23 * t, -1.02, 0.36), 0.037)
                ns['tome'](0, -1.02, 0.37, 0.89, math.pi, 'cedar', True)


ns['study'] = study


def camp():
    slab, hard, box = ns['slab'], ns['hard'], ns['box']

    def cloth_slab(m, *a, **k):
        within('tikar', slab)(m, *a, **k)

    def tent_hard(m, *a, **k):
        # hard(m, x, y, z, w, d, h, tag)
        (within('tikar', hard) if len(a) > 6 and a[6] == 'tent' else hard)(m, *a, **k)

    def tent_box(m, *a, **k):
        if m == 'wine' and tuple(a[3:6]) == (1.12, 0.61, 0.28):
            a = (*a[:5], 0.41)  # the cushions along the back: high enough to sit on
        (within('tikar', box) if m == 'wine' else box)(m, *a, **k)

    ns['slab'], ns['hard'], ns['box'] = cloth_slab, tent_hard, tent_box
    try:
        for x, y, a in [(-8, 2, -0.42), (8, 2, 0.42), (0, 8, 0)]:
            wx, wy, wz = world(x, y)
            awnings.append({'at': [wx, wz], 'turn': round(turn() + a, 4), 'w': 7, 'd': 4.82, 'h': 3.5, 'tent': 1})
        raw['camp']()
    finally:
        ns['slab'], ns['hard'], ns['box'] = slab, hard, box


ns['camp'] = camp


def shade(x, y, w, d, h, m='wine', alt='oat', pole=True):
    wx, wy, wz = world(x, y)
    awnings.append({'at': [wx, wz], 'turn': round(turn(), 4), 'w': w, 'd': d, 'h': h})
    dyed = {m, alt} - CLOTH  # a stripe in a wood's colour is dyed cloth all the same
    CLOTH.update(dyed)
    try:
        within('kain', raw['shade'])(x, y, w, d, h, m, alt, pole)
    finally:
        CLOTH.difference_update(dyed)


ns['shade'] = shade


def booth(x, y, kind=0, a=0):
    with ns['at'](x, y, 0, a):
        # Who sells stands behind the counter, facing the lane (the pack's -y).
        stalls.append({'at': world(0, 0.62), 'turn': round(turn(), 4), 'kind': kind % 5, 'zone': ns.get('zone')})
    within('kain', raw['booth'])(x, y, kind, a)


ns['booth'] = booth
ns['classroom'] = within('kain', raw['classroom'])
ns['jar'] = within('tempayan', raw['jar'])  # glazed clay, on a cloth-hung stall too

# ---- what the game draws itself


def tree(x, y, k=1, olive=False, solid=True):
    p = world(x, y)
    trees.append([p[0], p[2], round(k * ns['O'][6], 3), 1 if olive else 0])
    swallowed(raw['tree'], x, y, k, olive, solid)


def canoe(x, y, a=0, l=1, sail=False):
    p = world(x, y)
    boats.append([p[0], p[2], round(turn() + a, 4), l, 1 if sail else 0])
    swallowed(raw['canoe'], x, y, a, l, sail)


def hill(l, w, h, pal, n=112, m=51):
    p = world(0, 0)
    hills.append({'at': [p[0], p[2]], 'turn': round(turn(), 4), 'l': l, 'w': w, 'h': h, 'zone': ns.get('zone')})
    swallowed(raw['hill'], l, w, h, pal, n, m)


def rock(x, y, z, s, b=1, c=0.82, m=None):
    p = world(x, y, z)
    swallowed(raw['rock'], x, y, z, s, b, c, m)
    if quiet:
        return
    rocks.append([p[0], p[1], p[2], round(s, 3), round(b, 3), round(c, 3)])


def road(x, y, w, d, z=0.012):
    p = world(x, y)
    roads.append([p[0], p[2], w, d])
    swallowed(raw['road'], x, y, w, d, z)


def pave(x, y, w, d, m='path', z=0.042):
    if ns.get('zone') == '00-Kawasan-Kota':
        swallowed(raw['pave'], x, y, w, d, m, z)
    else:
        raw['pave'](x, y, w, d, m, z)


def box(m, x, y, z, w, d, h):
    if ns.get('zone') == '00-Kawasan-Kota' and m in ('water', 'aqua', 'pool'):
        if m == 'water':
            p = world(x, y, z + h)
            waters.append([p[0], p[2], w, d, p[1]])
        return
    if ctx and ctx[-1] == 'rumah':
        if min(w, d) > 3 and h > 2:
            return soft_wall(m, x, y, z, w, d, h, 0.17, 0.05)
        if max(w, d) > 3 and min(w, d) < 0.4 and h > 0.3:
            return soft_wall(m, x, y, z, w, d, h, 0.055, 0.0, crest=0.05)
    raw['box'](m, x, y, z, w, d, h)


def soft_wall(m, x, y, z, w, d, h, r, foot, crest=0.0):
    """A wall laid by hand: corners worn round, the foot spread, the face never quite flat (outward only)."""
    ring = []
    step = 1.1
    quarter = 3
    a, b = w / 2 - r, d / 2 - r
    corners = [(a, b, 0), (-a, b, 1), (-a, -b, 2), (a, -b, 3)]
    for i, (cx, cy, q) in enumerate(corners):
        for k in range(quarter + 1):
            t = (q + k / quarter) * math.pi / 2
            ring.append((cx + r * math.cos(t), cy + r * math.sin(t), math.cos(t), math.sin(t)))
        nx, ny, _ = corners[(i + 1) % 4]
        L = math.hypot(nx - cx, ny - cy)
        n = max(1, round(L / step))
        t = (q + 1) * math.pi / 2
        for k in range(1, n):
            ring.append((cx + (nx - cx) * k / n + r * math.cos(t), cy + (ny - cy) * k / n + r * math.sin(t), math.cos(t), math.sin(t)))
    low = max(0.0, -z)
    heights = [0.0]
    if h > 1.5:
        heights += [low + v for v in (0.12, 0.45, 1.05)]
        up = heights[-1]
        rows = max(1, round((h - up) / 1.15))
        heights += [up + (h - up) * (k + 1) / rows for k in range(rows)]
    else:
        heights += [h * 0.82, h]
    seed = rng.uniform(0, 100)

    def uneven(px, py, pz):
        q = math.sin(px * 1.9 + seed) * math.sin(py * 1.7 + seed * 1.3 + pz * 0.8) + 0.6 * math.sin(px * 4.1 + py * 3.7 + pz * 2.9 + seed)
        return 0.5 + 0.31 * q

    v, f = [], []
    n = len(ring)
    for k, zz in enumerate(heights):
        spread = foot * max(0.0, 1 - max(0.0, zz - low) / 0.5) ** 2
        inset = r * 0.7 if h <= 1.5 and k == len(heights) - 1 else 0.0
        for px, py, ox, oy in ring:
            out = spread + (0.028 * uneven(px + x, py + y, zz) if h > 1.5 else 0.012 * uneven(px + x, py + y, zz)) - inset
            top = crest * (uneven(px * 1.3 + x, py * 1.3 + y, 0) - 0.5) if k >= len(heights) - 2 else 0.0
            v.append((x + px + ox * out, y + py + oy * out, z + zz + top))
    for k in range(len(heights) - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    f.append(tuple((len(heights) - 1) * n + i for i in range(n)))
    add(m, v, f, True)


def homestead(x, y, w, d, h, a, detail=True):
    p = world(x, y)
    houses.append([p[0], p[2], w, d, round(h, 2), round(turn() + a, 4)])
    warm = rng.uniform(-0.045, 0.05)
    bright = rng.uniform(0.9, 1.06)
    tint[:] = [bright * (1 + warm), bright, bright * (1 - warm)]
    try:
        within('rumah', raw['homestead'])(x, y, w, d, h, a, detail)
    finally:
        tint[:] = [1.0, 1.0, 1.0]


def lantern(x, y, z):
    lamps.append([*world(x, y, z - 0.95), 1])
    raw['lantern'](x, y, z)


def chandelier(x, y, h, k):
    lamps.append([*world(x, y, h - min(h * 0.5, 3.5)), 2])
    raw['chandelier'](x, y, h, k)


def mosque(W=50, Dp=42, style=0):
    p = world(0, 0)
    prayer = style != 1
    dd = Dp * 0.32 if prayer else 5.2
    mosques.append({'zone': ns['zone'], 'at': [p[0], p[2]], 'w': W, 'd': Dp, 'hall': round(dd, 3), 'lane': 4.8, 'h': [7.8, 6.1, 6.8, 9.6, 7.2, 5.7][style], 'style': style})
    raw['mosque'](W, Dp, style)


def room(w=12, d=9, h=4.9, m='tile', accent='jade', openfront=False):
    p = world(0, 0)
    rooms.append({'zone': ns['zone'], 'at': [p[0], p[2]], 'turn': round(turn(), 4), 'w': w, 'd': d, 'h': h, 'open': 1 if openfront else 0})
    raw['room'](w, d, h, m, accent, openfront)


sys.path.insert(0, str(Path(__file__).resolve().parent / 'kaabah'))
import ukuran  # noqa: E402


def holy():
    """The pack's court and arcades; the Kaabah in it is ours, true to its real measures (tools/kota/kaabah).

    It is a model of its own (Kaabah.tsx): here only what is solid about it is written down.
    """
    ns['mosque'](61, 54, 1)
    ns['use']('Kaabah | kiswah')
    with ns['at'](*ukuran.TEMPAT, 0.053, ukuran.PUSING):
        for x, y, a, w, d, h, tag in ukuran.kotak():
            with ns['at'](x, y, 0, a):
                ns['hit'](0, 0, 0, w, d, h, tag=tag)
    ns['mark'](-4, -12)
    ns['entry']['quietZone'] = {'center': [0, 0, 0], 'size': [64, 32, 58]}


for fn in (tree, canoe, hill, rock, road, pave, box, homestead, lantern, chandelier, mosque, room, holy):
    ns[fn.__name__] = fn


def flush(c):
    got = buildup.setdefault(ns['zone'], [])
    for layer, (items, *_rest) in ns['buf'].items():
        got += [(layer, *it) for it in items]
    ns['buf'].clear()


ns['flush'] = flush
ns['places']()
ns['services']()
ns['surrounds']()
M = ns['M']
# The boats' shapes, once each, about their own middle: the game floats them.
ns['O'] = (0, 0, 0, 0, 1, 0, 1)
for name, sail in (('layar', True), ('kosong', False)):
    ns['zone'] = f'perahu-{name}'
    raw['canoe'](0, 0, 0, 1, sail)
    flush(None)
print(f'{ID}: built in {time.time() - T0:.1f}s; {len(trees)} trees, {len(boats)} boats, {len(houses)} houses, {len(rocks)} rocks', flush=True)

# ---------------------------------------------------------------- faces: cut to size, shaded, coloured

CUT = 2.1  # m: big faces are cut so that the soft shade has points to live on
CREASE = math.cos(math.radians(50))


def area_normal(p):
    n = np.zeros(3)
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]
        n += np.cross(a, b)
    L = np.linalg.norm(n)
    return (n / L if L > 1e-12 else n), L / 2


def grid_lines(L, foot):
    if L <= CUT:
        return [0.0, 1.0]
    lines = []
    at = 0.0
    if foot is not None and L > 1.6:
        lines += [0.0, (foot + 0.5) / L] if foot + 0.5 < L * 0.8 else [0.0]
        at = lines[-1] * L
    else:
        lines = [0.0]
    n = max(1, math.ceil((L - at) / CUT))
    return lines + [(at + (L - at) * (k + 1) / n) / L for k in range(n)]


tris = defaultdict(list)  # (chunk, group, family) -> list of (positions 3x3, normals 3x3, rgb, extra)
solid_tris = []
count = 0
CELL = 52.0


shared = set()  # faces that lie exactly against another one's back: inside things, never seen


def face_key(P, q):
    return tuple(sorted((round(P[i][0] * 500), round(P[i][1] * 500), round(P[i][2] * 500)) for i in q))


def emit(zone, layer, m, fam, pts, faces, smooth, tn, el, org):
    global count
    P = np.array([(x + org[0], z, -(y + org[1])) for x, y, z in pts])  # glTF frame
    lo, hi = P.min(0), P.max(0)
    size = hi - lo
    small = float(np.linalg.norm(size)) < 1.45 and zone != '00-Kawasan-Kota' and not zone.startswith('perahu')
    group = 'kecil' if small else 'besar'
    if zone == '00-Kawasan-Kota':
        c = (lo + hi) / 2
        chunk = f'{zone}.{math.floor((c[0] + 130) / CELL)}{math.floor((c[2] + 130) / CELL)}'
    else:
        chunk = zone
    rgb = np.clip(np.array(PALETTE[m]) * np.array(tn), 0, 255)
    axis = int(np.argmax(size))
    seed = (el * 0.61803) % 1.0
    if fam == 'serba':
        rough, metal, glow = SHINY.get(m, (0.8, 0, 0))
        extra = (rough, metal, glow, 0)
    elif fam == 'lumpur':
        extra = None  # height below the top, per vertex
    elif fam == 'kayu':
        extra = (0, axis / 2, seed, 0)
    else:
        extra = (0, 0, seed, 0)
    fn = [area_normal(P[list(q)]) for q in faces]
    around = defaultdict(list)
    if smooth:
        for k, q in enumerate(faces):
            if fn[k][1] > 1e-9:
                for i in q:
                    around[i].append(k)
        # Vertices of a closed ring that share a place (a lathe's poles) belong together.
    key = (chunk, group, fam)
    out = tris[key]
    for k, q in enumerate(faces):
        n, ar = fn[k]
        if ar < 1e-9:
            continue
        if fam != 'kain' and face_key(P, q) in shared:
            continue
        # Never seen: undersides lying on (or in) the ground.
        if n[1] < -0.9 and P[list(q)][:, 1].max() < 0.09 and not zone.startswith('perahu'):
            continue
        if P[list(q)][:, 1].max() < -0.02 and fam != 'kayu' and not zone.startswith('perahu'):
            continue
        corner = []
        for i in q:
            if smooth and len(around[i]) > 1:
                s = np.zeros(3)
                for o in around[i]:
                    if float(np.dot(fn[o][0], n)) > CREASE:
                        s += fn[o][0] * fn[o][1]
                L = np.linalg.norm(s)
                corner.append(s / L if L > 1e-9 else n)
            else:
                corner.append(n)
        c = [P[i] for i in q]
        quads = []
        if len(q) == 4:
            e0, e1 = np.linalg.norm(c[1] - c[0]), np.linalg.norm(c[2] - c[1])
            e2, e3 = np.linalg.norm(c[3] - c[2]), np.linalg.norm(c[0] - c[3])
            u, v = max(e0, e2), max(e1, e3)
            if u > CUT or v > CUT:
                wall = abs(n[1]) < 0.4
                fu = fv = None
                if wall:
                    # The edge that runs up a wall gets one more cut near the ground.
                    if abs(c[1][1] - c[0][1]) > 0.7 * u and min(c[0][1], c[1][1]) < 0.4:
                        fu = max(0.0, -min(c[0][1], c[1][1])) if c[1][1] > c[0][1] else None
                    if abs(c[2][1] - c[1][1]) > 0.7 * v and min(c[1][1], c[2][1]) < 0.4:
                        fv = max(0.0, -min(c[1][1], c[2][1])) if c[2][1] > c[1][1] else None
                U, V = grid_lines(u, fu), grid_lines(v, fv)

                def at(s, t, a):
                    return (a[0] * (1 - s) + a[1] * s) * (1 - t) + (a[3] * (1 - s) + a[2] * s) * t

                for i in range(len(U) - 1):
                    for j in range(len(V) - 1):
                        w = [(U[i], V[j]), (U[i + 1], V[j]), (U[i + 1], V[j + 1]), (U[i], V[j + 1])]
                        quads.append(([at(s, t, c) for s, t in w], [at(s, t, corner) for s, t in w]))
        if not quads:
            quads = [(c, corner)]
        for cc, nn in quads:
            for i in range(1, len(cc) - 1):
                a, b, d = cc[0], cc[i], cc[i + 1]
                if np.linalg.norm(np.cross(b - a, d - a)) < 1e-9:
                    continue
                ex = [(min(1.0, max(0.0, (hi[1] - pp[1]) / 4)), 0, seed, 0) for pp in (a, b, d)] if extra is None else [extra] * 3
                out.append(((a, b, d), (nn[0], nn[i], nn[i + 1]), rgb, ex))
                count += 1


for zone, items in buildup.items():
    asset = next((a for a in M['assets'] if a['id'] == zone), None)
    org = (asset['position'][0], -asset['position'][2]) if asset else (0, 0)
    back = {}
    for layer, m, fam, pts, faces, smooth, tn, el in items:
        P = [(x + org[0], z, -(y + org[1])) for x, y, z in pts]
        for q in faces:
            key = face_key(P, q)
            # (A sheet drawn on both sides, such as a sail or a hull, is one piece's own and stays.)
            if back.get(key, el) != el:
                shared.add(key)
            back[key] = el
    for layer, m, fam, pts, faces, smooth, tn, el in items:
        emit(zone, layer, m, fam, pts, faces, smooth, tn, el, org)
print(f'{count} triangles after cutting ({time.time() - T0:.1f}s)', flush=True)

# ---------------------------------------------------------------- how much sky each corner sees

from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

verts, polys = [], []


def aside(chunk):
    # The boats' shapes lie at the middle of the map: shaded out of the town's way.
    return np.array([5000.0 if chunk == 'perahu-layar' else 5400.0, 0, 0]) if chunk.startswith('perahu') else np.zeros(3)


for (chunk, group, fam), list_ in tris.items():
    if fam in ('air', 'karpet'):
        continue
    off = aside(chunk)
    for (a, b, c), *_ in list_:
        k = len(verts)
        verts += [tuple(a + off), tuple(b + off), tuple(c + off)]
        polys.append((k, k + 1, k + 2))
g = 400.0
k = len(verts)
verts += [(-g, 0, -g), (g, 0, -g), (g, 0, g), (-g, 0, g)]
polys.append((k, k + 3, k + 2, k + 1))
tree_ = BVHTree.FromPolygons(verts, polys, epsilon=0.0)
del verts, polys

N = 26
DIRS = []
for i in range(N):
    # Even over the half sphere, weighted to the way the face looks.
    r = math.sqrt((i + 0.5) / N)
    t = i * 2.399963
    DIRS.append((r * math.cos(t), r * math.sin(t), math.sqrt(1 - r * r)))
REACH = 15.0
seen = {}


def sky(p, n):
    key = (round(p[0] / 0.24), round(p[1] / 0.2), round(p[2] / 0.24), round(n[0] * 2), round(n[1] * 2), round(n[2] * 2))
    got = seen.get(key)
    if got is not None:
        return got
    n = Vector(n)
    t = n.orthogonal().normalized()
    b = n.cross(t)
    o = Vector(p) + n * 0.035
    if o.y < 0.05 and n.y > -0.3 and p[0] < 4000:
        o.y = 0.05
    lit = 0.0
    for x, y, z in DIRS:
        d = t * x + b * y + n * z
        hit = tree_.ray_cast(o, d, REACH)
        if hit[0] is None:
            lit += 1.0 if d.y > -0.05 else 0.55
        else:
            # Light thrown back by what stands there: more from far, and from the sunny ground.
            lit += 0.16 + 0.3 * min(1.0, hit[3] / REACH) + (0.12 if hit[0].y < 0.2 else 0)
    seen[key] = lit / N
    return seen[key]


meshes = {}
for key, list_ in tris.items():
    chunk, group, fam = key
    off = aside(chunk)
    pos, nor, col, ext = [], [], [], []
    index = {}
    idx = []
    for (a, b, c), nn, rgb, ex in list_:
        mid = (a + b + c) / 3
        for p, n, e in zip((a, b, c), nn, ex):
            k = (round(p[0] * 2000), round(p[1] * 2000), round(p[2] * 2000), round(n[0] * 40), round(n[1] * 40), round(n[2] * 40), int(rgb[0]), int(rgb[1]), int(rgb[2]), round(e[0] * 255), round(e[1] * 255), round(e[2] * 255))
            i = index.get(k)
            if i is None:
                i = index[k] = len(pos)
                # Looked at from a little inside its own face, not from the very seam.
                inward = mid - p
                L = np.linalg.norm(inward)
                q = p + inward * min(0.35, 0.22 / max(L, 1e-6))
                s = sky(q + off, n)
                pos.append(p)
                nor.append(n)
                col.append((rgb[0], rgb[1], rgb[2], 255 * s))
                ext.append(tuple(255 * v for v in e))
            idx.append(i)
    meshes[key] = (np.array(pos, 'f4'), np.array(nor, 'f4'), np.clip(np.round(np.array(col)), 0, 255).astype('u1'), np.clip(np.round(np.array(ext)), 0, 255).astype('u1'), np.array(idx, 'u4'))
print(f'soft shade: {len(seen)} looks at the sky ({time.time() - T0:.1f}s)', flush=True)

# ---------------------------------------------------------------- the model file

blob = bytearray()
views, accessors, gmeshes, nodes = [], [], [], []


def put(arr, target, ctype, kind, norm=False):
    while len(blob) % 4:
        blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': arr.nbytes, 'target': target})
    blob.extend(arr.tobytes())
    acc = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(arr), 'type': kind}
    if norm:
        acc['normalized'] = True
    if kind == 'VEC3' and ctype == 5126:
        acc['min'] = [float(v) for v in arr.min(0)]
        acc['max'] = [float(v) for v in arr.max(0)]
    accessors.append(acc)
    return len(accessors) - 1


FAMS = ['lumpur', 'plaster', 'lantai', 'kayu', 'kain', 'serba', 'karpet', 'air']
report = defaultdict(int)
for (chunk, group, fam), (pos, nor, col, ext, idx) in sorted(meshes.items()):
    # Each mesh about its own middle, so 16 bits hold its places to a fraction of a millimetre.
    attrs = {'POSITION': put(pos, 34962, 5126, 'VEC3'), 'NORMAL': put(nor, 34962, 5126, 'VEC3'), 'COLOR_0': put(col, 34962, 5121, 'VEC4', True)}
    if fam in ('lumpur', 'kayu', 'serba', 'kain'):
        attrs['_EKSTRA'] = put(ext, 34962, 5121, 'VEC4', True)
    name = f'{chunk}|{group}|{fam}'
    gmeshes.append({'name': name, 'primitives': [{'attributes': attrs, 'indices': put(idx, 34963, 5125, 'SCALAR'), 'material': FAMS.index(fam)}]})
    nodes.append({'name': name, 'mesh': len(gmeshes) - 1})
    report[fam] += len(idx) // 3
gltf = {
    'asset': {'version': '2.0', 'generator': 'RAWI tools/kota/bina.py'},
    'scene': 0,
    'scenes': [{'nodes': list(range(len(nodes)))}],
    'nodes': nodes,
    'meshes': gmeshes,
    'materials': [{'name': f} for f in FAMS],
    'accessors': accessors,
    'bufferViews': views,
    'buffers': [{'byteLength': len(blob)}],
}
js = json.dumps(gltf, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
while len(blob) % 4:
    blob.append(0)
with open(OUT / f'{ID}.glb', 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
    f.write(struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))

# ---------------------------------------------------------------- the places and what is solid

r3 = lambda v: round(v, 3)  # noqa: E731
ROLE = {'solid': 0, 'floor': 1}
boxes = []
out_places = []
for a in M['assets']:
    ox, oy, oz = a['position']
    for b in a['boxes']:
        cx, cy, cz = b['center']
        sx, sy, sz = b['size']
        boxes.append([ROLE[b['role']], r3(cx + ox), r3(cy + oy), r3(cz + oz), r3(sx), r3(sy), r3(sz), round(b['yaw'], 5), r3(b.get('rise', 0)), b.get('tag', '')])
    xs = [b for b in boxes[-len(a['boxes']) :]]
    foot = [min(b[1] - max(b[4], b[6]) / 2 for b in xs), min(b[3] - max(b[4], b[6]) / 2 for b in xs), max(b[1] + max(b[4], b[6]) / 2 for b in xs), max(b[3] + max(b[4], b[6]) / 2 for b in xs)] if xs else [0, 0, 0, 0]
    out_places.append(
        {
            'id': a['id'],
            'kind': a['kind'],
            'label': a.get('label', ''),
            'basis': a.get('basis', ''),
            'at': [r3(ox), r3(oz)],
            'foot': [r3(v) for v in foot],
            'markers': {k: [r3(v[0] + ox), r3(v[1]), r3(v[2] + oz)] for k, v in a['markers'].items()},
            'lights': [[r3(l['position'][0] + ox), r3(l['position'][1]), r3(l['position'][2] + oz), l['previewWatts'], l['radius']] for l in a.get('lightHints', [])],
            **({'quiet': a['quietZone']} if 'quietZone' in a else {}),
        }
    )
X, Y = ns['X'], ns['Y']
SPAWN = [[-55, 0.06, 56], [-57, 0.06, 35], [-70, 0.06, 55], [-72, 0.06, -45], [-55, 0.06, -1], [-27, 0.06, 26]][J]
data = {
    'id': ID,
    'half': [X, Y],
    'spawn': [SPAWN[0], SPAWN[2]],
    'places': out_places,
    'boxes': boxes,
    'trees': trees,
    'boats': boats,
    'roads': roads,
    'houses': houses,
    'hills': hills,
    'rocks': rocks,
    'waters': waters,
    'lamps': lamps,
    'rooms': rooms,
    'mosques': mosques,
    'seats': seats,
    'stalls': stalls,
    'awnings': awnings,
}
(OUT / f'{ID}.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
print(ID, 'triangles by family:', dict(report), 'boxes', len(boxes), f'{(OUT / f"{ID}.glb").stat().st_size / 1e6:.1f} MB ({time.time() - T0:.1f}s)', flush=True)
