"""Make an AI mesh left-right symmetric, so the face does not look lopsided.

Finds the mirror plane (a small sideways shift, turn and tilt of the X=0 plane) that
best maps the mesh onto itself, straightens the mesh onto it, then mirrors one half
onto the other (Blender's Symmetrize).

Usage:
  python simetri.py in.glb out.glb [keep]
keep = "kanan" keeps the character's right half (-X, image left in a front view),
"kiri" keeps the left half (+X). Default kanan.
"""
import sys

import bpy
import bmesh  # noqa: I001 (needs bpy first)
import numpy as np
from mathutils import Matrix
from scipy.optimize import minimize
from scipy.spatial import cKDTree

src, dst = sys.argv[1], sys.argv[2]
keep = sys.argv[3] if len(sys.argv) > 3 else "kanan"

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
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o is not obj:
        bpy.data.objects.remove(o)
bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bm.to_mesh(obj.data)
bm.free()

co = np.empty(len(obj.data.vertices) * 3)
obj.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
tree = cKDTree(co)
rng = np.random.default_rng(0)
P = co[rng.choice(len(co), min(6000, len(co)), replace=False)]


def normal(yaw, roll):
    return np.array([np.cos(yaw) * np.cos(roll), np.sin(yaw), -np.cos(yaw) * np.sin(roll)])


def err(x):
    yaw, roll, c = x
    n = normal(yaw, roll)
    d = P @ n - c
    dist, _ = tree.query(P - 2 * d[:, None] * n)
    return np.mean(np.minimum(dist, 0.02))


best = None
for y0 in np.radians([-4, 0, 4]):
    for r0 in np.radians([-3, 0, 3]):
        res = minimize(err, [y0, r0, 0.0], method="Nelder-Mead",
                       options=dict(xatol=1e-4, fatol=1e-6, initial_simplex=[
                           [y0, r0, 0], [y0 + 0.03, r0, 0], [y0, r0 + 0.03, 0], [y0, r0, 0.01]]))
        if best is None or res.fun < best.fun:
            best = res
yaw, roll, c = best.x
print("mirror plane: turn %.2f deg, tilt %.2f deg, shift %.4f m; error %.4f m (was %.4f)" % (
    np.degrees(yaw), np.degrees(roll), c, best.fun, err([0, 0, 0])))

# Straighten: move the plane onto X=0 with its normal along +X.
n = normal(yaw, roll)
x = np.array([1.0, 0, 0])
axis = np.cross(n, x)
s = np.linalg.norm(axis)
if s > 1e-9:
    R = Matrix.Rotation(np.arcsin(min(s, 1.0)), 4, axis / s)
else:
    R = Matrix.Identity(4)
obj.data.transform(Matrix.Translation(-c * x) @ R)

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.symmetrize(direction="NEGATIVE_X" if keep == "kanan" else "POSITIVE_X", threshold=1e-4)
bpy.ops.object.mode_set(mode="OBJECT")
bm = bmesh.new()
bm.from_mesh(obj.data)
print("verts", len(bm.verts), "open edges", sum(1 for e in bm.edges if e.is_boundary))
bm.free()
for poly in obj.data.polygons:
    poly.use_smooth = True  # flat faces would be exported as separate triangles
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", use_selection=False)
print("exported", dst)
