"""Watak wanita (permintaan pemilik, 24 Dis 2026): bahu lebih kecil, dan tudung labuh ganti kain yang dililit.

bentuk() mengubah fail yang sudah dibuka dalam ingatan sahaja; fail Blender pemilik tidak pernah ditulis.
1. Badan dan lengan ditirus di bahu, bahu melandai, lengan baju lebih ramping.
2. Selendang dan draperi yang dililit dibuang. Serkup kepala pemilik disambung menjadi satu helai kain yang
   tegang ke bahu lalu jatuh labuh menutup dada (kain, warna dan bingkai muka asal dikekalkan).
"""
import math
import re

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

LILIT = re.compile(r"Selendang|Draperi|Kelim lilit|Tenun bawah")
KERONGSANG = re.compile(r"Kerongsang|Kerawang|Bingkai|Permata|Butir|Manik|Rantai")
BAHU, SIKU, LANDAI, RAMPING = 0.046, 0.034, 0.024, 0.80
AXIS_Y = -0.02


def ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def points(o):
    """Setiap titik (jaring atau lengkung) sebagai (baca, tulis)."""
    if o.type == "MESH":
        for v in o.data.vertices:
            yield v, "co"
    else:
        for s in o.data.splines:
            for b in s.bezier_points:
                for k in ("co", "handle_left", "handle_right"):
                    yield b, k
            for p in s.points:
                yield p, "co"


def warp(o, fn):
    if o.data.users > 1:
        o.data = o.data.copy()
    m, inv = o.matrix_world.copy(), o.matrix_world.inverted()
    if o.type == "CURVE":
        for s in o.data.splines:
            for b in s.bezier_points:
                b.handle_left_type = b.handle_right_type = "FREE"
    for q, k in points(o):
        c = getattr(q, k)
        r = inv @ fn(m @ Vector(c[:3]))
        setattr(q, k, (*r, c[3]) if len(c) == 4 else r)


def slim(c):
    """Bahu ke dalam, siku sedikit, tangan kekal; hujung bahu melandai ke bawah."""
    a = abs(c.x)
    d = SIKU * ss(0.86, 1.06, c.z) + (BAHU - SIKU) * ss(1.06, 1.24, c.z)
    x = a - d * ss(0.03, 0.17, a)
    z = c.z - LANDAI * ss(0.05, 0.20, a) * ss(1.14, 1.30, c.z)
    return Vector((math.copysign(x, c.x), c.y, z))


def thin_sleeve(o):
    P = np.array([o.matrix_world @ v.co for v in o.data.vertices])
    zs = np.arange(P[:, 2].min(), P[:, 2].max() + 0.02, 0.02)
    mid = np.array([P[abs(P[:, 2] - z) < 0.03][:, :2].mean(0) for z in zs])

    def fn(c):
        k = 1 - (1 - RAMPING) * ss(0.90, 1.00, c.z)
        mx, my = np.interp(c.z, zs, mid[:, 0]), np.interp(c.z, zs, mid[:, 1])
        return Vector((mx + (c.x - mx) * k, my + (c.y - my) * k, c.z))

    warp(o, fn)


def flat(o, heavy=True):
    """Bentuk sebenar sesuatu bahagian (dengan subsurf), satu lapis, dalam ruang dunia."""
    saved = [(m, m.show_viewport) for m in o.modifiers]
    for m in o.modifiers:
        if m.type == "SOLIDIFY" or (m.type == "SUBSURF" and not heavy):
            m.show_viewport = False
    d = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d)
    me.transform(o.matrix_world)
    for m, v in saved:
        m.show_viewport = v
    return me


def loops_of(bm):
    left = {e for e in bm.edges if e.is_boundary}
    out = []
    while left:
        e = left.pop()
        ring = [e.verts[0], e.verts[1]]
        while True:
            nxt = next((k for k in ring[-1].link_edges if k in left), None)
            if nxt is None:
                break
            left.discard(nxt)
            v = nxt.other_vert(ring[-1])
            if v is ring[0]:
                break
            ring.append(v)
        out.append(ring)
    return out


def body(objs):
    bm = bmesh.new()
    for o in objs:
        me = flat(o, heavy=False)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    tree = BVHTree.FromBMesh(bm)
    bm.free()
    return tree


def blur(a, sigma, axis, wrap):
    k = np.arange(-int(3 * sigma) - 1, int(3 * sigma) + 2)
    w = np.exp(-0.5 * (k / sigma) ** 2)
    out = np.zeros_like(a)
    n = a.shape[axis]
    for i, q in zip(k, w / w.sum()):
        ix = (np.arange(n) + i) % n if wrap else np.clip(np.arange(n) + i, 0, n - 1)
        out += q * np.take(a, ix, axis)
    return out


