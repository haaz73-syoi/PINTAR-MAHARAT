"""Asas untuk bahagian HUD yang dipancar (render) dalam Blender/Cycles: emas antik, kulit, zamrud.

Setiap bahagian dilukis pada satah XY dalam unit piksel rekaan (gambar rujukan pemilik 1672 x 941),
y ke bawah seperti SVG, dan dipandang terus dari atas oleh kamera ortografik.
"""
import math

import bpy
import numpy as np
from fontTools.pens.recordingPen import RecordingPen
from fontTools.svgLib.path import parse_path

TAU = math.pi * 2


# ---------------------------------------------------------------- pentas
def stage(samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    cam = bpy.data.objects.new("Kamera", bpy.data.cameras.new("Kamera"))
    cam.data.type = "ORTHO"
    cam.location = (0, 0, 200)
    cam.data.clip_end = 500
    sc.collection.objects.link(cam)
    sc.camera = cam
    sky(sc)
    # Cahaya matahari dari atas kiri untuk bahan yang tidak berkilat (kulit, kertas, enamel).
    sun = bpy.data.objects.new("Matahari", bpy.data.lights.new("Matahari", "SUN"))
    sun.data.energy = 0.95
    sun.data.angle = 0.25
    sun.data.color = (1.0, 0.93, 0.82)
    sun.rotation_euler = (math.radians(-38), math.radians(-24), 0)
    sc.collection.objects.link(sun)
    return sc


def sky(sc):
    """Persekitaran untuk pantulan logam: terang di atas kiri, hangat di kanan, perang gelap di bawah."""
    h, w = 128, 256
    v, u = np.mgrid[0:h, 0:w]
    lat = ((v + 0.5) / h - 0.5) * math.pi
    lon = ((u + 0.5) / w - 0.5) * TAU
    d = np.stack([-np.cos(lat) * np.sin(lon), -np.cos(lat) * np.cos(lon), np.sin(lat)], -1)

    def lobe(x, y, z, sharp):
        a = np.array([x, y, z], float)
        a /= np.linalg.norm(a)
        return np.exp(sharp * (d @ a - 1))[..., None]

    up = np.clip(d[..., 1:2] * 0.5 + 0.5, 0, 1)
    px = np.array([0.105, 0.066, 0.032]) + np.array([0.50, 0.42, 0.32]) * up**3
    px = px + lobe(-0.35, 0.75, 0.62, 16) * np.array([5.6, 5.0, 4.0])
    px = px + lobe(0.8, -0.35, 0.55, 26) * np.array([1.5, 1.05, 0.6])
    px = px + lobe(0, 0.08, 1, 9) * np.array([1.15, 1.03, 0.82])
    px = px + lobe(0, 1, 0.12, 7) * np.array([0.9, 0.78, 0.6])
    img = bpy.data.images.new("langit", w, h, float_buffer=True)
    img.pixels.foreach_set(np.concatenate([px, np.ones((h, w, 1))], -1).astype(np.float32).ravel())
    world = bpy.data.worlds.new("Langit")
    world.use_nodes = True
    nt = world.node_tree
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = img
    bg = next((n for n in nt.nodes if n.type == "BACKGROUND"), None) or nt.nodes.new("ShaderNodeBackground")
    out = next((n for n in nt.nodes if n.type == "OUTPUT_WORLD"), None) or nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(env.outputs[0], bg.inputs[0])
    nt.links.new(bg.outputs[0], out.inputs[0])
    sc.world = world


def shoot(sc, path, w, h, k, x=0.0, y=0.0):
    """Gambar w x h unit di sekeliling (x, y), k piksel setiap unit."""
    cam = sc.camera
    cam.location = (x, -y, 200)
    cam.data.ortho_scale = max(w, h)
    sc.render.resolution_x = round(w * k)
    sc.render.resolution_y = round(h * k)
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- bahan
def _mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    return m, nt, p


def _noise(nt, scale, detail=4.0, stretch=None):
    co = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    if stretch:
        mp.inputs["Scale"].default_value = stretch
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    nt.links.new(co.outputs["Object"], mp.inputs[0])
    nt.links.new(mp.outputs[0], n.inputs["Vector"])
    return n


def _ramp(nt, src, stops):
    r = nt.nodes.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for el, (at, c) in zip(e, stops):
        el.position = at
        el.color = (*c, 1) if len(c) == 3 else c
    nt.links.new(src, r.inputs[0])
    return r


def _bump(nt, p, src, strength, distance):
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = strength
    b.inputs["Distance"].default_value = distance
    nt.links.new(src, b.inputs["Height"])
    nt.links.new(b.outputs[0], p.inputs["Normal"])


def gold(name="Emas", light=(1.0, 0.655, 0.215), deep=(0.36, 0.18, 0.04), rough=0.2, wear=0.3, dirt=2.2):
    """Emas antik digilap: tompok lebih gelap, calar halus, dan patina di celah-celah."""
    m, nt, p = _mat(name)
    p.inputs["Metallic"].default_value = 1.0
    tone = _ramp(nt, _noise(nt, 0.16, 5).outputs[0], [(0.32, tuple(light[i] * 0.72 for i in range(3))), (0.62, light)])
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = dirt
    ao.samples = 12
    crev = _ramp(nt, ao.outputs["AO"], [(0.35, (0, 0, 0)), (0.8, (1, 1, 1))])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(crev.outputs[0], mix.inputs["Factor"])
    mix.inputs["A"].default_value = (*deep, 1)
    nt.links.new(tone.outputs[0], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], p.inputs["Base Color"])
    r = _ramp(nt, _noise(nt, 0.55, 6).outputs[0], [(0.3, (rough - 0.07,) * 3), (0.75, (rough + 0.16,) * 3)])
    nt.links.new(r.outputs[0], p.inputs["Roughness"])
    _bump(nt, p, _noise(nt, 0.9, 6).outputs[0], wear, 0.35)
    return m


