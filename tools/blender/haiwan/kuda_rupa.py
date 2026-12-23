# Rupa kuda putih (dijalankan oleh kuda.py selepas rupa.py). Pemilik mahu kuda yang putih bersih dan
# licin berotot seperti model asalnya (23 Dis 2026): bulu pendek berkilat, muncung dan kuku kelabu lembut.
EYE = make_mat("Mata", 0.06, 0.0)
HAIR = make_mat("Kuda_Rambut", 0.55, 0.0)
part = lambda *n: [o for o in horse if base(o.name).startswith(n)]
EYES = [centre(o) for o in part("Mata")]
NOSE = [centre(o) for o in part("Lubang hidung")]
MOUTH = [v.co.copy() for o in part("Garis bibir") for v in o.data.vertices][::12]
HOOF_TOP = {o: max(v.co.z for v in o.data.vertices) for o in part("Kuku")}
KNEES = [arm.bones[f"low.{k}"].head_local for k in LEGS]
FETS = [arm.bones[f"foot.{k}"].head_local for k in LEGS]
nose_mid = sum(NOSE, Vector()) / 2
eye_mid = sum(EYES, Vector()) / 2
FACE = (nose_mid - eye_mid).normalized()          # dari mata ke hidung

for o in part("Mata", "Pupil", "Kelopak", "Surai", "Jambul", "Ekor", "Lubang hidung"):
    horse.remove(o)
    bpy.data.objects.remove(o, do_unlink=True)
# lipatan dada dan punggung yang terhasil bila pose menjulang diluruskan
soften(BODY, lambda p: step(0.85, 1.0, p.z) * step(0.32, 0.5, (p - eye_mid).length), times=2)
soften(BODY, lambda p: step(1.2, 1.35, p.z) * step(0.25, 0.45, p.y), times=30)


# dada dirampingkan (dari depan ia lebih lebar daripada kakinya); tali dada ikut sekali
def slim(p):
    return 1 - 0.17 * step(-0.12, -0.5, p.y) * step(0.8, 1.0, p.z) * step(1.75, 1.35, p.z)


for o in [BODY] + tack:
    for v in o.data.vertices:
        v.co.x *= slim(v.co)


# kaki bersendi: lutut, tulang kering yang halus, buku lali, bukan tiub sama besar
def joints(k):
    mid, z_f = arm.bones[f"low.{k}"].head_local.z, arm.bones[f"foot.{k}"].head_local.z
    if k.endswith("f"):
        top = [(mid + 0.36, 1.0), (mid + 0.13, 0.88), (mid + 0.01, 1.07), (mid - 0.06, 0.86)]
    else:
        top = [(mid + 0.32, 1.0), (mid + 0.13, 0.88), (mid, 1.05), (mid - 0.1, 0.84)]
    return top + [((mid + z_f) / 2, 0.7), (z_f + 0.055, 0.78), (z_f, 1.0), (z_f - 0.04, 0.84), (z_f - 0.08, 0.86)]


def bone_line(k, z):
    knee, fet = arm.bones[f"low.{k}"].head_local, arm.bones[f"foot.{k}"].head_local
    top = arm.bones[f"mid.{k}"].head_local
    a, b = (top, knee) if z > knee.z else (knee, fet)
    return a.lerp(b, max(0.0, min(1.0, (a.z - z) / (a.z - b.z))))


for k in LEGS:
    keys = joints(k)
    ids = {BODY.vertex_groups[f"{b}.{k}"].index for b in ("mid", "low", "foot")}
    leg = [(v, min(1.0, sum(g.weight for g in v.groups if g.group in ids))) for v in BODY.data.vertices]
    leg = [(v, w) for v, w in leg if w > 0.02 and v.co.z < keys[0][0]]
    mids = {}
    for i in range(0, 60):
        z = i * 0.02
        sl = [v.co for v, w in leg if abs(v.co.z - z) < 0.025 and w > 0.5]
        if len(sl) > 5:
            mids[i] = tuple((min(c[a] for c in sl) + max(c[a] for c in sl)) / 2 for a in (0, 1))
    mids = {i: tuple(sum(mids[j][a] for j in range(i - 3, i + 4) if j in mids) / sum(j in mids for j in range(i - 3, i + 4)) for a in (0, 1)) for i in mids}
    for v, w in leg:
        z = v.co.z
        f = keys[-1][1]
        for (z1, f1), (z0, f0) in zip(keys, keys[1:]):
            if z0 <= z <= z1:
                f = lerp(f0, f1, step(z0, z1, z))
        i = z / 0.02
        a, b = mids.get(int(i)), mids.get(int(i) + 1)
        if not a or not b:
            continue
        f = 1 + (f - 1) * w
        line = bone_line(k, z)
        for ax in (0, 1):
            m = lerp(a[ax], b[ax], i - int(i))
            # kaki depan: setiap keratan dibawa ke garis tulang supaya lutut dan tulang keringnya sebaris
            go = (line[ax] - m) * w * step(keys[0][0], keys[0][0] - 0.2, z) if k.endswith("f") and ax == 1 else 0
            v.co[ax] = m + go + (v.co[ax] - m) * f
BODY.data.update()
soften(BODY, lambda p: step(0.85, 0.7, p.z), times=5)
SKIN_TREE = bvh([BODY])


# kekang: tali dahi disambung ke tali pipi, tali rahang bertemu di bawah dagu, rivet melekat
def strap(line, width, name):
    pts, last = [], len(line) - 1
    for q in line:
        h, n, _, dist = SKIN_TREE.find_nearest(q)
        if (q - h).dot(n) < 0.012:
            q = h + n * 0.012
        pts.append(q)
    col = tuple(tack_colour[:3])
    vs, fs = [], []
    for i, q in enumerate(pts):
        d = (pts[min(i + 1, last)] - pts[max(i - 1, 0)]).normalized()
        _, n, _, _ = SKIN_TREE.find_nearest(q)
        n = (n - d * n.dot(d)).normalized()
        w = d.cross(n)
        vs += [q + w * width / 2 + n * 0.004, q - w * width / 2 + n * 0.004, q - w * width / 2 - n * 0.006, q + w * width / 2 - n * 0.006]
        if i:
            k = i * 4
            fs += [[k - 4 + j, k - 4 + (j + 1) % 4, k + (j + 1) % 4, k + j] for j in range(4)]
    o = new_mesh(name, vs, fs, [(*col, 0.0)] * len(vs), None, LEATHER)
    bind(o, ["head"])
    tack.append(o)


named = lambda n: [o for o in tack if base(o.name).startswith(n)]
brow = min(named("Tali rentas kepala"), key=lambda o: centre(o).z)
tack_colour = brow.data.color_attributes["Col"].data[0].color
front = min((v.co for v in brow.data.vertices if abs(v.co.x) < 0.04), key=lambda c: c.y).copy()
ends = []
for s_ in (1, -1):
    cheek = min(named("Tali pipi kulit"), key=lambda o: abs(centre(o).x - 0.12 * s_))
    ends.append(min((v.co for v in cheek.data.vertices), key=lambda c: abs(c.z - front.z + 0.045)).copy())
ctrl = front * 2 - (ends[0] + ends[1]) / 2
strap([ends[0] * (1 - t) ** 2 + ctrl * 2 * t * (1 - t) + ends[1] * t * t for t in (i / 16 for i in range(17))], 0.026, "tali_dahi")
tack.remove(brow)
bpy.data.objects.remove(brow, do_unlink=True)
jaw = []
for o in named("Tali bawah rahang"):
    vs = sorted((v.co.copy() for v in o.data.vertices), key=lambda c: c.z)[:4]
    jaw.append(sum(vs, Vector()) / 4)
strap([jaw[0].lerp(jaw[1], i / 6) for i in range(7)], 0.02, "tali_rahang")
hoofs = [centre(o) for o in part("Kuku")]
for o in named("Kepala paku"):          # paku ladam yang tercicir jauh dari kuku
    if min((centre(o) - h).length for h in hoofs) > 0.12:
        tack.remove(o)
        bpy.data.objects.remove(o, do_unlink=True)
for o in named("Rivet"):
    s_ = 1 if centre(o).x > 0 else -1
    for v in o.data.vertices:
        v.co.x -= 0.016 * s_

COAT, CREAM, GREY, SKIN, PINK = (0.84, 0.82, 0.785), (0.78, 0.73, 0.66), (0.50, 0.48, 0.47), (0.20, 0.185, 0.185), (0.42, 0.33, 0.31)


