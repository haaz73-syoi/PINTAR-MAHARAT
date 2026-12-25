"""RAWI: warga Madinah duduk di kusyen khemah.

Rangka dan warna watak tidak disentuh. Skrip ini menambah satu bentuk kedua, iaitu bentuk duduk, dan gerak yang
dimainkan ketika duduk:
  1. badan didudukkan di kusyen setinggi 40 cm (paha mendatar, tapak kaki di permaidani);
  2. jubah: satu tiub kain seukuran jubah digantung di pinggang dan disimulasikan ketika badan itu duduk, jadi
     kain jatuh sendiri di atas paha, antara lutut dan ke buku lali; setiap titik jubah asal mengikut tiub itu
     (lipatan, jahitan dan lapisan bisht kekal);
  3. gerak duduk: Rest (mendengar), Chat (berbual), Sip (minum kopi), Tend (menjaga kopi di api).
Fail yang keluar ialah watak biasa yang pose rehatnya duduk, tanpa warna: permainan meminjam warna daripada fail
watak yang berdiri. Mampatkan dengan duduk_kemas.sh.

Guna: python -I duduk.py <nama>-rangka.glb <keluar>/<nama> <nama>.json <animate_v2.py> <warga_gerak.py>
Output: <keluar>/<nama>-duduk.glb, dan <nama>-duduk.npz (bentuk duduk, untuk semakan)
"""
import os
import sys
import time

SRC_, OUT_, INFO_, WALKER_, GERAK_ = sys.argv[1:6]
code_ = open(GERAK_).read().split('\nbake2("Idle"')[0]
sys.argv = [GERAK_, SRC_, OUT_ + "-duduk.glb", INFO_, WALKER_]
exec(compile(code_, GERAK_, "exec"))  # rangka, pose, jari dan keyed() yang sama dengan gerak sedia ada

import bmesh  # noqa: E402
from scipy.ndimage import gaussian_filter, map_coordinates  # noqa: E402
from scipy.sparse import coo_matrix  # noqa: E402
from scipy.sparse.csgraph import connected_components  # noqa: E402

MESHES = [o for o in MESHES if o.vertex_groups]  # (bukan bentuk tulang yang ditambah oleh pengimport)
SEAT = 0.40 / info["skala"]  # kusyen 0.40 m, dalam unit model
HIP = SEAT + 0.105
S_ = {s: rig.data.bones[f"upperarm.{s}"].head_local.copy() for s in ("L", "R")}
L1 = (rig.data.bones["forearm.L"].head_local - S_["L"]).length
L2 = (rig.data.bones["hand.L"].head_local - rig.data.bones["forearm.L"].head_local).length
L3 = (rig.data.bones["finger.L"].head_local - rig.data.bones["hand.L"].head_local).length


def angles(d, side):
    d = d.normalized()
    return math.degrees(math.atan2(-d.y, -d.z)), math.degrees(math.asin(max(-1, min(1, side * d.x))))


def arm_to(s, side, wrist, elbow, hand, twist=0.0):
    """Lengan ke satu titik: pergelangan di `wrist`, siku condong ke arah `elbow`, tangan menghala `hand`."""
    bpy.context.view_layer.update()
    a = pb[f"upperarm.{s}"].head.copy()
    v = wrist - a
    d = min(v.length, (L1 + L2) * 0.995)
    u = v.normalized()
    x = (L1 ** 2 - L2 ** 2 + d ** 2) / (2 * d)
    h = math.sqrt(max(0.0, L1 ** 2 - x ** 2))
    e = (elbow - u * elbow.dot(u)).normalized()
    k = a + u * x + e * h
    w = a + u * d
    swing_aim(f"upperarm.{s}", *angles(k - a, side), side)
    swing_aim(f"forearm.{s}", *angles(w - k, side), side)
    swing_aim(f"hand.{s}", *angles(hand, side), side)
    if twist:
        q = (pb[f"hand.{s}"].matrix @ rest[f"hand.{s}"].inverted()).to_quaternion()
        set_world(f"hand.{s}", Quaternion(hand.normalized(), math.radians(twist * side)) @ q)


def sit(p, u=1.0):
    """u: 0 berdiri .. 1 duduk (hanya untuk simulasi kain)."""
    reset()
    lean, turn = p.get("lean", 0.0), p.get("turn", 0.0)
    dz = (HIP - LEG["R"]["hip"].z) * u
    set_world("hips", euler_q(x=-9 * u), Vector((0, 0.0, dz)))
    set_world("spine", euler_q(x=-5 * u + lean * 0.5, z=turn * 0.4))
    set_world("chest", euler_q(x=1 * u + lean + p.get("breath", 0), y=p.get("roll", 0), z=turn))
    set_world("neck", euler_q(x=lean * 0.8 + p.get("nod", 0) * 0.5, z=turn * 0.7 + p.get("look", 0) * 0.5))
    set_world("head", euler_q(x=lean * 0.5 + p.get("nod", 0), z=turn * 0.7 + p.get("look", 0), y=p.get("tip", 0)))
    for s, side in (("L", 1), ("R", -1)):
        aim(f"thigh.{s}", limb_dir(93 * u, 15 * u + 2 * (1 - u), side))
        aim(f"shin.{s}", limb_dir(3 * u, 1.5, side))
        set_world(f"foot.{s}", euler_q(z=side * 9 * u))
        set_world(f"shoulder.{s}", euler_q(x=lean, z=turn))
        t = p.get(f"to.{s}")
        if t is None or u < 1:
            swing_aim(f"upperarm.{s}", 8 * u, 14, side)
            swing_aim(f"forearm.{s}", 20 * u, 10, side)
            swing_aim(f"hand.{s}", 20 * u, 8, side)
        else:
            arm_to(s, side, *t)
    bpy.context.view_layer.update()


def on_thigh(s, t=0.56, dz=0.0, curl=0.0):
    """Tangan berehat di atas paha: pergelangan di atas kain, tapak ke bawah, jari menghala lutut."""
    side = 1 if s == "L" else -1
    h = LEG[s]["hip"]
    n = limb_dir(93, 15, side)
    at = Vector((h.x, 0, HIP)) + n * LEG[s]["l1"] * t
    return (at + Vector((side * 0.012, 0, 0.098 + 0.02 + 0.016 + dz)), Vector((side * 0.85, 0.5, -0.2)), Vector((n.x * 0.55 - side * 0.05, n.y, -0.20 - curl)), 66)


BASE = {"to.L": on_thigh("L"), "to.R": on_thigh("R")}

# ---------------------------------------------------------------- jubah: tiub kain di atas badan yang duduk
FPS_SIT, SETTLE = 40, 46
COLS, ROWS = 64, 38
TOP = PIVOT - 0.015
KELIM = 0.055 / info["skala"]  # kelim ketika duduk, di atas permaidani: hujung kasut kelihatan di bawahnya
L0 = next(o for o in MESHES if o.name.startswith("L0"))
to_rig = rig.matrix_world.inverted()


def groups(o):
    return {g.index: g.name for g in o.vertex_groups}


def weights(o):
    """Pemberat setiap titik: (n, tulang) dan jumlah tulang jubah."""
    names = groups(o)
    W = np.zeros((len(o.data.vertices), len(o.vertex_groups)))
    for v in o.data.vertices:
        for g in v.groups:
            W[v.index, g.group] = g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    sk = np.array([names[i].startswith("skirt") for i in range(W.shape[1])])
    return W, [names[i] for i in range(W.shape[1])], W[:, sk].sum(1)


def rest_co(o):
    n = len(o.data.vertices)
    c = np.empty(n * 3)
    o.data.vertices.foreach_get("co", c)
    m = np.array(to_rig @ o.matrix_world)
    return c.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]


R0 = rest_co(L0)
W0, N0, K0 = weights(L0)
# Tapak kaki di lantai: kaki yang lebih pendek menurunkan pinggul sedikit ke dalam kusyen.
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
sit(BASE)
sole = min(
    (R0[W0[:, N0.index(f"foot.{s}")] > 0.8] @ np.array(m.to_3x3()).T + np.array(m.translation))[:, 2].min()
    for s in ("L", "R")
    for m in [pb[f"foot.{s}"].matrix @ rest[f"foot.{s}"].inverted()]
)
HIP -= sole
BASE = {"to.L": on_thigh("L"), "to.R": on_thigh("R")}
bpy.ops.object.mode_set(mode="OBJECT")
print("tapak kaki diturunkan %.3f" % sole)
cloth_pts = R0[(K0 > 0.55) | ((K0 > 0.02) & (R0[:, 2] > PIVOT - 0.2))]
zs = np.linspace(TOP, max(HEM, cloth_pts[:, 2].min()), ROWS)
# Panjang jubah yang sebenar: apabila duduk, kelimnya jatuh di buku lali. Jubah separas betis (Nabil) dilabuhkan.
LABUH = 1.17 if zs[-1] > 0.2 else 1.0
ths = 2 * math.pi * np.arange(COLS) / COLS
az = np.arctan2(cloth_pts[:, 0], -(cloth_pts[:, 1] - BY)) % (2 * math.pi)
rr = np.hypot(cloth_pts[:, 0], cloth_pts[:, 1] - BY)
RADII = np.zeros((ROWS, COLS))
for i, z in enumerate(zs):
    for k, t in enumerate(ths):
        d = np.abs((az - t + math.pi) % (2 * math.pi) - math.pi)
        for wide in (1, 2, 4, 8):
            ok = (np.abs(cloth_pts[:, 2] - z) < 0.02 * wide) & (d < 0.07 * wide)
            if ok.sum() > 2:
                RADII[i, k] = np.percentile(rr[ok], 80)
                break
for _ in range(3):  # licin: lipatan kecil kekal sebagai jarak dari tiub
    RADII = 0.5 * RADII + 0.25 * (np.roll(RADII, 1, 1) + np.roll(RADII, -1, 1))
    RADII[1:-1] = 0.5 * RADII[1:-1] + 0.25 * (RADII[:-2] + RADII[2:])
print("tiub: jejari pinggang %.3f, kelim %.3f, dari %.3f ke %.3f" % (RADII[0].mean(), RADII[-1].mean(), zs[0], zs[-1]))

bpy.ops.object.mode_set(mode="OBJECT")
scene.frame_start, scene.frame_end = 1, FPS_SIT + SETTLE


def tube_pts(R, labuh=1.0):
    z = zs[0] - (zs[0] - zs) * labuh
    return np.stack([np.sin(ths)[None] * R, BY - np.cos(ths)[None] * R, np.repeat(z[:, None], COLS, 1)], -1)


# Kaki mesti berada di dalam tiub sejak awal, kalau tidak kain jatuh di antara kaki: di tempat jubah sempit, tiub dilebarkan.
KAKI = []  # (bahagian, dari, ke, jejari di hujung-hujungnya)
for s in ("L", "R"):
    h, k_, a = (rig.data.bones[f"{n}.{s}"].head_local.copy() for n in ("thigh", "shin", "foot"))
    KAKI += [(f"thigh.{s}", h + (k_ - h) * 0.02, k_, 0.098, 0.084), (f"shin.{s}", k_, a, 0.088, 0.080)]
bpy.ops.object.mode_set(mode="OBJECT") if bpy.context.mode != "OBJECT" else None
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
sit(BASE, 0.0)
WIDE = RADII.copy()
for bone, a, b, ra, rb in KAKI:
    m = pb[bone].matrix @ rest[bone].inverted()
    for t in np.linspace(0, 1, 24):
        q, rad = m @ a.lerp(b, t), ra + (rb - ra) * t + 0.03
        need = q.x * np.sin(ths) - (q.y - BY) * np.cos(ths) + rad
        for i in np.nonzero(np.abs(zs - q.z) < 0.05)[0]:
            if i > 1:
                WIDE[i] = np.maximum(WIDE[i], need)
for _ in range(2):
    WIDE[2:-1] = np.maximum(WIDE[2:-1], 0.25 * WIDE[1:-2] + 0.5 * WIDE[2:-1] + 0.25 * WIDE[3:])
WIDE[-3:] = np.maximum(WIDE[-3:], WIDE[-4])
# Dua lutut yang terbuka memerlukan kain sekeliling ini; jubah yang lebih sempit dilonggarkan dari pinggang ke bawah.
LONGGAR = 1.95
grow = np.clip(np.arange(ROWS) / 9, 0, 1)
WIDE *= (1 + grow * np.maximum(0, LONGGAR / (2 * math.pi * WIDE.mean(1)) - 1))[:, None]
print("tiub dilebarkan paling banyak %.3f" % (WIDE - RADII).max())
bpy.ops.object.mode_set(mode="OBJECT")

me = bpy.data.meshes.new("Tiub")
faces = [(i * COLS + k, (i + 1) * COLS + k, (i + 1) * COLS + (k + 1) % COLS, i * COLS + (k + 1) % COLS) for i in range(ROWS - 1) for k in range(COLS)]
me.from_pydata([tuple(p) for p in tube_pts(WIDE, LABUH).reshape(-1, 3)], [], faces)
tube = bpy.data.objects.new("Tiub", me)
scene.collection.objects.link(tube)
tube.matrix_world = rig.matrix_world
gp, gb = tube.vertex_groups.new(name="pin"), tube.vertex_groups.new(name="hips")
gs = tube.vertex_groups.new(name="spine")
for i in range(ROWS):
    pin = max(0.0, min(1.0, 1 - (i - 1.5) / 2.5))
    for k in range(COLS):
        j = i * COLS + k
        gb.add([j], 0.6 if i == 0 else 1.0, "REPLACE")
        if i == 0:
            gs.add([j], 0.4, "REPLACE")
        if pin > 0:
            gp.add([j], pin, "REPLACE")
arm = tube.modifiers.new("rangka", "ARMATURE")
arm.object = rig


def capsule(name, bone, a, b, ra, rb, lift=0.0):
    """Bahagian badan yang menolak kain, melekat pada satu tulang."""
    ax = (b - a)
    n, seg = 7, 20
    zc = ax.normalized()
    xc = zc.orthogonal().normalized()
    yc = zc.cross(xc)
    v, f = [], []
    prof = [(-ra * math.cos(t), ra * math.sin(t)) for t in np.linspace(0.12, math.pi / 2, n)] + [(ax.length + rb * math.sin(t), rb * math.cos(t)) for t in np.linspace(0, math.pi / 2 - 0.12, n)]
    for h, r in prof:
        for q in range(seg):
            t = 2 * math.pi * q / seg
            v.append(a + zc * h + (xc * math.cos(t) + yc * math.sin(t)) * r + Vector((0, 0, lift)))
    m = len(prof)
    for i in range(m - 1):
        for q in range(seg):
            f.append((i * seg + q, i * seg + (q + 1) % seg, (i + 1) * seg + (q + 1) % seg, (i + 1) * seg + q))
    f += [tuple(range(seg))[::-1], tuple((m - 1) * seg + q for q in range(seg))]
    me_ = bpy.data.meshes.new(name)
    me_.from_pydata([tuple(p) for p in v], [], f)
    o = bpy.data.objects.new(name, me_)
    scene.collection.objects.link(o)
    o.matrix_world = rig.matrix_world
    g = o.vertex_groups.new(name=bone)
    g.add(list(range(len(v))), 1.0, "REPLACE")
    mod = o.modifiers.new("rangka", "ARMATURE")
    mod.object = rig
    return o


def solid(o, outer=0.012, friction=8.0):
    c = o.modifiers.new("langgar", "COLLISION")
    o.collision.thickness_outer = outer
    o.collision.thickness_inner = 0.05
    o.collision.cloth_friction = friction
    o.collision.damping = 0.6
    return c


BODY_PARTS = []
for s in ("L", "R"):
    h, k_, a = (rig.data.bones[f"{n}.{s}"].head_local.copy() for n in ("thigh", "shin", "foot"))
    t = rig.data.bones[f"foot.{s}"].tail_local.copy()
    BODY_PARTS += [capsule(f"badan.{n}", n, u_, v_, ra, rb) for n, u_, v_, ra, rb in KAKI if n.endswith(s)]
    BODY_PARTS += [capsule(f"kaki.{s}", f"foot.{s}", a + Vector((0, 0.03, -0.04)), t.lerp(a, 0.2) + Vector((0, 0, 0.02)), 0.05, 0.045)]
hb = rig.data.bones["hips"].head_local
BODY_PARTS.append(capsule("pinggul", "hips", hb + Vector((0.055, 0.0, -0.03)), hb + Vector((-0.055, 0.0, -0.03)), 0.115, 0.115))
BODY_PARTS.append(capsule("perut", "hips", hb + Vector((0, 0.0, 0.02)), Vector((0, BY, TOP + 0.02)), 0.12, 0.125))
for o in BODY_PARTS:
    solid(o)


def block(name, x0, x1, y0, y1, z0, z1):
    me_ = bpy.data.meshes.new(name)
    v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    me_.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    o = bpy.data.objects.new(name, me_)
    scene.collection.objects.link(o)
    o.matrix_world = rig.matrix_world
    return o


EDGE = -0.30 / info["skala"]  # tepi depan kusyen dari sendi pinggul
kusyen = block("kusyen", -1.2, 1.2, EDGE, 0.62, 0.0, SEAT - 0.02)
# kusyen datang dari belakang ketika badan turun
for f, y in ((1, 1.0), (14, 1.0), (30, 0.0)):
    kusyen.location = rig.matrix_world @ Vector((0, y, 0))
    kusyen.keyframe_insert("location", frame=f)
solid(kusyen, 0.01, 12)

# badan turun duduk
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
act = bpy.data.actions.new("duduk-turun")
rig.animation_data.action = act
prev = {}
for f in range(1, FPS_SIT + 1, 3):
    u = ease((f - 4) / (FPS_SIT - 8))
    sit(BASE, min(u, 0.9999))
    for n in ORDER:
        b = pb[n]
        q = b.rotation_quaternion.copy()
        if n in prev and prev[n].dot(q) < 0:
            q.negate()
            b.rotation_quaternion = q
        prev[n] = q
        b.keyframe_insert("rotation_quaternion", frame=f)
    pb["hips"].keyframe_insert("location", frame=f)
bpy.ops.object.mode_set(mode="OBJECT")
for b in MESHES:
    b.hide_viewport = True

cl = tube.modifiers.new("kain", "CLOTH")
st = cl.settings
st.quality = 7
st.mass = 0.28
st.air_damping = 1.2
st.tension_stiffness = st.compression_stiffness = 22
st.shear_stiffness = 8
st.bending_stiffness = 0.9
st.tension_damping = st.compression_damping = 12
st.shear_damping = 8
st.bending_damping = 1.0
st.vertex_group_mass = "pin"
st.pin_stiffness = 1.0
cl.collision_settings.collision_quality = 3
cl.collision_settings.distance_min = 0.012
cl.collision_settings.use_self_collision = True
cl.collision_settings.self_distance_min = 0.009
cl.point_cache.frame_start, cl.point_cache.frame_end = 1, FPS_SIT + SETTLE
KAIN = OUT_ + "-kain.npy"  # hasil simulasi disimpan: gerak boleh diubah tanpa mengulang kain (padam fail ini untuk mengulang)
if os.path.exists(KAIN) and np.load(KAIN).shape == (ROWS, COLS, 3):
    P = np.load(KAIN)
else:
    t0 = time.time()
    for f in range(1, FPS_SIT + SETTLE + 1):
        scene.frame_set(f)
    ev = tube.evaluated_get(bpy.context.evaluated_depsgraph_get())
    P = np.empty(COLS * ROWS * 3)
    ev.data.vertices.foreach_get("co", P)
    P = P.reshape(ROWS, COLS, 3)
    np.save(KAIN, P)
    print("simulasi %.0f s; kelim z %.3f..%.3f, paling depan y %.3f" % (time.time() - t0, P[-1, :, 2].min(), P[-1, :, 2].max(), P[..., 1].min()))
for o in [tube, kusyen, *BODY_PARTS]:  # sudah selesai: jangan dikira semula pada setiap pose
    bpy.data.objects.remove(o)
# semak: setiap betis dan paha dikelilingi kain
bpy.ops.object.mode_set(mode="POSE")
sit(BASE)
luar = 0
for bone, a, b, _, _ in KAKI:
    m = pb[bone].matrix @ rest[bone].inverted()
    for t in (0.15, 0.4, 0.65, 0.9) if bone.startswith("shin") else (0.6, 0.85):
        q = m @ a.lerp(b, t)
        if bone.startswith("shin") and q.z < P[-1, :, 2].min():
            continue
        # titik terdekat pada kain di setiap arah mendatar mesti mengelilingi kaki
        d = P.reshape(-1, 3) - np.array(q)
        near = np.abs(d @ np.array(m.to_3x3() @ (b - a).normalized())) < 0.035
        w = np.sort(np.arctan2(d[near] @ np.array(m.to_3x3() @ Vector((1, 0, 0))), d[near] @ np.array(m.to_3x3() @ (b - a).normalized().cross(Vector((1, 0, 0))))))
        gap = np.diff(np.append(w, w[0] + 2 * math.pi)).max() if len(w) else 7
        luar += gap > math.radians(150)
print("kaki di dalam kain:", "LULUS" if luar == 0 else "GAGAL di %d tempat" % luar)
bpy.ops.object.mode_set(mode="OBJECT")
# haluskan sedikit getaran jejaring
for _ in range(5):
    Q = P.copy()
    Q[1:-1] = 0.6 * P[1:-1] + 0.1 * (P[:-2] + P[2:]) + 0.1 * (np.roll(P, 1, 1) + np.roll(P, -1, 1))[1:-1]
    P = Q
# kelim di buku lali: beza yang tinggal disebarkan perlahan dari lutut ke bawah (kain di atas kusyen tidak disentuh)
low, knee = P[-1, :, 2], SEAT
print("kelim %.3f..%.3f" % (low.min(), low.max()))
hang = low < knee * 0.75
t = np.clip((knee - P[..., 2]) / np.maximum(knee - low, 1e-6), 0, 1) ** 1.4
P[..., 2] += np.where(hang, KELIM - low, 0) * t

# ---------------------------------------------------------------- setiap titik watak dalam bentuk duduk
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="POSE")
rig.animation_data.action = None
sit(BASE)
hq = {s: (pb[f"hand.{s}"].matrix @ rest[f"hand.{s}"].inverted()).to_quaternion() for s in ("L", "R")}
for s in ("L", "R"):
    set_world(f"finger.{s}", hq[s] @ Quaternion(Vector(info["genggam"][s]), math.radians(12)))
bpy.context.view_layer.update()
BONE = {b.name: np.array(pb[b.name].matrix @ rest[b.name].inverted()) for b in rig.data.bones}


def frame_of(G):
    """Paksi tempatan pada setiap titik tiub: keliling, ke bawah, keluar."""
    a = np.roll(G, -1, 1) - np.roll(G, 1, 1)
    b = np.gradient(G, axis=0)
    a /= np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9
    n = np.cross(b, a)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    b = np.cross(a, n)
    return np.stack([a, b, n], -1)


FINE = 5


def finer(A):
    """Permukaan licin melalui titik tiub (splin), supaya kain tidak bersegi apabila dilihat dekat."""
    A = np.concatenate([A[:, -6:], A, A[:, :6]], 1)
    v, u = np.meshgrid(np.linspace(0, ROWS - 1, (ROWS - 1) * FINE + 1), 6 + np.arange(COLS * FINE) / FINE, indexing="ij")
    return np.stack([map_coordinates(A[..., k], [v, u], order=3, mode="nearest") for k in range(A.shape[-1])], -1)


T0_, P, RADII = finer(tube_pts(RADII)), finer(P), finer(RADII[..., None])[..., 0]
ROWS, COLS = RADII.shape
F0, F1 = frame_of(T0_), frame_of(P)
if np.einsum("ijk,ijk->ij", F0[..., 2], T0_ - np.array([0, BY, 0]) * 1.0 - np.array([0, 0, 1]) * T0_[..., 2:]).mean() < 0:
    F0[..., 2] *= -1
    F1[..., 2] *= -1
    F0[..., 1] *= -1
    F1[..., 1] *= -1


def grid(A, u, v):
    """Nilai dwilinear pada (keliling u, baris v)."""
    v = np.clip(v, 0, ROWS - 1.001)
    i, k = v.astype(int), np.floor(u).astype(int)
    a, b = (v - i), (u - k)
    a, b = (x.reshape((-1,) + (1,) * (A.ndim - 2)) for x in (a, b))
    k0, k1 = k % COLS, (k + 1) % COLS
    return (A[i, k0] * (1 - b) + A[i, k1] * b) * (1 - a) + (A[i + 1, k0] * (1 - b) + A[i + 1, k1] * b) * a


def pieces(o, c):
    """Keping kain yang berasingan (titik setempat dikira satu)."""
    _, one = np.unique(np.round(c, 5), axis=0, return_inverse=True)
    one = one.ravel()
    e = np.empty(len(o.data.edges) * 2, int)
    o.data.edges.foreach_get("vertices", e)
    e = one[e.reshape(-1, 2)]
    n = one.max() + 1
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    lab = lab[one]
    order = np.argsort(lab, kind="stable")
    return np.split(order, np.nonzero(np.diff(lab[order]))[0] + 1)


def seated(o):
    c = rest_co(o)
    W, names, K = weights(o)
    M = np.stack([BONE.get(n, np.eye(4)) for n in names])
    # tulang jubah: untuk bahagian pinggang ikut pinggul
    for i, n in enumerate(names):
        if n.startswith("skirt"):
            M[i] = BONE["hips"]
    B = np.einsum("nb,bij->nij", W, M)
    h = np.concatenate([c, np.ones((len(c), 1))], 1)
    lbs = np.einsum("nij,nj->ni", B, h)[:, :3]
    turn = B[:, :3, :3]
    th = np.arctan2(c[:, 0], -(c[:, 1] - BY)) % (2 * math.pi)
    u = th / (2 * math.pi) * COLS
    v = (zs[0] - c[:, 2]) / (zs[0] - zs[-1]) * (ROWS - 1)
    R = grid(RADII[..., None], u, v)[:, 0]
    out = np.hypot(c[:, 0], c[:, 1] - BY) - R
    base = np.zeros(len(c))
    for piece in pieces(o, c):
        i = piece[(K[piece] > 0.3) & (v[piece] > 0) & (v[piece] < ROWS)]
        if len(i) < 60:
            base[piece] = np.clip(out[piece], -0.05, 0.12)
            continue
        a_, b_ = (th[i] / (2 * math.pi) * 48).astype(int) % 48, np.clip(v[i] / ROWS * 40, 0, 39).astype(int)
        tot, num = np.zeros((40, 48)), np.zeros((40, 48))
        np.add.at(tot, (b_, a_), np.clip(out[i], -0.05, 0.12))
        np.add.at(num, (b_, a_), 1)
        tot, num = (gaussian_filter(x, (2.0, 2.6), mode=("nearest", "wrap")) for x in (tot, num))
        a_, b_ = (th[piece] / (2 * math.pi) * 48).astype(int) % 48, np.clip(v[piece] / ROWS * 40, 0, 39).astype(int)
        base[piece] = (tot / np.maximum(num, 1e-6))[b_, a_]
    at = grid(P, u, v)
    G0, G1 = grid(F0, u, v), grid(F1, u, v)
    G0 /= np.linalg.norm(G0, axis=1, keepdims=True)
    G1 /= np.linalg.norm(G1, axis=1, keepdims=True)
    # lipatan tegak jubah yang berdiri menjadi lebih rata apabila kainnya terhampar di riba
    down = np.clip((v / (ROWS - 1) - 0.42) / 0.45, 0, 1)
    wrap = at + G1[..., 2] * (base * (0.6 + 0.4 * down) + (np.clip(out, -0.05, 0.12) - base) * (0.14 + 0.46 * down * down * (3 - 2 * down)))[:, None]
    # di bawah kelim tiub: teruskan ke bawah kain
    over = np.maximum(0, zs[-1] - c[:, 2])
    wrap += G1[..., 1] * over[:, None]
    spin = np.einsum("nij,nkj->nik", G1, G0)
    leg = sum(W[:, i] for i, n in enumerate(names) if n.startswith(("thigh", "shin", "foot")))
    arms = sum(W[:, i] for i, n in enumerate(names) if n.startswith(("upperarm", "forearm", "hand", "finger", "shoulder")))
    t = np.clip((PIVOT - 0.05 - c[:, 2]) / 0.10, 0, 1)
    f = (t * t * (3 - 2 * t)) * np.clip((K - 0.0) / 0.35, 0, 1) * (1 - np.clip(leg + arms, 0, 1))
    f = f[:, None]
    pos = lbs * (1 - f) + wrap * f
    lin = turn * (1 - f[..., None]) + spin * f[..., None]
    # arah permukaan kain yang baharu dikira daripada bentuk duduk sendiri (titik yang sama tempat dikira sekali)
    _, one = np.unique(np.round(c, 5), axis=0, return_inverse=True)
    one = one.ravel()
    tri = np.empty(len(o.data.loop_triangles) * 3, int) if len(o.data.loop_triangles) else None
    if tri is None:
        o.data.calc_loop_triangles()
        tri = np.empty(len(o.data.loop_triangles) * 3, int)
    o.data.loop_triangles.foreach_get("vertices", tri)
    tri = tri.reshape(-1, 3)
    n = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    N = np.zeros((one.max() + 1, 3))
    for k in range(3):
        np.add.at(N, one[tri[:, k]], n)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    return c, pos, lin, f[:, 0], N[one]


