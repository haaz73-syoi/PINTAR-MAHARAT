"""Rupa haiwan: mata, kulit, bayang otot, surai dan ekor (dijalankan oleh kuda.py dan unta.py).

Dipanggil selepas pose berdiri menjadi pose asas dan sebelum bahagian digabung. Bentuk badan,
rangka dan animasi pemilik tidak disentuh. Yang ditambah:
  - warna bucu 'Col': warna kulit/bulu ikut tempat x bayang (AO). Alfa = panjang bulu (1.0 = 10 cm),
    dibaca oleh src/world/madinah/bulu.ts;
  - mata: bebola gelap berkilat dengan anak mata mendatar, kelopak atas dan bawah, bulu mata;
  - rambut: jalur nipis yang jatuh ikut graviti di luar kulit (UV: x = lebar jalur, y = pangkal ke hujung).
Paksi: haiwan menghadap -Y, kiri = +X, atas = Z, unit meter.
"""
import math
import random

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.noise import fractal, noise

RNG = random.Random(7)


def lerp(a, b, t):
    return a + (b - a) * t


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def step(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def centre(o):
    return sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)


def bvh(objs):
    vs, fs = [], []
    for o in objs:
        n = len(vs)
        vs += [v.co.copy() for v in o.data.vertices]
        fs += [[n + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(vs, fs)


# arah sinar AO: separuh sfera, lebih rapat ke tengah
RAYS = []
for i in range(40):
    r = math.sqrt((i + 0.5) / 40)
    a = i * 2.399963
    RAYS.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))


def ao(tree, p, n, reach=0.45):
    t = n.orthogonal().normalized()
    b = n.cross(t)
    o = p + n * 0.006
    light = total = 0.0
    for x, y, z in RAYS:
        d = t * x + b * y + n * z
        # cahaya lantunan dari tanah lebih lemah daripada langit
        w = 1.0 if d.z > -0.2 else 0.72
        total += 1.0
        hit = tree.ray_cast(o, d, reach)
        light += w if hit[0] is None else w * 0.75 * min(1.0, hit[3] / reach) ** 1.4
    return light / total


def paint(objs, tree, colour, strength=0.75):
    """colour(o, p, n) -> ((r, g, b) linear, panjang bulu 0..1)."""
    for o in objs:
        me = o.data
        for a in list(me.color_attributes):
            me.color_attributes.remove(a)
        att = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
        me.color_attributes.active_color = att
        cols = []
        for v in me.vertices:
            c, fur = colour(o, v.co, v.normal)
            k = lerp(1.0, min(1.0, ao(tree, v.co, v.normal) * 1.12), strength)
            # bayang bulu cerah berwarna hangat, bukan kelabu mati
            cols.append((c[0] * k ** 0.85, c[1] * k, c[2] * k ** 1.12, fur))
        for l in me.loops:
            att.data[l.index].color = cols[l.vertex_index]


