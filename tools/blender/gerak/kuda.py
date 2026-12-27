"""RAWI: jalan, lari pecut dan berdiri kuda, dibina semula (27 Dis 2026). Bentuk, bulu dan rangka tidak disentuh.

Alat tulang diambil terus daripada ../haiwan/kuda_anim.py (tidak diubah). Yang baharu:
- kuku memijak rata, kemudian tumit terangkat dan kuku bergolek di hujungnya sebelum diayun;
- ayunan kaki bersambung dengan pijakan: kelajuan sama di kedua-dua hujung, jadi tiada sentakan;
- ketinggian badan depan dan belakang ikut kaki yang menongkat; badan mengiring ke kaki yang memijak;
- jalan: kepala mengangguk dua kali setiap langkah penuh. Lari: belakang melentur, leher menghulur bila kaki depan memijak.

Guna: python -I kuda.py <kuda tidak dimampat>.glb <keluar>.glb
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Quaternion, Vector

SRC, DST = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=SRC)
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
arm = rig.data
for t in list(rig.animation_data.nla_tracks):
    rig.animation_data.nla_tracks.remove(t)
rig.animation_data.action = None
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)
LEGS = ["L.f", "R.f", "L.b", "R.b"]
ALAT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "haiwan", "kuda_anim.py")
exec(compile(open(ALAT).read().split("# ---------------------------------------------------------------- Idle")[0], ALAT, "exec"))
bpy.ops.object.mode_set(mode="POSE")
TAU = 2 * math.pi

# sendi ke sendi (importer meneka hujung tulang)
ANAK = {"top": "mid", "mid": "low", "low": "foot"}
kepala = lambda n: arm.bones[n].head_local.copy()  # noqa: E731
for k in LEGS:
    for a, b in ANAK.items():
        v = kepala(f"{b}.{k}") - kepala(f"{a}.{k}")
        rest_dir[f"{a}.{k}"], LEN[f"{a}.{k}"] = v.normalized(), v.length
    FET0[k] = kepala(f"foot.{k}")
for e in "fb":
    HOME_Y[f"L.{e}"] = HOME_Y[f"R.{e}"] = (FET0[f"L.{e}"].y + FET0[f"R.{e}"].y) / 2

# hujung kuku: titik terdepan yang menyentuh tanah
KUKU = {}
for k in LEGS:
    P = []
    for o in bpy.data.objects:
        g = o.vertex_groups.get(f"foot.{k}") if o.type == "MESH" else None
        if g:
            m = rig.matrix_world.inverted() @ o.matrix_world
            P += [(m @ v.co)[:] for v in o.data.vertices if any(q.group == g.index and q.weight > 0.6 for q in v.groups)]
    P = np.array(P)
    bawah = P[P[:, 2] < P[:, 2].min() + 0.012]
    KUKU[k] = Vector((FET0[k].x, float(bawah[:, 1].min()), float(P[:, 2].min()))) - FET0[k]
print("kuku", {k: [round(x, 3) for x in v] for k, v in KUKU.items()})
SISA = {}


def kaki(k, y, z, putar, naik, condong):
    """Hujung kuku di (rumah + y, z di atas tanah), kuku berpusing `putar` darjah; sendi atas ikut mengayun."""
    toe = KUKU[k]
    fet = FET0[k] + Vector((0, y + (HOME_Y[k] - FET0[k].y), z)) + toe - (qx(putar) @ toe)
    upd()
    a, m = f"top.{k}", f"mid.{k}"
    tgt = kepala(m) + Vector((0, condong, naik)) + (pb[a].head - kepala(a))
    aim(a, tgt - pb[a].head)
    upd()
    root = pb[m].head.copy()
    pole = Vector((0, -1, 0.1)) if k.endswith("f") else Vector((0, 1, 0.1))
    j, end = two_bone(root, fet, LEN[m], LEN[f"low.{k}"], pole)
    SISA[k] = max(SISA.get(k, 0), (end - fet).length)
    aim(m, j - root)
    aim(f"low.{k}", end - j)
    set_world(f"foot.{k}", qx(putar))


def hermit5(s, p0, p1, v0, v1):
    """Laluan licin: kedudukan dan laju ditetapkan di kedua-dua hujung, pecutan sifar."""
    h = p1 - p0
    a3, a4, a5 = 10 * h - 6 * v0 - 4 * v1, -15 * h + 8 * v0 + 7 * v1, 6 * h - 3 * v0 - 3 * v1
    return p0 + v0 * s + a3 * s ** 3 + a4 * s ** 4 + a5 * s ** 5


def lembut(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * t * (t * (6 * t - 15) + 10)


def langkah(k, u, p):
    """Satu kaki pada saat u: pijak (kuku tetap di tanah) atau ayun."""
    f = k.endswith("f")
    D, beta = p["D"], p["beta"]
    S = D * beta
    pusat = p["pusat"][0 if f else 1]
    ph = (u - p["pijak"][k]) % 1.0
    golek = p["golek"][0 if f else 1]
    if ph < beta:
        t = ph / beta
        y = pusat - S / 2 + S * t
        return y, 0.0, golek * lembut(p["mula_golek"], 1.12, t), 0.0
    s = (ph - beta) / (1 - beta)
    v = D * (1 - beta)
    y = hermit5(s, pusat + S / 2, pusat - S / 2, v * p["ikut"][0], v * p["ikut"][1])
    angkat = p["angkat"][0 if f else 1]
    lipat = p["lipat"][0 if f else 1]
    c = p["puncak"]
    # naik lembut, turun lebih tegak: kuku tidak meluncur rendah di atas tanah sebelum memijak (dijumpai oleh audit gelincir)
    z = angkat * (math.sin(math.pi * s / c * 0.5) ** 2 if s < c else (1 - ((s - c) / (1 - c)) ** 2) ** p["tegak"])
    g0 = golek * lembut(p["mula_golek"], 1.12, 1.0)
    # kuku dilipat ke belakang selepas diangkat, kemudian menghala ke depan sebelum mendarat
    q = g0 * (1 - lembut(0, 0.5, s)) + lipat * math.sin(math.pi * min(1, s / 0.82)) ** 1.6 - p["jejak"] * math.sin(math.pi * lembut(0.55, 1, s))
    return y, z, q, math.sin(math.pi * min(1, s * 1.1)) ** 2


def berlari(p):
    def pose(u):
        w = TAU * u
        c = lambda n, at: math.cos(n * TAU * (u - at))  # noqa: E731
        q = p["badan"](c, w)
        p0 = rest["pelvis"].to_translation()
        P = qz(q["yaw"]) @ qy(q["roll"]) @ qx(q["pitch"] - q["lentur"])
        # tengah badan ialah paksi: apabila badan mengangguk, pinggul turut naik turun
        L = 0.55
        dz = q["dz"] + L * math.sin(math.radians(q["pitch"]))
        set_world("pelvis", P, p0 + Vector((q["dx"], 0, dz)))
        M = qz(-q["yaw"] * 0.2) @ qy(q["roll"] * 0.6) @ qx(q["pitch"])
        set_world("spine", M)
        C = qz(-q["yaw"] * 0.8) @ qy(q["roll"] * 0.35) @ qx(q["pitch"] + q["lentur"] * 0.35)
        set_world("chest", C)
        acc = qz(-q["yaw"] * 0.4) @ qy(q["roll"] * 0.15) @ qx(q["pitch"] * 0.5)
        for i, n in enumerate(("neck1", "neck2", "neck3")):
            acc = acc @ qx(q["leher"][i])
            set_world(n, acc)
        set_world("head", acc @ qx(q["kepala"]))
        for i, n in enumerate(("tail1", "tail2", "tail3")):
            set_world(n, P @ qx(q["ekor"][0] * (1 + 0.4 * i) + q["ekor"][2] * math.cos(q["n"] * (w - 0.5 * i))) @ qz(q["ekor"][1] * (1 + 0.5 * i) * math.sin(w - 0.7 * i)))
        stirrups()
        for k in LEGS:
            y, z, putar, ayun = langkah(k, u, p)
            f = 0 if k.endswith("f") else 1
            # bahu menurun apabila kaki terhulur jauh, supaya tapak sampai ke tanah
            kaki(k, y, z, putar, p["naik"][f] * ayun - p["turun"][f] * (y / 0.55) ** 2, p["condong"][f] * y)
    return pose


def jalan(c, w):
    n = 2.6 * c(2, 0.34)  # paling rendah sejurus selepas kaki depan memijak
    return dict(n=2, yaw=-2.2 * math.sin(w - 0.4), roll=2.2 * math.sin(w - 0.55), dx=0.018 * math.sin(w - 0.55), pitch=1.1 * c(2, 0.31),
                lentur=0.9 * c(2, 0.06), dz=-0.042, leher=(4 + n, -0.5 + n * 0.5, -1 - n * 0.2), kepala=-1.5 - n * 0.9, ekor=(5, 6, 1.0))


def pecut(c, w):
    n = c(1, 0.50)        # kaki depan menongkat: leher menghulur ke depan dan ke bawah
    return dict(n=1, yaw=0.6, roll=1.2 * math.sin(w), dx=0.0, pitch=4.2 * c(1, 0.55), lentur=1 + 7.5 * c(1, 0.95), dz=-0.055 + 0.040 * c(1, 0.86),
                leher=(13 + 6 * n, 1 + 2.5 * n, -2 - 0.5 * n), kepala=-9 - 4.5 * n, ekor=(16, 4, 5))


JALAN = dict(D=1.8, beta=0.60, pijak={"L.b": 0.0, "L.f": 0.24, "R.b": 0.5, "R.f": 0.74}, pusat=(-0.06, 0.05), golek=(26, 24), mula_golek=0.62,
             angkat=(0.10, 0.085), lipat=(48, 30), puncak=0.42, jejak=7, tegak=1.25, ikut=(0.75, 0.70), naik=(0.05, 0.03), condong=(0.50, 0.42), turun=(0.10, 0), badan=jalan)
PECUT = dict(D=5.2, beta=0.225, pijak={"L.b": 0.0, "R.b": 0.11, "L.f": 0.33, "R.f": 0.47}, pusat=(-0.06, 0.0), golek=(34, 30), mula_golek=0.5,
             angkat=(0.40, 0.30), lipat=(92, 58), puncak=0.45, jejak=10, tegak=1.25, ikut=(0.28, 0.45), naik=(0.10, 0.06), condong=(0.48, 0.44), turun=(0.10, 0), badan=pecut)


def berdiri(u):
    """12 saat: bernafas, berat beralih, kepala menoleh perlahan, ekor mengibas sekejap-sekejap."""
    w = TAU * u
    nafas = math.sin(4 * w)
    alih = math.sin(w)
    toleh = 10 * math.sin(w + 0.7) + 5 * math.sin(2 * w)
    turun = 3.5 * math.sin(w - 0.5) + 2 * math.sin(3 * w)
    p0 = rest["pelvis"].to_translation()
    P = qy(0.9 * alih) @ qx(0.25 * nafas)
    set_world("pelvis", P, p0 + Vector((0.014 * alih, 0, -0.012 + 0.003 * nafas)))
    set_world("spine", qy(0.6 * alih) @ qx(0.3 * nafas))
    set_world("chest", qy(0.4 * alih) @ qx(0.35 * nafas))
    acc = qy(0.2 * alih)
    for n, a, b in (("neck1", 0.5, 0.3), ("neck2", 0.4, 0.3), ("neck3", 0.1, 0.4)):
        acc = acc @ qz(toleh * b) @ qx(turun * a)
        set_world(n, acc)
    set_world("head", acc @ qz(toleh * 0.25) @ qx(-turun * 0.6))
    kibas = sum(math.exp(-((u - a) / 0.055) ** 2) * math.sin((u - a) * 62) for a in (0.22, 0.63, 0.74))
    for i, n in enumerate(("tail1", "tail2", "tail3")):
        lewat = sum(math.exp(-((u - a - 0.008 * i) / 0.055) ** 2) * math.sin((u - a - 0.008 * i) * 62) for a in (0.22, 0.63, 0.74))
        set_world(n, P @ qz((9 + 5 * i) * lewat + 1.5 * math.sin(2 * w - i)) @ qx(2 * abs(kibas)))
    stirrups()
    for k in LEGS:
        kaki(k, FET0[k].y - HOME_Y[k], 0.0, 0.0, 0.0, 0.0)


bake("Idle", 360, berdiri)
SISA.clear()
bake("Walk", 32, berlari(JALAN))
print("jalan: kaki tidak sampai (m)", {k: round(v, 3) for k, v in SISA.items()})
SISA.clear()
bake("Run", 26, berlari(PECUT))
print("pecut: kaki tidak sampai (m)", {k: round(v, 3) for k, v in SISA.items()})
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_yup=True, export_animations=True, export_animation_mode="NLA_TRACKS",
                          export_skins=True, export_apply=False, export_optimize_animation_size=False)
