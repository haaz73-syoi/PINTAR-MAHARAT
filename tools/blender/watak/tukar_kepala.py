"""Put a separately generated, more detailed head on an AI body mesh.

The full-body AI mesh spends little of its resolution on the head (no ears, no eye
sockets). A head generated alone from close-up crops of the same pictures has far
more detail. This script:
  1. scales and moves the head mesh onto the body's head (outline start, then ICP
     with scale over the skull, cap and hair),
  2. cuts the body at the neck and the head a little lower,
  3. bridges the two neck edges so the result is one closed surface,
and writes one GLB that texture_multiview.py can colour.

Usage:
  python tukar_kepala.py body.glb head.glb out.glb [crop_top crop_bottom]
crop_top / crop_bottom: the head crop's top and bottom in "head heights" from the
top of the figure (defaults -0.18 and 1.75, as cut by the crop step in README).
"""
import sys

import bpy
import bmesh  # noqa: I001 (needs bpy first)
import numpy as np
from mathutils import Matrix
from scipy.spatial import cKDTree

body_path, head_path, dst = sys.argv[1:4]
CROP_TOP = float(sys.argv[4]) if len(sys.argv) > 4 else -0.18
CROP_BOT = float(sys.argv[5]) if len(sys.argv) > 5 else 1.75
HEADS_TALL = 7.2   # the figure is about 7.2 head heights tall (as in the crop step)
NECK = 1.12        # cut the body this many head heights below the top (mid neck)
GAP = 0.06         # the head keeps this much more neck (head heights) below the cut


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in new:
        o.select_set(True)
    bpy.context.view_layer.objects.active = new[0]
    if len(new) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # glTF splits vertices along normal/UV seams; weld them so the surface is closed.
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(o.data)
    bm.free()
    return o


def co(o):
    a = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


bpy.ops.wm.read_factory_settings(use_empty=True)
body = load(body_path)
head = load(head_path)
for o in list(bpy.data.objects):
    if o not in (body, head):
        bpy.data.objects.remove(o)

B = co(body)
top = B[:, 2].max()
H = top - B[:, 2].min()
hh = H / HEADS_TALL
Hd = co(head)
print("body height %.3f, head mesh size %s" % (H, np.round(Hd.max(0) - Hd.min(0), 3)))

# ---- 1. first guess from the crop: the head mesh spans CROP_TOP..CROP_BOT head heights,
# but the generator fits the subject (top of cap to the crop's bottom edge) in its box.
s = ((CROP_BOT - 0.0) * hh) / (Hd[:, 2].max() - Hd[:, 2].min())
skull_b = B[B[:, 2] > top - 0.75 * hh]
skull_h = Hd[Hd[:, 2] > Hd[:, 2].max() - 0.75 * hh / s]
t = np.array([
    np.median(skull_b[:, 0]) - s * np.median(skull_h[:, 0]),
    np.median(skull_b[:, 1]) - s * np.median(skull_h[:, 1]),
    top - s * Hd[:, 2].max(),
])

# ---- 2. ICP with uniform scale (Umeyama) over the top of the head: cap, hair, brow.
FIT = 1.0  # fit over the top head height: cap, hair, brow, nose
target = B[B[:, 2] > top - FIT * hh]
tree = cKDTree(target)
def icp(s, R, t, iters):
    err = 1.0
    for _ in range(iters):
        P = (s * (R @ Hd.T)).T + t
        src = P[P[:, 2] > top - FIT * hh]
        d, idx = tree.query(src)
        keep = d < np.percentile(d, 90)  # ignore the worst matches (face details differ)
        a, b = src[keep], target[idx[keep]]
        ma, mb = a.mean(0), b.mean(0)
        A, Bc = a - ma, b - mb
        U, S, Vt = np.linalg.svd(Bc.T @ A / len(a))
        D = np.eye(3)
        D[2, 2] = np.sign(np.linalg.det(U @ Vt))
        dR = U @ D @ Vt
        ds = np.trace(np.diag(S) @ D) / (A ** 2).sum(1).mean()
        # b ~ ds*dR*(a - ma) + mb, with a = s*R*Hd + t
        R = dR @ R
        s = ds * s
        t = ds * dR @ (t - ma) + mb
        err = d[keep].mean()
    return err, s, R, t


def yaw(deg):
    c, n = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    return np.array([[c, -n, 0], [n, c, 0], [0, 0, 1]])


# Point-to-point ICP turns slowly about the vertical axis, so try a few start angles.
c0 = np.median(Hd[Hd[:, 2] > Hd[:, 2].max() - 0.75 * hh / s], 0)
tries = []
for deg in range(-12, 13, 3):
    R0 = yaw(deg)
    t0 = t + s * (c0 - R0 @ c0)  # turn about the head's own centre
    tries.append(icp(s, R0, t0, 25) + (deg,))
err, s, R, t, deg = min(tries, key=lambda x: x[0])
err, s, R, t = icp(s, R, t, 120)
print("icp: start %d deg, mean error %.4f m, scale %.4f" % (deg, err, s))
ang = np.degrees(np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)))
print("head rotation %.1f deg (should be small)" % ang)

m4 = np.eye(4)
m4[:3, :3] = s * R
m4[:3, 3] = t
head.data.transform(Matrix(m4.tolist()))
head.data.update()

# ---- 3. cut: the head is kept above the neck cut, the body below it (minus a small
# gap), then the two open neck loops are joined and bridged.
cut_z = top - NECK * hh


def cut(o, z, keep_above, drop_bits):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z), plane_no=(0, 0, 1),
                           clear_inner=keep_above, clear_outer=not keep_above)
    if not drop_bits:
        bm.to_mesh(o.data)
        bm.free()
        return
    # drop small floating pieces the cut leaves behind (hair tips)
    bm.verts.ensure_lookup_table()
    seen, parts = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        comp, stack = [], [v]
        while stack:
            w = stack.pop()
            if w.index in seen:
                continue
            seen.add(w.index)
            comp.append(w)
            stack.extend(e.other_vert(w) for e in w.link_edges if e.other_vert(w).index not in seen)
        parts.append(comp)
    parts.sort(key=len, reverse=True)
    for comp in parts[1:]:
        if len(comp) < 0.02 * len(parts[0]):
            bmesh.ops.delete(bm, geom=comp, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()


cut(head, cut_z, keep_above=True, drop_bits=True)
cut(body, cut_z - GAP * hh, keep_above=False, drop_bits=False)  # the gap is bridged below

bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
head.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.mode_set(mode="EDIT")
bm = bmesh.from_edit_mesh(obj.data)
for e in bm.edges:
    e.select_set(False)
for v in bm.verts:
    v.select_set(False)
z_lo, z_hi = cut_z - GAP * hh, cut_z
neck_edges = [e for e in bm.edges if e.is_boundary and all(
    min(abs(v.co.z - z_lo), abs(v.co.z - z_hi)) < 1e-4 for v in e.verts)]
for e in neck_edges:
    e.select_set(True)
bmesh.update_edit_mesh(obj.data)
print("neck boundary edges", len(neck_edges))
bpy.ops.mesh.bridge_edge_loops(type="SINGLE", number_cuts=2, smoothness=0.6, interpolation="SURFACE")
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.object.mode_set(mode="OBJECT")
bm = bmesh.new()
bm.from_mesh(obj.data)
open_edges = sum(1 for e in bm.edges if e.is_boundary)
bm.free()
print("open edges after bridge", open_edges, "verts", len(obj.data.vertices))
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", use_selection=False)
print("exported", dst)
