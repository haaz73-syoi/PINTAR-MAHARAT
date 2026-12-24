"""Ikon HUD sebagai benda 3D sebenar: beg kulit, kitab, gulungan, kepala kuda, kendi, kitab emas terbuka.

python ikon.py <folder keluar> [nama ...] [--cepat]
x ke kanan, y ke atas, z ke arah kamera. Semua bentuk dibina di sini; kuda ialah model Barq game sendiri
(dieksport oleh tools/haiwan/kepala.cjs ke <folder>/barq.json).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import dasar as D  # noqa: E402
from mathutils import Euler, Matrix, Vector, noise  # noqa: E402

TAU = math.pi * 2
args = [a for a in sys.argv[1:] if not a.startswith("--")]
OUT, ONLY = args[0], args[1:]
FAST = "--cepat" in sys.argv
os.makedirs(OUT, exist_ok=True)
rnd = random.Random(7)


# ---------------------------------------------------------------- alat
def mesh(verts, faces, mat, smooth=True, name="jaring"):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    if smooth:
        me.shade_smooth()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def grid(fn, nu, nv, mat, wrap_u=False, thick=0.0, bevel=0.0, name="permukaan"):
    """fn(u, v) dengan u, v dalam 0..1."""
    mu = nu if wrap_u else nu + 1
    verts = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(mu)]
    faces = [(j * mu + i, j * mu + (i + 1) % mu, (j + 1) * mu + (i + 1) % mu, (j + 1) * mu + i) for j in range(nv) for i in range(nu)]
    ob = mesh(verts, faces, mat, name=name)
    if thick:
        m = ob.modifiers.new("tebal", "SOLIDIFY")
        m.thickness = thick
        m.offset = 0
    if bevel:
        m = ob.modifiers.new("tepi", "BEVEL")
        m.width = bevel
        m.segments = 3
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(50)
    return ob


def smooth_path(pts, n=10, closed=False):
    """Catmull-Rom."""
    p = [Vector(q) for q in pts]
    out = []
    m = len(p)
    for i in range(m if closed else m - 1):
        a, b, c, d = (p[(i - 1) % m], p[i], p[(i + 1) % m], p[(i + 2) % m]) if closed else (p[max(0, i - 1)], p[i], p[i + 1], p[min(m - 1, i + 2)])
        for j in range(n):
            t = j / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    if not closed:
        out.append(p[-1])
    return out


def wire(pts, r, mat, closed=False):
    ob = D.tube([[(q[0], -q[1], q[2]) for q in pts]], r, mat, closed=closed)
    return ob


def ribbon(pts, side, width, thick, mat, taper=None):
    """Jalur kulit rata: pts ialah garis tengah, side arah lebarnya."""
    side = Vector(side).normalized()
    n = len(pts) - 1
    return grid(lambda u, v: Vector(pts[round(v * n)]) + side * (u - 0.5) * width * (taper(v) if taper else 1), 6, n, mat, thick=thick, bevel=thick * 0.35)


def p_circle(a, p):
    c, s = math.cos(a), math.sin(a)
    k = (abs(c) ** p + abs(s) ** p) ** (-1 / p)
    return c * k, s * k


def group(rot, scale=1.0, move=(0, 0, 0)):
    """Putar semua benda setakat ini bersama-sama."""
    m = Matrix.Translation(move) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Scale(scale, 4)
    for ob in bpy.context.scene.collection.objects:
        if ob.type in ("MESH", "CURVE") and not ob.get("tetap"):
            ob.matrix_world = m @ ob.matrix_basis
            ob["tetap"] = 1


# ---------------------------------------------------------------- bahan
def hide(name, dark, mid, light, rough=0.46, grain=9.0, wear=0.55, stain=1.0):
    """Kulit bertanin lama: tompok, urat halus, dan tepi yang pudar dipakai."""
    m, nt, p = D._mat(name)
    big = D._noise(nt, 1.5 * stain, 6)
    base = D._ramp(nt, big.outputs[0], [(0.28, dark), (0.52, mid), (0.74, light)])
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    edge = D._ramp(nt, geo.outputs["Pointiness"], [(0.51, (0, 0, 0)), (0.56, (1, 1, 1))])
    fine = D._noise(nt, 6.0, 5)
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(edge.outputs[0], mul.inputs[0])
    nt.links.new(fine.outputs[0], mul.inputs[1])
    k = nt.nodes.new("ShaderNodeMath")
    k.operation = "MULTIPLY"
    k.inputs[1].default_value = wear * 2
    nt.links.new(mul.outputs[0], k.inputs[0])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(k.outputs[0], mix.inputs["Factor"])
    nt.links.new(base.outputs[0], mix.inputs["A"])
    mix.inputs["B"].default_value = (*[min(1, c * 2.1 + 0.02) for c in light], 1)
    nt.links.new(mix.outputs["Result"], p.inputs["Base Color"])
    r = D._ramp(nt, fine.outputs[0], [(0.3, (rough - 0.08,) * 3), (0.7, (rough + 0.14,) * 3)])
    nt.links.new(r.outputs[0], p.inputs["Roughness"])
    p.inputs["Specular IOR Level"].default_value = 0.42
    # Dua lapis benjol: kedut besar dan liang halus.
    co = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "SMOOTH_F1"
    vor.inputs["Scale"].default_value = grain * 3.4
    nt.links.new(co.outputs["Object"], vor.inputs["Vector"])
    b1 = nt.nodes.new("ShaderNodeBump")
    b1.inputs["Strength"].default_value = 0.35
    b1.inputs["Distance"].default_value = 0.012
    nt.links.new(vor.outputs["Distance"], b1.inputs["Height"])
    b2 = nt.nodes.new("ShaderNodeBump")
    b2.inputs["Strength"].default_value = 0.6
    b2.inputs["Distance"].default_value = 0.05
    nt.links.new(D._noise(nt, 2.6, 8).outputs[0], b2.inputs["Height"])
    nt.links.new(b1.outputs[0], b2.inputs["Normal"])
    nt.links.new(b2.outputs[0], p.inputs["Normal"])
    return m


def paper(name="Kertas", a=(0.46, 0.29, 0.13), b=(0.66, 0.47, 0.25), stain=(0.22, 0.115, 0.045)):
    m, nt, p = D._mat(name)
    c = D._ramp(nt, D._noise(nt, 1.7, 7).outputs[0], [(0.26, stain), (0.42, a), (0.68, b)])
    nt.links.new(c.outputs[0], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.8
    p.inputs["Specular IOR Level"].default_value = 0.12
    D._bump(nt, p, D._noise(nt, 5.0, 9).outputs[0], 0.45, 0.035)
    return m


BROWN = dict(dark=(0.026, 0.0085, 0.0045), mid=(0.088, 0.030, 0.0135), light=(0.185, 0.070, 0.030))
TAN = dict(dark=(0.052, 0.019, 0.0085), mid=(0.135, 0.054, 0.023), light=(0.25, 0.112, 0.05))


def brass():
    m = D.gold("Tembaga", light=(0.95, 0.62, 0.22), deep=(0.25, 0.12, 0.03), rough=0.25, wear=0.2, dirt=0.08)
    return m


# ---------------------------------------------------------------- beg
def beg():
    skin = hide("KulitBeg", **BROWN)
    dark = hide("KulitTali", dark=(0.03, 0.011, 0.006), mid=(0.085, 0.032, 0.015), light=(0.16, 0.066, 0.03))
    thread = D.plain("Benang", (0.52, 0.33, 0.16), rough=0.8)
    metal = brass()
    a, b, c, p = 1.08, 0.94, 0.47, 4.4

    def body(X, al, out=0.0, q=p):
        """Titik pada beg: X -1..1 merentang, al sudut (0 = depan, 90 darjah = atas)."""
        s = (1 - min(0.9999, abs(X)) ** q) ** (1 / q)
        z, y = p_circle(al, q)
        y *= s
        taper = 1.0 - 0.055 * y
        v = Vector((X * (a + out) * taper, y * (b + out), z * s * (c + out) * (1.0 - 0.16 * y)))
        return v

    def lump(v, amp):
        return v + v.normalized() * noise.noise(v * 1.7 + Vector((3, 1, 5))) * amp

    n = 72
    grid(lambda u, v: lump(body(math.sin((v - 0.5) * math.pi) * 0.9995, u * TAU), 0.05), 96, n, skin, wrap_u=True, name="badan")
    def end(u):
        t = max(0.0, (abs(u) - 0.62) / 0.38)
        return math.radians(-7) + math.radians(44) * (1 - math.sqrt(max(0.0, 1 - t * t)))

    top = math.radians(150)

    def flap(u, v, out=0.055):
        U = (u - 0.5) * 2
        al = top + (end(U) - top) * v
        w = body(U * 0.985, al, out)
        return lump(w, 0.045) + Vector((0, 0, 0.02 * v))

    grid(flap, 60, 60, skin, thick=0.045, bevel=0.012, name="tutup")
    # Jahitan sepanjang tepi tutup.
    edge = []
    for i in range(0, 41):
        edge.append((0.045, 0.45 + 0.47 * i / 40))
    for i in range(1, 100):
        edge.append((0.045 + 0.91 * i / 100, 0.93))
    for i in range(0, 41):
        edge.append((0.955, 0.92 - 0.47 * i / 40))
    pts = [flap(u, v, 0.09) for u, v in edge]
    far, last = 0.0, pts[0]
    dash = [pts[0]]
    for q in pts[1:]:
        far += (q - last).length
        last = q
        dash.append(q)
        if far > 0.062:
            wire([dash[0], dash[-1]], 0.0115, thread)
            dash, far = [], -0.036
        elif far < 0:
            dash = [q]
    # Tali tengah dan gesper.
    mid = [body(0.0, math.radians(d), 0.115 + 0.012 * math.sin(d / 9)) for d in range(48, -40, -3)]
    tip = lambda v: 1.0 if v < 0.86 else max(0.12, math.sqrt(max(0.0, 1 - ((v - 0.86) / 0.14) ** 2)))  # noqa: E731
    ribbon(mid, (1, 0, 0), 0.24, 0.042, dark, tip)
    for s in (-1, 1):
        line = [q + Vector((s * 0.088, 0, 0.026)) for q in mid[1:-5]]
        for i in range(0, len(line) - 1, 1):
            q, r = line[i], line[i + 1]
            wire([q.lerp(r, 0.15), q.lerp(r, 0.75)], 0.009, thread)
    at = body(0.0, math.radians(2), 0.165)
    ring = [(at.x + x, at.y + y, at.z) for x, y in [(q[0], q[1]) for q in rounded(0.38, 0.34, 0.07)]]
    wire(ring, 0.034, metal, closed=True)
    wire([(at.x, at.y + 0.17, at.z + 0.01), (at.x, at.y + 0.02, at.z + 0.045), (at.x, at.y - 0.16, at.z + 0.03)], 0.02, metal)
    ribbon([body(0.0, math.radians(d), 0.15) for d in range(-13, -22, -2)], (1, 0, 0), 0.32, 0.035, dark)
    # Tali sandang tergantung di sisi kiri.
    loop = smooth_path([(-0.98, 0.74, -0.05), (-1.17, 0.62, 0.02), (-1.33, 0.2, 0.10), (-1.42, -0.35, 0.16), (-1.36, -0.68, 0.16), (-1.2, -0.60, 0.1), (-1.12, -0.1, 0.02), (-1.08, 0.45, -0.1)], 9)
    ribbon(loop, (0.25, 0, 1), 0.19, 0.035, dark)
    wire([Vector((-1.02, 0.66, 0.0)) + Vector((math.cos(t / 20 * TAU) * 0.02, math.sin(t / 20 * TAU) * 0.10, math.cos(t / 20 * TAU) * 0.10)) for t in range(20)], 0.022, metal, closed=True)
    # Kelim bawah dan sisi.
    for X in (-0.93, 0.93):
        wire([lump(body(X, math.radians(d), 0.02), 0.05) for d in range(70, -80, -5)], 0.026, dark)
    group((9, 24, -3), 1.0, (0.1, 0.0, 0))
    return 3.1


def rounded(w, h, r, n=6):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return pts


# ---------------------------------------------------------------- kitab
def plate(polys, h, mat, z, bevel=0.006):
    """Hiasan emas timbul pada kulit; polys dalam x kanan, y atas."""
    ob = D.slab([[(x, -y) for x, y in q] for q in polys], h, mat, z=z, bevel=bevel, steps=2)
    return ob


def scroll_curl(x, y, r, a0, turns, sx=1, sy=1, n=26):
    """Sulur melingkar."""
    out = []
    for i in range(n + 1):
        t = i / n
        a = a0 + turns * TAU * t
        k = r * (1 - 0.86 * t)
        out.append((x + sx * k * math.cos(a), y + sy * k * math.sin(a)))
    return out


def kitab():
    green = hide("KulitHijau", dark=(0.0035, 0.021, 0.013), mid=(0.008, 0.045, 0.028), light=(0.016, 0.078, 0.048), rough=0.42, wear=0.35)
    spine = hide("KulitTulang", **BROWN)
    page = paper("Halaman", a=(0.58, 0.40, 0.20), b=(0.78, 0.60, 0.35), stain=(0.36, 0.21, 0.09))
    metal = D.gold("EmasTekap", light=(1.0, 0.70, 0.28), deep=(0.34, 0.18, 0.04), rough=0.3, wear=0.35, dirt=0.03)
    W, H, T = 1.62, 2.16, 0.50

    def box(w, h, t, x, y, z, mat, r=0.02):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
        ob = bpy.context.object
        ob.scale = (w, h, t)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        m = ob.modifiers.new("tepi", "BEVEL")
        m.width = r
        m.segments = 4
        ob.data.materials.append(mat)
        ob.data.shade_smooth()
        return ob

    box(W, H, 0.055, 0, 0, T / 2, green, 0.022)
    box(W, H, 0.055, 0, 0, -T / 2, green, 0.022)
    # Blok halaman dengan garis helaian.
    box(W - 0.10, H - 0.12, T - 0.05, 0.005, 0, 0, page, 0.012)
    for i in range(15):
        z = -T / 2 + 0.05 + i * (T - 0.10) / 14
        j = 0.0025 * rnd.random()
        wire([(-W / 2 + 0.1, -H / 2 + 0.050 - j, z), (W / 2 - 0.05, -H / 2 + 0.050 - j, z), (W / 2 - 0.042 + j, -H / 2 + 0.07, z), (W / 2 - 0.042 + j, H / 2 - 0.07, z)], 0.0075, page)
    # Tulang kitab melengkung.
    grid(lambda u, v: (-W / 2 + 0.03 - 0.13 * math.sin(u * math.pi), (v - 0.5) * H, math.cos(u * math.pi) * (T / 2 + 0.026)), 24, 8, spine, thick=0.03, bevel=0.01)
    for y in (-0.80, -0.42, 0.42, 0.80):
        wire([(-W / 2 + 0.03 - 0.135 * math.sin(t), y, math.cos(t) * (T / 2 + 0.03)) for t in [math.pi * i / 20 for i in range(21)]], 0.032, spine)
        for dy in (-0.06, 0.06):
            wire([(-W / 2 + 0.03 - 0.142 * math.sin(t), y + dy, math.cos(t) * (T / 2 + 0.034)) for t in [math.pi * i / 20 for i in range(21)]], 0.009, metal)
    z = T / 2 + 0.026
    ix = 0.05  # kulit hijau bermula selepas tulang
    fw, fh = W - 0.17, H - 0.15

    def rect(w, h):
        return [(ix + x, y) for x, y in ((-w / 2, h / 2), (w / 2, h / 2), (w / 2, -h / 2), (-w / 2, -h / 2))]

    def frame(w, h, r):
        wire([(x, y, z) for x, y in rect(w, h)], r, metal, closed=True)

    frame(fw, fh, 0.0125)
    frame(fw - 0.07, fh - 0.07, 0.006)
    frame(fw - 0.25, fh - 0.25, 0.009)
    # Jalur hiasan antara bingkai: intan dan titik.
    bw, bh = fw - 0.16, fh - 0.16
    for horizontal, length, off in ((True, bw, bh / 2), (True, bw, -bh / 2), (False, bh, bw / 2), (False, bh, -bw / 2)):
        k = round(length / 0.115)
        for i in range(k + 1):
            t = -length / 2 + length * i / k
            x, y = (ix + t, off) if horizontal else (ix + off, t)
            e = (0.040, 0.026) if horizontal else (0.026, 0.040)
            plate([[(x - e[0], y), (x, y + e[1]), (x + e[0], y), (x, y - e[1])]], 0.012, metal, z - 0.002, 0.004)
            if i < k:
                u = t + length / k / 2
                x, y = (ix + u, off) if horizontal else (ix + off, u)
                D.dome(0.010, 0.010, metal, x, -y, z)
    # Bucu: suku medalion dan sulur.
    cx, cy = (fw - 0.27) / 2, (fh - 0.27) / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            ox, oy = ix + sx * cx, sy * cy
            r0 = 0.40
            curve = [(ox, oy)]
            for i in range(25):
                t = i / 24 * math.pi / 2
                r = r0 * (1 + 0.075 * math.cos(t * 12)) * (1 - 0.16 * math.sin(2 * t))
                curve.append((ox - sx * r * math.cos(t), oy - sy * r * math.sin(t)))
            wire([(x, y, z) for x, y in curve], 0.010, metal, closed=True)
            for (px, py, r, a0, tn) in ((0.12, 0.12, 0.075, 0.6, 1.1), (0.25, 0.09, 0.055, 2.4, 1.0), (0.09, 0.25, 0.055, 5.2, -1.0), (0.045, 0.045, 0.028, 0.0, 0.9)):
                wire([(ox - sx * px + (x), oy - sy * py + y, z) for x, y in scroll_curl(0, 0, r, a0, tn, -sx, -sy)], 0.0085, metal)
            for px, py in ((0.19, 0.19), (0.33, 0.045), (0.045, 0.33), (0.17, 0.045), (0.045, 0.17)):
                D.dome(0.017, 0.013, metal, ox - sx * px, -(oy - sy * py), z)
    # Medalion tengah (syamsah): bujur berkelopak, plat emas berlubang dengan khatam di tengah.
    A, B = 0.335, 0.50

    def lobed(ka, kb, n=16, amp=0.085, m=192):
        out = []
        for i in range(m):
            t = i / m * TAU
            k = 1 + amp * abs(math.cos(n / 2 * t)) - amp
            peak = 1 + 0.16 * max(0.0, abs(math.sin(t)) - 0.93) / 0.07
            out.append((ix + ka * k * math.cos(t), kb * k * peak * math.sin(t)))
        return out

    wire([(x, y, z) for x, y in lobed(A + 0.055, B + 0.07)], 0.009, metal, closed=True)
    holes = [lobed(A, B)]
    for i in range(16):
        t = (i + 0.5) / 16 * TAU
        for q, s in ((0.80, 0.030), (0.56, 0.036)):
            hx, hy = ix + A * q * math.cos(t), B * q * math.sin(t)
            holes.append([(hx + s * 0.8 * math.cos(w), hy + s * math.sin(w)) for w in [j / 12 * TAU for j in range(12)]])
    holes.append([(ix + x, y) for x, y in D.star(0.135)])
    plate(holes, 0.016, metal, z - 0.002, 0.004)
    wire([(ix + x, y, z + 0.004) for x, y in D.star(0.092)], 0.008, metal, closed=True)
    D.dome(0.028, 0.018, metal, ix, 0, z)
    for s in (-1, 1):
        y0 = s * (B + 0.115)
        drop = [(ix, y0 - s * 0.03), (ix + 0.052, y0 + s * 0.05), (ix, y0 + s * 0.175), (ix - 0.052, y0 + s * 0.05)]
        wire([(q[0], q[1], z) for q in smooth_path([(x, y, 0) for x, y in drop], 8, True)], 0.009, metal, closed=True)
        D.dome(0.018, 0.013, metal, ix, -(y0 + s * 0.055), z)
        for sx in (-1, 1):
            wire([(x, y, z) for x, y in scroll_curl(ix + sx * 0.17, s * (B + 0.10), 0.075, 1.2, 1.15, sx, s)], 0.0085, metal)
            wire([(x, y, z) for x, y in scroll_curl(ix + sx * 0.40, s * 0.40, 0.065, 2.0, 1.1, sx, s)], 0.0085, metal)
    group((-25, 21, 4), 1.08, (0.07, 0.03, 0))
    return 3.05


# ---------------------------------------------------------------- gulungan
def gulungan():
    page = paper("Perkamen")
    cord = hide("Tali", dark=(0.05, 0.02, 0.009), mid=(0.12, 0.05, 0.022), light=(0.2, 0.09, 0.04), grain=20)
    L, turns = 2.75, 3.35

    def roll(u, v):
        t = u * turns * TAU
        r = 0.115 + 0.232 * u + 0.012 * math.sin(t * 1.0 + 1.2)
        ax = (v - 0.5) * L
        ragged = 0.020 * noise.noise(Vector((t * 2.2, 5.0 if v < 0.5 else 9.0, 0)))
        lean = 0.030 * math.sin(u * 9) * (1 if v < 0.5 else -1)
        e = abs(v - 0.5) * 2
        y = r * math.sin(t + 2.6) * (0.96 + 0.02 * e)
        z = r * math.cos(t + 2.6)
        w = Vector((ax + (ragged + lean) * e**8, y, z))
        return w + Vector((0, 1, 0.4)).normalized() * noise.noise(w * 1.4) * 0.018

    grid(roll, 380, 46, page, thick=0.017, bevel=0.0, name="gulungan")
    R = 0.365
    # Dua lilitan tali kulit, simpul dan dua hujungnya.
    for x0, tilt in ((-0.02, 0.05), (0.065, -0.04)):
        wire([(x0 + tilt * math.sin(t), (R + 0.004 * math.sin(3 * t)) * math.sin(t), R * math.cos(t)) for t in [i / 48 * TAU for i in range(48)]], 0.027, cord, closed=True)
    k = Vector((0.03, -0.10, R + 0.035))
    wire(smooth_path([k + Vector((-0.075, 0.03, 0)), k + Vector((0, 0.065, 0.04)), k + Vector((0.075, 0.0, 0.01)), k + Vector((0.0, -0.055, 0.035))], 8, True), 0.027, cord, closed=True)
    wire(smooth_path([k + Vector((-0.02, 0.0, 0.03)), k + Vector((0.07, -0.16, 0.06)), k + Vector((0.02, -0.36, 0.0)), k + Vector((0.14, -0.56, -0.08)), k + Vector((0.10, -0.78, -0.1))], 9), 0.021, cord)
    wire(smooth_path([k + Vector((0.02, 0.0, 0.03)), k + Vector((0.20, -0.12, 0.05)), k + Vector((0.30, -0.32, -0.02)), k + Vector((0.46, -0.44, -0.1)), k + Vector((0.50, -0.62, -0.12))], 9), 0.021, cord)
    group((0, 27, 0))
    for ob in bpy.context.scene.collection.objects:
        if ob.get("tetap"):
            del ob["tetap"]
    group((6, 0, 33), 1.0, (0, 0.03, 0))
    return 2.95


# ---------------------------------------------------------------- kendi kulit
def kendi():
    skin = hide("KulitKendi", **TAN, stain=1.3)
    dark = hide("KulitTali", dark=(0.035, 0.013, 0.007), mid=(0.09, 0.036, 0.017), light=(0.17, 0.072, 0.033))
    thread = D.plain("Benang", (0.46, 0.29, 0.14), rough=0.85)
    cork = paper("Gabus", a=(0.42, 0.25, 0.11), b=(0.58, 0.38, 0.19), stain=(0.22, 0.11, 0.045))
    metal = brass()
    prof = smooth_path([(0.02, -0.98, 0), (0.45, -0.97, 0), (0.80, -0.80, 0), (0.99, -0.42, 0), (0.97, 0.0, 0), (0.74, 0.34, 0), (0.42, 0.60, 0), (0.25, 0.80, 0), (0.235, 1.02, 0), (0.285, 1.10, 0), (0.27, 1.14, 0), (0.18, 1.13, 0)], 9)
    n = len(prof) - 1

    def body(u, v, out=0.0):
        r, y, _ = prof[round(v * n)]
        t = u * TAU
        q = Vector(((r + out) * math.cos(t), y, (r + out) * math.sin(t) * 0.74))
        k = 0.055 * min(1, max(0, (0.75 - y)))
        return q + Vector((math.cos(t), 0, math.sin(t))) * noise.noise(q * 1.5 + Vector((2, 7, 1))) * k

    grid(body, 110, n, skin, wrap_u=True, name="kendi")
    # Kelim tegak di depan dengan jahitan.
    seam = [0.235 + 0.0, 0.235]
    line = [body(seam[0], v / 80, 0.012) for v in range(8, 62)]
    wire(line, 0.016, skin)
    for s in (-1, 1):
        for i in range(8, 58, 3):
            q = body(0.235 + s * 0.012, i / 80, 0.012)
            r = body(0.235 + s * 0.012, (i + 1.5) / 80, 0.012)
            wire([q, r], 0.010, thread)
    grid(lambda u, v: Vector(((0.175 + 0.018 * v) * math.cos(u * TAU), 1.05 + 0.30 * v, (0.175 + 0.018 * v) * math.sin(u * TAU))), 40, 6, cork, wrap_u=True)
    D.slab([D.circle(0.193, 40)], 0.04, cork, bevel=0.014).matrix_basis = Matrix.Translation((0, 1.34, 0)) @ Matrix.Rotation(-math.pi / 2, 4, "X")
    for y, r in ((0.845, 0.262), (0.90, 0.258), (0.955, 0.256)):
        wire([(r * math.cos(t), y + 0.012 * math.sin(2 * t + y * 9), r * 0.80 * math.sin(t)) for t in [i / 40 * TAU for i in range(40)]], 0.030, dark, closed=True)
    # Cincin kiri dan tali sandang di kanan.
    for s in (-1, 1):
        wire([(s * 0.345 + 0.075 * math.cos(t), 0.90 + 0.095 * math.sin(t), 0.05) for t in [i / 24 * TAU for i in range(24)]], 0.020, metal, closed=True)
    strap = smooth_path([(0.36, 0.88, 0.05), (0.52, 0.80, 0.10), (0.68, 0.62, 0.14), (0.93, 0.36, 0.14), (1.16, 0.02, 0.10), (1.27, -0.36, 0.06), (1.20, -0.70, 0.06), (1.02, -0.86, 0.10)], 9)
    ribbon(strap, (0.12, 0.1, 1), 0.17, 0.034, dark)
    ribbon([p + Vector((-0.09, -0.055, -0.05)) for p in strap[6:52]], (0.12, 0.1, 1), 0.13, 0.03, dark)
    at = Vector(strap[36])
    wire([(at.x + 0.06 * x + 0.01, at.y + 0.115 * y, at.z + 0.115 * x + 0.02) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 0.018, metal, closed=True)
    group((6, -14, 0), 1.0, (-0.08, -0.16, 0))
    return 3.0


# ---------------------------------------------------------------- kepala kuda (Barq, model game sendiri)
def kuda():
    import json

    here = os.path.dirname(os.path.abspath(__file__))
    data = json.load(open(os.path.join(OUT, "barq.json")))

    def material(kind):
        m, nt, p = D._mat(kind)
        col = nt.nodes.new("ShaderNodeVertexColor")
        col.layer_name = "warna"
        src = col.outputs[0]
        if kind == "Kuda":
            # Bulu pendek: beza halus searah badan.
            fine = D._ramp(nt, D._noise(nt, 60, 4, stretch=(1, 0.25, 0.6)).outputs[0], [(0.3, (0.72, 0.72, 0.72)), (0.7, (1.22, 1.18, 1.12))])
            mul = nt.nodes.new("ShaderNodeMix")
            mul.data_type = "RGBA"
            mul.blend_type = "MULTIPLY"
            mul.inputs["Factor"].default_value = 1
            nt.links.new(src, mul.inputs["A"])
            nt.links.new(fine.outputs[0], mul.inputs["B"])
            src = mul.outputs["Result"]
            p.inputs["Roughness"].default_value = 0.42
            p.inputs["Specular IOR Level"].default_value = 0.35
            D._bump(nt, p, D._noise(nt, 70, 4, stretch=(1, 0.25, 0.6)).outputs[0], 0.25, 0.004)
        elif kind == "Mata":
            p.inputs["Roughness"].default_value = 0.08
        elif kind == "Kuda_Logam":
            p.inputs["Metallic"].default_value = 1
            p.inputs["Roughness"].default_value = 0.25
            p.inputs["Base Color"].default_value = (1.0, 0.66, 0.25, 1)
            return m
        elif kind.endswith("Rambut"):
            img = nt.nodes.new("ShaderNodeTexImage")
            img.image = bpy.data.images.load(os.path.join(here, "../../../public/textures/haiwan/rambut.webp"))
            nt.links.new(img.outputs["Alpha"], p.inputs["Alpha"])
            p.inputs["Roughness"].default_value = 0.38
        else:
            p.inputs["Roughness"].default_value = 0.4
        nt.links.new(src, p.inputs["Base Color"])
        return m

    for part in data:
        v = part["v"]
        if part["name"].startswith("Kuda_Pelana"):  # kekang sahaja, tanpa pelana
            part["f"] = [f for f in part["f"] if min(v[i][2] for i in f) > 0.62 and min(v[i][1] for i in f) > 1.35]
        ob = mesh([q[:3] for q in v], part["f"], material(part["material"]), name=part["name"])
        me = ob.data
        attr = me.color_attributes.new("warna", "FLOAT_COLOR", "POINT")
        attr.data.foreach_set("color", [c for q in v for c in (*q[3:6], 1.0)])
        uv = me.uv_layers.new(name="uv")
        uv.data.foreach_set("uv", [c for l in me.loops for c in (v[l.vertex_index][6], 1 - v[l.vertex_index][7])])
        if part["material"] in ("Kuda", "Kuda_Kulit"):
            # Tutup jahitan bucu supaya permukaan licin.
            w = ob.modifiers.new("cantum", "WELD")
            w.merge_threshold = 0.0004
    m = Matrix.Translation((0.17, -0.05, 0)) @ Euler((math.radians(5), math.radians(-52), 0)).to_matrix().to_4x4() @ Matrix.Translation((0, -1.76, -0.86))
    for ob in bpy.context.scene.collection.objects:
        if ob.type == "MESH":
            ob.matrix_world = m
    return 1.14


# ---------------------------------------------------------------- kitab emas terbuka (tajuk tugasan)
def kitab_emas():
    g = D.gold("KitabEmas", light=(1.0, 0.70, 0.27), deep=(0.24, 0.12, 0.03), rough=0.3, wear=0.25, dirt=0.05)

    def leaf(s, lift, wide):
        def f(u, v):
            x = u * wide
            z = lift * (math.sin(min(1.0, u * 1.35) * math.pi * 0.5) - 0.55 * u * u) + 0.02
            return Vector((s * x, (0.5 - v) * 1.42, z))
        return f

    for s in (-1, 1):
        for k, (lift, wide, th) in enumerate(((0.10, 1.13, 0.03), (0.20, 1.06, 0.05), (0.31, 1.02, 0.045))):
            grid(leaf(s, lift, wide), 28, 4, g, thick=th, bevel=0.012)
        f = leaf(s, 0.335, 1.02)
        for r in range(6):
            a, b = 0.14, 0.88 if r != 5 else 0.58
            wire([f(a + (b - a) * i / 14, 0.16 + r * 0.135) + Vector((0, 0, 0.02)) for i in range(15)], 0.0135, g)
    wire([(0, 0.73, 0.03), (0, -0.73, 0.03)], 0.05, g)
    group((-37, 0, 0))
    for ob in bpy.context.scene.collection.objects:
        if ob.get("tetap"):
            del ob["tetap"]
    group((0, 8, -3), 1.0, (0, -0.1, 0))
    return 2.45


SLOT = 102 / 108
ICONS = {"beg": (beg, SLOT), "kitab": (kitab, SLOT), "gulungan": (gulungan, SLOT), "kuda": (kuda, SLOT), "kendi": (kendi, SLOT), "kitab-emas": (kitab_emas, 0.66)}


def shoot(path, span, aspect, px):
    """Kamera perspektif sempit, terus dari depan."""
    sc = bpy.context.scene
    cam = sc.camera
    cam.data.type = "PERSP"
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.angle = math.radians(20)
    cam.location = (0, 0, span / 2 / math.tan(math.radians(10)))
    sc.render.resolution_x = px
    sc.render.resolution_y = round(px * aspect)
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


for name in ONLY or ICONS:
    fn, aspect = ICONS[name]
    sc = D.stage(24 if FAST else 160)
    sun = bpy.data.objects["Matahari"]
    sun.data.energy = 2.5
    sun.data.angle = 0.12
    span = fn()
    shoot(os.path.join(OUT, name + ".png"), span, aspect, 324)
    print("SIAP", name, flush=True)
