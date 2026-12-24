"""Watak wanita (permintaan pemilik, 24 Dis 2026): bahu lebih kecil, dan tudung sebenar ganti kain yang dililit pada badan.

bentuk() mengubah fail yang sudah dibuka dalam ingatan sahaja; fail Blender pemilik tidak pernah ditulis.
1. Badan dan lengan ditirus di bahu, bahu melandai, lengan baju lebih ramping (kecilkan).
2. Selendang, draperi dan serkup asal dibuang. Gantinya sehelai selendang 1.25 x 0.70 m yang dipakaikan dengan simulasi kain
   (kain/): diletak di kepala, dirapatkan di muka, disilang di bawah dagu, disangkut di bahu kanan. Tiada lipatan yang diukir.
3. Anak tudung di bawahnya menutup dahi, pipi dan leher; keliman berjahit; kerongsang pemilik di tempat kain disangkut.
"""
import math
import os
import re

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

LILIT = re.compile(r"Selendang|Draperi|Kelim lilit|Tenun bawah")
SERKUP = re.compile(r"Khimar|Kopiah|Bingkai(\.00[12])?$")
KERONGSANG = re.compile(r"Kerongsang|Kerawang|Bingkai|Permata|Butir|Manik|Rantai")
DALAM = re.compile(r"Sulaman|Jalinan|Abaya\.00|Tali kulit|Butang|Jahitan(\.\d+)?$|Pita kolar")
TETAP = re.compile(r"Khimar|Kopiah|Bingkai|Mata|Kening|Wajah|Beg|Paku|Gancu|Piping|Gulungan|Pengikat|Teras|Lapis")
BAHU, SIKU, LANDAI, RAMPING = 0.046, 0.034, 0.024, 0.80
KAIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kain", "maryam.npz")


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


def kecilkan():
    """Buang lilitan, kecilkan bahu. Pulangkan bahagian kerongsang (belum dipindahkan)."""
    for o in list(bpy.data.objects):
        if o.type in ("MESH", "CURVE") and LILIT.match(o.name):
            bpy.data.objects.remove(o, do_unlink=True)
    objs = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE")]
    box = {o.name: [o.matrix_world @ Vector(c) for c in o.bound_box] for o in objs}
    brooch = [o for o in objs if KERONGSANG.match(o.name) and max(c.x for c in box[o.name]) < -0.09 and min(c.z for c in box[o.name]) > 1.2]
    for o in objs:
        if o in brooch:
            continue
        if o.name.startswith("Lengan"):
            thin_sleeve(o)
        if max(c.z for c in box[o.name]) > 0.86 and not TETAP.match(o.name):
            warp(o, slim)
        if DALAM.match(o.name):  # bahagian timbul di dada masuk sedikit, supaya tidak menembusi tudung
            warp(o, lambda c: Vector((c.x, c.y + math.copysign(0.010, -c.y) * ss(1.07, 1.13, c.z), c.z)))
        if o.name.startswith("Wajah"):  # pangkal leher di bawah kain, jangan tersembul
            warp(o, lambda c: Vector((c.x * (1 - 0.16 * (1 - ss(1.36, 1.43, c.z))), c.y, c.z - 0.012 * (1 - ss(1.36, 1.43, c.z)))))
    bpy.context.view_layer.update()
    return brooch


