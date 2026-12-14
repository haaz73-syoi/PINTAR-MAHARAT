"""Hamzah: AI mesh -> decimate -> UV -> project front/back reference images -> bake to texture -> GLB.
Usage: python texture_bake.py in.glb out.glb"""
import os
import sys

import bpy
from mathutils import Vector

src, dst = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(src)) + "/"  # depan_fill.png & belakang_fill.png di sebelah fail .glb
TARGET_TRIS = 40000
TEX = 2048
# character bounding boxes inside each 640x960 image (left, top, right, bottom)
FRONT_BOX = (44, 13, 591, 946)
BACK_BOX = (44, 13, 591, 944)
IMG_W, IMG_H = 640, 960

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
# remove parents/empties, apply transforms so world == local
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.context.scene.objects):
    if o is not obj:
        bpy.data.objects.remove(o)

tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
print("tris before", tris)
if tris > TARGET_TRIS:
    m = obj.modifiers.new("dec", "DECIMATE")
    m.ratio = TARGET_TRIS / tris
    bpy.ops.object.modifier_apply(modifier="dec")
print("tris after", sum(len(p.vertices) - 2 for p in obj.data.polygons))
bpy.ops.object.shade_smooth()

# normalise: feet on z=0, centred on x/y, height kept (metres from AI ~1.96)
bb = [Vector(c) for c in obj.bound_box]
mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
obj.location = Vector((-(mn.x + mx.x) / 2, -(mn.y + mx.y) / 2, -mn.z))
bpy.ops.object.transform_apply(location=True)
bb = [Vector(c) for c in obj.bound_box]
mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
print("size", tuple(round(v, 3) for v in (mx - mn)))

# UVs
for uv in list(obj.data.uv_layers):
    obj.data.uv_layers.remove(uv)
obj.data.uv_layers.new(name="UV")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
bpy.ops.object.mode_set(mode="OBJECT")

front = bpy.data.images.load(HERE + "depan_fill.png")
back = bpy.data.images.load(HERE + "belakang_fill.png")
bake = bpy.data.images.new("hamzah_albedo", TEX, TEX)

mat = bpy.data.materials.new("proj")
mat.use_nodes = True
nt = mat.node_tree
N, L = nt.nodes, nt.links
N.clear()
geo = N.new("ShaderNodeNewGeometry")
sep = N.new("ShaderNodeSeparateXYZ")
L.new(geo.outputs["Position"], sep.inputs[0])


def proj(box, mirror):
    left, top, right, bottom = box
    u0, u1 = left / IMG_W, right / IMG_W
    v0, v1 = 1 - bottom / IMG_H, 1 - top / IMG_H  # image v goes up
    mu = N.new("ShaderNodeMapRange")
    mu.clamp = True
    L.new(sep.outputs["X"], mu.inputs["Value"])
    mu.inputs["From Min"].default_value = mn.x
    mu.inputs["From Max"].default_value = mx.x
    mu.inputs["To Min"].default_value = u1 if mirror else u0
    mu.inputs["To Max"].default_value = u0 if mirror else u1
    mv = N.new("ShaderNodeMapRange")
    mv.clamp = True
    L.new(sep.outputs["Z"], mv.inputs["Value"])
    mv.inputs["From Min"].default_value = mn.z
    mv.inputs["From Max"].default_value = mx.z
    mv.inputs["To Min"].default_value = v0
    mv.inputs["To Max"].default_value = v1
    comb = N.new("ShaderNodeCombineXYZ")
    L.new(mu.outputs[0], comb.inputs["X"])
    L.new(mv.outputs[0], comb.inputs["Y"])
    return comb


tf = N.new("ShaderNodeTexImage")
tf.image = front
tf.extension = "EXTEND"
L.new(proj(FRONT_BOX, False).outputs[0], tf.inputs["Vector"])
tb = N.new("ShaderNodeTexImage")
tb.image = back
tb.extension = "EXTEND"
L.new(proj(BACK_BOX, True).outputs[0], tb.inputs["Vector"])

# blend: front faces have normal.y < 0 (camera at -Y)
sepn = N.new("ShaderNodeSeparateXYZ")
L.new(geo.outputs["Normal"], sepn.inputs[0])
fac = N.new("ShaderNodeMapRange")
fac.clamp = True
L.new(sepn.outputs["Y"], fac.inputs["Value"])
fac.inputs["From Min"].default_value = -0.15
fac.inputs["From Max"].default_value = 0.15
mix = N.new("ShaderNodeMix")
mix.data_type = "RGBA"
L.new(fac.outputs[0], mix.inputs["Factor"])
L.new(tf.outputs["Color"], mix.inputs[6])
L.new(tb.outputs["Color"], mix.inputs[7])
emit = N.new("ShaderNodeEmission")
L.new(mix.outputs[2], emit.inputs["Color"])
out = N.new("ShaderNodeOutputMaterial")
L.new(emit.outputs[0], out.inputs["Surface"])
target = N.new("ShaderNodeTexImage")
target.image = bake
N.active = target
obj.data.materials.clear()
obj.data.materials.append(mat)

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 1
scene.render.bake.margin = 8
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.bake(type="EMIT")
bake.filepath_raw = HERE + "hamzah_albedo.png"
bake.file_format = "PNG"
bake.save()

# final PBR material
fm = bpy.data.materials.new("Hamzah")
fm.use_nodes = True
bsdf = fm.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Roughness"].default_value = 0.85
t = fm.node_tree.nodes.new("ShaderNodeTexImage")
t.image = bake
fm.node_tree.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
obj.data.materials.clear()
obj.data.materials.append(fm)
obj.name = "Hamzah"

bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_image_format="WEBP",
                          export_image_quality=88, use_selection=False)
print("exported", dst)
