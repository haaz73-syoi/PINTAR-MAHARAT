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
SKIN_TREE = bvh([BODY])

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
            dark = step(0.046, 0.022, r)
            c = mix(c, (0.13, 0.115, 0.112), dark * 0.9)
            fur *= 1 - dark
    return c, fur


ALL = bvh([BODY] + [o for o in tack if not base(o.name).startswith(("Rumbai", "Jahitan", "Sulam"))])
paint(horse, ALL, horse_colour, 0.5)

# ---- rambut
hair, eyes = [], []
for m in EYES:
    for o in eye(SKIN_TREE, m, FACE + Vector((0, -1.1, 0)), 0.0275, (0.13, 0.115, 0.112), (0.05, 0.022, 0.009), EYE, FUR, HAIR, open_=(-36, 31), lash=0.014, sink=0.64):
        eyes.append(o)

for m in NOSE:
    eyes.append(nostril(SKIN_TREE, m, FACE + Vector((0, 0, 0.5)), 0.026, 0.014, SKIN, FUR))

WHITE, SILVER, ASH = (0.90, 0.87, 0.82), (0.74, 0.71, 0.67), (0.52, 0.49, 0.465)


def tone(dark=0.2):
    r = RNG.random()
    a = mix(SILVER, WHITE, RNG.random())
    return (mix(a, ASH, 0.55) if r < dark else mix(a, SILVER, 0.3)), (ASH if r < dark * 0.4 else a)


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
    c, d = along(lerp(0.0, 1.02, t))
    dorsal = Vector((0, -d.z, d.y))
    if dorsal.y < 0:
        dorsal = -dorsal
    hit = SKIN_TREE.ray_cast(c + dorsal * 0.8, -dorsal, 1.2)
    if hit[0] is not None:
        crest.append((hit[0], d, dorsal, t))
print("puncak leher:", len(crest), crest[0][0], crest[-1][0])
for p, d, up, t in crest:
    for k in range(9):
        s = -1 if RNG.random() < 0.5 else 1
        root = p + d * RNG.uniform(-0.012, 0.012) + Vector((s * RNG.uniform(0, 0.012), 0, 0)) - up * 0.006
        go = up * RNG.uniform(0.25, 0.75) + Vector((s * RNG.uniform(0.7, 1.2), 0, 0))
        length = RNG.uniform(0.36, 0.56) * lerp(0.42, 1.0, step(0, 0.32, t)) * (0.5 if k >= 7 else 1)
        pts, ac = strand(SKIN_TREE, root, go, length, fall=0.4, lift=0.010 + 0.0035 * k, steps=8, curl=0.022, drift=Vector((0, 0.16 + RNG.uniform(-0.12, 0.12), 0)))
        a, b = tone()
        hair.append(ribbon(pts, ac, RNG.uniform(0.035, 0.055), a, b, HAIR, taper=0.45, sway=length))
# jambul: dari antara telinga ke dahi
ears = [centre(o) for o in part("Telinga")]
poll = sum(ears, Vector()) / len(ears)
hit = SKIN_TREE.find_nearest(poll + Vector((0, -0.01, -0.02)))
for k in range(18):
    root = hit[0] + Vector((RNG.uniform(-0.028, 0.028), RNG.uniform(-0.01, 0.02), 0.0))
    go = FACE * 0.8 + Vector((RNG.uniform(-0.35, 0.35), 0, 0.55))
    length = RNG.uniform(0.2, 0.32)
    pts, ac = strand(SKIN_TREE, root, go, length, fall=0.3, lift=0.012 + 0.0008 * k, drift=FACE * 0.5, curl=0.012)
    a, b = tone()
    hair.append(ribbon(pts, ac, RNG.uniform(0.022, 0.034), a, b, HAIR, taper=0.55, sway=length * 0.7))
for o in hair:
    transfer(o)
for o in eyes:
    bind(o, ["head"])

# ekor: berkas rambut dari pangkal ekor ke atas buku lali
T0 = arm.bones["tail1"].head_local.copy()
hit = SKIN_TREE.find_nearest(T0)
dock = hit[0]
print("pangkal ekor", tuple(round(x, 2) for x in dock), "tulang", tuple(round(x, 2) for x in T0))
tail = []
for k in range(150):
    layer = k / 150
    a0 = RNG.uniform(-1, 1)
    up_dock = RNG.uniform(0, 1) ** 1.2
    root = dock + Vector((a0 * 0.022, 0.02 + 0.07 * up_dock, 0.012 - 0.09 * up_dock))
    go = Vector((a0 * 0.4, 1.0, 0.35 * (1 - up_dock)))
    length = RNG.uniform(0.85, 1.22) * lerp(1.0, 0.88, up_dock)
    pts, ac = strand(SKIN_TREE, root, go, length, fall=0.34, lift=0.02, steps=11, curl=0.05, drift=Vector((a0 * 0.05, 0.16 * RNG.random(), 0)))
    side = Vector((math.cos(k * 2.4), math.sin(k * 2.4), 0))
    a, b = tone(0.35)
    o = ribbon(pts, [side] * len(pts), RNG.uniform(0.045, 0.08), a, b, HAIR, taper=0.25, sway=length)
    tail.append(o)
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
