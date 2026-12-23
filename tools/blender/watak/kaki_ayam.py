"""Bare feet for a character, shown when the sandals are off (the body's own file is never changed).

Shapes a foot from rounded parts (heel, instep, ball, five toes, ankle bones), joins it to the
character's own leg at CUT, takes the skin colour from that leg, and weights it to the shin and
foot bones just as the leg is. The game hides the body's sandalled feet below CUT and shows this.

Usage: python kaki_ayam.py body.glb out.glb [stokin]
stokin = a plain sock (no toes, dark cloth) instead of skin.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

SRC, OUT = sys.argv[1], sys.argv[2]
SOCK = "stokin" in sys.argv[3:]
# Where the new foot meets the leg, just under the robe's hem (m on the 2 m model): option potong=0.15.
CUT = next((float(a[7:]) for a in sys.argv if a.startswith('potong=')), 0.18)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body = next(o for o in bpy.data.objects if o.type == "MESH" and o.vertex_groups)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
arm.data.pose_position = "REST"
names = {g.index: g.name for g in body.vertex_groups}
V = np.array([body.matrix_world @ v.co for v in body.data.vertices])
wt = {k: np.array([sum(g.weight for g in v.groups if names[g.group] == k) for v in body.data.vertices])
      for k in ("foot.L", "shin.L")}
img = next(n.image for n in body.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
tex = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)[:, :, :3]
uv = np.zeros((len(V), 2))
for lp, d in zip(body.data.loops, body.data.uv_layers.active.data):
    uv[lp.vertex_index] = d.uv
col = tex[np.clip((uv[:, 1] * img.size[1]).astype(int), 0, img.size[1] - 1),
          np.clip((uv[:, 0] * img.size[0]).astype(int), 0, img.size[0] - 1)]

# The character's own left leg and shoe: where the new foot has to stand.
leg = (wt["foot.L"] > 0.04) & (V[:, 2] > CUT - 0.02) & (V[:, 2] < CUT + 0.02) & (V[:, 0] > 0)
r = V[leg]
c_leg = (np.percentile(r, 2, axis=0) + np.percentile(r, 98, axis=0)) / 2
half = (np.percentile(r, 98, axis=0) - np.percentile(r, 2, axis=0)) / 2
shoe = V[(wt["foot.L"] > 0.9) & (V[:, 2] < 0.03)]
toe_y, heel_y = shoe[:, 1].min(), shoe[:, 1].max()
toe_x = shoe[shoe[:, 1] < toe_y + 0.08][:, 0]
heel_x = shoe[shoe[:, 1] > heel_y - 0.05][:, 0]
heel = np.array([(heel_x.min() + heel_x.max()) / 2, heel_y - 0.010])
toe = np.array([(toe_x.min() + toe_x.max()) / 2, toe_y + 0.014])
L = np.linalg.norm(toe - heel)
fwd = (toe - heel) / L
out = np.array([-fwd[1], fwd[0]])
if out[0] < 0:
    out = -out
S = L / 0.30
print("leg", np.round(c_leg, 3), np.round(half, 3), "foot length", round(L, 3), "turn", round(math.degrees(math.atan2(fwd[0], -fwd[1])), 1))


def to_foot(p):
    """World -> foot frame: u from the heel's back to the toes, v outwards, z up (30 cm foot)."""
    d = p[:, :2] - heel
    return np.c_[d @ fwd, d @ out, p[:, 2]] / S


lu, lv, _ = to_foot(np.array([[c_leg[0], c_leg[1], 0]]))[0]
hu, hv = half[1] / S, half[0] / S


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def ell(p, c, r):
    q = (p - c) / r
    n = np.linalg.norm(q, axis=1)
    g = np.linalg.norm(q / r, axis=1)
    return n * (n - 1) / np.maximum(g, 1e-6)


def cap(p, a, b, ra, rb, sq=(1, 1, 1)):
    sq = np.array(sq)
    a, b, q = np.array(a) / sq, np.array(b) / sq, p / sq
    ab = b - a
    t = np.clip((q - a) @ ab / (ab @ ab), 0, 1)
    return (np.linalg.norm(q - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)) * sq.min()


TOES = [  # root, joint, tip, radii
    ((.215, -.030, .020), (.255, -.034, .020), (.283, -.033, .0135), (.0170, .0150, .0135)),
    ((.222, -.006, .019), (.262, -.007, .019), (.283, -.007, .0095), (.0110, .0102, .0095)),
    ((.215, .013, .018), (.250, .014, .0175), (.270, .015, .0088), (.0102, .0096, .0090)),
    ((.205, .031, .016), (.235, .034, .016), (.253, .036, .0083), (.0096, .0092, .0086)),
    ((.190, .047, .014), (.214, .052, .014), (.230, .055, .0078), (.0094, .0090, .0082)),
]


