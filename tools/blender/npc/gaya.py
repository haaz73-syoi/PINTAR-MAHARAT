"""Tiga wanita Madinah (rujukan pemilik, 24 Dis 2026): selendang hitam, berpurdah, dan makcik bertudung gading.

Asasnya watak wanita pemilik (badan, tangan, kasut); muka diubah bentuk supaya tiga orang ini berlainan.
Pakaiannya dijahit sebagai kain rata dan jatuh dengan simulasi (kain/), corak kaftan dilukis sendiri (kain/corak.py).
Rujukan dikaji dengan mata sahaja: tiada jaring, tekstur atau wajah yang disalin.
"""
import importlib.util
import math
import os
import re

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

SINI = os.path.dirname(os.path.abspath(__file__))
sp = importlib.util.spec_from_file_location("tudung", os.path.join(SINI, "tudung.py"))
T = importlib.util.module_from_spec(sp)
sp.loader.exec_module(T)
NAMA = ("hitam", "purdah", "gading")
SIMPAN = re.compile(r"Wajah|Mata|Kening|Tangan|Lengan|Manset|Seluar|Kasut|Tapak|Jahit tapak|Jahitan tapak|Tali kasut")
KAKI = re.compile(r"Kasut|Tapak|Jahit tapak|Jahitan tapak|Tali kasut|Seluar")


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# ---------------------------------------------------------------- bahan