def refine(o, tall):
    """Jubah yang berdiri dibina daripada segi panjang yang tinggi; di lutut ia mesti boleh membengkok. Sisi yang
    lebih tinggi daripada `tall` dibelah, hanya pada kain di bawah pinggang."""
    n = len(o.data.loops)
    nl = np.empty(n * 3, np.float32)
    o.data.corner_normals.foreach_get("vector", nl)
    at = o.data.attributes.new("arah", "FLOAT_VECTOR", "CORNER")
    at.data.foreach_set("vector", nl)
    if tall:
        c, (_, _, K) = rest_co(o), weights(o)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        z, k = bm.verts.layers.float.new("z"), bm.verts.layers.float.new("k")
        for v in bm.verts:
            v[z], v[k] = c[v.index, 2], K[v.index]
        for _ in range(4):
            long_ = [e for e in bm.edges if abs(e.verts[0][z] - e.verts[1][z]) > tall and min(v[k] for v in e.verts) > 0.5 and max(v[z] for v in e.verts) < PIVOT - 0.12]
            if not long_:
                break
            bmesh.ops.subdivide_edges(bm, edges=long_, cuts=1)
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        bm.verts.layers.float.remove(bm.verts.layers.float["z"])
        bm.verts.layers.float.remove(bm.verts.layers.float["k"])
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
    return len(o.data.vertices)


print("titik selepas dibelah:", {o.name: refine(o, {"L0": 0.03, "L1": 0.075}.get(o.name.split(".")[0])) for o in MESHES})

SHAPES = {}
for o in MESHES:
    key = o.name.split(".")[0]
    SHAPES[key] = seated(o)
gl = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)  # noqa: E731  paksi glTF
C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
np.savez_compressed(OUT_ + "-duduk.npz", **{f"{k}_{n}": v for k, (a, b, l, _, _) in SHAPES.items() for n, v in
                                            (("rehat", gl(a).astype(np.float32)), ("duduk", gl(b).astype(np.float32)), ("lin", (C @ l @ C.T).astype(np.float32)))})
print("bentuk duduk:", {k: v[0].shape[0] for k, v in SHAPES.items()})

# ---------------------------------------------------------------- gerak duduk (dirakam dengan rangka asal)
FPS_ = 30
MOUTH = rig.data.bones["head"].head_local + Vector((0, -0.135, 0.02))  # di hadapan bibir, badan berdiri


def lerp(a, b, t):
    return a + (b - a) * t


def mix(a, b, t):
    """Antara dua kedudukan tangan (pergelangan, siku, arah tangan, pusingan)."""
    return (a[0].lerp(b[0], t), a[1].lerp(b[1], t), a[2].lerp(b[2], t), lerp(a[3], b[3], t))


def hand_at(s, x, y, z, elbow, hand, twist):
    side = 1 if s == "L" else -1
    return (Vector((side * x, y, HIP + z)), Vector((side * elbow[0], elbow[1], elbow[2])), Vector((side * hand[0], hand[1], hand[2])), twist)


LAP = {s: hand_at(s, 0.12, -0.27, 0.235, (0.8, 0.45, -0.4), (-0.45, -0.85, 0.05), 20) for s in ("L", "R")}  # memegang cawan di atas riba


def mendengar(ph):
    b = math.sin(ph)
    look, nod, tip = keyed(ph, [(0, (0, 0, 0)), (0.16, (13, 1, 2)), (0.30, (13, 6, 2)), (0.36, (12, 0, 2)), (0.42, (12, 5, 1)), (0.5, (11, 1, 0)), (0.68, (-9, 2, -2)), (0.86, (-9, 1, -1)), (1, (0, 0, 0))])
    return {"breath": 1.1 * b, "look": look, "nod": nod, "tip": tip, "turn": look * 0.18, "to.L": on_thigh("L"), "to.R": on_thigh("R", 0.52 + 0.015 * b), "grip": (12, 14)}


def berbual(ph):
    b = math.sin(ph)
    up, wide, nod, look = keyed(ph, [(0, (0, 0, 0, 0)), (0.12, (0.85, 0.2, 2, -8)), (0.22, (1.0, 0.8, -2, -10)), (0.32, (0.8, 0.3, 4, -4)), (0.44, (1.0, 1.0, -1, 6)), (0.56, (0.85, 0.4, 3, 10)),
                                         (0.68, (0.95, 0.75, -2, 6)), (0.82, (0.0, 0.0, 3, 0)), (1, (0, 0, 0, 0))])
    front = hand_at("R", 0.17 + 0.09 * wide, -0.35 - 0.03 * wide, 0.36 + 0.07 * wide, (0.75, 0.35, -0.55), (-0.25 + 0.5 * wide, -0.9, 0.18 + 0.1 * wide), -18 - 30 * wide)
    return {"lean": 3 * up, "breath": 1.1 * b, "nod": nod, "look": look, "turn": look * 0.3, "to.L": on_thigh("L"), "to.R": mix(on_thigh("R"), front, up), "grip": (12, 12 + 12 * up)}


