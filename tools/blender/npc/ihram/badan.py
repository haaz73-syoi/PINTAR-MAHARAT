"""RAWI: badan untuk lelaki berihram. Kepala, janggut dan warna kulit daripada fail pemilik; badan daripada
badan asas MakeHuman (CC0), titik demi titik pada jaring yang sama, jadi leher dan bahu satu kulit tanpa sambungan.

Bahagian yang ditutup izar (pusat hingga bawah lutut) terus dibuang: hanya medan jaraknya disimpan untuk simulasi kain.

Guna: python -I badan.py <Imran.blend> <folder data mpfb> <keluar.npz> [asal=caucasian] [umur=young] [berat=averageweight]
"""
import gzip
import json
import os
import sys
from collections import Counter

import bpy
import numpy as np
from mathutils import Vector
from scipy import ndimage as nd
from scipy import sparse
from scipy.sparse.linalg import spsolve

SRC, MH, OUT = sys.argv[1:4]
OPT = dict(asal="caucasian", umur="young", berat="averageweight", otot="averagemuscle")
OPT.update(a.split("=") for a in sys.argv[4:])
PUSAT, BUKU = 0.605, 0.09  # pinggang izar dan kelimnya, bahagian daripada tinggi badan

# ---------------------------------------------------------------- badan asas
V, VT, F, FT, grp, joints, g = [], [], [], [], [], {}, None
for line in open(os.path.join(MH, "3dobjs", "base.obj")):
    s = line.split()
    if not s:
        continue
    if s[0] == "v":
        V.append([float(x) for x in s[1:4]])
    elif s[0] == "vt":
        VT.append((float(s[1]), float(s[2])))
    elif s[0] == "g":
        g = s[1]
    elif s[0] == "f":
        q = [[int(x) - 1 for x in c.split("/")[:2]] for c in s[1:]]
        if g == "body":
            F.append([c[0] for c in q])
            FT.append([c[1] for c in q])
        elif g.startswith("joint-"):
            joints.setdefault(g[6:], set()).update(c[0] for c in q)
V = np.array(V)
D = os.path.join(MH, "targets", "macrodetails")
for t in (f"{OPT['asal']}-male-{OPT['umur']}", f"universal-male-{OPT['umur']}-{OPT['otot']}-{OPT['berat']}"):
    for line in gzip.open(os.path.join(D, t + ".target.gz"), "rt"):
        s = line.split()
        if len(s) == 4 and s[0] != "#":
            V[int(s[0])] += [float(x) for x in s[1:]]
V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) * 0.1
body = sorted({i for f in F for i in f})

# ---------------------------------------------------------------- padankan dengan kepala dan tangan pemilik (UV yang sama)
at = {}
for f, t in zip(F, FT):
    for v, u in zip(f, t):
        at.setdefault((round(VT[u][0], 4), round(VT[u][1], 4)), set()).add(v)
bpy.ops.wm.open_mainfile(filepath=SRC, load_ui=False, use_scripts=False)


def owner(name):
    o = bpy.data.objects[name]
    me, uv, m = o.data, o.data.uv_layers[0].data, {}
    for p in me.polygons:
        for li, vi in zip(p.loop_indices, p.vertices):
            c = at.get((round(uv[li].uv[0], 4), round(uv[li].uv[1], 4)))
            if c and len(c) == 1:
                m.setdefault(vi, Counter())[next(iter(c))] += 1
    pairs = {vi: c.most_common(1)[0][0] for vi, c in m.items()}
    # titik di sambungan UV: dicari melalui jirannya
    nb = {}
    for e in me.edges:
        a, b = e.vertices
        nb.setdefault(a, []).append(b)
        nb.setdefault(b, []).append(a)
    col = me.attributes["Warna"].data
    return ({b: np.array(o.matrix_world @ me.vertices[a].co) for a, b in pairs.items()},
            {b: np.array(col[a].color)[:3] for a, b in pairs.items()})


head, warna = owner("Wajah dan leher")
for n in ("Tangan", "Tangan.001"):
    warna.update(owner(n)[1])