def horse_colour(o, p, n):
    nm = base(o.name)
    if nm.startswith("Garis bibir"):
        return (0.07, 0.058, 0.058), 0.0
    if nm.startswith("Kuku"):
        t = (HOOF_TOP[o] - p.z) / 0.09
        ring = 0.5 + 0.5 * math.sin(p.z * 520 + noise(p * 30) * 2)
        c = mix((0.27, 0.235, 0.21), (0.15, 0.13, 0.118), t)
        return mix(c, (0.11, 0.095, 0.085), ring * 0.35), 0.0
    if nm.startswith("Lurah telinga"):
        return mix(PINK, SKIN, 0.35), 0.0
    c = mix(COAT, CREAM, mottle(p, 2.2) * 0.3)
    fur = 0.05
    # kelabu yang sangat lembut di hujung kaki sahaja
    c = mix(c, GREY, step(0.32, 0.12, p.z) * 0.3)
    c = mix(c, CREAM, step(-0.5, -0.95, n.z) * 0.4)
    if (p - eye_mid).length < 0.75:
        q = p - eye_mid
        along = q.dot(FACE) / (nose_mid - eye_mid).length
        # hanya muka: dada dan leher juga berada di bawah garis mata
        face = step(0.27, 0.19, (q - FACE * q.dot(FACE)).length)
        dark = step(0.72, 1.06, along + (mottle(p, 26) - 0.5) * 0.12) * face
        c = mix(c, SKIN, dark * 0.9)
        fur *= 1 - dark
        near = min((p - m).length for m in MOUTH)
        c = mix(c, (0.10, 0.085, 0.085), step(0.022, 0.004, near) * 0.6)
        for m in NOSE:
            c = mix(c, PINK, step(0.05, 0.03, (p - m).length) * 0.2)
        for m in EYES:
            q = p - m
            r = math.sqrt((q.dot(FACE) / 1.35) ** 2 + (q - FACE * q.dot(FACE)).length_squared)
            dark = step(0.052, 0.03, r)
            c = mix(c, (0.13, 0.115, 0.112), dark * 0.75)
            fur *= 1 - dark
    return c, fur


ALL = bvh([BODY] + [o for o in tack if not base(o.name).startswith(("Rumbai", "Jahitan", "Sulam"))])
paint(horse, ALL, horse_colour, 0.5)

# ---- rambut
hair, eyes = [], []
for m in EYES:
    for o in eye(SKIN_TREE, m, FACE + Vector((0, -1.1, 0)), 0.0335, (0.115, 0.1, 0.097), (0.06, 0.027, 0.011), EYE, FUR, HAIR, open_=(-40, 34), lash=0.013, sink=0.66, lashes=17, lash_mat=EYE):
        eyes.append(o)

for m in NOSE:
    eyes.append(nostril(SKIN_TREE, m, FACE + Vector((0, 0, 0.5)), 0.026, 0.014, SKIN, FUR))

WHITE, SILVER, ASH = (0.90, 0.885, 0.86), (0.80, 0.785, 0.76), (0.64, 0.625, 0.60)


def tone():
    a = mix(SILVER, WHITE, RNG.random())
    return mix(a, ASH, 0.2 + RNG.random() * 0.2), mix(a, WHITE, 0.5)


# jambatan surai: dari belakang telinga ke bahu, di puncak leher
chain = [arm.bones[n].head_local.copy() for n in ("chest", "neck1", "neck2", "neck3", "head")]
path = [chain[1].lerp(chain[0], 0.25)] + chain[1:]


def along(t):
    f = t * (len(path) - 1)
    i = min(int(f), len(path) - 2)
    return path[i].lerp(path[i + 1], f - i), (path[i + 1] - path[i]).normalized()


crest = []
for i in range(64):
    t = i / 63
    c, d = along(lerp(0.1, 1.02, t))         # bermula di depan pelana
    dorsal = Vector((0, -d.z, d.y))
    if dorsal.y < 0:
        dorsal = -dorsal
    hit = SKIN_TREE.ray_cast(c + dorsal * 0.8, -dorsal, 1.2)
    if hit[0] is not None:
        crest.append((hit[0], d, dorsal, t))
