"""RAWI: lelaki berihram untuk permainan: badan (badan.py) + izar dan rida' (kain.py) + muka, mata dan janggut pemilik.

Bahagian yang sama dengan warga lain (helaian janggut, bakar tekstur, tiga aras perincian) dijalankan terus daripada
../warga.py, yang tidak diubah; di sini hanya apa yang berbeza: kulit satu kepingan, rambut, kain ihram, tulang dan pemberat.

Guna: python -I model.py <Imran.blend> <folder npz> <nama> <keluar/> <saiz tekstur> tawaf|solat
Input: <folder>/<nama>-badan.npz, -izar.npz, -rida.npz (tawaf: bahu kanan terbuka) atau -tutup.npz (solat: kedua-dua bahu ditutup)
Output: keluar/ihram-<nama>-rangka.glb atau keluar/solat-<nama>-rangka.glb, .json, tekstur
"""
import os
import sys

BLEND, NPZ, NAMA, KELUAR, SAIZ, RUPA = sys.argv[1:7]
SINI = os.path.dirname(os.path.abspath(__file__))
WARGA = os.path.join(SINI, "..", "warga.py")
KOD = open(WARGA).read()
sys.argv = ["warga.py", BLEND, KELUAR, SAIZ, {"tawaf": "ihram", "solat": "solat"}[RUPA] + "-" + NAMA]


def bab(a, b=None, ganti=()):
    """Jalankan satu bahagian warga.py; `ganti` menukar beberapa baris di dalamnya."""
    i = KOD.index(a) if a else 0
    t = KOD[i:KOD.index(b, i + 1) if b else len(KOD)]
    for x, y in ganti:
        assert x in t, x
        t = t.replace(x, y)
    exec(compile("\n" * KOD[:i].count("\n") + t, WARGA, "exec"), globals())


bab(None, 'for o in list(bpy.data.objects):\n    if o.type in ("CAMERA"')  # buka fail, senarai bahagian
N = {k: np.load(os.path.join(NPZ, f"{NAMA}-{k}.npz")) for k in ("badan", "izar", "rida" if RUPA == "tawaf" else "tutup")}
Bd = N["badan"]
P0, W0, NAMES = Bd["P"], Bd["W"], [str(x) for x in Bd["tulang"]]
JM = {str(k): Vector(v) for k, v in zip(Bd["sendi_nama"], Bd["sendi"])}
WAIST_, HEM_ = float(Bd["pinggang"]), float(Bd["kelim"])
ss_ = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))  # noqa: E731
kulit = next(m for m in bpy.data.materials if m.name.startswith("Kulit •"))
kulit.use_fake_user = True
for o in list(bpy.data.objects):
    if not re.match(r"Mata • iris|Kening, misai", o.name):
        bpy.data.objects.remove(o, do_unlink=True)
for o in bpy.data.objects:
    o.parent = None if o.parent is None else o.parent
    o.matrix_world = Matrix.Translation((0, 0, -float(Bd["lantai"]))) @ o.matrix_world
bpy.context.view_layer.update()
eyes_ = [o for o in bpy.data.objects if o.name.startswith("Mata")]
ez = float(np.mean([(o.matrix_world @ Vector(c)).z for o in eyes_ for c in o.bound_box]))
ey = float(np.mean([(o.matrix_world @ Vector(c)).y for o in eyes_ for c in o.bound_box]))
hair_ = next(o for o in bpy.data.objects if o.name.startswith("Kening"))
hc = np.empty(len(hair_.data.color_attributes["Warna"].data) * 4)
hair_.data.color_attributes["Warna"].data.foreach_get("color", hc)
hc = hc.reshape(-1, 4)[:, :3].mean(0)