def minum(ph):
    b = math.sin(ph)
    up, nod, look = keyed(ph, [(0, (0, 0, 0)), (0.22, (0, 2, 10)), (0.36, (1, 2, 0)), (0.42, (1, -7, 0)), (0.52, (1, -9, 0)), (0.58, (1, 1, 0)), (0.72, (0, 2, -8)), (0.9, (0, 0, -4)), (1, (0, 0, 0))])
    drop = HIP - LEG["R"]["hip"].z
    lip = MOUTH + Vector((0, 0.0, drop))
    sip = (lip + Vector((-0.125, -0.085, -0.115)), Vector((-0.8, 0.0, -0.6)), Vector((0.66, 0.05, 0.62)), 10)
    return {"breath": 1.0 * b, "nod": nod, "look": look, "turn": look * 0.2, "to.L": on_thigh("L"), "to.R": mix(LAP["R"], sip, up), "grip": (12, 44)}


def jaga_api(ph):
    b = math.sin(ph)
    a = 3 * ph
    far = keyed(ph, [(0, (0,)), (0.12, (1,)), (0.72, (1,)), (0.86, (0,)), (1, (0,))])[0]
    stir = hand_at("R", 0.03 + 0.035 * math.cos(a) * far, -0.56 + 0.035 * math.sin(a) * far, 0.26, (0.8, 0.2, -0.5), (-0.1, -0.85, -0.5), 30)
    rest_ = hand_at("R", 0.11, -0.42, 0.24, (0.8, 0.3, -0.5), (-0.2, -0.9, -0.3), 40)
    return {"lean": 9 + 5 * far + 0.6 * b, "breath": 0.8 * b, "nod": 9 + 4 * far, "look": -4 + 3 * b, "to.L": on_thigh("L", 0.62), "to.R": mix(rest_, stir, far), "grip": (14, 56)}


CLIPS = {"Rest": (180, mendengar), "Chat": (180, berbual), "Sip": (210, minum), "Tend": (150, jaga_api)}
NAMES = [b.name for b in rig.data.bones]
PARENT = {b.name: b.parent.name if b.parent else None for b in rig.data.bones}


def fingers(grip):
    for s, g in zip(("L", "R"), grip):
        hq = (pb[f"hand.{s}"].matrix @ rest[f"hand.{s}"].inverted()).to_quaternion()
        set_world(f"finger.{s}", hq @ Quaternion(Vector(info["genggam"][s]), math.radians(g)))
    bpy.context.view_layer.update()


REC = {}
for name, (n, fn) in CLIPS.items():
    seq = []
    for f in range(n + 1):
        p = fn(2 * math.pi * (f % n) / n)
        sit(p)
        fingers(p["grip"])
        seq.append({b: pb[b].matrix.copy() for b in NAMES})
    REC[name] = seq

# ---------------------------------------------------------------- pose rehat baru = duduk; bentuk = kain yang disimulasikan
sit(BASE)
fingers((12, 12))
bpy.ops.pose.select_all(action="SELECT")
bpy.ops.pose.armature_apply(selected=False)
bpy.ops.object.mode_set(mode="OBJECT")
for o in MESHES:
    _, pos, lin, f, own = SHAPES[o.name.split(".")[0]]
    vi = np.empty(len(o.data.loops), int)
    o.data.loops.foreach_get("vertex_index", vi)
    nl = np.empty(len(o.data.loops) * 3, np.float32)
    o.data.attributes["arah"].data.foreach_get("vector", nl)
    m = np.array(to_rig @ o.matrix_world)
    back = np.linalg.inv(m)
    N = np.einsum("nij,nj->ni", lin[vi], nl.reshape(-1, 3) @ m[:3, :3].T)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    w = np.clip((f[vi, None] - 0.3) / 0.5, 0, 1)
    N = (N * (1 - w) + own[vi] * w) @ back[:3, :3].T
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    o.data.vertices.foreach_set("co", (pos @ back[:3, :3].T + back[:3, 3]).astype(np.float32).ravel())
    o.data.update()
    o.data.attributes.remove(o.data.attributes["arah"])
    o.data.normals_split_custom_set([tuple(v) for v in N])
    o.hide_viewport = False
    o.data.materials.clear()
new_rest = {b.name: b.matrix_local.copy() for b in rig.data.bones}
rig.animation_data_create()
rig.animation_data.action = None
for name, seq in REC.items():
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    prev = {}
    for f, M in enumerate(seq):
        for b in NAMES:
            if PARENT[b] is None or b.startswith(("thigh", "shin", "foot", "skirt")):
                continue
            q = PARENT[b]
            basis = (new_rest[q].inverted() @ new_rest[b]).inverted() @ (M[q].inverted() @ M[b])
            r_ = basis.to_quaternion()
            if b in prev and prev[b].dot(r_) < 0:
                r_.negate()
            prev[b] = r_
            pb[b].rotation_quaternion = r_
            pb[b].keyframe_insert("rotation_quaternion", frame=f + 1)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 1, act)
    rig.animation_data.action = None
for o in list(bpy.context.scene.objects):
    if o is not rig and o not in MESHES:
        bpy.data.objects.remove(o)
for o in MESHES:
    for m in o.modifiers:
        m.show_viewport = True
bpy.ops.export_scene.gltf(filepath=DST, export_format="GLB", export_materials="NONE", export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_skins=True, export_attributes=True)
print("eksport", DST, os.path.getsize(DST) // 1024, "KB")