def leather(name="Kulit", a=(0.085, 0.036, 0.02), b=(0.030, 0.0135, 0.009), rough=0.62, grain=1.5):
    m, nt, p = _mat(name)
    c = _ramp(nt, _noise(nt, 0.045, 6).outputs[0], [(0.3, b), (0.72, a)])
    nt.links.new(c.outputs[0], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    p.inputs["Specular IOR Level"].default_value = 0.12
    _bump(nt, p, _noise(nt, grain, 8).outputs[0], 0.55, 0.5)
    return m


def enamel(name="Zamrud", a=(0.0035, 0.060, 0.040), b=(0.0010, 0.021, 0.0155), rough=0.55):
    m, nt, p = _mat(name)
    c = _ramp(nt, _noise(nt, 0.07, 7).outputs[0], [(0.32, b), (0.7, a)])
    nt.links.new(c.outputs[0], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    p.inputs["Specular IOR Level"].default_value = 0.06
    _bump(nt, p, _noise(nt, 0.35, 8).outputs[0], 0.5, 0.6)
    return m


def plain(name, colour, rough=0.6, metallic=0.0, spec=0.3, bump=0.0, scale=0.6):
    m, nt, p = _mat(name)
    p.inputs["Base Color"].default_value = (*colour, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Specular IOR Level"].default_value = spec
    if bump:
        _bump(nt, p, _noise(nt, scale, 6).outputs[0], bump, 0.5)
    return m


# ---------------------------------------------------------------- bentuk (y ke bawah)
def path(d, n=14):
    """Laluan SVG -> senarai poligon titik."""
    pen = RecordingPen()
    parse_path(d, pen)
    out, cur = [], []
    for op, a in pen.value:
        if op == "moveTo":
            if len(cur) > 1:
                out.append(cur)
            cur = [a[0]]
        elif op == "lineTo":
            cur.append(a[0])
        elif op == "curveTo":
            p0, (p1, p2, p3) = cur[-1], a
            for i in range(1, n + 1):
                t = i / n
                s = 1 - t
                cur.append(tuple(s**3 * p0[k] + 3 * s * s * t * p1[k] + 3 * s * t * t * p2[k] + t**3 * p3[k] for k in (0, 1)))
        elif op == "qCurveTo":
            p0, (p1, p2) = cur[-1], a[-2:]
            for i in range(1, n + 1):
                t = i / n
                s = 1 - t
                cur.append(tuple(s * s * p0[k] + 2 * s * t * p1[k] + t * t * p2[k] for k in (0, 1)))
    if len(cur) > 1:
        out.append(cur)
    return [[q for i, q in enumerate(p) if i == 0 or math.dist(q, p[i - 1]) > 1e-4] for p in out]


def circle(r, n=96, x=0.0, y=0.0, a0=0.0):
    return [(x + r * math.cos(a0 + i / n * TAU), y + r * math.sin(a0 + i / n * TAU)) for i in range(n)]


def star(r, x=0.0, y=0.0, inner=None, points=8, a0=-math.pi / 2):
    """Bintang khatam: dua petak bertindih (inner = nisbah lekuk)."""
    k = inner if inner is not None else math.cos(math.pi / 4) / math.cos(math.pi / 8)
    return [(x + (r if i % 2 == 0 else r * k) * math.cos(a0 + i * math.pi / points), y + (r if i % 2 == 0 else r * k) * math.sin(a0 + i * math.pi / points)) for i in range(points * 2)]


def ticket(w, h, r, inset=0.0, n=12, corners=(1, 1, 1, 1)):
    """Segi empat berbucu lekuk (bulatan r di setiap bucu), dimasukkan ke dalam sebanyak inset."""
    x, y, i = w / 2, h / 2, inset
    rr = r + i
    s = math.sqrt(max(0.0, rr * rr - i * i))
    pts = []
    # kiri atas, kanan atas, kanan bawah, kiri bawah
    for (cx, cy), on, a in (((-x, -y), corners[0], (90, 0)), ((x, -y), corners[1], (180, 90)), ((x, y), corners[2], (270, 180)), ((-x, y), corners[3], (360, 270))):
        if not on:
            pts.append((cx + math.copysign(i, -cx), cy + math.copysign(i, -cy)))
            continue
        e = math.degrees(math.asin(i / rr)) if rr else 0
        t0, t1 = math.radians(a[0] - e), math.radians(a[1] + e)
        pts += [(cx + rr * math.cos(t0 + (t1 - t0) * j / n), cy + rr * math.sin(t0 + (t1 - t0) * j / n)) for j in range(n + 1)]
    assert s >= 0
    return pts


def _curve(name, polys, closed, dim):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = dim
    for pts in polys:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for q, pt in zip(sp.points, pts):
            q.co = (pt[0], -pt[1], pt[2] if len(pt) > 2 else 0, 1)
        sp.use_cyclic_u = closed
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def tube(polys, r, mat, closed=True, z=0.0, squash=1.0):
    """Dawai emas mengikut garisan; squash meleperkannya."""
    ob = _curve("dawai", polys, closed, "3D")
    ob.data.bevel_depth = r
    ob.data.bevel_resolution = 6
    ob.data.use_fill_caps = not closed
    ob.scale.z = squash
    ob.location.z = z
    ob.data.materials.append(mat)
    for s in ob.data.splines:
        s.use_smooth = True
    return ob


def slab(polys, h, mat, z=0.0, bevel=0.4, steps=3):
    """Kepingan daripada poligon (lubang ikut genap-ganjil), tepinya dilandaikan ke dalam."""
    ob = _curve("keping", polys, True, "2D")
    ob.data.fill_mode = "BOTH"
    ob.data.extrude = max(0.01, h / 2 - bevel)
    ob.data.bevel_depth = bevel
    ob.data.bevel_resolution = steps
    ob.data.offset = -bevel
    ob.location.z = z + h / 2
    ob.data.materials.append(mat)
    return ob


def facets(points, centre, height, mat, z=0.0, x=0.0, y=0.0):
    """Permata bermuka: setiap sisi poligon naik ke puncak di tengah."""
    me = bpy.data.meshes.new("muka")
    v = [(centre[0] + x, -(centre[1] + y), height)] + [(p[0] + x, -(p[1] + y), p[2] if len(p) > 2 else 0) for p in points]
    n = len(points)
    me.from_pydata(v, [], [(0, i + 1, (i + 1) % n + 1) for i in range(n)])
    me.update()
    ob = bpy.data.objects.new("muka", me)
    ob.location.z = z
    me.materials.append(mat)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def dome(r, h, mat, x=0.0, y=0.0, z=0.0):
    """Butir atau tombol: kubah r, tinggi h."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=32, ring_count=16, location=(x, -y, z))
    ob = bpy.context.object
    ob.scale.z = h / r
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob
