"""RAWI: gerakan baharu orang (Idle, Walk, Brisk, Run) daripada penyelesai langkah.py. Hasil: fail gerak sahaja.

Skrip lama (watak/animate_v2.py, npc/warga_gerak.py, watak/v3/gerak.py) tidak diubah: rangka, jubah dan alat bakar
mereka dipakai semula. Bentuk, muka dan tekstur tidak disentuh; tampal.mjs hanya menukar klip dalam fail permainan.

Guna: python orang.py <nama>-rangka.glb <keluar.glb> <nama>.json <watak|warga|ihram> [klip,klip]
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
T = os.path.dirname(HERE)
SRC, DST, INFO, JENIS = sys.argv[1:5]
MAHU = (sys.argv[5] if len(sys.argv) > 5 else "Idle,Walk,Brisk,Jog,Run").split(",")
sys.path.insert(0, HERE)
import langkah as lk  # noqa: E402

WALKER, WARGA = f"{T}/watak/animate_v2.py", f"{T}/npc/warga_gerak.py"
if JENIS == "watak":
    sys.argv = ["gerak.py", SRC, DST, INFO, WALKER, WARGA]
    code = open(f"{T}/watak/v3/gerak.py").read().split("\nW = dict(")[0]
elif JENIS == "ihram":  # tiada tulang jubah: izar ikut kaki
    sys.argv = ["gerak.py", SRC, DST, INFO, "-"]
    code = open(f"{T}/npc/ihram/gerak.py").read().split('\nbake3("Idle"')[0].replace("os.path.dirname(os.path.abspath(__file__))", repr(f"{T}/npc/ihram")).split("\nJUMLAH")[0]
else:
    sys.argv = [WARGA, SRC, DST, INFO, WALKER]
    code = open(WARGA).read().split('\nbake2("Idle"')[0]
exec(compile(code, "asas", "exec"))

TAU = 2 * math.pi
KIRI_KANAN = (("L", 1), ("R", -1))


def paksi_tangan():
    """Putaran yang meluruskan tangan patung dengan lengan bawahnya. Bengkok asal patung di pergelangan (sehingga 20 darjah)
    nampak seperti tangan patah apabila lengan diayun."""
    out = {}
    for s in "LR":
        siku, gelang = (rig.data.bones[n].head_local for n in (f"forearm.{s}", f"hand.{s}"))
        P = []
        for o in bpy.data.objects:
            g = o.vertex_groups.get(f"hand.{s}") if o.type == "MESH" else None
            if g:
                m = rig.matrix_world.inverted() @ o.matrix_world
                P += [m @ v.co for v in o.data.vertices if any(q.group == g.index and q.weight > 0.8 for q in v.groups)]
        lengan = (gelang - siku).normalized()
        jauh = max((p - gelang).length for p in P)
        P = [p for p in P if (p - gelang).length > 0.35 * jauh]     # jari dan tapak tangan, bukan pergelangan
        tangan = (sum(P, Vector()) / len(P) - gelang).normalized()
        out[s] = Quaternion().slerp(tangan.rotation_difference(lengan), 0.85)
        print("tangan", s, "bengkok asal %.0f darjah" % math.degrees(tangan.angle(lengan)))
    return out


LURUS = paksi_tangan()
# tangan Hamzah sudah segaris selepas diluruskan; patung lain jarinya lebih melengkung, jadi genggamannya perlu diangkat
ANGKAT = {"hamzah": 0.1, "idris": 0.55, "asiah": 0.85}.get(os.path.basename(INFO)[:-5], 1.0)


# lengan dibuka sebanyak ini (darjah) semasa berdiri dan berjalan supaya tangan di luar jubah, bukan terbenam di dalamnya.
# Dipilih bagi setiap patung dengan tools/gerak/tembus.py; RAWI_LEBAR untuk mencuba nilai lain.
LEBAR = {"hamzah": 5.5, "idris": 7.5, "umar": 5.5, "asiah": 9.0, "imran": 7.0, "nabil": 6.0, "sulaiman": 6.0, "hitam": 13.0, "gading": 9.5, "purdah": 16.0,
         "ihram-imran": 5.0, "ihram-nabil": 5.0, "ihram-sulaiman": 8.0, "solat-imran": 5.0, "solat-sulaiman": 7.0}
LEBAR = float(os.environ.get("RAWI_LEBAR", LEBAR.get(os.path.basename(INFO)[:-5], 0.0)))


def badan(p):
    """Satu bingkai. Seperti pose() lama, ditambah: pinggul beralih, sendeng dan condong; dada dan bahu bergerak
    berlainan daripada pinggul; kepala tenang; tapak dihala sedikit ke luar."""
    reset()
    g = p.get("geser", (0, 0, 0))
    lean, ct, cr = p["lean"], p["chest_turn"], p.get("chest_roll", 0.0)
    ht, hr = p["hip_turn"], p.get("hip_roll", 0.0)
    set_world("hips", euler_q(x=p.get("hip_pitch", 0.0), y=hr, z=ht), Vector(g))
    # condong datang daripada pinggul dan dibawa lurus sampai ke leher: belakang tidak melengkung, kepala di atas bahu
    set_world("spine", euler_q(x=lean * 0.9 + p["breath"] * 0.3, y=hr * 0.45 + cr * 0.55, z=ht * 0.45 + ct * 0.4))
    set_world("chest", euler_q(x=lean - DADA + p["breath"], y=cr, z=ct))
    set_world("neck", euler_q(x=lean * 0.5 - LEHER + p.get("nod", 0) * 0.4, y=cr * 0.4, z=ct * 0.35 + p.get("look", 0) * 0.45))
    set_world("head", euler_q(x=-KEPALA + p.get("nod", 0), y=p.get("tip", 0), z=ct * 0.05 + p.get("look", 0)))
    for s, side in KIRI_KANAN:
        # bahu ikut lengan: maju sedikit bila lengan ke depan, naik sedikit bila nafas ditarik
        maju = p.get(f"bahu.{s}", 0.0)
        set_world(f"shoulder.{s}", euler_q(x=lean - DADA, y=cr - side * p.get("bahu_naik", 0.0), z=ct - side * maju))
        arm = p[f"arm.{s}"]
        lebar = p.get("lebar", LEBAR)
        swing_aim(f"upperarm.{s}", arm, p["arm_out"] + lebar + p.get(f"buka.{s}", 0.0), side)
        fore, luar = arm + p[f"elbow.{s}"], p["arm_out"] * 0.6 + lebar * 1.25 - p.get(f"cross.{s}", 0.0)
        swing_aim(f"forearm.{s}", fore, luar, side)
        n = f"forearm.{s}"
        bpy.context.view_layer.update()
        q = (pb[n].matrix @ rig.data.bones[n].matrix_local.inverted()).to_quaternion()
        putar = p.get(f"putar.{s}", 0.0)                    # lengan bawah berpusing sedikit; tapak tangan kekal menghala ke dalam
        if putar:
            r = Quaternion(q @ rest_dir[n], math.radians(side * putar))
            set_world(n, Quaternion(q @ rest_dir[n], math.radians(side * putar * 0.4)) @ q)
            q = r @ q
        # tangan ialah sambungan lengan bawah: lurus, dengan lipatan kecil yang longgar ke arah tapak tangan
        lipat = p.get("lipat", 6.0) + p.get(f"kibas.{s}", 0.0)
        # angkat: genggaman naik segaris dengan lengan bawah, tidak jatuh di hujung
        set_world(f"hand.{s}", q @ Quaternion((1, 0, 0), math.radians(-p.get("angkat", 0.0) * ANGKAT)) @ Quaternion((0, 1, 0), math.radians(side * lipat)) @ LURUS[s])
        lift, ahead = leg_ik(s, p[f"ik.{s}"])
        tilt = p[f"ankle.{s}"]
        if lift > 1e-5 and p.get(f"keep.{s}"):
            tilt = solve_tilt(s, "heel" if (tilt > 0 or (tilt == 0 and ahead)) else "toe", lift, tilt)
        set_world(f"foot.{s}", euler_q(x=-tilt, z=p.get(f"hala.{s}", 0.0)))


def berjalan(D, beta, jadual, *, geser, pusing, sendeng, dada, lean, B, bias, siku0, siku1, arm_out, silang, lipat=6.0, angkat=5.0,
             lengah=0.0, foot_x=0.08, lari=False, laju=None, ayun=0.05, tolak=0.62, angguk=0.0, surung=0.0, luar=0.0, putar=0.0):
    """Fungsi params(fasa) untuk bake2(). fasa 0 = tumit kanan mendarat."""
    c = CONTACT["R"]
    L = lk.Langkah(LEG["R"]["l1"], LEG["R"]["l2"], (-c["heel"].y, c["heel"].z), (-c["toe"].y, c["toe"].z), D, beta, jadual,
                   lari=lari, laju=laju, ayun=ayun, tolak=tolak)
    print("langkah D %.2f sisa lutut %.1f; pinggul %.3f..%.3f daripada %.3f" % (
        D, L.sisa, min(L.tinggi(i / 99) for i in range(99)), max(L.tinggi(i / 99) for i in range(99)), REACH))
    rata = sum(L.kaki(i / 64)[0][0] for i in range(64)) / 64

    def params(ph):
        a = ph
        dz = L.tinggi(ph / TAU) - REST_HIP_H
        dx = -geser * math.sin(a + 0.35)                    # ke kanan (-X) semasa kaki kanan menanggung berat
        dy = -surung * math.sin(2 * a + 0.5)                # laju sedikit di puncak, perlahan semasa mendarat
        p = {"lean": lean + angguk * math.cos(2 * a - 0.9), "breath": 0.0, "arm_out": arm_out, "lipat": lipat, "angkat": angkat, **({"lebar": 5.0 if "asiah" in INFO else 0.0} if lari else {}),   # lengan baju Asiah lebar: jauhkan dari tudung
             "geser": (dx, dy, dz), "hips_dz": dz,
             "hip_turn": pusing * math.cos(a + 0.2), "hip_roll": sendeng * math.sin(a + 0.45), "hip_pitch": lean * 0.6 + 0.8 * math.cos(2 * a - 0.4),
             "chest_turn": -dada * math.cos(a - 0.25), "chest_roll": -0.35 * sendeng * math.sin(a + 0.1),
             "nod": -angguk * 0.6 * math.cos(2 * a - 1.5), "tip": 0.15 * sendeng * math.sin(a)}
        for s, side, off in (("R", -1, 0.0), ("L", 1, 0.5)):
            u = (ph / TAU + off) % 1
            f, t = L.kaki(u)
            hip = LEG[s]["hip"]
            x = side * foot_x
            p[f"ik.{s}"] = Vector((x, hip.y - f[0], hip.z + f[1] + dz))
            p[f"ankle.{s}"], p[f"keep.{s}"] = t, u < beta * 0.9
            p[f"hala.{s}"] = side * luar * (1 if u < beta else 0.6)
            back = math.cos(TAU * u - TAU * lengah)         # 1 = lengan ke belakang, serentak dengan tumit kaki itu
            fore = math.cos(TAU * u - TAU * lengah - 0.45)  # lengan bawah menyusul lengan atas
            p[f"arm.{s}"] = bias - B * back
            e = 0.5 - 0.5 * fore
            p[f"elbow.{s}"], p[f"cross.{s}"] = siku0 + siku1 * e, silang * e
            p[f"kibas.{s}"] = 3 * math.sin(TAU * u - TAU * lengah - 0.7)
            p[f"bahu.{s}"] = -2.6 * back
            p[f"putar.{s}"] = putar
        return p
    params.L = L
    params.tengah = rata
    return params


def diri(ph):
    """Berdiri hidup, 9 saat: nafas tiga kali, berat beralih dari satu kaki ke kaki lain, kepala memandang sekeliling
    perlahan-lahan. Kedua-dua tapak kekal di tempatnya."""
    n = math.sin(3 * ph)
    w = math.sin(ph) + 0.22 * math.sin(2 * ph + 0.8)                          # -1 kanan .. 1 kiri
    w1 = math.sin(ph - 0.35) + 0.22 * math.sin(2 * ph + 0.1)                  # dada menyusul pinggul
    look = 9 * math.sin(ph + 1.1) + 5 * math.sin(2 * ph - 0.6)
    p = {"lean": 0.35 * math.sin(2 * ph + 0.4), "breath": 1.2 * n, "arm_out": 8 + 0.5 * n, "lipat": 9.0,
         "hip_turn": 1.6 * w, "hip_roll": -1.7 * w, "hip_pitch": 0.0, "chest_turn": -0.8 * w1 + 0.12 * look, "chest_roll": 1.0 * w1,
         "nod": 1.2 * math.sin(2 * ph + 2.0), "look": look, "tip": 0.8 * w1, "bahu_naik": 0.9 * n}
    dz = -0.006 - 0.004 * w * w
    p["geser"] = (0.021 * w, 0.004 * math.sin(2 * ph), dz)
    for s, side in KIRI_KANAN:
        a = LEG[s]["ankle"]
        ringan = max(0.0, -side * w)                                          # kaki yang tidak menanggung berat: lutut lembut
        p[f"ik.{s}"] = Vector((side * DIRI_X, a.y - 0.018 * side, a.z))
        p[f"ankle.{s}"], p[f"hala.{s}"] = 0.0, 0.0
        p[f"arm.{s}"] = 1.5 + 0.9 * math.sin(ph - 0.7 + side * 0.5) + 0.5 * n
        p[f"elbow.{s}"] = 10 + 1.4 * math.sin(3 * ph - 0.6) + 1.5 * ringan
        p[f"kibas.{s}"] = 1.2 * math.sin(ph - 1.4 + side)
    return p


LARI_D, LARI_KECIL_D = 4.2, 3.0  # RUN_LOOP dan JOG_LOOP dalam luwes.ts
DIRI_X = LEG["L"]["hip"].x + math.sin(math.radians(2.5)) * REACH

# Postur (darjah): dada dibuka sedikit, leher ditarik ke belakang supaya telinga di atas bahu. Patung warga dan ihram
# diukir dengan kepala lebih ke depan, jadi leher mereka ditarik lebih.
DADA, LEHER, KEPALA = {"watak": (1.5, 2.5, 0.5), "warga": (2.0, 5.0, 0.5), "ihram": (4.0, 9.0, 2.0)}[JENIS]
# setiap patung berdiri lain: Idris asalnya menunduk, belakang atas Hamzah dan Asiah membulat
DADA, LEHER, KEPALA = {"hamzah": (5.0, 3.0, 2.0), "idris": (5.0, 3.0, 6.0), "umar": (3.5, 2.5, 0.5), "asiah": (4.5, 3.5, 1.5)}.get(os.path.basename(INFO)[:-5], (DADA, LEHER, KEPALA))
GAYA = dict(geser=0.024, pusing=4.4, sendeng=3.0, dada=4.6, bias=-4, siku0=9, siku1=12, arm_out=8, silang=7, lengah=0.035, foot_x=0.082)
LENGAN_LARI = {**GAYA, "siku0": 86, "siku1": 20, "bias": -15, "pusing": 6, "dada": 8, "geser": 0.014, "sendeng": 2.0, "silang": 30,
               "arm_out": 9, "foot_x": 0.072, "lengah": -0.02, "putar": 8, "lipat": 5.0, "angkat": 8.0}
WANITA = any(n in os.path.basename(INFO) for n in ("asiah", "hitam", "purdah", "gading"))
if JENIS == "ihram":
    GAYA.update(arm_out=11)
KLIP = {
    # nama: (bingkai, params, ayunan jubah, kibaran hujung selendang)
    "Idle": lambda: (270, diri, 0.3, 0.8),
    "Walk": lambda: (34, berjalan(1.5, .59, lk.JALAN, lean=0.8, B=15, angguk=0.4, surung=0.006, **GAYA), 1.2, 2.2),
    "Brisk": lambda: (28, berjalan(1.9, .565, lk.LAJU, lean=1.8, B=20, ayun=0.058, angguk=0.5, surung=0.009,
                                   **{**GAYA, "siku0": 13, "siku1": 16, "bias": -5, "pusing": 5.6, "dada": 6.4, "geser": 0.02}), 1.5, 3),
    # lari biasa: badan hampir tegak, siku separuh terlipat, tangan rendah di sisi pinggang
    "Jog": lambda: (24, berjalan(LARI_KECIL_D, .29, lk.LARI_KECIL_JUBAH if WANITA else lk.LARI_KECIL, lean=1.0, B=15, lari=True, laju=4.2 / 0.8, angguk=0.5, surung=0.0, **LENGAN_LARI), 1.8, 4.5),
    "Run": lambda: (24, berjalan(LARI_D, .225, lk.LARI_JUBAH if WANITA else lk.LARI, lean=1.5, B=19, lari=True, laju=6.3 / 0.8, angguk=0.6, surung=0.0, **LENGAN_LARI), 2.0, 6),
}
WARGAKOTA = JENIS != "watak"  # Ramai.tsx membaca bilangan bingkai ini (FRAMES dalam ramai.ts)
for nama in MAHU:
    n, fn, sway, kibar = KLIP[nama]()
    if WARGAKOTA and nama == "Walk":
        n = 32
    if JENIS == "ihram":
        def di(f, fn=fn, n=n):
            badan(fn(TAU * (f % n) / n))
            for s in "LR":
                hq = (pb[f"hand.{s}"].matrix @ rig.data.bones[f"hand.{s}"].matrix_local.inverted()).to_quaternion()
                set_world(f"finger.{s}", hq @ Quaternion(Vector(info["genggam"][s]), math.radians(24)))
        bake3(nama, n, di, 1 if nama == "Walk" else 2)
    else:
        bake2(nama, n, fn, badan, sway, kibar)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_image_format="NONE", export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True)
print("eksport", DST)