def mesh(name, V, F, mat, uv=None, warna=None):
    me = bpy.data.meshes.new(name)
    polys = [list(dict.fromkeys(f)) for f in np.asarray(F).tolist()]
    me.from_pydata(np.asarray(V).tolist(), [], polys)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if uv is not None:
        me.uv_layers.new(name="UV").data.foreach_set("uv", np.concatenate([np.asarray(q)[: len(p)] for q, p in zip(uv, polys)]).ravel())
    if warna is not None:
        a = me.attributes.new("Warna", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.concatenate([warna, np.ones((len(warna), 1))], 1).astype(np.float32).ravel())
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def halus(o, n):
    m = o.modifiers.new("halus", "SUBSURF")
    m.levels = m.render_levels = n


# ---------------------------------------------------------------- jari dirapatkan sedikit (badan asas membuka tangan)
FING = {}
for s in "LR":
    j = s.lower()
    w = W0[:, [NAMES.index(f"hand.{s}"), NAMES.index(f"finger.{s}")]].sum(1) > 0.5
    wr = np.array(JM[f"{j}-hand"])
    Q = P0[w] - wr
    al = np.array(JM[f"{j}-finger-3-4"]) - wr
    al /= np.linalg.norm(al)
    flat = Q - np.outer(Q @ al, al)
    wide_ = np.array(JM[f"{j}-finger-2-1"]) - np.array(JM[f"{j}-finger-5-1"])
    wide_ -= al * (wide_ @ al)
    wide_ /= np.linalg.norm(wide_)
    L_ = (Q @ al).max()
    t = np.clip((Q @ al / L_ - 0.40) / 0.45, 0, 1)
    mid_ = (np.array(JM[f"{j}-finger-3-1"]) - wr) @ wide_
    d = Q @ wide_ - mid_
    isjari = W0[w][:, NAMES.index(f"finger.{s}")]
    P0[w] = wr + Q - np.outer(d * t * 0.40 * isjari, wide_)
    # tapak tangan menghadap badan: genggam = hujung jari bergerak ke dalam
    if np.cross(wide_, al)[0] * (1 if s == "L" else -1) > 0:
        wide_ = -wide_
    knuckle = np.array(JM[f"{j}-finger-3-1"])
    FING[s] = {"head": Vector(knuckle), "tail": Vector(wr + al * L_), "al": Vector(al), "wr": Vector(wr), "L": L_, "axis": Vector(wide_)}

# ---------------------------------------------------------------- rambut pendek: garis rambut ikut sudut keliling kepala
kc = np.array([0, ey + 0.095, ez + 0.02])
sudut = np.degrees(np.abs(np.arctan2(P0[:, 0], -(P0[:, 1] - kc[1]))))
garis = np.interp(sudut, [0, 25, 42, 56, 66, 76, 84, 96, 112, 126, 145, 180], np.array([64, 62, 60, 44, 12, -14, 10, 42, 26, -22, -48, -54]) / 1000)
kep = W0[:, NAMES.index("head")] + W0[:, NAMES.index("neck")] > 0.6
rambut_w = np.where(kep & (P0[:, 2] > ez - 0.09), ss_(-0.007, 0.009, P0[:, 2] - ez - garis), 0)
warna = Bd["warna"].copy()
warna += (hc * 0.8 + warna * 0.12 - warna) * (rambut_w * 0.92)[:, None]