ids = np.array(sorted(head))
A, B = V[ids], np.array([head[i] for i in ids])
ca, cb = A.mean(0), B.mean(0)
U, S_, Vt = np.linalg.svd((B - cb).T @ (A - ca))
R = U @ np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]) @ Vt
k = (S_ * [1, 1, np.sign(np.linalg.det(U @ Vt))]).sum() / ((A - ca) ** 2).sum()
tilt = np.degrees(np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)))
P = (V - ca) * k + cb  # tanpa putaran: badan berdiri tegak
print("skala %.4f, putaran kepala %.1f darjah, beza purata %.1f mm" % (k, tilt, 1000 * np.linalg.norm(P[ids] - B, axis=1).mean()))

# ---------------------------------------------------------------- beza di leher disebar licin ke bahu
n = len(V)
E = np.unique(np.sort(np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))]), axis=1), axis=0)
W = sparse.coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)).tocsr()
W = W + W.T
L = sparse.diags(np.asarray(W.sum(1)).ravel()) - W
known = np.zeros(n, bool)
known[ids] = True
free_z = B[:, 2].min() - 0.17
fixed = np.zeros(n, bool)
fixed[body] = P[body, 2] < free_z
fixed[body] |= abs(P[body, 0]) > 0.215
d = np.zeros((n, 3))
d[ids] = B - P[ids]
solve = np.array([i for i in body if not known[i] and not fixed[i]])
rest = np.nonzero(known | fixed)[0]
LL = (L @ L).tocsr()
d[solve] = spsolve(LL[solve][:, solve].tocsc(), -(LL[solve][:, rest] @ d[rest]))
P[body] += d[body]
deg0 = np.maximum(np.asarray(W.sum(1)).ravel(), 1)
milik = known | (np.asarray(W @ known.astype(float)).ravel() / deg0 >= 0.5)
inside = {f_ for f_ in range(len(F)) if any(not milik[i] for i in F[f_]) and all(P[i][2] > B[:, 2].min() + 0.055 and abs(P[i][0]) < 0.12 for i in F[f_])}
print("muka dalam mulut dibuang", len(inside))

# warna kulit badan: disebar daripada leher dan tangan
w0 = np.array(sorted(warna))
c = np.zeros((n, 3))
c[w0] = [warna[i] for i in w0]
neck = [i for i in ids if B[:, 2].min() < head[i][2] < B[:, 2].min() + 0.05]
kulit = c[neck].mean(0)
fix = np.zeros(n, bool)
fix[w0] = True
low = np.array([i for i in body if P[i][2] < 0.9 * (P[body, 2].max() - P[body, 2].min()) * 0.55 and not fix[i]])
c[low] = kulit * 0.96
fix[low] = True
sv, rs = np.array([i for i in body if not fix[i]]), np.nonzero(fix)[0]
c[sv] = spsolve(L.tocsr()[sv][:, sv].tocsc(), -(L.tocsr()[sv][:, rs] @ c[rs]))

# ---------------------------------------------------------------- tulang dan pemberat
J = {name: P[sorted(v)].mean(0) for name, v in joints.items()}
wt = json.load(open(os.path.join(MH, "rigs", "standard", "weights.game_engine.json")))
print("lesen pemberat:", wt["license"])
MAP = {"pelvis": "hips", "spine_01": "spine", "spine_02": ("spine", "chest"), "spine_03": "chest", "neck_01": "neck", "head": "head", "Root": "hips"}
for s in "lr":
    u = s.upper()
    MAP.update({f"clavicle_{s}": f"shoulder.{u}", f"upperarm_{s}": f"upperarm.{u}", f"lowerarm_{s}": f"forearm.{u}", f"hand_{s}": f"hand.{u}",
                f"thigh_{s}": f"thigh.{u}", f"calf_{s}": f"shin.{u}", f"foot_{s}": f"foot.{u}", f"ball_{s}": f"foot.{u}"})
    for fi in ("index", "middle", "ring", "pinky"):
        for q in ("01", "02", "03"):
            MAP[f"{fi}_{q}_{s}"] = f"finger.{u}"
    for q in ("01", "02", "03"):
        MAP[f"thumb_{q}_{s}"] = f"hand.{u}"
BONES = ["hips", "spine", "chest", "neck", "head"] + [f"{b}.{s}" for s in "LR" for b in ("shoulder", "upperarm", "forearm", "hand", "finger", "thigh", "shin", "foot")]
Wb = np.zeros((n, len(BONES)))
for b, rows in wt["weights"].items():
    t = MAP[b]
    for i, x in rows:
        if i < n:
            for q in ((t,) if isinstance(t, str) else t):
                Wb[i, BONES.index(q)] += x / (1 if isinstance(t, str) else 2)