def new_mesh(name, verts, faces, cols, uvs, material):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(material)
    att = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    uv = me.uv_layers.new(name="UVMap")
    for l in me.loops:
        att.data[l.index].color = cols[l.vertex_index]
        uv.data[l.index].uv = uvs[l.vertex_index] if uvs else (0, 0)
    me.color_attributes.active_color = att
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def lune(c, axis, out, r, a0, a1, colour, material, name, seg=14, rings=8, squash=1.0):
    """Keratan sfera antara sudut a0 dan a1 di sekeliling paksi sudut mata: bebola atau kelopak."""
    axis = axis.normalized()
    out = (out - axis * out.dot(axis)).normalized()
    up = axis.cross(out)
    if up.z < 0:
        up = -up
    vs, cs, fs = [], [], []
    for i in range(rings + 1):
        a = math.radians(lerp(a0, a1, i / rings))
        side = out * math.cos(a) + up * math.sin(a)
        for j in range(seg + 1):
            t = math.pi * j / seg
            vs.append(c + (axis * math.cos(t) + side * math.sin(t) * squash) * r)
            cs.append(colour(a, t))
    for i in range(rings):
        for j in range(seg):
            q = [i * (seg + 1) + j, i * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j]
            fs.append(q)
    o = new_mesh(name, vs, fs, cs, None, material)
    # muka mesti menghala keluar
    p = o.data.polygons[len(fs) // 2]
    if p.normal.dot(p.center - c) < 0:
        o.data.flip_normals()
    return o


def eye(tree, at, forward, r, skin, iris, eye_mat, skin_mat, hair_mat, open_=(-34, 36), lash=0.018, sink=0.35, tilt=0.0,
        lashes=9, lash_mat=None):
    """Mata di permukaan kulit berhampiran 'at'."""
    p, n, _, _ = tree.find_nearest(at)
    s = 1 if p.x > 0 else -1
    out = (Vector((s * 0.93, -0.3, 0.08)).normalized() + n).normalized()
    c = p - out * r * sink
    axis = forward + Vector((0, 0, tilt))
    made = []

    def ball(a, t):
        # anak mata mendatar di tengah, lingkaran iris coklat, tepi gelap
        dx, dy = math.cos(t), math.sin(a) * math.sin(t)
        d = math.hypot(dx / 0.52, dy / 0.26)
        e = math.hypot(dx, dy)
        col = mix((0.004, 0.003, 0.003), iris, step(0.85, 1.15, d))
        return (*mix(col, (0.006, 0.004, 0.003), step(0.62, 0.8, e)), 0.0)

    made.append(lune(c, axis, out, r, -88, 88, ball, eye_mat, "mata_baru", 18, 16))
    rim = mix(skin, (0.01, 0.008, 0.007), 0.6)

    def lid(edge):
        def f(a, t):
            near = abs(math.degrees(a) - edge)
            return (*mix(rim, skin, step(2, 16, near)), 0.0)
        return f

    made.append(lune(c, axis, out, r * 1.07, open_[1], 100, lid(open_[1]), skin_mat, "kelopak_atas", 16, 6))
    made.append(lune(c, axis, out, r * 1.06, -100, open_[0], lid(open_[0]), skin_mat, "kelopak_bawah", 16, 6))
    if lash:
        ax = axis.normalized()
        o2 = (out - ax * out.dot(ax)).normalized()
        up = ax.cross(o2)
        if up.z < 0:
            up = -up
        a = math.radians(open_[1])
        side = o2 * math.cos(a) + up * math.sin(a)
        for i in range(lashes):
            t = math.pi * lerp(0.2, 0.8, i / (lashes - 1))
            root = c + (ax * math.cos(t) + side * math.sin(t)) * r * 1.07
            d = (side * 0.9 + ax * math.cos(t) * 0.7 - up * 0.25).normalized()
            pts = [root, root + d * lash * 0.6 - up * lash * 0.12, root + d * lash + up * lash * 0.05]
            made.append(ribbon(pts, [ax] * 3, lash * (0.16 if lash_mat else 0.5), (0.012, 0.009, 0.008), (0.02, 0.014, 0.01), lash_mat or hair_mat, taper=0.95 if lash_mat else 0.35))
    return made


def ribbon(pts, across, width, root, tip, material, taper=0.35, name="rambut", sway=0.0):
    """sway: panjang yang bebas melentur (meter). Alfa = jarak dari pangkal / 1.5 m, dibaca oleh bulu.ts."""
    vs, cs, uv, fs = [], [], [], []
    col = RNG.randrange(4)      # empat jalur helaian dalam gambar rambut
    n = len(pts) - 1
    for i, p in enumerate(pts):
        t = i / n
        w = width * 0.5 * (1 - taper * t)
        a = across[i].normalized()
        vs += [p - a * w, p + a * w]
        c = (*mix(root, tip, t), min(1.0, sway * t / 1.5))
        cs += [c, c]
        uv += [((col + 0.03) / 4, 1 - t), ((col + 0.97) / 4, 1 - t)]
        if i:
            k = i * 2
            fs.append([k - 2, k - 1, k + 1, k])
    return new_mesh(name, vs, fs, cs, uv, material)


def strand(tree, root, start, length, fall=0.35, lift=0.012, steps=7, drift=None, curl=0.0):
    """Helaian yang bermula ke arah 'start', jatuh ikut graviti dan tidak menembusi kulit."""
    pts, across = [root.copy()], []
    d = start.normalized()
    p = root.copy()
    g = Vector((0, 0, -1)) + (drift or Vector())
    for i in range(steps):
        d = (d * (1 - fall) + g.normalized() * fall).normalized()
        p = p + d * (length / steps)
        q, n, _, dist = tree.find_nearest(p)
        if q is not None and dist < 0.25 and (p - q).dot(n) < lift:
            p = q + n * lift
        d = (p - pts[-1]).normalized()
        pts.append(p.copy())
    if curl:
        # rambut beralun: lengkung S perlahan, makin ke hujung makin jelas
        ph, f = RNG.uniform(0, 6.3), RNG.uniform(1.1, 1.7)
        for i, p in enumerate(pts):
            t = i / steps
            u = (pts[min(i + 1, steps)] - pts[max(i - 1, 0)]).normalized()
            q, n, _, dist = tree.find_nearest(p)
            w = u.cross(n if q is not None and dist < 0.2 else Vector((1, 0, 0)))
            across.append(w.normalized() * math.sin(ph + f * t * 6.3) * curl * t)
        for i, w in enumerate(across):
            pts[i] = pts[i] + w
        across = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        q, n, _, dist = tree.find_nearest(p)
        out = n if q is not None and dist < 0.2 else Vector((p.x, 0.2, 0.05)).normalized()
        a = t.cross(out)
        across.append(a if a.length > 1e-4 else Vector((0, 1, 0)))
    return pts, across


def lock(tree, root, start, length, n, spread, width, wave, wavelen, phase, tones, material,
         fall=0.35, lift=0.012, steps=10, drift=None, layer=0.0, taper=0.4):
    """Serumpun rambut: semua helaiannya mengikut satu garis dan beralun bersama, merapat ke hujung."""
    guide, across = strand(tree, root, start, length, fall, lift, steps, drift)
    made = []
    for c in range(n):
        # setiap helaian ada lapisannya sendiri dari pangkal, supaya tidak berebut tempat yang sama
        off, up, wide = RNG.uniform(-1, 1), (c + RNG.uniform(0.2, 0.8)) / n, RNG.uniform(0.8, 1.2)
        own, k = RNG.uniform(-0.5, 0.5), RNG.uniform(0.74, 1.0)
        pts, ac = [], []
        for i in range(steps + 1):
            t = i / steps
            f = t * k * steps
            j = min(int(f), steps - 1)
            p = guide[j].lerp(guide[j + 1], f - j)
            a = across[j].lerp(across[j + 1], f - j).normalized()
            s = math.sin(phase + own * 0.5 + 6.283 * length * t * k / wavelen) * wave * min(1.0, t * 1.8)
            p = p + a * (off * spread * (1 - 0.6 * t * t) + s)
            q, nn, _, dist = tree.find_nearest(p)
            if q is not None and dist < 0.2:
                h = lift + layer + up * 0.02 * min(1.0, 0.4 + 3 * t)
                if (p - q).dot(nn) < h:
                    p = q + nn * h
            pts.append(p)
            ac.append(a)
        a, b = tones()
        made.append(ribbon(pts, ac, width * wide, a, b, material, taper=taper, sway=length * k))
    return made


def merge(group, name):
    """Gabung banyak helaian (new_mesh, satu bahan) menjadi satu objek tanpa operator Blender."""
    vs, fs, cs, uv = [], [], [], []
    for o in group:
        me, n = o.data, len(vs)
        vs += [v.co.copy() for v in me.vertices]
        c, u = [None] * len(me.vertices), [None] * len(me.vertices)
        for l in me.loops:
            c[l.vertex_index] = tuple(me.color_attributes["Col"].data[l.index].color)
            u[l.vertex_index] = tuple(me.uv_layers[0].data[l.index].uv)
        cs, uv = cs + c, uv + u
        fs += [[n + i for i in p.vertices] for p in me.polygons]
    mat = group[0].data.materials[0]
    bpy.data.batch_remove([o.data for o in group])
    return new_mesh(name, vs, fs, cs, uv, mat)


def vc_material(name, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = [n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    b.inputs["Roughness"].default_value = rough
    vc = m.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    m.node_tree.links.new(vc.outputs["Color"], b.inputs["Base Color"])
    return m


def nostril(tree, at, along, a, b, skin, material, curl=0.35):
    """Lubang hidung: cakera gelap berbentuk koma yang melekap pada kulit, tepinya bersambung warna kulit."""
    p, n, _, _ = tree.find_nearest(at)
    u = (along - n * along.dot(n)).normalized()
    w = n.cross(u)
    vs, cs, fs = [], [], []
    R, N = 6, 20
    for i in range(R + 1):
        for j in range(N):
            t = 2 * math.pi * j / N
            q = i / R
            x, y = math.cos(t) * q, math.sin(t) * q
            y += curl * (x * x - 0.3) * (1 if w.z < 0 else -1)
            at_ = p + u * x * a + w * y * b
            s_, sn, _, _ = tree.find_nearest(at_)
            # lekuk ke dalam di tengah, bibir timbul sedikit di tepi
            vs.append(s_ + sn * (0.0012 + 0.0035 * math.exp(-((q - 0.78) / 0.16) ** 2)))
            cs.append((*mix((0.004, 0.003, 0.003), skin, step(0.5, 0.95, q)), 0.0))
    for i in range(R):
        for j in range(N):
            k = (j + 1) % N
            fs.append([i * N + j, (i + 1) * N + j, (i + 1) * N + k, i * N + k])
    o = new_mesh("lubang_hidung", vs, fs, cs, None, material)
    f = o.data.polygons[N * 3]
    if f.normal.dot(n) < 0:
        o.data.flip_normals()
    return o


def soften(o, weight, times=6, factor=0.5):
    """Melicinkan lipatan tajam; weight(p) 0..1 menentukan di mana."""
    g = o.vertex_groups.new(name="licin")
    for v in o.data.vertices:
        w = weight(v.co)
        if w > 0:
            g.add([v.index], w, "REPLACE")
    m = o.modifiers.new("licin", "SMOOTH")
    m.factor, m.iterations, m.vertex_group = factor, times, "licin"
    with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
        bpy.ops.object.modifier_move_to_index(modifier="licin", index=0)
        bpy.ops.object.modifier_apply(modifier="licin")
    o.vertex_groups.remove(o.vertex_groups["licin"])


def mottle(p, scale, seed=0.0):
    return fractal(Vector((p.x * scale + seed, p.y * scale, p.z * scale)), 1.0, 2.0, 3) * 0.5 + 0.5
