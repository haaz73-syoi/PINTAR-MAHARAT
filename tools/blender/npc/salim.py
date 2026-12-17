"""RAWI: Salim (penjual kurma) daripada fail Blender pemilik -> model NPC permainan.

Input: fail Blender pemilik (RAWI_-_Salim_V7.blend): model statik berdiri memegang mangkuk kurma,
kepala asas MakeHuman (CC0), jambang dan kening daripada lengkung (gentian), bahan prosedural.
Tiada rangka dan tiada animasi; permainan memberi gerak nafas yang halus.
Output: public/models/npc/salim.glb, satu nod 'Salim' dengan empat bahan (tiga berwarna bucu):
  'Salim_Kain'  (jubah, serban, baju dalam, bengkung, sulaman)
  'Salim_Kulit' (muka, tangan, kaki, jambang, kening)
  'Salim_Kayu'  (mangkuk dan kurma)
  'Salim_Mata'  (tekstur iris asal, 256 px; kornea lut sinar dibuang)
Arah: menghadap +Z dalam three.js (-Y dalam Blender), tapak kaki di y = 0, tinggi ~1.82 m (dengan serban).

Cara: kamera, lampu dan lantai studio dibuang; lengkung ditukar ke mesh dengan resolusi lebih
rendah (gentian jambang dijarangkan dan ditebalkan sedikit supaya isipadu kekal); mesh berat
diringankan (decimate); warna bahan asal (termasuk corak prosedural kulit dan kain) dibakar
dengan Cycles ke warna bucu; bahan diganti dengan empat bahan ringkas; dimampatkan (meshopt).

Guna: python -I tools/blender/npc/salim.py -- RAWI_-_Salim_V7.blend public/models/npc/salim.glb
"""
import os
import re
import subprocess
import sys

import bpy
from mathutils import Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
SRC, DST = argv[0], argv[1]
HEIGHT = 1.82  # tinggi dengan serban (lelaki dewasa ~1.72 m)

bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)
scene = bpy.context.scene


def base(name):
    return re.sub(r"\.\d{3}$", "", name)


# ---------------------------------------------------------------- buang studio
for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT") or o.name.startswith("Lantai studio"):
        bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- lengkung: resolusi permainan
for o in bpy.data.objects:
    if o.type != "CURVE":
        continue
    c = o.data
    if base(o.name).startswith(("Jambang", "Bulu kening")):
        # Gentian: satu daripada empat (kening: dua) dikekalkan, lebih tebal, tiub empat sisi.
        keep = 2 if base(o.name).startswith("Bulu kening") else 4
        # Setiap gentian dibina semula dengan separuh titiknya (hujung dikekalkan).
        strands = []
        for i, sp in enumerate(c.splines):
            if i % keep == 0:
                pts = [(tuple(p.co), p.radius) for p in sp.points] if sp.type != "BEZIER" else \
                      [((*p.co, 1.0), p.radius) for p in sp.bezier_points]
                strands.append(pts[::2] + ([pts[-1]] if len(pts) % 2 == 0 else []))
        c.splines.clear()
        for pts in strands:
            sp = c.splines.new("POLY")
            sp.points.add(len(pts) - 1)
            for p, (co, r) in zip(sp.points, pts):
                p.co = co
                p.radius = r
        c.bevel_depth *= 2.1 if keep == 4 else 1.5
        c.bevel_resolution = 0
        c.resolution_u = 1
    else:
        c.resolution_u = 4
        c.bevel_resolution = 1

# ---------------------------------------------------------------- semua ke mesh, skala, asas di z = 0
dg = bpy.context.evaluated_depsgraph_get()
src = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE") and o.visible_get()]
low = min((o.matrix_world @ v.co).z for o in src if o.type == "MESH" for v in o.data.vertices)
high = max((o.matrix_world @ v.co).z for o in src if o.type == "MESH" for v in o.data.vertices)
S = HEIGHT / (high - low)
XF = Matrix.Scale(S, 4) @ Matrix.Translation((0, 0, -low))
baked = []
for o in src:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    me.transform(XF @ o.matrix_world)
    baked.append((o.name, me))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
objs = []
for name, me in baked:
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    objs.append(o)
print("skala", round(S, 4), "tinggi asal", round(high - low, 3))

# ---------------------------------------------------------------- mata: buang kornea
# Kornea ialah kulit lut sinar di depan iris (alfa tekstur 0). Tanpa lut sinar ia menutup iris,
# jadi mukanya dibuang; bola mata dan iris di bawahnya kekal.
import bmesh  # noqa: E402

eye = next(o for o in objs if o.name.startswith("Salim V5 • mata"))
img = bpy.data.images["brown_eye.png"]
W, H = img.size
PX = img.pixels[:]


def alpha_at(u, v):
    x = min(W - 1, max(0, int(u % 1.0 * W)))
    y = min(H - 1, max(0, int(v % 1.0 * H)))
    return PX[(y * W + x) * 4 + 3]


bm = bmesh.new()
bm.from_mesh(eye.data)
uvl = bm.loops.layers.uv.active
clear = [f for f in bm.faces if sum(alpha_at(*lp[uvl].uv) for lp in f.loops) / len(f.loops) < 0.5]
bmesh.ops.delete(bm, geom=clear, context="FACES")
bm.to_mesh(eye.data)
bm.free()
print("kornea dibuang", len(clear), "muka")

# ---------------------------------------------------------------- ringankan
# Sasaran segi tiga bagi bahagian berat; yang lain disimpan sehingga 20% (min 40).
TARGET = {
    "Jubah": 11000,
    "Salim V5 • kepala": 9000,
    "Serban": 5000,
    "Mangkuk": 1600,
    "Baju dalam": 1500,
    "Bengkung": 900,
    "Kurma": 90,
}


