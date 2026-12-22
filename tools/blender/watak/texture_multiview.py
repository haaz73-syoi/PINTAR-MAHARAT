"""AI mesh -> decimate -> UV -> colour from FOUR reference views -> bake -> GLB.

Front and back colour the whole body. The two side views colour only the head and
neck (they show the bag and strap lower down, and the body is made with empty
hands). Each texel takes its colour from the views that face it most directly
and can actually see it (a depth test per view), so the face is clear from the side.

Usage:
  python texture_multiview.py in.glb out.glb refs_dir
refs_dir holds depan.png, belakang.png, kanan.png (character's right side, facing
image-right), kiri.png (character's left side, facing image-left) and a *_mask.png
for each (white = character).
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy import ndimage

src, dst, refs = sys.argv[1], sys.argv[2], sys.argv[3]
# Optional: face points (e.g. hamzah-muka.json). For a symmetric mesh (simetri.py), the
# face centre in the front picture is then put exactly on the mesh's centre line.
FACE = None
if len(sys.argv) > 4:
    import json
    FACE = json.load(open(sys.argv[4]))
TARGET_TRIS = 46000
TEX = 2048
HEAD_FROM = 0.80     # fraction of height: everything above is "head" (neck included)
HEAD_DENSITY = 3.2   # the head gets this many times the body's texels per metre
SIDE_FROM, SIDE_TO = 0.855, 0.88  # side views colour the head only, from the chin up (the strap crosses the neck)

# ---------- mesh: join, decimate, normalise, UV ----------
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
for o in list(bpy.context.scene.objects):
    if o is not obj:
        bpy.data.objects.remove(o)
# glTF splits vertices along flat-shaded or UV seams; weld them so decimation and
# the UV unwrap see one connected surface.
import bmesh  # noqa: E402

_bm = bmesh.new()
_bm.from_mesh(obj.data)
bmesh.ops.remove_doubles(_bm, verts=_bm.verts, dist=1e-6)
_bm.to_mesh(obj.data)
_bm.free()
def vert_co():
    a = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def n_tris():
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


# Decimate in two passes so the face keeps its detail: first the whole mesh down
# to about 2.8x the target, then only the body (the head group is protected).
tris = n_tris()
z = vert_co()[:, 2]
head_z = z.min() + HEAD_FROM * (z.max() - z.min())
if tris > TARGET_TRIS * 2.8:
    m = obj.modifiers.new("dec", "DECIMATE")
    m.ratio = TARGET_TRIS * 2.8 / tris
    bpy.ops.object.modifier_apply(modifier="dec")
if n_tris() > TARGET_TRIS:
    g = obj.vertex_groups.new(name="head")
    g.add(np.where(vert_co()[:, 2] > head_z)[0].tolist(), 1.0, "REPLACE")
    m = obj.modifiers.new("dec", "DECIMATE")
    m.ratio = TARGET_TRIS / n_tris()
    m.vertex_group = "head"
    m.invert_vertex_group = True
    m.vertex_group_factor = 10
    bpy.ops.object.modifier_apply(modifier="dec")
    obj.vertex_groups.remove(obj.vertex_groups["head"])
print("tris", tris, "->", n_tris(), "head verts", int((vert_co()[:, 2] > head_z).sum()))
bpy.ops.object.shade_smooth()


def bounds():
    bb = [Vector(c) for c in obj.bound_box]
    return (Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb))),
            Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb))))


mn, mx = bounds()
obj.location = Vector((-(mn.x + mx.x) / 2, -(mn.y + mx.y) / 2, -mn.z))
bpy.ops.object.transform_apply(location=True)
mn, mx = bounds()
height = mx.z - mn.z
print("size", tuple(round(v, 3) for v in (mx - mn)))

for uv in list(obj.data.uv_layers):
    obj.data.uv_layers.remove(uv)
obj.data.uv_layers.new(name="UV")

# UV layout:
# - the face (head faces that look forward) is ONE island, a flat front projection,
#   so there is no seam across the face and its texels line up with the front image;
# - the rest of the head and the body are smart-projected separately;
# - the head islands get HEAD_DENSITY times the body's texels per metre.
head_z = mn.z + HEAD_FROM * height
bpy.ops.object.mode_set(mode="EDIT")
bm = bmesh.from_edit_mesh(obj.data)
bm.faces.ensure_lookup_table()
cen = np.array([f.calc_center_median()[:] for f in bm.faces])
nrm = np.array([f.normal[:] for f in bm.faces])
is_head = cen[:, 2] > head_z
head_mid_y = np.median(cen[is_head, 1])
is_face = is_head & (nrm[:, 1] < -0.3) & (cen[:, 1] < head_mid_y)
# keep only the biggest connected patch as the face island
face_set = set(np.where(is_face)[0].tolist())
best = set()
seen = set()
for i in list(face_set):
    if i in seen:
        continue
    comp, stack = set(), [i]
    while stack:
        j = stack.pop()
        if j in seen or j not in face_set:
            continue
        seen.add(j)
        comp.add(j)
        for e in bm.faces[j].edges:
            for f2 in e.link_faces:
                if f2.index not in seen:
                    stack.append(f2.index)
    if len(comp) > len(best):
        best = comp
is_face[:] = False
is_face[list(best)] = True
print("face island faces", int(is_face.sum()), "head faces", int(is_head.sum()))


def select(mask):
    for f, m in zip(bm.faces, mask):
        f.select_set(bool(m))
    bmesh.update_edit_mesh(obj.data)


select(~is_head)
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
select(is_head & ~is_face)
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
bm = bmesh.from_edit_mesh(obj.data)
bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv.active
for i in np.where(is_face)[0]:
    for loop in bm.faces[i].loops:
        loop[uvl].uv = (loop.vert.co.x, loop.vert.co.z)


def density(mask):
    """sqrt(UV area / surface area) over the faces in mask."""
    a3 = a2 = 0.0
    for i in np.where(mask)[0]:
        f = bm.faces[i]
        a3 += f.calc_area()
        uv = [lp[uvl].uv for lp in f.loops]
        a2 += abs(sum(uv[k].x * uv[k - 1].y - uv[k - 1].x * uv[k].y for k in range(len(uv)))) / 2
    return math.sqrt(a2 / max(a3, 1e-9))


body_d = density(~is_head)
for mask, target in ((is_head & ~is_face, HEAD_DENSITY), (is_face, HEAD_DENSITY)):
    s = target * body_d / density(mask)
    for i in np.where(mask)[0]:
        for loop in bm.faces[i].loops:
            loop[uvl].uv *= s
bmesh.update_edit_mesh(obj.data)
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.003)
bm = bmesh.from_edit_mesh(obj.data)
bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv.active
print("texels per metre: body %.0f, head %.0f, face %.0f" % tuple(
    TEX * density(m) for m in (~is_head, is_head & ~is_face, is_face)))
bpy.ops.object.mode_set(mode="OBJECT")

# ---------- bake position and normal of every texel ----------
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 1
scene.render.bake.margin = 6


def bake_attribute(output):
    img = bpy.data.images.new(f"bake_{output}", TEX, TEX, float_buffer=True, alpha=True)
    mat = bpy.data.materials.new("b")
    mat.use_nodes = True
    N, L = mat.node_tree.nodes, mat.node_tree.links
    N.clear()
    geo = N.new("ShaderNodeNewGeometry")
    em = N.new("ShaderNodeEmission")
    L.new(geo.outputs[output], em.inputs["Color"])
    out = N.new("ShaderNodeOutputMaterial")
    L.new(em.outputs[0], out.inputs["Surface"])
    t = N.new("ShaderNodeTexImage")
    t.image = img
    N.active = t
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.bake(type="EMIT")
    a = np.empty(TEX * TEX * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(TEX, TEX, 4)[:, :, :3]


P = bake_attribute("Position")
Nrm = bake_attribute("Normal")
# Cycles clears texels outside the UV islands; those have no normal.
valid = np.linalg.norm(Nrm, axis=2) > 0.5
Pv, Nv = P[valid], Nrm[valid]
Nv = Nv / np.maximum(np.linalg.norm(Nv, axis=1, keepdims=True), 1e-6)
X, Y, Z = Pv[:, 0], Pv[:, 1], Pv[:, 2]
print("texels covered", valid.sum())


# ---------- reference images ----------
def load(name):
    img = np.asarray(Image.open(os.path.join(refs, f"{name}.png")).convert("RGB"), dtype=np.float32) / 255
    mask = np.asarray(Image.open(os.path.join(refs, f"{name}_mask.png")).convert("L"), dtype=np.float32) / 255 > 0.5
    # The cut-out mask often keeps the gaps between arm and body. On a plain grey
    # backdrop, drop pixels that are the backdrop colour (the warm robe never is).
    bg = np.median(np.concatenate([img[:8].reshape(-1, 3), img[-8:].reshape(-1, 3)]), 0)
    if bg.max() - bg.min() < 0.04:
        mask &= np.abs(img - bg).sum(2) > 0.14
        mask = ndimage.binary_opening(mask, iterations=2)
    # Background and the soft outline take the nearest solid character colour, so
    # texels seen edge-on never pick up the grey backdrop mixed into outline pixels.
    solid = ndimage.binary_erosion(mask, iterations=max(2, mask.shape[0] // 380))
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    img = img[iy, ix]
    inner = ndimage.binary_erosion(mask, iterations=max(2, mask.shape[0] // 300)).astype(np.float32)
    ys, xs = np.where(mask)
    return img, inner, (xs.min(), ys.min(), xs.max(), ys.max()), mask


def head_stats(img, mask, box, frac=0.12):
    l, t, r, b = box
    rows = slice(t, int(t + (b - t) * frac))
    sel = mask[rows]
    px = img[rows][sel]
    return px.mean(0), px.std(0) + 1e-3


def head_extent_x(mask, box, frac=0.12):
    """Back of the head to the tip of the nose, in image pixels."""
    l, t, r, b = box
    ys, xs = np.where(mask[t:int(t + (b - t) * frac)])
    return np.percentile(xs, 0.5), np.percentile(xs, 99.5)


views = {}
front, f_in, f_box, f_mask = load("depan")
back, b_in, b_box, b_mask = load("belakang")
f_mean, f_std = head_stats(front, f_mask, f_box)

# Mesh head centre (front/back axis), for placing the side views.
top = Z > mx.z - height * 0.12
head_y0, head_y1 = np.percentile(Y[top], 0.5), np.percentile(Y[top], 99.5)


def sample(img, px, py):
    h, w = img.shape[:2]
    coords = [np.clip(py, 0, h - 1), np.clip(px, 0, w - 1)]
    if img.ndim == 2:
        return ndimage.map_coordinates(img, coords, order=1)
    return np.stack([ndimage.map_coordinates(img[:, :, c], coords, order=1) for c in range(3)], 1)


def visible(px, py, depth, shape, ppm, eps=0.03, cell_m=0.005):
    """Depth test on a coarse grid (about 5 mm cells), so gaps between texel
    samples never let a near surface hide a far one by mistake, or the reverse."""
    f = max(1.0, ppm * cell_m)
    h, w = int(shape[0] / f) + 1, int(shape[1] / f) + 1
    ix = np.clip((px / f).astype(int), 0, w - 1)
    iy = np.clip((py / f).astype(int), 0, h - 1)
    zb = np.full((h, w), np.inf, dtype=np.float32)
    np.minimum.at(zb, (iy, ix), depth)
    zb = ndimage.minimum_filter(zb, size=3)
    zb[np.isinf(zb)] = 1e3
    # Read the depth smoothly and fade out over eps, so view borders blend instead of stepping.
    near = ndimage.map_coordinates(zb, [py / f, px / f], order=1, mode="nearest")
    return np.clip(1 - (depth - near - eps) / eps, 0, 1)


acc = np.zeros((len(X), 3), dtype=np.float64)
wsum = np.zeros(len(X), dtype=np.float64)


def add(img, inner, px, py, depth, facing, ppm, extra=1.0, power=4.0):
    w = np.clip(facing, 0, 1) ** power * sample(inner, px, py) * extra
    w *= visible(px, py, depth, img.shape[:2], ppm)
    acc[:] += sample(img, px, py) * w[:, None]
    wsum[:] += w
    return w


mesh_co = vert_co()
head_pts = mesh_co[mesh_co[:, 2] > mx.z - height * 0.14]


def fit_head(mask, u, s0, cx0, cz0, label):
    """Place an image on the head: find (s, cx, cz) with px = cx + s*u, py = cz - s*Z
    (u = the head points' horizontal coordinate as this camera sees it) so that the
    mesh's head outline matches the image's head outline best (IoU over the head rows)."""
    h, w = mask.shape
    best = (-1, None)

    def score(s, cx, cz):
        px = cx + s * u
        py = cz - s * head_pts[:, 2]
        top, bot = int(max(py.min(), 0)), int(min(py.max(), h - 1))
        if bot - top < 10:
            return -1
        m = np.zeros((h, w), bool)
        m[np.clip(py.astype(int), 0, h - 1), np.clip(px.astype(int), 0, w - 1)] = True
        m = ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=max(2, int(s * 0.006) + 1)))
        a, bb = m[top:bot + 1], mask[top:bot + 1]
        return (a & bb).sum() / max((a | bb).sum(), 1)

    step = max(1.0, s0 * 0.006)  # about 6 mm in image pixels
    for scale_step, shift in ((0.04, 3 * step), (0.012, step)):
        s_c, cx_c, cz_c = best[1] if best[1] else (s0, cx0, cz0)
        for ds in np.arange(-4, 5) * scale_step:
            s = s_c * (1 + ds)
            for dx in np.arange(-4, 5) * shift:
                for dz in np.arange(-4, 5) * shift:
                    v = score(s, cx_c + dx, cz_c + dz)
                    if v > best[0]:
                        best = (v, (s, cx_c + dx, cz_c + dz))
    print("%s head fit IoU %.3f, s %.1f (start %.1f)" % (label, best[0], best[1][0], s0))
    return best[1]


# Front: camera at -Y; image left = character's right (-X). The body uses the
# whole-figure box; the head is placed by its own outline fit, blended over the neck.
head_blend = np.clip((Z / height - HEAD_FROM) / 0.05, 0, 1)
l, t, r, b = f_box
s, cx, cz = fit_head(f_mask, head_pts[:, 0], (b - t) / height, (l + r) / 2, b, "front")
if FACE:
    print("front: face centre %.1f instead of outline centre %.1f" % (FACE["tengah_x"], cx))
    cx = FACE["tengah_x"]
fpx = (1 - head_blend) * (l + (X - mn.x) / (mx.x - mn.x) * (r - l)) + head_blend * (cx + s * X)
fpy = (1 - head_blend) * (b - (Z - mn.z) / height * (b - t)) + head_blend * (cz - s * Z)
# With face points: inside the face oval only the front picture counts (it shows the
# face best); outside it (ears, hair at the temples) the side pictures take over.
face_in = np.zeros(len(X))
if FACE:
    ecx = FACE["tengah_x"]
    ecy = (FACE["rambut_y"] + FACE["dagu_y"]) / 2
    ea = (FACE["sudut_mata_luar"][1] - FACE["sudut_mata_luar"][0]) / 2 * 1.32
    eb = (FACE["dagu_y"] - FACE["rambut_y"]) / 2 + 4
    rr = np.sqrt(((fpx - ecx) / ea) ** 2 + ((fpy - ecy) / eb) ** 2)
    # ...and only where the surface still faces the front camera (not the side of the jaw)
    face_in = (np.clip((1.08 - rr) / 0.16, 0, 1) * np.clip((-Nv[:, 1] - 0.22) / 0.2, 0, 1)
               * (Z > mx.z - height * 0.16))
front_extra = np.ones(len(X))
if FACE:
    # head texels outside the oval that face sideways: the front picture only fills in
    side_part = (Z > mx.z - height * 0.15) & (face_in < 1)
    outside = np.clip((-Nv[:, 1] - 0.5) / 0.3, 0.05, 1)
    # Inside the oval the front weight falls off gently (facing^1.5, not ^4), so it
    # hands over to the side pictures smoothly at the oval's edge.
    inside = np.clip(-Nv[:, 1], 0.05, 1) ** -2.5
    front_extra = np.where(side_part, face_in * inside + (1 - face_in) * outside, 1)
w_front = add(front, f_in, fpx, fpy, Y, -Nv[:, 1], (f_box[3] - f_box[1]) / height, extra=front_extra)
# Back: camera at +Y; mirrored.
l, t, r, b = b_box
s, cx, cz = fit_head(b_mask, -head_pts[:, 0], (b - t) / height, (l + r) / 2, b, "back")
bpx = (1 - head_blend) * (l + (mx.x - X) / (mx.x - mn.x) * (r - l)) + head_blend * (cx - s * X)
bpy_ = (1 - head_blend) * (b - (Z - mn.z) / height * (b - t)) + head_blend * (cz - s * Z)
add(back, b_in, bpx, bpy_, -Y, Nv[:, 1], (b_box[3] - b_box[1]) / height)

# Sides: colour only the sides of the head (ears, hair, cheek edge). Where the front
# image sees the surface well, it wins outright, so two slightly different faces are
# never blended into a ghost. Each side image is placed by the same outline fit.
side_fade = np.clip((Z / height - SIDE_FROM) / (SIDE_TO - SIDE_FROM), 0, 1)
if FACE:
    # Sides colour what is outside the face oval and turned away from the front camera.
    front_wins = (1 - face_in) * np.clip((0.62 + Nv[:, 1]) / 0.3, 0, 1)
else:
    front_wins = np.clip((0.42 + Nv[:, 1]) / 0.25, 0, 1)  # 0 where the face looks at the front camera


def skin_mean(img, mask, rows):
    """Mean colour of the skin pixels (warm, mid-bright) in the given rows."""
    px = img[rows][mask[rows]]
    lum = px.mean(1)
    skin = (lum > 0.38) & (lum < 0.85) & (px[:, 0] > px[:, 1]) & (px[:, 1] > px[:, 2]) & (px[:, 0] - px[:, 2] > 0.12)
    return px[skin].mean(0) if skin.sum() > 50 else px.mean(0)


if FACE:
    f_skin = skin_mean(front, f_mask, slice(int(FACE["kening_y"]), int(FACE["dagu_y"])))


for name, sign in (("kanan", -1), ("kiri", 1)):
    img, inner, box, mask = load(name)
    # kanan: camera at -X, character faces image-right; kiri: camera at +X, faces image-left.
    l, t, r, b = box
    x0, x1 = head_extent_x(mask, box)
    s0 = (x1 - x0) / (head_y1 - head_y0)
    cx0 = (x1 + s0 * head_y0) if sign < 0 else (x0 - s0 * head_y0)
    s, cx, cz = fit_head(mask, sign * head_pts[:, 1], s0, cx0, t + s0 * mx.z, name)
    spx = cx + sign * s * Y
    spy = cz - s * Z
    depth = X if sign < 0 else -X
    if FACE:
        # The AI jaw and chin can stick out past the side picture's outline. There, carry
        # the side picture's edge colour (the background is already filled with it) a
        # little way out, instead of falling back to the stretched front picture.
        out_d = ndimage.distance_transform_edt(~mask)
        inner = np.maximum(inner, np.clip(1 - (out_d - 1) / (s * 0.02), 0, 1))
        # Match the side picture's skin to the front picture's skin (face rows of the head).
        hy = int(cz - s * mx.z)
        rows = slice(hy + int((head_y1 - head_y0) * s * 0.35), hy + int((head_y1 - head_y0) * s * 0.95))
        gain = np.clip(f_skin / skin_mean(img, mask, rows), 0.6, 1.6)
        if FACE.get("tudung"):
            # A headscarf: the sides of the head are cloth only. Paint the face out of the
            # side picture with the scarf's own colour, and match cloth to cloth, so no skin
            # spills onto the scarf's rim and its colour does not follow the skin.
            sat = img.max(2) - img.min(2)
            face = ndimage.binary_dilation(mask & (img[:, :, 0] - img[:, :, 2] > 0.16) & (sat > 0.16), iterations=2)
            face = ndimage.binary_fill_holes(ndimage.binary_closing(face, iterations=9))
            face = ndimage.binary_dilation(face, iterations=5)
            _, (fy, fx) = ndimage.distance_transform_edt(face | ~mask, return_indices=True)
            img = np.where(face[:, :, None], ndimage.gaussian_filter(img[fy, fx], (4, 4, 0)), img[fy, fx])
            x0c, y0c, x1c, y1c = FACE["tudung"]
            gain = front[y0c:y1c, x0c:x1c].mean((0, 1)) / img[rows][mask[rows]].mean(0)
        print("%s skin gain %s" % (name, np.round(gain, 3)))
        img = np.clip(img * gain, 0, 1)
        add(img, inner, spx, spy, depth, Nv[:, 0] * sign, s, extra=side_fade * front_wins * 1.4)
        continue
    # Colour match on the surface both pictures see (cheek, temple, hair edge): scale
    # each channel so the side picture agrees with the front one there.
    w_side = (np.clip(Nv[:, 0] * sign, 0, 1) ** 4 * sample(inner, spx, spy)
              * visible(spx, spy, depth, img.shape[:2], s) * side_fade)
    both = np.minimum(w_front, w_side) * (Z > mx.z - height * 0.12)
    if both.sum() > 1:
        fc = (sample(front, fpx, fpy) * both[:, None]).sum(0)
        sc = (sample(img, spx, spy) * both[:, None]).sum(0)
        gain = np.clip(fc / np.maximum(sc, 1e-6), 0.6, 1.6)
    else:
        s_mean, _ = head_stats(img, mask, box)
        gain = f_mean / s_mean
    print("%s colour gain %s" % (name, np.round(gain, 3)))
    img = np.clip(img * gain, 0, 1)
    add(img, inner, spx, spy, depth, Nv[:, 0] * sign, s, extra=side_fade * front_wins * 1.4)

# Anything no view could see: plain front colour, or back colour if it clearly faces
# backwards (from behind, the hair hangs over the sides of the neck).
fb = np.where(Nv[:, 1] < 0.35, 0, 1)
fallback = np.where(fb[:, None] == 0, sample(front, fpx, fpy), sample(back, bpx, bpy_))
eps = 0.03  # a texel only a sliver of a view can see takes the plain front/back colour
col = (acc + fallback * eps) / (wsum + eps)[:, None]
print("texels with no clear view", int((wsum < 1e-3).sum()))
if FACE and "kain" in FACE:
    # Cloth on the sides of the body is seen edge-on by both pictures, which stretches single
    # pixels into bands. There, keep only the soft shading and lay the cloth's own weave on it
    # (a patch of the front picture, "kain" = box), running round the side of the body.
    x0c, y0c, x1c, y1c = FACE["kain"]
    patch = front[y0c:y1c, x0c:x1c].mean(2)
    weave = patch / ndimage.gaussian_filter(patch, 10)
    weave = np.pad(weave, ((0, weave.shape[0]), (0, weave.shape[1])), mode="symmetric")
    ppu = (f_box[3] - f_box[1]) / height
    soft_f, soft_b = (ndimage.gaussian_filter(v, (14, 9, 0)) for v in (front, back))
    ny = Nv[:, 1]
    k = np.clip(0.5 + ny / 0.9, 0, 1)[:, None]
    soft = sample(soft_f, fpx, fpy) * (1 - k) + sample(soft_b, bpx, bpy_) * k
    u, v = (X * 0.35 + Y) * ppu % weave.shape[1], Z * ppu % weave.shape[0]
    soft = soft * ndimage.map_coordinates(weave, [v, u], order=1, mode="wrap")[:, None]
    row, off = fpy, np.abs(fpx - FACE["tengah_x"])
    side = np.clip((0.62 - np.abs(ny)) / 0.27, 0, 1)
    side *= np.clip((row - FACE["kain_atas"]) / 12, 0, 1) * np.clip((FACE["kain_bawah"] - row) / 6, 0, 1)
    wide = np.where(row < FACE.get("lengan_bawah", 0), 1e3, FACE["kain_lebar"])  # rolled sleeves: bare arm below
    side *= np.clip((wide - off) / 12, 0, 1)
    col = col * (1 - side[:, None]) + np.clip(soft, 0, 1) * side[:, None]
if os.environ.get("DEBUG_DARK"):
    dark = (col.sum(1) < 0.25) & (Z > head_z)
    print("dark head texels", int(dark.sum()), "wsum", np.percentile(wsum[dark], [5, 50, 95]) if dark.any() else "-")
    np.save(os.environ["DEBUG_DARK"], np.c_[Pv[dark], Nv[dark], wsum[dark], col[dark]])

tex = np.zeros((TEX, TEX, 4), dtype=np.float32)
tex[valid, :3] = col
tex[:, :, 3] = 1
# Fill outside the islands with the nearest island colour (no dark seams on mip-maps).
_, (iy, ix) = ndimage.distance_transform_edt(~valid, return_indices=True)
tex[:, :, :3] = tex[iy, ix, :3]

albedo = bpy.data.images.new("albedo", TEX, TEX, alpha=False)
albedo.pixels.foreach_set(tex.ravel())
albedo.filepath_raw = os.path.splitext(dst)[0] + "_albedo.png"
albedo.file_format = "PNG"
albedo.save()

fm = bpy.data.materials.new("Watak")
fm.use_nodes = True
bsdf = fm.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Roughness"].default_value = 0.85
t = fm.node_tree.nodes.new("ShaderNodeTexImage")
t.image = albedo
fm.node_tree.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
obj.data.materials.clear()
obj.data.materials.append(fm)
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_image_format="WEBP",
                          export_image_quality=90, use_selection=False)
print("exported", dst)