def hang(base, tree):
    """Kain labuh: tegang dari kepala ke bahu, kemudian jatuh lurus. base = titik di tepi serkup, mengelilingi leher.

    Pulangkan titik [baris][keliling]; baris 0 ialah base."""
    n, m = len(base), 90
    d = base - np.array([0, AXIS_Y, 0])
    r0, z0 = np.hypot(d[:, 0], d[:, 1]), base[:, 2]
    d = np.stack([d[:, 0] / r0, d[:, 1] / r0], 1)
    side, front, back = abs(d[:, 0]), np.maximum(0, -d[:, 1]), np.maximum(0, d[:, 1])
    hem = 1.075 + 0.045 * side ** 2 - 0.02 * front ** 3
    u = np.linspace(0, 1, m)
    Z = z0[None] + (hem - z0)[None] * u[:, None]
    # jejari badan yang berpakaian, dilihat dari luar
    B = np.zeros((m, n))
    for j in range(m):
        for i in range(n):
            at = tree.ray_cast(Vector((d[i, 0] * 0.7, AXIS_Y + d[i, 1] * 0.7, Z[j, i])), Vector((-d[i, 0], -d[i, 1], 0)), 0.7)[0]
            B[j, i] = 0 if at is None else math.hypot(at.x, at.y - AXIS_Y) + 0.009
    # ruang badan disamakan dengan jirannya supaya kain tidak masuk ke celah lengan
    B = np.maximum(B, blur(np.max([np.roll(B, k, 1) for k in range(-3, 4)], 0), 2.5, 1, True) - 0.004)
    B[0] = r0
    R = np.empty_like(B)
    for i in range(n):  # garis tegang: selubung cembung dari atas, tidak pernah masuk semula
        j = 0
        R[0, i] = r0[i]
        while j < m - 1:
            slope = (B[j + 1:, i] - R[j, i]) / np.arange(1, m - j)
            k = int(np.argmax(slope))
            g = max(slope[k], 0.0)
            e = j + 1 + (k if slope[k] > 0 else m - 2 - j)
            R[j + 1:e + 1, i] = R[j, i] + g * np.arange(1, e - j + 1)
            j = e
    keep = R.copy()
    R = np.maximum(blur(blur(R, 3.5, 1, True), 5, 0, False), B)
    R = blur(blur(R, 1.5, 1, True), 2.5, 0, False)
    t = np.clip(u[:, None] / 0.12, 0, 1)
    R = keep * (1 - t) + R * t
    # di bawah dagu kain disemat ke leher
    R -= 0.016 * front[None] ** 4 * np.exp(-((u[:, None] - 0.13) / 0.09) ** 2)
    # di lekuk leher kain kendur sedikit, supaya bentuk bahu kelihatan
    R -= 0.021 * side[None] ** 2 * np.exp(-((u[:, None] - 0.22) / 0.13) ** 2)
    R = np.maximum(R, blur(blur(B, 1.5, 1, True), 2, 0, False) * np.clip((u[:, None] - 0.03) / 0.05, 0, 1))
    # lipatan: halus di leher, makin dalam ke keliman; tegang (tanpa lipatan) di hujung bahu
    th = np.arctan2(d[:, 0], -d[:, 1])[None]
    drift = 0.22 * u[:, None] * np.sign(th)
    ridge = lambda f, p: (0.5 + 0.5 * np.sin(f * (th + drift) + p)) ** 2  # noqa: E731
    fold = 0.55 * ridge(11, 0.4) + 0.3 * ridge(17, 2.1) + 0.25 * ridge(7, 4.0)
    taut = np.exp(-(((side[None] - 1) / 0.35) ** 2)) * np.exp(-((u[:, None] - 0.45) / 0.25) ** 2)
    R += fold * 0.029 * u[:, None] ** 1.05 * (1 - 0.75 * taut) * (0.75 + 0.5 * (front + back)[None])
    Z = Z - 0.006 * fold * u[:, None] ** 3
    return np.stack([d[:, 0] * R, AXIS_Y + d[:, 1] * R, Z], 2)


