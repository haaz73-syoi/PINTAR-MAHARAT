"""RAWI: ukur satu klip gerakan dengan alat skill Conceptual Smooth Rigging (gelincir tapak dan sentakan sendi).

Alat itu tiada dalam repo ini (tiada lesen); pasang dahulu:  bash tools/skill/pasang.sh
Guna:  python audit.py <model tidak dimampat>.glb <Klip> <jarak satu gelung> <laju, unit/s> [nama laporan.json]
       jarak dan laju mesti sama dengan permainan: Player.tsx, ramai.ts, mounts.ts

- gelincir: titik KULIT tapak yang sama (tumit dan hujung) diikuti semasa ia dalam 1 cm dari tanah; tanah bergerak pada laju sebenar.
- sentakan: band_jerk (perubahan pecutan sudut 6-8 Hz), RMS, dalam ribu darjah/s^3. Kecil = lebih licin, tetapi bukan bukti ia cantik: tetap tengok.
"""
import contextlib
import io
import json
import math
import os
import sys
import tempfile

sys.dont_write_bytecode = True
ALAT = os.path.join(os.environ.get("CLAUDE_SKILLS_DIR", os.path.expanduser("~/.claude/skills")), "conceptual-smooth-rigging", "scripts")
if not os.path.isdir(ALAT):
    sys.exit("Conceptual Smooth Rigging belum dipasang. Jalankan: bash tools/skill/pasang.sh")
sys.path.insert(0, ALAT)
import bpy  # noqa: E402
import dynamics  # noqa: E402
import measure_motion  # noqa: E402
import sample_blender  # noqa: E402

glb, klip, jarak, laju = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
simpan = sys.argv[5] if len(sys.argv) > 5 else None
SUB, DEKAT = 8, 0.010
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
sc.render.fps, sc.render.fps_base = 30, 1
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
act = next(a for a in bpy.data.actions if a.name == klip or a.name.startswith(klip + "_"))
haiwan = "mid.L.f" in rig.data.bones
KAKI = ("L.f", "R.f", "L.b", "R.b") if haiwan else ("L", "R")
SENDI = (("lutut", "mid"), ("buku", "low"), ("paha", "top")) if haiwan else (("lutut", "shin"), ("buku", "foot"), ("paha", "thigh"), ("siku", "forearm"))

# klip diulang pada laju sebenar dalam permainan
ad = rig.animation_data_create()
ad.action = None
for t in list(ad.nla_tracks):
    ad.nla_tracks.remove(t)
a, b = act.frame_range
gelung = jarak / laju * 30
jalur = ad.nla_tracks.new().strips.new("g", 0, act)
if act.slots:
    jalur.action_slot = act.slots[0]
ulang = max(3, math.ceil(100 / gelung))
jalur.action_frame_start, jalur.action_frame_end, jalur.scale, jalur.repeat, jalur.frame_start = a, b, gelung / (b - a), ulang, 0
akhir = int(min(gelung * ulang - 1, 96))
tanah = bpy.data.objects.new("Tanah", None)
sc.collection.objects.link(tanah)
for f in (0, akhir + 10):
    tanah.location = (0, laju * f / 30, 0)
    tanah.keyframe_insert("location", frame=f)
for lapis in tanah.animation_data.action.layers:
    for s in lapis.strips:
        for beg in s.channelbags:
            for fc in beg.fcurves:
                for k in fc.keyframe_points:
                    k.interpolation = "LINEAR"
sc.frame_start, sc.frame_end = 0, akhir

# titik kulit di tapak: paling belakang (tumit) dan paling depan (hujung)
rig.data.pose_position = "REST"
bpy.context.view_layer.update()
titik = {}
for s in KAKI:
    P = []
    for o in bpy.data.objects:
        g = o.vertex_groups.get(f"foot.{s}") if o.type == "MESH" else None
        if g:
            P += [(*(o.matrix_world @ v.co), o.name, v.index) for v in o.data.vertices if sum(x.weight for x in v.groups if x.group == g.index) > 0.9]
    if P:
        rendah = min(p[2] for p in P)
        tapak = [p for p in P if p[2] < rendah + 0.012]
        titik[f"tumit-{s}"], titik[f"hujung-{s}"] = max(tapak, key=lambda p: p[1]), min(tapak, key=lambda p: p[1])
rig.data.pose_position = "POSE"
tinggi = {k: [] for k in titik}
for i in range(akhir * SUB + 1):
    sc.frame_set(i // SUB, subframe=(i % SUB) / SUB)
    dg = bpy.context.evaluated_depsgraph_get()
    for k, p in titik.items():
        o = bpy.data.objects[p[3]].evaluated_get(dg)
        tinggi[k].append((o.matrix_world @ o.data.vertices[p[4]].co).z)
sentuh = []
for k, h in tinggi.items():
    had, mula = max(0, min(h)) + DEKAT, None
    for i, z in enumerate(h + [9.0]):
        if z < had and mula is None:
            mula = i
        elif z >= had and mula is not None:
            if i - mula >= 4 and mula > 0 and i < len(h):
                sentuh.append({"id": f"{k}.{len(sentuh)}", "support": "tanah", "frames": [mula / SUB, i / SUB], "point": {"object": titik[k][3], "vertex": titik[k][4]}})
            mula = None
laporan = {"fail": os.path.basename(glb), "klip": klip, "jarak": jarak, "laju": laju, "bingkai_segelung": gelung}
if sentuh:
    gerak = measure_motion.audit(sample_blender.extract({"start": 0, "end": akhir, "substeps": SUB, "meters_per_unit": 1, "source": f"{os.path.basename(glb)} {klip}",
                                                         "supports": {"tanah": {"object": "Tanah"}}, "contacts": sentuh, "rotations": {}}))
    C = gerak["contacts"]
    laporan["gelincir_mm"] = round(sum(c["excursion_m"]["rms"] for c in C) / len(C) * 1000, 1)
    laporan["hanyut_terjauh_mm"] = round(max(c["net_drift_m"] for c in C) * 1000, 1)
    laporan["pijakan"] = len(C)
else:
    laporan["gelincir_mm"] = None  # tapak tersembunyi (contohnya jubah Asiah)

# sentakan sendi: dynamics.py membaca fail .blend
with tempfile.TemporaryDirectory() as tmp:
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            bpy.data.objects.remove(o)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(tmp, "r.blend"))
    hujah = [os.path.join(tmp, "d.json"), "--rig", rig.name, "--start", "0", "--end", str(akhir), "--substeps", "4"]
    for nama, tulang in SENDI:
        for s in KAKI:
            if f"{tulang}.{s}" in rig.data.bones:
                hujah += ["--joint", f"{nama}-{s}={tulang}.{s}"]
    sys.argv = ["dynamics", "--", *hujah]
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            dynamics.main()
        J = list(json.load(open(hujah[0]))["rates"].values())[-1]["individual"]
        laporan["sentakan"] = {n: round(max(v["band_jerk"]["rms"] for k, v in J.items() if k.startswith(n + "-")) / 1000) for n, _ in SENDI if any(k.startswith(n + "-") for k in J)}
    except ValueError as e:
        laporan["sentakan"] = f"tidak dapat diukur: {e}"  # tulang berskala tidak sekata (Asiah)
print("AUDIT", json.dumps(laporan, ensure_ascii=False))
if simpan:
    json.dump(laporan, open(simpan, "w"), indent=2, ensure_ascii=False)