def bahan(name, base, rough, skala, kuat, beza):
    """Bahan ringkas: warna berbintik halus dan permukaan kasar halus."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = rough
    co = t.nodes.new("ShaderNodeTexCoord")
    n1, rm, bp = t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeValToRGB"), t.nodes.new("ShaderNodeBump")
    n1.inputs["Scale"].default_value, n1.inputs["Detail"].default_value = skala, 6
    rm.color_ramp.elements[0].position, rm.color_ramp.elements[1].position = 0.32, 0.68
    rm.color_ramp.elements[0].color = (*(np.array(base) * (1 - beza)), 1)
    rm.color_ramp.elements[1].color = (*(np.array(base) * (1 + beza * 0.4)), 1)
    bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = kuat, 0.0016
    t.links.new(co.outputs["Object"], n1.inputs["Vector"])
    t.links.new(n1.outputs[0], rm.inputs[0])
    t.links.new(rm.outputs[0], b.inputs["Base Color"])
    t.links.new(n1.outputs[0], bp.inputs["Height"])
    t.links.new(bp.outputs[0], b.inputs["Normal"])
    return m


putih = bahan("Ihram • jubah", (0.78, 0.755, 0.70), 0.94, 150, 0.35, 0.06)
bulu = bahan("Bulu • kepala", hc * 0.9, 0.85, 420, 1.0, 0.55)
Fb = Bd["F"]
skin = mesh("Kulit badan", P0, Fb, kulit, Bd["UV"], warna)
halus(skin, 2)
nrm0 = np.array([v.normal for v in skin.data.vertices])
fk = Fb[(rambut_w[Fb] > 0.25).all(1)]
idk, inv = np.unique(fk, return_inverse=True)
kap = mesh("Rambut kepala", P0[idk] + nrm0[idk] * (0.0004 + 0.0052 * ss_(0.3, 1.0, rambut_w[idk]))[:, None], inv.reshape(-1, 4), bulu)
halus(kap, 2)


def grid(X):
    nu, nv = X.shape[:2]
    i = np.arange(nu * nv).reshape(nu, nv)
    return X.reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)


kain = {}
HELAI = [("Izar", N["izar"]["X"])] + ([("Rida", N["rida"]["X"])] if RUPA == "tawaf" else [("Rida bahu kiri", N["tutup"]["X"]), ("Rida bahu kanan", N["tutup"]["X2"])])
for name, X in HELAI:
    V_, F_ = grid(X)
    lu = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=2).mean(1))])
    lv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(X, axis=1), axis=2).mean(0))])
    uvv = np.stack(np.meshgrid(lu, lv, indexing="ij"), -1).reshape(-1, 2)
    kain[name] = mesh(name, V_, F_, putih, uvv[F_])
    halus(kain[name], 1)
ridas = [o for n_, o in kain.items() if n_ != "Izar"]
KAIN = re.compile("Izar|Rida|Kulit badan")  # UV sendiri dikekalkan
high = [hair_] + eyes_ + [skin, kap] + list(kain.values())
for o, g_, n_ in [(hair_, "rambut", 0)] + [(o, "mata", 420) for o in eyes_] + [(skin, "kepala", 15000), (kap, "rambut", 700), (kain["Izar"], "luar", 2600)] + [(o, "selendang", 5200 if len(ridas) == 1 else 3600) for o in ridas]:
    o["g"], o["n"] = g_, n_
bab("dg = bpy.context.evaluated_depsgraph_get()\ntris", "# ---------------------------------------------------------------- UV")

# ---------------------------------------------------------------- kulit yang jauh di bawah kain dibuang
VK, FK, tepi = [], [], []
for name, X in HELAI:
    v_, f_ = grid(X)
    n_ = sum(len(q) for q in VK)
    VK.append(v_)
    FK += (f_ + n_).tolist()
    tepi += [X[:, 0], X[:, -1], X[-1]] + ([X[0]] if name == "Izar" else [])
bvh = BVHTree.FromPolygons(np.concatenate(VK).tolist(), FK)
tepi = np.concatenate(tepi)
rim = KDTree(len(tepi))
for i, p in enumerate(tepi):
    rim.insert(p, i)
rim.balance()
sk = next(o for o in low if o["src"] == "Kulit badan")
kena = np.array([any(bvh.ray_cast(v.co + v.normal * 0.0005, (v.normal + Vector((0, 0, z))).normalized(), 0.12)[0] is not None for z in (0,)) and rim.find(v.co)[2] > 0.048 for v in sk.data.vertices])
bm = bmesh.new()
bm.from_mesh(sk.data)
bm.faces.ensure_lookup_table()
bad = [f for f in bm.faces if all(kena[v.index] for v in f.verts)]
bmesh.ops.delete(bm, geom=bad, context="FACES")
bm.to_mesh(sk.data)
bm.free()
say("kulit di bawah kain dibuang", len(bad), "baki", tris(sk.data))

# ---------------------------------------------------------------- helaian rambut pendek di atas kepala
rng = np.random.default_rng(7)
tri_ = np.concatenate([fk[:, [0, 1, 2]], fk[:, [0, 2, 3]]])
ar = np.linalg.norm(np.cross(P0[tri_[:, 1]] - P0[tri_[:, 0]], P0[tri_[:, 2]] - P0[tri_[:, 0]]), axis=1) * (1 + 2.2 * (rambut_w[tri_].min(1) < 0.98))
NR = 1100
pick_ = rng.choice(len(tri_), NR, p=ar / ar.sum())
bc = rng.dirichlet((1, 1, 1), NR)
akar = (P0[tri_[pick_]] * bc[..., None]).sum(1)
nn = (nrm0[tri_[pick_]] * bc[..., None]).sum(1)
nn /= np.linalg.norm(nn, axis=1, keepdims=True)
puncak = np.array([0.012, kc[1] + 0.035, P0[idk][:, 2].max()])
arah_ = akar - puncak
arah_ -= nn * (arah_ * nn).sum(1, keepdims=True)
arah_ /= np.linalg.norm(arah_, axis=1, keepdims=True) + 1e-6
arah_ += rng.normal(0, 0.25, arah_.shape)
pj = rng.uniform(0.008, 0.013, NR)[:, None]
q0 = akar + nn * 0.002
q1 = q0 + (arah_ * 0.75 + nn * 0.60) * pj * 0.55
q2 = q1 + (arah_ * 0.95 + nn * 0.10) * pj * 0.55
R3 = np.stack([q0, q1, q2], 1)
sd_ = np.cross(arah_, nn)
sd_ /= np.linalg.norm(sd_, axis=1, keepdims=True)
wd = np.array([0.0011, 0.0010, 0.0003])[None, :, None]
rv = np.stack([R3 - sd_[:, None] * wd, R3 + sd_[:, None] * wd], 2).reshape(-1, 3)
rf = [f for i in range(NR) for f in ((i * 6, i * 6 + 1, i * 6 + 3, i * 6 + 2), (i * 6 + 2, i * 6 + 3, i * 6 + 5, i * 6 + 4))]
n_lama = len(ribbons.data.polygons)
only(ribbons)
r2 = mesh("R rambut kepala", rv, rf, bulu)
r2.data.uv_layers.new(name="UV")
r2.select_set(True)
bpy.context.view_layer.objects.active = ribbons
bpy.ops.object.join()
ribbons = bpy.context.view_layer.objects.active
hair_n = np.concatenate([hair_n, np.repeat(np.repeat(nn, 3, 0), 2, 0)])

# ---------------------------------------------------------------- UV
bab("WEIGHT = {", 'robe = find("Jubah")')
WEIGHT.update(luar=1.0, selendang=1.0, rambut=1.5)
for o in low:
    if not KAIN.match(o["src"]):
        smart_uv(o)
# kulit: setiap pulau peta asal dibesarkan ikut kepentingannya (muka paling halus)
me = sk.data
uvd = me.uv_layers["UV"].data
par = {}


def cari(a):
    while par.setdefault(a, a) != a:
        par[a] = par[par[a]]
        a = par[a]
    return a


kunci = lambda li: (me.loops[li].vertex_index, round(uvd[li].uv.x, 5), round(uvd[li].uv.y, 5))  # noqa: E731
for p in me.polygons:
    ks = [kunci(li) for li in p.loop_indices]
    for a, b in zip(ks, ks[1:]):
        par[cari(a)] = cari(b)
pulau = {}
for p in me.polygons:
    pulau.setdefault(cari(kunci(p.loop_indices[0])), []).append(p)
tot3 = totw = 0
for ps in pulau.values():
    a3 = sum(p.area for p in ps)
    a2 = 0.0
    for p in ps:
        q = [uvd[i].uv for i in p.loop_indices]
        a2 += abs(sum(q[i].x * q[(i + 1) % len(q)].y - q[(i + 1) % len(q)].x * q[i].y for i in range(len(q)))) / 2
    z_ = sum(p.center.z * p.area for p in ps) / a3
    w_ = 2.3 if z_ > ez - 0.12 else 0.9
    f = math.sqrt(a3 / max(a2, 1e-12)) * w_
    tot3, totw = tot3 + a3, totw + a3 * w_ * w_
    for p in ps:
        for li in p.loop_indices:
            uvd[li].uv = uvd[li].uv * f
WEIGHT["kepala"] = math.sqrt(totw / tot3)
say("pulau UV kulit", len(pulau))
RAPAT = '(g in ("selendang", "luar", "rambut", "kepala"))'
bab("# skala setiap bahagian", "# ---------------------------------------------------------------- jari", [
    ('WANITA and g in ("serban", "anak", "purdah")', RAPAT),
])
ruv = ribbons.data.uv_layers["UV"].data
for i in range(NR):
    x_ = (int(rng.integers(0, SW * 3 // 4)) + 0.5) / SW
    for li in range((n_lama + i * 2) * 4, (n_lama + i * 2 + 2) * 4):
        ruv[li].uv = (x_, STRIP * 0.45)

# ---------------------------------------------------------------- rangka
allv = [v.co for o in low for v in o.data.vertices]
TALL, FLOOR = max(c.z for c in allv), min(c.z for c in allv)
body_y = JM["spine-3"].y - 0.012
WAIST, hem = WAIST_, HEM_
J = {"hips": Vector((0, body_y, JM["l-upper-leg"].z + 0.015)), "spine": Vector((0, body_y, JM["spine-4"].z)), "chest": Vector((0, body_y + 0.012, JM["spine-2"].z)),
     "neck": JM["neck"], "head": JM["head"], "head_end": Vector((0, body_y, TALL))}
arm_data = bpy.data.armatures.new("WargaRig")
rig = new_obj("WargaRig", arm_data)
only(rig)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def bone(name, head, tail, parent=None, connect=False):
    b = eb.new(name)
    b.head, b.tail = Vector(head), Vector(tail)
    if parent:
        b.parent, b.use_connect = eb[parent], connect


for a, b, p in (("hips", "spine", None), ("spine", "chest", "hips"), ("chest", "neck", "spine"), ("neck", "head", "chest"), ("head", "head_end", "neck")):
    bone(a, J[a], J[b], p, p is not None)
for s in "LR":
    j = s.lower()
    bone(f"shoulder.{s}", JM[f"{j}-clavicle"], JM[f"{j}-shoulder"], "chest")
    bone(f"upperarm.{s}", JM[f"{j}-shoulder"], JM[f"{j}-elbow"], f"shoulder.{s}", True)
    bone(f"forearm.{s}", JM[f"{j}-elbow"], JM[f"{j}-hand"], f"upperarm.{s}", True)
    bone(f"hand.{s}", JM[f"{j}-hand"], FING[s]["head"], f"forearm.{s}", True)
    bone(f"finger.{s}", FING[s]["head"], FING[s]["tail"], f"hand.{s}")
    toe = Vector((JM[f"{j}-ankle"].x, JM[f"{j}-toe-1-1"].y - 0.05, 0.02))
    bone(f"thigh.{s}", JM[f"{j}-upper-leg"], JM[f"{j}-knee"], "hips")
    bone(f"shin.{s}", JM[f"{j}-knee"], JM[f"{j}-ankle"], f"thigh.{s}", True)
    bone(f"foot.{s}", JM[f"{j}-ankle"], toe, f"shin.{s}", True)
for b in eb:
    b.roll = 0
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- pemberat
ix = {n_: i for i, n_ in enumerate(NAMES)}


def pokok(m):
    t = KDTree(int(m.sum()))
    for i in np.nonzero(m)[0]:
        t.insert(P0[i], int(i))
    t.balance()
    return t


def dekat(t, c, k=4):
    r = t.find_n(c, k)
    w_ = np.array([1 / (d_ + 1e-4) ** 2 for _, _, d_ in r])
    return (W0[[i for _, i, _ in r]] * w_[:, None]).sum(0) / w_.sum(), r[0][2]


tangan = lambda s: W0[:, [ix[f"{b}.{s}"] for b in ("upperarm", "forearm", "hand", "finger")]].sum(1)  # noqa: E731
semua = pokok(np.ones(len(P0), bool))
batang = pokok((tangan("L") < 0.5) & (tangan("R") < 0.5) & (P0[:, 2] > WAIST - 0.06))
lengan_ = {s: pokok((tangan(s) >= 0.5) & (P0[:, 2] > JM["l-elbow"].z)) for s in "LR"}
hz, kz = JM["l-upper-leg"].z, JM["l-knee"].z


def izar_w(c):
    """Kain di bawah pinggang: pinggul, kemudian kedua-dua paha dan betis; di tengah, purata kiri dan kanan."""
    w_ = np.zeros(len(NAMES))
    kaki = float(ss_(hz + 0.02, hz - 0.20, c.z))
    btis = float(ss_(kz + 0.10, kz - 0.10, c.z)) * 0.85
    kiri = float(ss_(-0.13, 0.13, c.x))
    a = float(ss_(WAIST - 0.12, WAIST + 0.03, c.z))
    w_[ix["hips"]], w_[ix["spine"]] = (1 - kaki) * (1 - 0.5 * a), (1 - kaki) * 0.5 * a
    for s, f in (("L", kiri), ("R", 1 - kiri)):
        w_[ix[f"thigh.{s}"]], w_[ix[f"shin.{s}"]] = kaki * f * (1 - btis), kaki * f * btis
    return w_


def rida_w(c, s):
    """Rida': ikut badan, dan sebahagiannya ikut lengan di bahu `s` tempat kain itu bertumpu."""
    b, db = dekat(batang, c, 6)
    l_, dl = dekat(lengan_[s], c, 6)
    f = float(ss_(-0.035, 0.035, db - dl)) * 0.8
    w_ = b * (1 - f) + l_ * f
    k = float(ss_(WAIST + 0.06, WAIST - 0.06, c.z))
    return w_ * (1 - k) + izar_w(c) * k


