"""Tidy the face of an AI mesh so it matches the face painted on it.

The AI shape often has a lumpy ridge of hair across the eyes and its "eye sockets"
in the wrong place (up at the fringe), so the eyes painted from the front picture
sit on a bumpy, wrongly shaped surface. This script:
  1. places the front picture on the head (same outline fit as texture_multiview.py),
  2. replaces the forehead-and-eyes band with a smooth surface (biharmonic fill:
     it keeps the curvature of the surrounding nose, cheeks and hair),
  3. presses shallow eye sockets exactly where the painted eyes are.
Nose, mouth and chin keep their AI shape.

Usage:
  python kemas_muka.py in.glb out.glb refs_dir muka.json
muka.json holds the face points measured on refs_dir/depan.png (see hamzah-muka.json).
Run it on a symmetric mesh (simetri.py) so both eyes get the same socket.
"""
import json
import os
import sys

import bpy
import bmesh  # noqa: I001 (needs bpy first)
import numpy as np
from PIL import Image
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve

src, dst, refs, face_json = sys.argv[1:5]
F = json.load(open(face_json))
SOCKET_DEPTH = 0.0075  # model units (the model is about 2 m tall)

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

n = len(obj.data.vertices)
co = np.empty(n * 3)
obj.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
# Same normalisation as texture_multiview.py: centred, feet at z = 0.
mn, mx = co.min(0), co.max(0)
co -= np.array([(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]])
height = co[:, 2].max()
top = height

# ---- 1. front picture -> mesh (outline fit of the head, as in texture_multiview.py)
img = np.asarray(Image.open(os.path.join(refs, "depan.png")).convert("RGB"), dtype=np.float32) / 255
mask = np.asarray(Image.open(os.path.join(refs, "depan_mask.png")).convert("L")) > 127
bg = np.median(np.concatenate([img[:8].reshape(-1, 3), img[-8:].reshape(-1, 3)]), 0)
if bg.max() - bg.min() < 0.04:
    mask &= np.abs(img - bg).sum(2) > 0.14
    mask = ndimage.binary_opening(mask, iterations=2)
ys, xs = np.where(mask)
l, t, r, b = xs.min(), ys.min(), xs.max(), ys.max()
head_pts = co[co[:, 2] > top - height * 0.14]
h, w = mask.shape


def score(s, cx, cz):
    px = cx + s * head_pts[:, 0]
    py = cz - s * head_pts[:, 2]
    y0, y1 = int(max(py.min(), 0)), int(min(py.max(), h - 1))
    m = np.zeros((h, w), bool)
    m[np.clip(py.astype(int), 0, h - 1), np.clip(px.astype(int), 0, w - 1)] = True
    m = ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=max(2, int(s * 0.006) + 1)))
    a, bb = m[y0:y1 + 1], mask[y0:y1 + 1]
    return (a & bb).sum() / max((a | bb).sum(), 1)


s0 = (b - t) / height
best = (-1, (s0, (l + r) / 2, b))
for scale_step, shift in ((0.04, 3 * s0 * 0.006), (0.012, s0 * 0.006)):
    sc, cxc, czc = best[1]
    for ds in np.arange(-4, 5) * scale_step:
        for dx in np.arange(-4, 5) * shift:
            for dz in np.arange(-4, 5) * shift:
                v = score(sc * (1 + ds), cxc + dx, czc + dz)
                if v > best[0]:
                    best = (v, (sc * (1 + ds), cxc + dx, czc + dz))
s, cx, cz = best[1]
print("front fit IoU %.3f; face centre in picture %.1f, outline centre %.1f" % (best[0], F["tengah_x"], cx))
cx = F["tengah_x"]  # the mesh is symmetric about X = 0: put the face centre there


def to_mesh(px, py):
    return (px - cx) / s, (cz - py) / s


eyes = [to_mesh(*e) for e in F["mata"]]
eye_z = eyes[0][1]
brow_z = to_mesh(0, F["kening_y"])[1]
hair_z = to_mesh(0, F["rambut_y"])[1]
nose_z = to_mesh(*F["hidung"])[1]
half_w = (F["sudut_mata_luar"][1] - F["sudut_mata_luar"][0]) / 2 / s
e = brow_z - eye_z
print("eyes at X %.3f / %.3f, Z %.3f; brow %.3f; nose tip %.3f" % (eyes[0][0], eyes[1][0], eye_z, brow_z, nose_z))

# ---- 2. biharmonic fill of the forehead-and-eyes band (front half of the head only)
head_mid_y = np.median(co[co[:, 2] > top - height * 0.12, 1])
front = co[:, 1] < head_mid_y
z_lo = eye_z - 0.45 * (eye_z - nose_z)       # halfway down to the nose tip
z_hi = hair_z + 0.9 * e                       # into the fringe
x_hi = half_w * 1.18
zone = front & (co[:, 2] > z_lo) & (co[:, 2] < z_hi) & (np.abs(co[:, 0]) < x_hi)
print("vertices refilled", int(zone.sum()))

me = obj.data
ev = np.empty(len(me.edges) * 2, dtype=np.int64)
me.edges.foreach_get("vertices", ev)
ev = ev.reshape(-1, 2)
A = sparse.coo_matrix((np.ones(len(ev) * 2), (np.r_[ev[:, 0], ev[:, 1]], np.r_[ev[:, 1], ev[:, 0]])),
                      shape=(n, n)).tocsr()
deg = np.asarray(A.sum(1)).ravel()
L = sparse.diags(deg) - A
# Work on the head only (cheaper): vertices within 2 rings of the zone stay fixed.
near = zone.copy()
for _ in range(3):
    near = near | (A @ near.astype(float) > 0)
idx = np.where(near)[0]
Lh = L[idx][:, idx]
M = (Lh.T @ Lh).tocsr()
u = zone[idx]
Muu = M[u][:, u]
Muf = M[u][:, ~u]
new = co.copy()
for k in range(3):
    xf = co[idx[~u], k]
    new[idx[u], k] = spsolve(Muu.tocsc(), -Muf @ xf)
moved = np.linalg.norm(new[zone] - co[zone], axis=1)
print("refill moved: mean %.4f, max %.4f" % (moved.mean(), moved.max()))

# ---- 3. eye sockets: pressed in (towards +Y) around each painted eye, centred a little
# above it (under the brow), as real eye sockets are.
sx, sz = half_w * 0.36, e * 0.75
for ex, ez in eyes:
    d = ((new[:, 0] - ex) / sx) ** 2 + ((new[:, 2] - (ez + 0.2 * e)) / sz) ** 2
    new[:, 1] += np.where(front, SOCKET_DEPTH * np.exp(-0.5 * d), 0)

new += np.array([(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]])  # back to input space
me.vertices.foreach_set("co", new.ravel())
me.update()
for poly in me.polygons:
    poly.use_smooth = True
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", use_selection=False)
print("exported", dst)