def foot(p):
    d = ell(p, (.047, 0, .036), (.047, .034, .040))
    d = smin(d, cap(p, (lu - .004, lv * .55, .055), (lu, lv, .115), .036, .036, (hu / .036, hv / .036, 1)), .030)
    d = smin(d, cap(p, (lu, lv, .10), (lu, lv, .30), .036, .036, (hu / .036, hv / .036, 1)), .012)
    d = smin(d, cap(p, (.085, 0, .066), (.175, -.006, .030), .036, .024, (1, 1.12, 1)), .035)
    d = smin(d, ell(p, (.182, .006, .021), (.052, .052, .023)), .030)
    d = smin(d, cap(p, (.06, .026, .022), (.17, .040, .015), .022, .015), .025)
    d = smin(d, ell(p, (lu + .004, lv - hv * .93, .098), (.015, .010, .016)), .012)
    d = smin(d, ell(p, (lu - .006, lv + hv * .93, .088), (.014, .010, .017)), .012)
    d = smin(d, ell(p, (.022, 0, .10), (.012, .011, .05)), .025)  # heel cord
    if SOCK:
        d = smin(d, ell(p, (.225, .006, .019), (.062, .049, .020)), .035)
    else:
        toes = None
        for a, b, c, (r0, r1, r2) in TOES:
            t = np.minimum(cap(p, a, b, r0, r1), cap(p, b, c, r1, r2))
            toes = t if toes is None else smin(toes, t, .0022)
        d = smin(d, toes, .010)
    arch = ell(p, (.115, -.052, -.004), (.062, .036, .020))
    d = -smin(-d, arch, .016)
    return -smin(-d, p[:, 2], .007)  # flat, softly rounded sole


step = 0.0026
gx = np.arange(-.03, .33, step)
gy = np.arange(-.09, .10, step)
gz = np.arange(-.006, CUT / S + .02, step)
G = np.stack(np.meshgrid(gx, gy, gz, indexing="ij"), -1).reshape(-1, 3)
F = foot(G).reshape(len(gx), len(gy), len(gz))
vs, fs, _, _ = marching_cubes(F, 0, spacing=(step,) * 3)
vs += [gx[0], gy[0], gz[0]]
P = np.c_[heel + (vs[:, :1] * fwd + vs[:, 1:2] * out) * S, vs[:, 2] * S]
P[:, 2] -= P[:, 2].min()

me = bpy.data.meshes.new("kaki")
me.from_pydata(P.tolist(), [], fs[:, ::-1].tolist())
ob = bpy.data.objects.new("kaki", me)
bpy.context.scene.collection.objects.link(ob)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
import bmesh  # noqa: E402

bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
# Drop the lid at the top, where the leg goes on.
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > CUT + 0.012], context="FACES")
bm.to_mesh(me)
bm.free()
m = ob.modifiers.new("d", "DECIMATE")
m.ratio = min(1, 5200 / len(me.polygons))
bpy.ops.object.modifier_apply(modifier="d")
bpy.ops.object.shade_smooth()

# ---------- colour ----------
P = np.array([v.co for v in me.vertices])
q = to_foot(P)
skin = col[leg]
lum = skin.mean(1)
# The lit skin of the sandalled foot (heel and toes) is the true tone; the leg lies in the robe's shade.
f_ = col[(wt["foot.L"] > .7) & (V[:, 2] > .035) & (V[:, 2] < .15)]
fl = f_.mean(1)
base = np.median(f_[(fl > np.percentile(fl, 62)) & (fl < np.percentile(fl, 97))], 0)
print("skin", np.round(base, 3))
near, idx = cKDTree(V[leg]).query(P, k=6)
legcol = np.median(col[leg][idx], axis=1)
if SOCK:
    C = np.tile(np.array([.135, .125, .150]), (len(P), 1))
else:
    C = np.tile(base, (len(P), 1))

    def tint(C, w, c):
        return C * (1 - w[:, None]) + np.array(c) * w[:, None]

    red = base * [1.02, .84, .80]
    for a, b, c, rr in TOES:
        C = tint(C, .55 * np.exp(-((np.linalg.norm(q - np.array(c), axis=1)) / .016) ** 2), red)
    C = tint(C, .40 * np.exp(-(q[:, 0] / .03) ** 2) * (q[:, 2] < .06), red)
    C = tint(C, .45 * np.clip((.010 - q[:, 2]) / .010, 0, 1), red * .92)
    # shaded folds between the toes
    bvh = foot(q + np.array([m_.normal for m_ in me.vertices]) @ np.c_[np.r_[fwd, 0], np.r_[out, 0], [0, 0, 1]] * .006)
    fold = np.clip((.006 - bvh) / .006, 0, 1) * (q[:, 0] > .19)
    C *= (1 - .55 * fold)[:, None]
    w = np.clip((P[:, 2] - CUT + .055) / .05, 0, 1)
    C = C * (1 - w[:, None]) + legcol * w[:, None]
att = me.color_attributes.new("warna", "FLOAT_COLOR", "POINT")
att.data.foreach_set("color", np.c_[C, np.ones(len(C))].astype(np.float32).ravel())

