"""Render a GLB from 4 angles with Cycles CPU and combine into one contact sheet.
Usage: python render_views.py model.glb out_prefix [height_target]"""
import math
import sys

import bpy
from mathutils import Vector

glb, out = sys.argv[1], sys.argv[2]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]

# bounding box over all meshes (world space)
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
center = (mn + mx) / 2
size = mx - mn
print("bbox size", tuple(round(v, 3) for v in size))

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 512
scene.render.resolution_y = 768
scene.render.film_transparent = False
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.82, 0.8, 0.77, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.5
sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
scene.collection.objects.link(sun)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
height = max(size.x, size.y, size.z)
cam.data.ortho_scale = height * 1.12
scene.collection.objects.link(cam)
scene.camera = cam

# glTF is Y-up, imported as Z-up; character faces -Y in Blender after import (glTF +Z)
up_axis = 2
dist = height * 3
for name, ang in [("depan", 0), ("34", 35), ("sisi", 90), ("belakang", 180)]:
    a = math.radians(ang)
    cam.location = center + Vector((dist * math.sin(a), -dist * math.cos(a), 0))
    direction = center - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    sun.rotation_euler = (math.radians(55), 0, a + math.radians(25))
    scene.render.filepath = f"{out}_{name}.png"
    bpy.ops.render.render(write_still=True)
print("done")