def kain(nama, warna, kasar=0.86, benang=(26, 330, 300, 22), kuat=0.32, bump=0.5, gambar=None, lipat=True):
    """Kain tenun: benang tidak sekata mengikut arah kain, tompok halus, dan bayang lipatan (atribut `teduh`)."""
    m = bpy.data.materials.new(nama)
    m.use_nodes = True
    t = m.node_tree
    N, K = t.nodes, t.links.new
    b = N["Principled BSDF"]
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "kain"  # kedudukan pada kain, dalam meter

    def bising(sx, sy, d):
        mp, n = N.new("ShaderNodeMapping"), N.new("ShaderNodeTexNoise")
        mp.inputs["Scale"].default_value = (sx, sy, 1)
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 1, d
        K(at.outputs["Vector"], mp.inputs["Vector"])
        K(mp.outputs[0], n.inputs["Vector"])
        return n.outputs[0]

    def kira(op, a, c):
        n = N.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                K(v, n.inputs[i])
        return n.outputs[0]

    th = kira("ADD", bising(benang[0], benang[1], 1.5), bising(benang[2], benang[3], 1.5))
    tone = kira("ADD", kira("MULTIPLY", th, kuat), kira("MULTIPLY", bising(7, 9, 3), 0.24))
    tone = kira("ADD", tone, 1 - kuat - 0.12)
    if lipat:
        td = N.new("ShaderNodeAttribute")
        td.attribute_name = "teduh"
        tone = kira("MULTIPLY", tone, td.outputs["Fac"])
    mul = N.new("ShaderNodeVectorMath")
    mul.operation = "SCALE"
    if gambar:
        uv, im = N.new("ShaderNodeUVMap"), N.new("ShaderNodeTexImage")
        uv.uv_map = "corak"
        im.image = bpy.data.images.load(os.path.join(SINI, "kain", gambar))
        im.interpolation = "Cubic"
        K(uv.outputs[0], im.inputs[0])
        K(im.outputs[0], mul.inputs[0])
    else:
        mul.inputs[0].default_value = lin(warna)
    K(tone, mul.inputs["Scale"])
    K(mul.outputs[0], b.inputs["Base Color"])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = bump, 0.0011
    K(th, bp.inputs["Height"])
    K(bp.outputs[0], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = kasar
    b.inputs["Sheen Weight"].default_value, b.inputs["Sheen Roughness"].default_value = 0.11, 0.45
    b.inputs["Specular IOR Level"].default_value = 0.3
    return m


# ---------------------------------------------------------------- kain menjadi jaring


def geser(a, k, paksi, balut):
    if balut and paksi == 0:
        return np.roll(a, k, 0)
    i = np.clip(np.arange(a.shape[paksi]) - k, 0, a.shape[paksi] - 1)
    return np.take(a, i, paksi)


def teduh(P, balut=False, langit=None):
    """Celah lipatan lebih gelap, rabungnya lebih cerah."""
    Q = np.nan_to_num(P)
    dv = geser(Q, -1, 1, balut) - geser(Q, 1, 1, balut)
    n = np.cross(geser(Q, -1, 0, balut) - geser(Q, 1, 0, balut), dv)
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-12
    luar = Q - np.stack([0 * Q[..., 0], 0 * Q[..., 0], np.clip(Q[..., 2], 0.8, 1.54)], 2)
    n *= np.where((n * luar).sum(2, keepdims=True) < 0, -1, 1)
    h, lap = np.nanmedian(np.linalg.norm(dv, axis=2)) / 2, 0
    for k in (2, 4, 7):
        lap = lap + (((geser(Q, -k, 0, balut) + geser(Q, k, 0, balut) + geser(Q, -k, 1, balut) + geser(Q, k, 1, balut)) / 4 - Q) * n).sum(2) / (k * h)
    s = np.clip(1 - 0.42 * lap, 0.70, 1.12)
    if langit is not None:
        s = s * (0.72 + 0.34 * np.clip(langit / np.percentile(langit, 92), 0, 1) ** 0.8)
    return s


def jaring(P, nama, mat, meter, corak=None, balut=False, attrs=None, keep=None):
    attrs = dict(attrs or {})
    if balut:
        P = np.concatenate([P, P[:1]])
        meter = np.concatenate([meter, meter[-1:] * 2 - meter[-2:-1]])
        attrs = {k: np.concatenate([a, a[:1]]) for k, a in attrs.items()}
        corak = None if corak is None else np.concatenate([corak, corak[:1] + [1, 0]])
    ok = ~np.isnan(P[..., 0])
    k = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    k = k if keep is None else k & keep
    attrs.update(_u=meter[..., 0], _v=meter[..., 1])
    if corak is not None:
        attrs.update(_cu=corak[..., 0], _cv=corak[..., 1])
    o = T.grid(np.where(ok[..., None], P, 0.0), nama, mat, meter, attrs, k)
    me = o.data
    n = len(me.vertices)
    a = {}
    for q in [q for q in attrs if q.startswith("_")]:
        a[q] = np.empty(n, np.float32)
        me.attributes[q].data.foreach_get("value", a[q])
        me.attributes.remove(me.attributes[q])
    me.attributes.new("kain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.stack([a["_u"], a["_v"], 0 * a["_u"]], 1).ravel())
    if corak is not None:
        li = np.empty(len(me.loops), int)
        me.loops.foreach_get("vertex_index", li)
        me.uv_layers.new(name="corak").data.foreach_set("uv", np.stack([a["_cu"], a["_cv"]], 1)[li].ravel())
        me.uv_layers.active = me.uv_layers["UV"]
    if balut:  # cantumkan jahitan
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.normal_update()
        paksi = Vector(np.nanmean(P, axis=(0, 1)))
        if sum(v.normal.x * (v.co.x - paksi.x) + v.normal.y * (v.co.y - paksi.y) for v in bm.verts) < 0:  # permukaan menghala ke luar
            bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.to_mesh(me)
        bm.free()
    return o


def buka(d, k):
    a = d[k]
    return np.where(a == -32768, np.nan, a * 6e-5)


def tiub(X, nama, mat, bercorak=False):
    """Baju: tiub kain dari leher (atau bahu) ke keliman."""
    nu, nv = X.shape[:2]
    Q = np.nan_to_num(X)
    du = np.median(np.linalg.norm(np.roll(Q, -1, 0) - Q, axis=2), axis=0)
    dv = float(np.nanmedian(np.linalg.norm(np.diff(X, axis=1), axis=2)))
    i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing="ij")
    corak = np.stack([i / nu, 1 - j / (nv - 1)], 2) if bercorak else None
    return jaring(X, nama, mat, np.stack([(i - nu / 2) * du[None], j * dv], 2), corak, True, {"teduh": teduh(X, True)})


def kepala(d, k, nama, mat):
    P, h, A = buka(d, k), float(d[k + "_h"]), d[k + "_l"] / 255
    i, j = np.meshgrid(np.arange(P.shape[0]) * h, np.arange(P.shape[1]) * h, indexing="ij")
    vis = A > 0.05  # lapisan yang tidak pernah nampak langit dibuang
    for _ in range(5):
        q = np.pad(vis, 1)
        vis = vis | q[2:, 1:-1] | q[:-2, 1:-1] | q[1:-1, 2:] | q[1:-1, :-2]
    return jaring(P, nama, mat, np.stack([i, j], 2), attrs={"teduh": teduh(P, langit=A)}, keep=vis[:-1, :-1] | vis[1:, :-1] | vis[:-1, 1:] | vis[1:, 1:])


def anak_tudung(U, warna, **k):
    mat = kain("Kain • anak", warna, **k)
    a = np.linalg.norm(np.diff(U, axis=0, append=U[:1]), axis=2).mean(1).cumsum()
    b = np.linalg.norm(np.diff(U, axis=1, prepend=U[:, :1]), axis=2).mean(0).cumsum()
    jaring(U, "Anak tudung", mat, np.stack(np.meshgrid(a, b, indexing="ij"), 2), balut=True, attrs={"teduh": np.ones(U.shape[:2])})
    T.tali(U[:, 0], 0.0010, kain("Kelim • anak", warna, lipat=False), "Kelim anak", closed=True)


def warnai(pola, mat):
    """Lengan dan manset watak asal dengan kain baharu."""
    for o in bpy.data.objects:
        if o.type not in ("MESH", "CURVE") or not re.match(pola, o.name):
            continue
        o.data.materials.clear()
        o.data.materials.append(mat)
        if o.type == "MESH":
            n = len(o.data.vertices)
            v = np.empty(n * 3)
            o.data.vertices.foreach_get("co", v)
            v = v.reshape(-1, 3)
            q = np.stack([np.arctan2(v[:, 0] - np.sign(v[:, 0].mean()) * 0.18, -(v[:, 1] + 0.05)) * 0.07, v[:, 2], 0 * v[:, 0]], 1)
            o.data.attributes.new("teduh", "FLOAT", "POINT").data.foreach_set("value", np.ones(n, np.float32))
            o.data.attributes.new("kain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", q.astype(np.float32).ravel())


def selit(atas, bawah, say):
    """Baju yang terkeluar sedikit melalui kain di atasnya ditolak ke bawah kain itu."""
    for t in atas:
        B = BVHTree.FromPolygons([v.co for v in t.data.vertices], [tuple(p.vertices) for p in t.data.polygons])
        for o in bawah:
            A, I, k = o.matrix_world, o.matrix_world.inverted(), 0
            R = A.to_3x3()
            g = 0.009 if o.name.startswith("Sayap") else 0.004
            for v in o.data.vertices:
                p = A @ v.co
                q, n, _, _ = B.find_nearest(p, 0.016)
                if q is None:
                    continue
                a = n.dot((R @ v.normal).normalized())
                if abs(a) < 0.35:
                    continue
                n = n if a > 0 else -n
                e = (p - q).dot(n)
                if e > -g and (p - q).length < abs(e) * 1.6 + 0.004:
                    v.co = I @ (p - n * (e + g))
                    k += 1
            say("  diselit di bawah", t.name, ":", o.name, k)


# ---------------------------------------------------------------- wajah


def wajah(nama):
    """Tiga muka berlainan daripada muka asas yang sama: pipi, rahang, hidung, bibir, kening, warna kulit dan garis usia."""
    W = next(o for o in bpy.data.objects if o.name.startswith("Wajah"))
    B = next(o for o in bpy.data.objects if o.name.startswith("Kening"))
    md = W.modifiers.new("halus", "SUBSURF")
    md.levels = md.render_levels = 1
    me = bpy.data.meshes.new_from_object(W.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    W.modifiers.clear()
    W.data = me
    A = np.array(W.matrix_world)
    V = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", V)
    P = V.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]
    S = np.zeros_like(P)

    def sm(a, b, x):
        t = np.clip((x - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)

    def tolak(p, s, d):
        nonlocal S
        S = S + np.outer(np.exp(-((P - np.array(p)) ** 2).sum(1) / (2 * s * s)), d)

    depan = 1 - sm(-0.075, -0.045, P[:, 1])
    rahang = (1 - sm(1.462, 1.510, P[:, 2])) * sm(1.408, 1.434, P[:, 2]) * depan
    hidung = lambda s: np.exp(-((P - np.array([0, -0.160, 1.500])) ** 2).sum(1) / (2 * s * s))  # noqa: E731

    def garis(pts, dalam, lebar):
        p = np.array(pts)
        q = np.concatenate([p[i] + (p[i + 1] - p[i]) * np.linspace(0, 1, 14)[:, None] for i in range(len(p) - 1)])
        d2 = ((P[:, None, [0, 2]] - q[None]) ** 2).sum(2)
        hujung = np.sin(np.pi * np.clip((d2.argmin(1) + 1.5) / (len(q) + 2), 0, 1)) ** 0.6
        S[:, 1] += dalam * np.exp(-d2.min(1) / (2 * lebar * lebar)) * depan * hujung

    if nama == "gading":  # makcik: pipi penuh, tersenyum, garis usia
        S[:, 0] += P[:, 0] * 0.055 * rahang
        for s in (1, -1):
            tolak((s * 0.0205, -0.146, 1.4765), 0.0080, (s * 0.0046, 0.0022, 0.0054))
            tolak((s * 0.034, -0.135, 1.501), 0.0125, (s * 0.0010, -0.0046, 0.0024))
            tolak((s * 0.046, -0.112, 1.486), 0.0145, (s * 0.0046, -0.0022, 0))
            tolak((s * 0.036, -0.120, 1.459), 0.0120, (s * 0.0036, -0.0018, -0.0010))
            tolak((s * 0.027, -0.138, 1.525), 0.0050, (0, -0.0008, 0.0012))
            garis([(s * 0.0160, 1.5005), (s * 0.0245, 1.4900), (s * 0.0300, 1.4790), (s * 0.0310, 1.4690)], 0.0017, 0.0018)
            garis([(s * 0.0225, 1.5030), (s * 0.0305, 1.4920), (s * 0.0355, 1.4800)], -0.0010, 0.0034)
            for z0, z1 in ((1.5385, 1.5440), (1.5325, 1.5330), (1.5270, 1.5225)):
                garis([(s * 0.0425, z0), (s * 0.0525, z1)], 0.0007, 0.0009)
            garis([(s * 0.0165, 1.5215), (s * 0.0270, 1.5170), (s * 0.0375, 1.5205)], 0.0008, 0.0011)
        S[:, 0] += P[:, 0] * 0.16 * hidung(0.0125)
        tolak((0, -0.140, 1.440), 0.011, (0, -0.0016, -0.0012))
    elif nama == "hitam":  # muda: muka lebih panjang dan halus, bibir lebih penuh
        S[:, 0] -= P[:, 0] * 0.060 * rahang
        S[:, 0] -= P[:, 0] * 0.13 * hidung(0.0115)
        tolak((0, -0.146, 1.447), 0.014, (0, 0, -0.0032))
        for s in (1, -1):
            tolak((s * 0.046, -0.115, 1.512), 0.011, (s * 0.0020, -0.0020, 0.0004))
            tolak((s * 0.038, -0.125, 1.480), 0.012, (-s * 0.0018, 0.0016, 0))
            tolak((s * 0.0205, -0.146, 1.4765), 0.0065, (s * 0.0006, 0, 0.0016))
        tolak((0, -0.158, 1.4825), 0.0070, (0, -0.0014, 0.0008))
        tolak((0, -0.156, 1.4685), 0.0075, (0, -0.0018, -0.0008))
    me.vertices.foreach_set("co", ((P + S - A[:3, 3]) @ np.linalg.inv(A[:3, :3]).T).ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()

    # kening: ketebalan berlainan; helaian yang melepasi anak tudung dibuang (satu helai = 15 titik)
    h, A = B.data, np.array(B.matrix_world)
    V = np.empty(len(h.vertices) * 3)
    h.vertices.foreach_get("co", V)
    P = V.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]
    zc = 1.5455 - 0.0022 * np.clip((abs(P[:, 0]) - 0.030) / 0.02, 0, 1)
    P[:, 2] = zc + (P[:, 2] - zc) * {"gading": 0.80, "hitam": 0.86, "purdah": 0.9}[nama] + (0.0012 if nama == "gading" else 0)
    h.vertices.foreach_set("co", ((P - A[:3, 3]) @ np.linalg.inv(A[:3, :3]).T).ravel())
    h.update()
    lepas = np.repeat(abs(P[:, 0]).reshape(-1, 15).max(1) > 0.0495, 15)
    bm = bmesh.new()
    bm.from_mesh(h)
    bmesh.ops.delete(bm, geom=[v for v, x in zip(bm.verts, lepas) if x], context="VERTS")
    bm.to_mesh(h)
    bm.free()

    m = W.data.materials[0].copy()
    m.name = "Kulit • " + nama
    for o in bpy.data.objects:
        if o.name.startswith(("Wajah", "Tangan")):
            o.data.materials[0] = m
    t = m.node_tree
    b = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED")
    hs = t.nodes.new("ShaderNodeHueSaturation")
    rona = {"gading": (0.498, 0.80, 1.42), "hitam": (0.500, 0.92, 1.20), "purdah": (0.5, 0.98, 1.05)}[nama]
    hs.inputs["Hue"].default_value, hs.inputs["Saturation"].default_value, hs.inputs["Value"].default_value = rona
    if b.inputs["Base Color"].links:
        t.links.new(b.inputs["Base Color"].links[0].from_socket, hs.inputs["Color"])
    else:
        hs.inputs["Color"].default_value = b.inputs["Base Color"].default_value
    t.links.new(hs.outputs[0], b.inputs["Base Color"])


# ---------------------------------------------------------------- pakaian


def bentuk(nama, say):
    """Tukar watak wanita dalam fail yang terbuka menjadi salah seorang daripada tiga wanita ini."""
    for o in T.kecilkan():
        bpy.data.objects.remove(o, do_unlink=True)
    for o in list(bpy.data.objects):
        if o.type in ("MESH", "CURVE") and not SIMPAN.match(o.name):
            bpy.data.objects.remove(o, do_unlink=True)
    wajah(nama)
    d = np.load(os.path.join(SINI, "kain", nama + ".npz"))
    if nama == "hitam":
        for o in bpy.data.objects:  # jubahnya dicermin, jadi kaki yang melangkah pun dicermin
            if KAKI.match(o.name) and o.type in ("MESH", "CURVE"):
                o.matrix_world = Matrix.Diagonal((-1, 1, 1, 1)) @ o.matrix_world
                if o.type == "MESH":
                    o.data = o.data.copy()
                    o.data.transform(o.matrix_world)
                    o.data.flip_normals()  # cermin menterbalikkan arah permukaan
                    o.matrix_world = Matrix()
        jub, atas = kain("Kain • jubah", "#2c3346", 0.82, kuat=0.30), kain("Kain • selendang", "#2e2e33", 0.80, (34, 420, 380, 28), 0.36, 0.55)
        anak_tudung(buka(d, "anak"), "#1f1f23")
    elif nama == "purdah":
        jub, atas = kain("Kain • jubah", "#2b2f30", kuat=0.28), kain("Kain • selendang", "#33393a", 0.84, (30, 380, 340, 26))
        X = buka(d, "dahi")
        i, j = np.meshgrid(np.arange(X.shape[0]) * 0.004, np.arange(X.shape[1]) * 0.005, indexing="ij")
        jaring(X, "Anak tudung", kain("Kain • anak", "#2d3334"), np.stack([i, j], 2), attrs={"teduh": np.ones(X.shape[:2])})
        kepala(d, "purdah", "Purdah", atas)
    else:
        jub, atas = kain("Kain • jubah", "#2f5458", 0.84), kain("Kain • selendang", "#fff8ea", 0.80, (40, 460, 420, 34), 0.22, 0.45)
        tiub(buka(d, "kaftan"), "Kaftan", kain("Kain • kaftan", "#ffffff", kuat=0.22, gambar="kaftan.webp"), True)
        lg = kain("Kain • sayap", "#ffffff", kuat=0.22, gambar="lengan-kaftan.webp")
        tiub(buka(d, "sayap_r"), "Sayap kanan", lg, True)
        tiub(buka(d, "sayap_l"), "Sayap kiri", lg, True)
        anak_tudung(buka(d, "anak"), "#ece0c8", kuat=0.2)
    tiub(buka(d, "jubah"), "Jubah • jahit", jub)
    warnai("Lengan|Manset", jub)
    kepala(d, "kepala", "Tudung", atas)
    bpy.context.view_layer.update()
    ada = lambda pola: [o for o in bpy.data.objects if o.type == "MESH" and re.match(pola, o.name)]  # noqa: E731
    selit(ada("Tudung|Purdah"), ada("Lengan|Jubah|Kaftan|Sayap"), say)
    if nama == "gading":
        selit(ada("Kaftan"), ada("Jubah"), say)
    bpy.context.view_layer.update()
