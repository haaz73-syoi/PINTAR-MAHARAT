"""Kumpulkan hasil simulasi kain menjadi satu fail kecil setiap wanita (kain/<nama>.npz), int16 pada 0.06 mm.

Cubitan di titik jepit diratakan, kain ditolak keluar dari badan, dan cahaya langit setiap titik dikira sekali di sini.
Guna: siap.py <folder simulasi> <folder keluar>"""
import importlib.util, os, sys
import bpy  # memuatkan bmesh dan mathutils untuk tudung.py
import numpy as np
from scipy import ndimage as nd
from jahit import Medan
D, OUT = sys.argv[1], sys.argv[2]
sp = importlib.util.spec_from_file_location("tudung", os.path.join(OUT, "..", "tudung.py")); T = importlib.util.module_from_spec(sp); sp.loader.exec_module(T)
muat = lambda f: np.load(os.path.join(D, f))
padat = lambda P: np.where(np.isnan(P), -32768, np.round(np.nan_to_num(P) / 6e-5)).astype(np.int16)
langit = lambda P: np.round(np.clip(T.seen(np.nan_to_num(P), step=3, rays=40), 0, 1) * 255).astype(np.uint8)


def licin(P, h, M):
    P = P.copy()
    for n in range(60):
        Q = np.pad(P, ((2, 2), (2, 2), (0, 0)), mode="reflect", reflect_type="odd")
        A = (Q[4:, 2:-2] + Q[:-4, 2:-2] + Q[2:-2, 4:] + Q[2:-2, :-4]) / 4
        if n % 6 == 0:
            c = np.linalg.norm(A - P, axis=2) / h
            w = nd.gaussian_filter(nd.maximum_filter(np.clip((c - 0.95) / 0.9, 0, 1), 7), 2.0)[..., None]
        P = P + w * 0.6 * (A - P)
    return M.luar(P, 0.004)


M1, M3 = Medan(muat("b1.npz")["sd"]), Medan(muat("b3.npz")["sd"])
U = np.load(os.path.join(OUT, "maryam.npz"))["anak"].astype(float)
w = np.array([0, 0, 0.35, 0.8, 1, 1, 1, 1])[None, :, None]
anak = U * (1 - w) + M1.rapat(U, 0.0012, 40) * w
jubah = muat("j1.npz")["X"].astype(float)
cermin = np.array([-1, 1, 1])
d = muat("w1f.npz")
P = licin(d["P"][-1].reshape(int(d["nu"]), int(d["nv"]), 3).astype(float), float(d["h"]), M1) * cermin
np.savez_compressed(os.path.join(OUT, "hitam.npz"), kepala=padat(P), kepala_h=d["h"], kepala_l=langit(P), anak=padat(anak), jubah=padat(jubah * cermin))
d = muat("w2g.npz")
P, Q = licin(d["X"].astype(float), float(d["h"]), M1), d["XP"].astype(float)
np.savez_compressed(os.path.join(OUT, "purdah.npz"), kepala=padat(P), kepala_h=d["h"], kepala_l=langit(P), purdah=padat(Q), purdah_h=d["h"], purdah_l=langit(Q), dahi=padat(d["XA"]), jubah=padat(jubah))
d, k = muat("w3f.npz"), muat("k2.npz")
P = licin(d["X"].astype(float), float(d["h"]), M3)
np.savez_compressed(os.path.join(OUT, "gading.npz"), kepala=padat(P), kepala_h=d["h"], kepala_l=langit(P), anak=padat(anak), jubah=padat(jubah), kaftan=padat(muat("k1.npz")["X"]), sayap_r=padat(k["X"]), sayap_l=padat(k["XR"]))
for n in ("hitam", "purdah", "gading"):
    print(n, os.path.getsize(os.path.join(OUT, n + ".npz")) // 1024, "KB")
