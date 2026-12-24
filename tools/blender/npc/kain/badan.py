"""Badan watak wanita (selepas bahu dikecilkan) -> medan jarak untuk simulasi kain, dan lengkung bingkai muka pemilik.

Guna: python -I badan.py Maryam.blend badan.npz
"""
import importlib.util
import os
import re
import sys

import bpy
import cv2
import numpy as np
from mathutils import Vector
from scipy import ndimage as nd

SRC, OUT = sys.argv[1:3]
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("tudung", os.path.join(HERE, "..", "tudung.py"))
T = importlib.util.module_from_spec(spec)
spec.loader.exec_module(T)
bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)
T.kecilkan()
use = [o for o in bpy.data.objects if re.match(r"Abaya|Jubah|Kolar|Lengan|Wajah|Kopiah|Tangan|Manset|Bengkung|Tali kulit|Beg", o.name)]
V, F, core, n = [], [], [], 0
for o in use:
    me = T.flat(o, heavy=False)
    me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", v)
    f = np.empty(len(me.loop_triangles) * 3, int)
    me.loop_triangles.foreach_get("vertices", f)
    V.append(v.reshape(-1, 3))
    F.append(f.reshape(-1, 3) + n)
    core += [bool(re.match(r"Abaya|Jubah|Kolar|Wajah|Kopiah", o.name))] * (len(f) // 3)
    n += len(V[-1])
V, F, core = np.concatenate(V), np.concatenate(F), np.array(core)
frame = {}
for k in ("Bingkai", "Bingkai.001", "Bingkai.002"):
    o = bpy.data.objects[k]
    s = o.data.splines[0]
    frame[k.replace(".", "_")] = np.array([o.matrix_world @ Vector(p.co[:3]) for p in (s.bezier_points if len(s.bezier_points) else s.points)])

H, lo, dim = 0.004, np.array([-0.42, -0.36, 0.70]), np.array([210, 190, 250])
t = V[F]
area = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2
ix = np.repeat(np.arange(len(F)), np.maximum(1, np.ceil(area / (H * H) * 3)).astype(int))
r = np.random.default_rng(1).random((len(ix), 2))
s = np.sqrt(r[:, :1])
q = t[ix, 0] * (1 - s) + t[ix, 1] * s * (1 - r[:, 1:]) + t[ix, 2] * s * r[:, 1:]
g = np.floor((q - lo) / H).astype(int)
ok = ((g >= 0) & (g < dim)).all(1)
S = np.zeros(dim, bool)
S[tuple(g[ok].T)] = True
S[:, :, 0] |= nd.binary_fill_holes(nd.binary_closing(S[:, :, 1], iterations=6))
# pakaian berongga dan terbuka di depan: setiap keratan badan dan kepala diisi menjadi pejal
gc = g[ok & core[ix]]
for z in range(dim[2]):
    p = gc[gc[:, 2] == z][:, :2]
    if len(p) >= 3:
        m = np.zeros((dim[1], dim[0]), np.uint8)
        cv2.fillConvexPoly(m, cv2.convexHull(p.astype(np.int32)), 1)
        S[:, :, z] |= m.T > 0
X, Y, Z = [lo[i] + (np.arange(dim[i]) + 0.5) * H for i in range(3)]
S |= (X[:, None, None] / 0.058) ** 2 + ((Y[None, :, None] - 0.040) / 0.060) ** 2 + ((Z[None, None] - 1.525) / 0.062) ** 2 < 1  # sanggul
C = nd.binary_fill_holes(nd.binary_closing(np.pad(S, 12), iterations=9)[12:-12, 12:-12, 12:-12] | S)
d = nd.distance_transform_edt(~C) - nd.distance_transform_edt(C)
sd = nd.gaussian_filter(np.where(C, d + 0.5, d - 0.5).astype(np.float32), 0.9) * H
np.savez(OUT, sd=sd.astype(np.float32), lo=lo, H=H, **frame)
print("badan", dim, "pejal", round(float(C.mean()), 3))
