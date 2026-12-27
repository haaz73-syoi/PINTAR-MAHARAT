"""RAWI: adakah tangan menembusi pakaian semasa bergerak?
Guna: python tembus.py <model tidak dimampat>.glb <Klip> [Klip ...]
Setiap titik kulit tangan dibandingkan dengan permukaan pakaian terdekat (bukan lengan sendiri). Dicetak: bahagian tangan yang
terbenam lebih 4 mm (purata dan bingkai terburuk) dan bingkai itu."""
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[1])
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
jala = [o for o in bpy.data.objects if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers)]
if any("L0" in o.name for o in jala):       # orang kota: versi paling terperinci sahaja
    jala = [o for o in jala if "L0" in o.name]
JARI = {"hand", "finger", "jari1", "jari2", "jari3", "ibu1", "ibu2"}
LENGAN = {"upperarm", "forearm", "shoulder"} | JARI
data = []
for o in jala:
    nama = {g.index: g.name for g in o.vertex_groups}
    utama = [max(v.groups, key=lambda g: g.weight) if v.groups else None for v in o.data.vertices]
    b = [nama[g.group] if g else "" for g in utama]
    data.append((o, b))
for klip in sys.argv[2:]:
    a = next(x for x in bpy.data.actions if x.name.split("_")[0] == klip)
    rig.animation_data.action = a
    if hasattr(a, "slots") and a.slots:
        rig.animation_data.action_slot = a.slots[0]
    f0, f1 = a.frame_range
    kira = []
    for f in np.linspace(f0, f1, 13)[:-1]:
        bpy.context.scene.frame_set(int(f), subframe=float(f % 1))
        dg = bpy.context.evaluated_depsgraph_get()
        V, F, T = [], [], {"L": [], "R": []}
        for o, b in data:
            m = o.evaluated_get(dg).to_mesh()
            n0 = len(V)
            P = [o.matrix_world @ v.co for v in m.vertices]
            V += P
            F += [tuple(n0 + i for i in p.vertices) for p in m.polygons if not any(b[i].split(".")[0] in LENGAN for i in p.vertices)]
            for i, n in enumerate(b):
                if n[:-2] in JARI:
                    T[n[-1]].append(P[i])
        pokok = BVHTree.FromPolygons(V, F)
        for s, P in T.items():
            dalam = 0
            for p in P:
                q, n, _, d = pokok.find_nearest(p)
                if q and 0.004 < d < 0.09 and (p - q).normalized().dot(n) < -0.5:
                    dalam += 1
            kira.append((dalam / max(1, len(P)), s, int(f)))
    print("TEMBUS %s %s purata %.0f%% terburuk %.0f%% (%s, bingkai %d)" % (sys.argv[1].split("/")[-1], klip, 100 * np.mean([k[0] for k in kira]), 100 * max(kira)[0], max(kira)[1], max(kira)[2]))