Wb /= np.maximum(Wb.sum(1, keepdims=True), 1e-9)

# ---------------------------------------------------------------- lengan diturunkan (badan asas berdiri dengan lengan terbuka)


def rot(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c_ = np.cross(a, b), a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c_)


def arah(depan, luar, side):
    f, o = np.radians(depan), np.radians(luar)
    return np.array([side * np.sin(o), -np.sin(f) * np.cos(o), -np.cos(f) * np.cos(o)])


KELUAR = 15  # darjah, cukup untuk kain lalu di bawah ketiak
for s, side in (("l", 1), ("r", -1)):
    u = s.upper()
    sh, el, wr = J[f"{s}-shoulder"], J[f"{s}-elbow"], J[f"{s}-hand"]
    R1 = rot(el - sh, arah(3, KELUAR, side))
    R2 = rot(R1 @ (wr - el), arah(10, KELUAR - 7, side)) @ R1
    el2 = sh + R1 @ (el - sh)
    a = Wb[:, BONES.index(f"upperarm.{u}")][:, None]
    b = Wb[:, [BONES.index(f"{q}.{u}") for q in ("forearm", "hand", "finger")]].sum(1)[:, None]
    m = np.zeros(n, bool)
    m[body] = (a + b)[body, 0] > 1e-4
    q = P[m]
    P[m] = q * (1 - a[m] - b[m]) + ((q - sh) @ R1.T + sh) * a[m] + ((q - el) @ R2.T + el2) * b[m]
    for name in J:
        if name.startswith(f"{s}-") and any(t in name for t in ("elbow", "hand", "finger")):
            J[name] = (J[name] - el) @ R2.T + el2
    # ketiak dan bahu dilicinkan sedikit: kulit di situ terlipat apabila lengan turun
    near = np.zeros(n)
    near[body] = np.clip(1 - np.linalg.norm(P[body] - (sh + [side * -0.02, 0, -0.07]), axis=1) / 0.12, 0, 1)
    deg = np.maximum(np.asarray(W.sum(1)).ravel(), 1)
    near[known] = 0
    for _ in range(8):
        P += ((W @ P) / deg[:, None] - P) * near[:, None] * 0.5
# kaki dirapatkan: badan asas berdiri terkangkang
for s, side in (("l", 1), ("r", -1)):
    u = s.upper()
    hp, an = J[f"{s}-upper-leg"], J[f"{s}-ankle"]
    goal = np.array([side * 0.098, an[1], an[2]])
    R1 = rot(an - hp, goal - hp)
    an2 = hp + R1 @ (an - hp)
    a = Wb[:, [BONES.index(f"thigh.{u}"), BONES.index(f"shin.{u}")]].sum(1)[:, None]
    b = Wb[:, BONES.index(f"foot.{u}")][:, None]
    m = np.zeros(n, bool)
    m[body] = (a + b)[body, 0] > 1e-4
    q = P[m]
    P[m] = q * (1 - a[m] - b[m]) + ((q - hp) @ R1.T + hp) * a[m] + (q - an + an2) * b[m]
    for name in J:
        if name.startswith(f"{s}-") and any(t in name for t in ("knee", "ankle", "foot", "toe")):
            J[name] = (J[name] - an + an2) if "knee" not in name else (J[name] - hp) @ R1.T + hp
tinggi = P[ids, 2].max()
lantai = P[body, 2].min()
P[:, 2] -= lantai
B[:, 2] -= lantai
J = {k_: v - [0, 0, lantai] for k_, v in J.items()}
tall = tinggi - lantai
print("tinggi badan %.3f m; bahu %.3f; pinggul %.3f; lutut %.3f" % (tall, J["l-shoulder"][2], J["l-upper-leg"][2], J["l-knee"][2]))

# ---------------------------------------------------------------- medan jarak untuk simulasi kain
H, LO, DIM = 0.005, np.array([-0.50, -0.46, -0.02]), np.array([200, 192, 372])
tri = np.array([t for f_, f in enumerate(F) if f_ not in inside for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]) if len(f) == 4 else (f[0], f[1], f[2]))])