# ---------- mirror for the right foot, UV, bake ----------
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=0.01)
bpy.ops.object.mode_set(mode="OBJECT")
N = 512
bi = bpy.data.images.new("kaki", N, N, float_buffer=True)
mat = bpy.data.materials.new("Kaki")
mat.use_nodes = True
nt = mat.node_tree
b = nt.nodes["Principled BSDF"]
b.inputs["Roughness"].default_value = .95 if SOCK else .7
ti = nt.nodes.new("ShaderNodeTexImage")
ti.image = bi
at = nt.nodes.new("ShaderNodeAttribute")
at.attribute_name = "warna"
em = nt.nodes.new("ShaderNodeEmission")
nt.links.new(at.outputs["Color"], em.inputs["Color"])
omat = nt.nodes["Material Output"]
nt.links.new(em.outputs[0], omat.inputs["Surface"])
nt.nodes.active = ti
me.materials.append(mat)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = 1
bpy.ops.object.bake(type="EMIT", margin=8)
px = np.array(bi.pixels[:], dtype=np.float32).reshape(N, N, 4)
if not SOCK:  # nails: painted in the texture, sharper than the mesh
    pos = np.zeros((N, N, 3), np.float32)
    pb = bpy.data.images.new("pos", N, N, float_buffer=True)
    pa = me.color_attributes.new("pos", "FLOAT_COLOR", "POINT")
    pa.data.foreach_set("color", np.c_[q, np.ones(len(q))].astype(np.float32).ravel())
    pn = nt.nodes.new("ShaderNodeAttribute")
    pn.attribute_name = "pos"
    nt.links.new(pn.outputs["Color"], em.inputs["Color"])
    ti.image = pb
    bpy.ops.object.bake(type="EMIT", margin=8)
    pos = np.array(pb.pixels[:], dtype=np.float32).reshape(N, N, 4)[:, :, :3]
    ti.image = bi
    for a, bb, c, (_, r1, r2) in TOES:
        d = np.array(c)[:2] - np.array(bb)[:2]
        d /= np.linalg.norm(d)
        o_ = np.array(c)[:2] + d * r2 * .15
        rel = pos[:, :, :2] - o_
        a1, a2 = rel @ d / (r2 * .72), rel @ np.array([-d[1], d[0]]) / (r2 * .66)
        rr = (np.abs(a1) ** 3 + np.abs(a2) ** 3) ** (1 / 3)
        up = np.clip((pos[:, :, 2] - c[2] - .001) / .002, 0, 1)
        nail = np.clip((1.0 - rr) / .12, 0, 1) * up
        rim = np.clip(1 - np.abs(rr - 1.08) / .14, 0, 1) * up
        px[:, :, :3] = px[:, :, :3] * (1 - .28 * rim[..., None])
        px[:, :, :3] = px[:, :, :3] * (1 - nail[..., None]) + np.minimum(base * [1.12, 1.16, 1.2] + .03, .97) * nail[..., None]
fin = bpy.data.images.new("kaki_warna", N, N)
fin.pixels.foreach_set(px.ravel())
fin.pack()
ti.image = fin
nt.links.new(b.outputs[0], omat.inputs["Surface"])
nt.links.new(ti.outputs["Color"], b.inputs["Base Color"])
for a in list(me.color_attributes):
    me.color_attributes.remove(a)

# ---------- weights: like the leg, by height ----------
zs = np.linspace(0, CUT + .03, 30)
lz = (wt["foot.L"] + wt["shin.L"] > .9) & (wt["foot.L"] > .02) & (V[:, 0] > 0)
prof = np.array([np.median(wt["foot.L"][lz & (np.abs(V[:, 2] - z) < .012)]) if (lz & (np.abs(V[:, 2] - z) < .012)).any() else 1 for z in zs])
prof = np.minimum.accumulate(prof)
wf = np.interp(P[:, 2], zs, prof)
print("weights by height", np.round(prof[::5], 2))


def weigh(o, side):
    f, s = o.vertex_groups.new(name="foot." + side), o.vertex_groups.new(name="shin." + side)
    for i, w_ in enumerate(wf):
        f.add([i], float(w_), "REPLACE")
        s.add([i], float(1 - w_), "REPLACE")


right = ob.copy()
right.data = me.copy()
bpy.context.scene.collection.objects.link(right)
right.data.transform(__import__("mathutils").Matrix.Scale(-1, 4, Vector((1, 0, 0))))
right.data.flip_normals()
weigh(ob, "L")
weigh(right, "R")
bpy.ops.object.select_all(action="DESELECT")
right.select_set(True)
ob.select_set(True)
bpy.context.view_layer.objects.active = ob
bpy.ops.object.join()
bpy.data.objects.remove(body)
mod = ob.modifiers.new("Armature", "ARMATURE")
mod.object = arm
ob.parent = arm
ob.name = "Kaki"
if arm.animation_data:
    arm.animation_data_clear()
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
arm.data.pose_position = "POSE"
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_image_format="WEBP", export_image_quality=90, export_animations=False)
print("exported", OUT, len(ob.data.vertices), "verts", os.path.getsize(OUT) // 1024, "KB")