def target_for(name, n):
    for k, v in TARGET.items():
        if name.startswith(k):
            return v
    if name.startswith(("Jambang", "Bulu kening", "Salim V5 • mata")):
        return n  # gentian dan mata: sudah ringan
    return max(40, int(n * 0.2))


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


before = after = 0
for o in objs:
    n = tris(o)
    t = target_for(base(o.name), n)
    before += n
    if n > t:
        d = o.modifiers.new("ringan", "DECIMATE")
        d.ratio = t / n
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="ringan")
    after += tris(o)
print("segi tiga", before, "->", after)
print("terberat", sorted(((tris(o), base(o.name)) for o in objs), reverse=True)[:14])

# ---------------------------------------------------------------- warna bahan -> warna bucu 'Col'
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 4
scene.render.bake.target = "VERTEX_COLORS"
scene.render.bake.use_pass_direct = False
scene.render.bake.use_pass_indirect = False
scene.render.bake.use_pass_color = True
# Subsurface, kilauan logam, lut sinar dan alfa menggelapkan laluan warna resap: dimatikan untuk pembakaran
# (warna asas bahan tidak berubah).
for m in bpy.data.materials:
    for n in (m.node_tree.nodes if m.node_tree else []):
        if n.type == "BSDF_PRINCIPLED":
            for k in ("Subsurface Weight", "Metallic", "Transmission Weight", "Coat Weight", "Sheen Weight"):
                if k in n.inputs and not n.inputs[k].is_linked:
                    n.inputs[k].default_value = 0.0
            # Mata: alfa daripada imej iris menjadikan bakaran hitam; mata pejal dalam permainan.
            for lk in list(n.inputs["Alpha"].links):
                m.node_tree.links.remove(lk)
            n.inputs["Alpha"].default_value = 1.0
for o in objs:
    me = o.data
    att = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    me.color_attributes.active_color = att
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, target="VERTEX_COLORS")
print("warna dibakar")

# ---------------------------------------------------------------- bahan ringkas
def make_mat(name, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = [n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    bs.inputs["Roughness"].default_value = rough
    vc = m.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    m.node_tree.links.new(vc.outputs["Color"], bs.inputs["Base Color"])
    return m


def eye_mat():
    # Mata kekal bertekstur (iris asal, dikecilkan ke 256 px): warna bucu terlalu kasar untuk iris.
    m = bpy.data.materials.new("Salim_Mata")
    m.use_nodes = True
    bs = [n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    bs.inputs["Roughness"].default_value = 0.25
    im = bpy.data.images["brown_eye.png"]
    im.scale(256, 256)
    # Penapis Hue/Saturation/Value bahan asal (tepu 0.61, nilai 0.84) dibakar ke tekstur.
    px = list(im.pixels[:])
    for i in range(0, len(px), 4):
        r, g, b = px[i:i + 3]
        y = 0.2126 * r + 0.7152 * g + 0.0722 * b
        px[i:i + 3] = [(y + (c - y) * 0.61) * 0.84 for c in (r, g, b)]
    im.pixels[:] = px
    tex = m.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = im
    m.node_tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
    return m


MATS = [make_mat("Salim_Kain", 0.92), make_mat("Salim_Kulit", 0.62), make_mat("Salim_Kayu", 0.7), eye_mat()]


def slot(mname):
    m = mname.lower()
    if "mata" in m:
        return 3
    if "kulit" in m and "sandal" not in m or "jambang" in m or "kening" in m:
        return 1
    if "kayu" in m or "kurma" in m:
        return 2
    return 0


for o in objs:
    me = o.data
    idx = [slot(me.materials[p.material_index].name if me.materials and me.materials[p.material_index] else "")
           for p in me.polygons]
    for a in [a for a in me.color_attributes if a.name != "Col"]:
        me.color_attributes.remove(a)
    me.materials.clear()
    for m in MATS:
        me.materials.append(m)
    col = me.color_attributes["Col"]
    for p, i in zip(me.polygons, idx):
        p.material_index = i
        if i == 3:  # three.js mendarab tekstur dengan warna bucu: mata putih supaya iris kekal
            for li in p.loop_indices:
                col.data[li].color = (1.0, 1.0, 1.0, 1.0)
    is_eye = o.name.startswith("Salim V5 • mata")
    for uv in list(me.uv_layers):
        if is_eye and uv == me.uv_layers.active:
            uv.name = "UV"
        else:
            me.uv_layers.remove(uv)

bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = eye  # satu-satunya yang ada UV: gabungan mengekalkannya
bpy.ops.object.join()
salim = bpy.context.view_layer.objects.active
salim.name = salim.data.name = "Salim"
bpy.ops.object.shade_auto_smooth(angle=0.7)
print("UV", [u.name for u in salim.data.uv_layers], "Salim segi tiga", tris(salim), "bucu", len(salim.data.vertices))

# ---------------------------------------------------------------- eksport + mampat
os.makedirs(os.path.dirname(os.path.abspath(DST)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_yup=True, export_animations=False,
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_extras=False,
                          export_cameras=False, export_lights=False, export_apply=True, export_image_format="JPEG")
subprocess.run(["npx", "--yes", "@gltf-transform/cli@4", "optimize", DST, DST, "--compress", "meshopt",
                "--texture-compress", "false", "--simplify", "false", "--join", "false", "--flatten", "false",
                "--instance", "false"], check=True)
print("SIZE", os.path.getsize(DST))