def permukaan(t):
    a = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2
    ix = np.repeat(np.arange(len(t)), np.maximum(1, np.ceil(a / (H * H) * 14)).astype(int))
    r = np.random.default_rng(1).random((len(ix), 2))
    s = np.sqrt(r[:, :1])
    q = t[ix, 0] * (1 - s) + t[ix, 1] * s * (1 - r[:, 1:]) + t[ix, 2] * s * r[:, 1:]
    gi = np.floor((q - LO) / H).astype(int)
    ok = ((gi >= 0) & (gi < DIM)).all(1)
    return gi[ok], ix[ok]


GI, IX = permukaan(P[tri])
KULIT = np.zeros(DIM, bool)
KULIT[tuple(GI.T)] = True
# setiap keratan (mendatar, sisi, depan) diisi sendiri: lubang mata tidak boleh mengosongkan seluruh badan
TUTUP = nd.binary_closing(np.pad(KULIT, 3), iterations=1)[3:-3, 3:-3, 3:-3] | KULIT
undi = np.zeros(DIM, np.uint8)
for ax in range(3):
    for i_ in range(DIM[ax]):
        sl = [slice(None)] * 3
        sl[ax] = i_
        if TUTUP[tuple(sl)].any():
            undi[tuple(sl)] += nd.binary_fill_holes(TUTUP[tuple(sl)])
PENUH = (undi >= 2) | KULIT
print("isi badan %.1f liter" % (PENUH.sum() * H ** 3 * 1000))
DEKAT = nd.distance_transform_edt(~KULIT, return_distances=False, return_indices=True)


def medan(buang):
    """Jarak dari isi badan; `buang` (muka) mengetepikan bahagian yang tidak menghalang kain."""
    lab = np.zeros(DIM, bool)
    lab[tuple(GI[buang[IX]].T)] = True
    C = PENUH & ~lab[tuple(DEKAT)]
    d_ = nd.distance_transform_edt(~C) - nd.distance_transform_edt(C)
    return (nd.gaussian_filter(np.where(C, d_ + 0.5, d_ - 0.5).astype(np.float32), 0.9) * H).astype(np.float32)


rs_ = J["r-shoulder"]
lg = {u: Wb[:, [BONES.index(f"{q}.{u}") for q in ("upperarm", "forearm", "hand", "finger")]].sum(1)[tri].mean(1) for u in "LR"}
zt = P[tri].mean(1)[:, 2]
kanan = (lg["R"] > 0.6) & (zt < rs_[2] - 0.035)
kiri = (lg["L"] > 0.6) & (zt < rs_[2] - 0.035)
sd_atas, sd_bawah = medan(kanan), medan(kanan | kiri)

# ---------------------------------------------------------------- simpan: atas pinggang dan kaki sahaja
pinggang, kelim = PUSAT * tall, BUKU * tall
LENGAN = [BONES.index(f"{q}.{u}") for q in ("upperarm", "forearm", "hand", "finger") for u in "LR"]
simpan = [f_ for f_, f in enumerate(F) if f_ not in inside and (min(P[i][2] for i in f) > pinggang - 0.07 or max(P[i][2] for i in f) < kelim + 0.16
                                                             or max(Wb[i][LENGAN].sum() for i in f) > 0.5)]
keep = [F[f_] for f_ in simpan]
used = sorted({i for f in keep for i in f})
new = {o: i for i, o in enumerate(used)}
np.savez_compressed(OUT, P=P[used], F=np.array([[new[i] for i in (f if len(f) == 4 else f + f[-1:])] for f in keep]), UV=np.array([[VT[t] for t in (FT[f_] if len(FT[f_]) == 4 else FT[f_] + FT[f_][-1:])] for f_ in simpan]), warna=c[used], W=Wb[used], tulang=np.array(BONES),
                    kepala=np.array([new[i] for i in ids if i in new]), sendi_nama=np.array(list(J)), sendi=np.array(list(J.values())), sd_atas=sd_atas, sd_bawah=sd_bawah,
                    LO=LO, H=H, tinggi=tall, pinggang=pinggang, kelim=kelim, lantai=lantai, kulit=kulit)
print("titik", len(used), "muka", len(keep), "->", OUT)