def sheet(hood, tree):
    """Serkup kepala dipotong serong di bawah dagu, kemudian disambung dengan kain yang labuh menjadi satu helai."""
    bm = bmesh.new()
    bm.from_mesh(flat(hood))
    # satah potongan: di bawah bingkai muka di depan, tinggi di belakang kepala
    at, no = Vector((0, -0.160, 1.392)), Vector((0, -0.50, 1)).normalized()
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=at, plane_no=no, clear_inner=True)
    cut = lambda v, e: abs((v.co - at).dot(no)) < e  # noqa: E731
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.is_boundary and cut(v, 1e-4)], dist=0.0045)
    ring = max((r for r in loops_of(bm) if all(cut(v, 2e-3) for v in r)), key=len)
    P = hang(np.array([v.co for v in ring]), tree)
    n = len(ring)
    # baris sekata mengikut panjang kain
    rows, prev, strip = 40, ring, []
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))])
    for s in np.linspace(0, L[-1], rows + 1)[1:]:
        j = min(int(np.searchsorted(L, s)), len(L) - 1)
        f = (s - L[j - 1]) / (L[j] - L[j - 1])
        new = [bm.verts.new(q) for q in P[j - 1] * (1 - f) + P[j] * f]
        for i in range(n):
            bm.faces.new((prev[i], prev[(i + 1) % n], new[(i + 1) % n], new[i]))
        prev = new
        strip.append(new)
    bm.verts.index_update()
    hem = [[v.index for v in strip[-1]], [v.index for v in strip[-3]]]  # keliman, dan jalur nipis di atasnya
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new("Tudung")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("Tudung", me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.clear()
    for m in hood.data.materials:
        me.materials.append(m)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return o, hem


def hem_trim(o, hem):
    """Jalur nipis di keliman, bahan yang sama dengan tepi selendang asal."""
    for ids, rad in zip(hem, (0.0026, 0.0015)):
        P = [o.data.vertices[i].co for i in ids]
        cu = bpy.data.curves.new("Kelim tudung", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", rad, 1
        sp = cu.splines.new("POLY")
        sp.points.add(len(P) - 1)
        for p, c in zip(sp.points, P):
            p.co = (*c, 1)
        sp.use_cyclic_u = True
        cu.materials.append(bpy.data.materials["Maryam • pita"])
        bpy.context.scene.collection.objects.link(bpy.data.objects.new("Kelim tudung", cu))


def pin_brooch(o, objs):
    """Kerongsang pemilik disematkan pada tudung baharu."""
    P = [q.matrix_world @ Vector(c) for q in objs if q.name.startswith("Kerongsang") for c in q.bound_box]
    mid = sum(P, Vector()) / len(P)
    back = max(p.y for p in P)
    o.data.calc_loop_triangles()
    tree = BVHTree.FromPolygons([v.co for v in o.data.vertices], [t.vertices for t in o.data.loop_triangles])
    x, z = -0.062, 1.285
    hits = [tree.ray_cast(Vector((x + dx, -1, z + dz)), Vector((0, 1, 0))) for dx in (-0.025, 0, 0.025) for dz in (-0.025, 0, 0.025)]
    at = hits[4][0]
    q = [Vector(h[0]) for h in hits if h[0]]
    n = np.linalg.svd(np.array(q) - np.mean(q, 0))[2][2]
    n = Vector(n if n[1] < 0 else -n)
    turn = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4()
    m = Matrix.Translation(at) @ turn @ Matrix.Translation(-Vector((mid.x, back - 0.002, mid.z)))
    for q in objs:
        q.matrix_world = m @ q.matrix_world


def bentuk(say):
    objs = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE")]
    for o in objs:
        if LILIT.match(o.name):
            bpy.data.objects.remove(o, do_unlink=True)
    objs = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE")]
    box = {o.name: [o.matrix_world @ Vector(c) for c in o.bound_box] for o in objs}
    brooch = [o for o in objs if KERONGSANG.match(o.name) and max(c.x for c in box[o.name]) < -0.09 and min(c.z for c in box[o.name]) > 1.2]
    for o in objs:
        if o in brooch:
            continue
        if o.name.startswith("Lengan"):
            thin_sleeve(o)
        if max(c.z for c in box[o.name]) > 0.86 and not re.match(r"Khimar|Kopiah|Bingkai|Mata|Kening|Wajah|Beg|Paku|Gancu|Piping|Gulungan|Pengikat|Teras|Lapis", o.name):
            warp(o, slim)
        if o.name.startswith("Wajah"):  # pangkal leher di bawah kain, jangan tersembul
            warp(o, lambda c: Vector((c.x * (1 - 0.16 * (1 - ss(1.36, 1.43, c.z))), c.y, c.z - 0.012 * (1 - ss(1.36, 1.43, c.z)))))
    bpy.context.view_layer.update()
    hood = next(o for o in objs if o.name.startswith("Khimar"))
    tree = body([o for o in objs if re.match(r"Abaya|Jubah|Kolar|Pita kolar|Lengan|Wajah|Tali kulit|Sulaman|Jalinan|Butang", o.name)])
    o, hem = sheet(hood, tree)
    say("tudung", len(o.data.vertices), "bucu,", len(hem[0]), "keliling")
    bpy.data.objects.remove(hood, do_unlink=True)
    md = o.modifiers.new("licin", "SMOOTH")
    md.factor, md.iterations = 0.4, 2
    hem_trim(o, hem)
    pin_brooch(o, brooch)
    bpy.context.view_layer.update()
    return o