def licin(o, W_, n_):
    E = np.array([e.vertices for e in o.data.edges])
    deg = np.maximum(np.bincount(E.ravel(), minlength=len(W_))[:, None], 1)
    for _ in range(n_):
        s_ = np.zeros_like(W_)
        np.add.at(s_, E[:, 0], W_[E[:, 1]])
        np.add.at(s_, E[:, 1], W_[E[:, 0]])
        W_ = 0.5 * W_ + 0.5 * s_ / deg
    return W_


kepala_ = np.eye(len(NAMES))[ix["head"]]
for o in low + [ribbons]:
    n_ = o["src"]
    if n_ == "Kulit badan":
        W_ = np.array([dekat(semua, v.co)[0] for v in o.data.vertices])
    elif n_ == "Izar":
        W_ = np.array([izar_w(v.co) for v in o.data.vertices])
    elif n_.startswith("Rida"):
        W_ = licin(o, np.array([rida_w(v.co, "R" if "kanan" in n_ else "L") for v in o.data.vertices]), 12)
    else:
        W_ = np.tile(kepala_, (len(o.data.vertices), 1))
    vg = [o.vertex_groups.new(name=k) for k in NAMES]
    for i, w_ in enumerate(W_):
        t4 = np.argsort(-w_)[:4]
        tt = w_[t4].sum()
        for k in t4:
            if w_[k] > 0.004:
                vg[k].add([i], w_[k] / tt, "REPLACE")
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.hide_render = False
    for a in [a.name for a in o.data.attributes if a.name == "Warna"]:
        o.data.attributes.remove(o.data.attributes[a])
ring_r = {}
bab("# ---------------------------------------------------------------- tiga aras perincian", None, [
    ("v[lay].length > 0.5 and v.co.z < eye_z", "v[lay].length > 0.5 and not (eye_z < v.co.z < eye_z + 0.032 and v.co.y < eye_y + 0.03)"),
])