def grid(P, name, mat, uv, attrs=None, keep=None):
    """Jaring segi empat daripada titik [nu][nv], dengan UV dalam meter kain (tenunan tidak pernah meregang)."""
    nu, nv = P.shape[:2]
    i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing="ij")
    a = (i * nv + j).ravel()
    Q = np.stack([a, a + 1, a + nv + 1, a + nv], 1)
    if keep is not None:
        Q = Q[keep.ravel()]
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.reshape(-1, 3).tolist(), [], Q.tolist())
    lay = me.uv_layers.new(name="UV")
    li = np.empty(len(me.loops), int)
    me.loops.foreach_get("vertex_index", li)
    lay.data.foreach_set("uv", uv.reshape(-1, 2)[li].astype(np.float32).ravel())
    for k, v in (attrs or {}).items():
        me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v.ravel().astype(np.float32))
    me.polygons.foreach_set("use_smooth", [True] * len(Q))
    me.materials.append(mat)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def seen(P, step=2, rays=56):
    """Bahagian langit yang nampak setiap titik kain: untuk bayang di celah lipatan, dan untuk membuang lapisan yang tersorok."""
    nu, nv = P.shape[:2]
    i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing="ij")
    a = (i * nv + j).ravel()
    tree = BVHTree.FromPolygons(P.reshape(-1, 3).tolist(), np.stack([a, a + 1, a + nv + 1, a + nv], 1).tolist())
    k = np.arange(rays) + 0.5
    ph, th = np.arccos(1 - 2 * k / rays), np.pi * (1 + 5 ** 0.5) * k
    D = [Vector(d) for d in np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)]
    hd = Vector((0, -0.03, 1.52))
    A = np.zeros(((nu + step - 1) // step, (nv + step - 1) // step))
    for q in range(A.shape[0]):
        for r in range(A.shape[1]):
            p = Vector(P[q * step, r * step])
            axis = Vector((0, 0.0, min(max(p.z, 0.8), 1.54)))  # teras badan: sinar ke arah badan tidak dikira
            core = (axis - p).normalized()
            for d in D:
                if d.dot(core) > 0.55 or ((hd - p).dot(d) > 0 and ((hd - p) - d * (hd - p).dot(d)).length < 0.07):
                    continue
                if tree.ray_cast(p + d * 0.0025, d, 0.6)[0] is None:
                    A[q, r] += 1
    A /= rays
    x, y = np.clip(np.arange(nu) / step, 0, A.shape[0] - 1), np.clip(np.arange(nv) / step, 0, A.shape[1] - 1)
    x0, y0 = x.astype(int), y.astype(int)
    x1, y1 = np.minimum(x0 + 1, A.shape[0] - 1), np.minimum(y0 + 1, A.shape[1] - 1)
    fx, fy = (x - x0)[:, None], (y - y0)[None]
    return (A[x0][:, y0] * (1 - fx) + A[x1][:, y0] * fx) * (1 - fy) + (A[x0][:, y1] * (1 - fx) + A[x1][:, y1] * fx) * fy


def tenun(asal, name, gelap=1.0, jalur=None):
    """Bahan kain pemilik (warna sama) + benang yang tidak sekata mengikut arah tenunan, bayang lipatan, dan jalur tenun di hujung."""
    m = bpy.data.materials[asal].copy()
    m.name = name
    t = m.node_tree
    N, K = t.nodes, t.links.new
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    src = b.inputs["Base Color"].links[0].from_socket if b.inputs["Base Color"].links else None
    uv = N.new("ShaderNodeUVMap")
    uv.uv_map = "UV"

    def noise(sx, sy, detail):
        mp, n = N.new("ShaderNodeMapping"), N.new("ShaderNodeTexNoise")
        mp.inputs["Scale"].default_value = (sx, sy, 1)
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 1, detail
        K(uv.outputs[0], mp.inputs["Vector"])
        K(mp.outputs[0], n.inputs["Vector"])
        return n.outputs[0]

    def math_(op, a, c):
        n = N.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                K(v, n.inputs[i])
        return n.outputs[0]

    warp_, weft = noise(26, 330, 1.5), noise(300, 22, 1.5)
    thread = math_("ADD", warp_, weft)  # sekitar 1.0
    blot = noise(7, 9, 3)
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "teduh"
    tone = math_("ADD", math_("MULTIPLY", thread, 0.34), math_("MULTIPLY", blot, 0.20))  # sekitar 0.44
    tone = math_("MULTIPLY", math_("ADD", tone, 0.56), gelap)
    if jalur:
        tone = math_("MULTIPLY", tone, at.outputs["Fac"])
    mul = N.new("ShaderNodeVectorMath")
    mul.operation = "SCALE"
    if src:
        K(src, mul.inputs[0])
    else:
        mul.inputs[0].default_value = b.inputs["Base Color"].default_value[:3]
    K(tone, mul.inputs["Scale"])
    col = mul.outputs[0]
    if jalur:
        j = N.new("ShaderNodeAttribute")
        j.attribute_name = "jalur"
        mx = N.new("ShaderNodeMixRGB")
        mx.inputs[2].default_value = jalur
        K(j.outputs["Fac"], mx.inputs[0])
        K(col, mx.inputs[1])
        col = mx.outputs[0]
    K(col, b.inputs["Base Color"])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = 0.55, 0.0011
    K(thread, bp.inputs["Height"])
    if b.inputs["Normal"].links:
        K(b.inputs["Normal"].links[0].from_socket, bp.inputs["Normal"])
    K(bp.outputs[0], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.88
    return m


def tali(P, rad, mat, name="Kelim tudung", closed=False):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", rad, 2
    sp = cu.splines.new("POLY")
    sp.points.add(len(P) - 1)
    for p, c in zip(sp.points, P):
        p.co = (*c, 1)
    sp.use_cyclic_u, sp.use_smooth = closed, True
    cu.materials.append(mat)
    o = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(o)


def pakaikan(say):
    """Letakkan kain yang sudah disimulasi, dengan tenunan, jahitan dan anak tudung."""
    d = np.load(KAIN)
    P = d["kain"].astype(float) * float(d["unit"]) + d["asal"]
    s, v, half = d["s"], d["v"], float(d["half"])
    nu, nv = P.shape[:2]
    A = seen(P)
    # celah lipatan lebih gelap, rabung lebih cerah, seperti kain yang diimbas
    lap = np.zeros((nu, nv))
    du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1)
    n = np.cross(du, dv)
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-12
    outw = P - np.stack([0 * P[..., 0], 0 * P[..., 0], np.clip(P[..., 2], 0.8, 1.54)], 2)
    n *= np.where((n * outw).sum(2, keepdims=True) < 0, -1, 1)
    for k in (2, 4):
        q = np.pad(P, ((k, k), (k, k), (0, 0)), "edge")
        m = (q[2 * k:, k:-k] + q[:-2 * k, k:-k] + q[k:-k, 2 * k:] + q[k:-k, :-2 * k]) / 4 - P
        lap += (m * n).sum(2) / (k * 0.004)
    sky = np.clip(A / np.percentile(A, 92), 0, 1)
    shade = (0.76 + 0.32 * sky ** 0.8) * np.clip(1 - 0.55 * lap, 0.80, 1.10)
    S, W = np.meshgrid(s, v, indexing="ij")
    ends = np.minimum(S - s[0], s[-1] - S)
    band = lambda x, c, w: np.clip(1.5 - abs(x - c) / w, 0, 1)  # noqa: E731
    stripe = np.maximum.reduce([band(ends, 0.030, 0.0042), band(ends, 0.042, 0.0026), band(v[-1] - W, 0.018, 0.0030)])
    stripe *= np.clip((A - 0.10) / 0.10, 0, 1)  # jalur pada lapisan dalam dipudarkan
    vis = A > 0.06
    hid = vis.copy()
    for _ in range(5):  # tepi kawasan yang nampak dilebihkan sedikit
        q = np.pad(hid, 1)
        hid = hid | q[2:, 1:-1] | q[:-2, 1:-1] | q[1:-1, 2:] | q[1:-1, :-2]
    keep = hid[:-1, :-1] | hid[1:, :-1] | hid[:-1, 1:] | hid[1:, 1:]
    pita = bpy.data.materials["Maryam • pita"]
    gold = next(n for n in pita.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
    ramp = [n for n in pita.node_tree.nodes if n.type == "MIX_RGB"]
    gold = tuple(ramp[0].inputs[1].default_value) if ramp else tuple(gold.default_value)
    kain = tenun("Maryam • selendang", "Tudung tenun • selendang", 1.0, jalur=gold)
    anak = tenun("Maryam • selendang", "Anak tudung • selendang", 0.62)
    o = grid(P, "Tudung", kain, np.stack([S, W], 2), {"teduh": shade, "jalur": stripe}, keep)
    say("tudung", len(o.data.polygons), "muka nampak daripada", (nu - 1) * (nv - 1))
    def kelim(ij):  # keliman hanya di mana kain nampak, supaya keliman lapisan dalam tidak tersembul
        run = []
        for a, b in ij + [(-1, -1)]:
            if a >= 0 and hid[a, b]:
                run.append(P[a, b])
                continue
            if len(run) > 6:
                tali(run, 0.0011, kain)
            run = []

    # keliman: tepi muka lebih tebal (kain dilipat ke dalam), tepi lain halus
    f = np.nonzero(abs(s) <= half + 0.004)[0]
    tali(P[f, 0], 0.0017, kain, "Kelim tudung muka")
    for ij in ([(i, 0) for i in range(f[-1], nu)], [(nu - 1, j) for j in range(nv)], [(i, nv - 1) for i in range(nu)],
               [(0, j) for j in range(nv)], [(i, 0) for i in range(f[0] + 1)]):
        kelim(ij)
    U = d["anak"].astype(float)
    L = np.linalg.norm(np.diff(U, axis=0, append=U[:1]), axis=2).mean(1).cumsum()
    R = np.linalg.norm(np.diff(U, axis=1, prepend=U[:, :1]), axis=2).mean(0).cumsum()
    grid(np.concatenate([U, U[:1]]), "Anak tudung", anak, np.stack(np.meshgrid(np.r_[0, L], R, indexing="ij"), 2))
    tali(U[:, 0], 0.0010, anak, "Kelim anak", closed=True)
    return o, P


def pin_brooch(o, objs, x=-0.099, z=1.368):
    """Kerongsang pemilik disematkan di tempat kain disangkut."""
    P = [q.matrix_world @ Vector(c) for q in objs if q.name.startswith("Kerongsang") for c in q.bound_box]
    mid = sum(P, Vector()) / len(P)
    back = max(p.y for p in P)
    o.data.calc_loop_triangles()
    tree = BVHTree.FromPolygons([v.co for v in o.data.vertices], [t.vertices for t in o.data.loop_triangles])
    look = Vector((0.45, 0.85, -0.25)).normalized()
    side, up = look.cross(Vector((0, 0, 1))).normalized(), Vector((0, 0, 1))
    at = tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
    q = [tree.ray_cast(at - look * 0.2 + side * a + up * b, look)[0] for a in (-0.018, 0, 0.018) for b in (-0.018, 0, 0.018)]
    q = np.array([k for k in q if k is not None and (k - at).length < 0.05])
    n = np.linalg.svd(q - q.mean(0))[2][2]
    n = Vector(n if np.dot(n, look) < 0 else -n)
    n = (n * 0.6 - look * 0.4).normalized()
    top = Vector(q[np.argmax(q @ np.array(n))])
    at = at + n * min(0.004, max(0.0, (top - at).dot(n) * 0.4))
    turn = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4()
    m = Matrix.Translation(at) @ turn @ Matrix.Scale(0.80, 4) @ Matrix.Translation(-Vector((mid.x, back - 0.003, mid.z)))
    for q in objs:
        q.matrix_world = m @ q.matrix_world


def bentuk(say):
    brooch = kecilkan()
    for o in list(bpy.data.objects):
        if o.type in ("MESH", "CURVE") and o not in brooch and SERKUP.match(o.name):
            bpy.data.objects.remove(o, do_unlink=True)
    o, _ = pakaikan(say)
    pin_brooch(o, brooch)
    bpy.context.view_layer.update()
    return o