print("puncak leher:", len(crest), crest[0][0], crest[-1][0])
# rumpun bersebelahan beralun hampir serentak (fasa ikut tempat), seperti rambut yang disikat
for i, (p, d, up, t) in enumerate(crest):
    for s_ in (1, -1):
        for k in range(2):
            root = p + d * RNG.uniform(-0.01, 0.01) + Vector((s_ * (0.003 + 0.008 * k), 0, 0)) - up * 0.006
            go = up * (0.75 - 0.35 * k) + Vector((s_ * (0.75 + 0.3 * k), 0, 0))
            length = RNG.uniform(0.52, 0.68) * lerp(0.3, 1.0, step(0, 0.45, t)) * (0.78 if k else 1)
            hair += lock(SKIN_TREE, root, go, length, 4, 0.022, 0.034, 0.028, 0.36, t * 7.5 + RNG.uniform(-0.35, 0.35), tone, HAIR,
                         fall=0.36, lift=0.012, steps=11, drift=Vector((0, 0.2, 0)), layer=0.022 * (1 - k))
# jambul: dari antara telinga ke dahi
ears = [centre(o) for o in part("Telinga")]
poll = sum(ears, Vector()) / len(ears)
hit = SKIN_TREE.find_nearest(poll + Vector((0, -0.01, -0.02)))
for k in range(8):
    x = (k - 3.5) / 3.5
    root = hit[0] + Vector((x * 0.028, RNG.uniform(-0.008, 0.015), 0.0))
    go = FACE * 0.8 + Vector((x * 0.32, 0, 0.55))
    hair += lock(SKIN_TREE, root, go, RNG.uniform(0.24, 0.32) * (1 - 0.25 * abs(x)), 3, 0.012, 0.026, 0.009, 0.24, x * 1.2, tone, HAIR,
                 fall=0.3, lift=0.012, steps=8, drift=FACE * 0.5, taper=0.5)
hair = [merge(hair, "rambut")]          # satu objek: berat disalin sekali sahaja
transfer(hair[0])
for o in eyes:
    bind(o, ["head"])

# ekor: berkas rambut dari pangkal ekor ke atas buku lali
T0 = arm.bones["tail1"].head_local.copy()
hit = SKIN_TREE.find_nearest(T0)
dock = hit[0]
print("pangkal ekor", tuple(round(x, 2) for x in dock), "tulang", tuple(round(x, 2) for x in T0))
tail = []
for k in range(34):
    layer = k / 34
    a0 = math.sin(k * 2.4) * math.sqrt(layer)
    up_dock = RNG.uniform(0, 1) ** 1.2
    root = dock + Vector((a0 * 0.022, 0.02 + 0.07 * up_dock, 0.012 - 0.09 * up_dock))
    go = Vector((a0 * 0.35, 1.0, 0.35 * (1 - up_dock)))
    length = RNG.uniform(0.95, 1.3) * lerp(1.0, 0.86, up_dock)
    made = lock(SKIN_TREE, root, go, length, 8, 0.036, 0.05, 0.042, 0.58, a0 * 0.7 + RNG.uniform(-0.3, 0.3), tone, HAIR,
                fall=0.32, lift=0.02, steps=15, drift=Vector((a0 * 0.07, 0.1 + 0.12 * RNG.random(), 0)), taper=0.3)
    # helaian dipusing sekeliling ekor supaya nampak bulat dari semua arah
    tail += made
tail = [merge(tail, "ekor")]
Z = [arm.bones[f"tail{i}"].head_local.z for i in (1, 2, 3)] + [arm.bones["tail3"].tail_local.z]
for o in tail:
    g = {n: o.vertex_groups.new(name=n) for n in BONES}
    for v in o.data.vertices:
        z = v.co.z
        t = 0 if z > Z[0] else (Z[0] - z) / (Z[0] - Z[1]) if z > Z[1] else 1 + (Z[1] - z) / (Z[1] - Z[2]) if z > Z[2] else 2
        t = max(0.0, min(2.0, t - 0.35))
        i = min(int(t), 1)
        g[f"tail{i + 1}"].add([v.index], 1 - (t - i), "REPLACE")
        g[f"tail{i + 2}"].add([v.index], t - i, "REPLACE")
    mod = o.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    o.parent = rig
horse += eyes + hair + tail
print("rambut", len(hair), "ekor", len(tail))
