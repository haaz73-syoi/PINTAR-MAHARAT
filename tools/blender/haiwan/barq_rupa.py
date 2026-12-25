# Rupa Barq (dijalankan oleh barq.py selepas rupa.py): bulu coklat mahogani daripada warna pemilik
# ('Pigmen': belang muka, stoking putih, kaki gelap), surai dan ekor hitam yang beralun.
# Dengan --putih: bentuk dan rambut yang sama, warnanya putih bersih seperti kuda putih asal.
EYE = make_mat("Mata", 0.06, 0.0)
HAIR = make_mat("Kuda_Rambut" if PUTIH else "Barq_Rambut", 0.5, 0.0)      # bulu.ts: rambut hitam, kilau hangat
SKIN_TREE = bvh([BODY])
part = lambda *n: [o for o in horse if base(o.name).startswith(n)]
eye_mid = sum(EYES, Vector()) / len(EYES)
nose_mid = P(1.555, 0, 1.475)
FACE = (nose_mid - eye_mid).normalized()
SKIN = (0.021, 0.0135, 0.0125)
LID = (0.05, 0.02, 0.013)


def horse_colour(o, p, n):
    if o != BODY:
        nm, t = base(o.name), TINT[o][0]
        if nm.startswith("Telinga"):
            inner = step(0.3, 0.8, -n.y)
            return mix(TINT[o][0], TINT[o][-1], inner), 0.05
        if nm.startswith("Kuku"):
            ring = 0.5 + 0.5 * math.sin(p.z * 520 + noise(p * 30) * 2)
            return mix(t, (0.11, 0.075, 0.05), ring * 0.4), 0.0
        return t, 0.0
    c = PIG[KD.find(p)[1]]
    fur = 0.05
    q = p - eye_mid
    if q.length < 0.6:                  # muncung dan keliling mata: kulit, tanpa bulu
        fur *= 1 - step(0.2, 0.3, q.dot(FACE))
        for m in EYES:
            dark = step(0.05, 0.028, (p - m).length)
            c = mix(c, SKIN, dark * 0.8)
            fur *= 1 - dark
    return tuple(max(0.0, x) for x in c), fur


def tack_colour(o, p, n):
    return TINT[o][0], 0.0


if PUTIH:
    COAT, CREAM, GREY, SKIN, PINK = (0.84, 0.82, 0.785), (0.78, 0.73, 0.66), (0.50, 0.48, 0.47), (0.20, 0.185, 0.185), (0.42, 0.33, 0.31)
    LID = (0.115, 0.1, 0.097)
    HOOF_TOP = {o: max(v.co.z for v in o.data.vertices) for o in part("Kuku")}
    LONG = (nose_mid - eye_mid).length

    def horse_colour(o, p, n):
        nm = base(o.name)
        if nm.startswith("Telinga"):
            return mix(COAT, mix(PINK, SKIN, 0.35), step(0.3, 0.8, -n.y)), 0.05
        if nm.startswith("Kuku"):
            ring = 0.5 + 0.5 * math.sin(p.z * 520 + noise(p * 30) * 2)
            c = mix((0.27, 0.235, 0.21), (0.15, 0.13, 0.118), (HOOF_TOP[o] - p.z) / 0.09)
            return mix(c, (0.11, 0.095, 0.085), ring * 0.35), 0.0
        if nm.startswith(("Garis mulut", "Lubang hidung")):
            return (0.05, 0.042, 0.042), 0.0
        if nm.startswith(("Bibir", "Sayap hidung")):
            return mix(SKIN, PINK, 0.35), 0.0
        if o != BODY:
            return GREY, 0.0
        c, fur = mix(COAT, CREAM, mottle(p, 2.2) * 0.3), 0.05
        c = mix(c, GREY, step(0.32, 0.12, p.z) * 0.3)           # kelabu lembut di hujung kaki sahaja
        c = mix(c, CREAM, step(-0.5, -0.95, n.z) * 0.4)
        q = p - eye_mid
        if q.length < 0.75:
            face = step(0.3, 0.22, (q - FACE * q.dot(FACE)).length)
            dark = step(0.78, 1.2, q.dot(FACE) / LONG + (mottle(p, 26) - 0.5) * 0.14) * face
            c = mix(c, mix(SKIN, PINK, 0.22), dark * 0.9)
            fur *= 1 - dark
            for m in EYES:
                near = step(0.055, 0.03, (p - m).length)
                c = mix(c, (0.13, 0.115, 0.112), near * 0.75)
                fur *= 1 - near
        return c, fur

    def tack_colour(o, p, n):                   # alasnya biru tua seperti kuda putih asal
        return (0.012, 0.045, 0.075) if base(o.name).startswith("Alas") else TINT[o][0], 0.0


if PUTIH:
    # lekuk halus di belakang bahu kiri (tidak nampak pada bulu coklat, nampak seperti tompok pada bulu putih)
    DENT = Vector((0.311, -0.429, 1.229))
    soften(BODY, lambda p: step(0.1, 0.04, (p - DENT).length), times=30)
ALL = bvh([BODY] + [o for o in tack if base(o.name).startswith(("Alas", "Duduk", "Kepak", "Busur", "Penyandar"))])
paint(horse, ALL, horse_colour, 0.55)
paint(tack, ALL, tack_colour, 0.5)

hair, eyes = [], []
for m in EYES:
    eyes += eye(SKIN_TREE, m, FACE + Vector((0, -1.1, 0)), 0.034, LID, (0.075, 0.026, 0.009), EYE, FUR, HAIR,
                open_=(-46, 44), lash=0.013, sink=0.8, lashes=13, lash_mat=EYE)

# hitam pekat dengan kilau coklat tua, seperti lima warna surai dalam fail pemilik
INK = [(0.011, 0.007, 0.006), (0.019, 0.009, 0.008), (0.006, 0.005, 0.005), (0.034, 0.014, 0.011)]
GLINT = (0.067, 0.025, 0.015)


if PUTIH:
    INK = [(0.80, 0.785, 0.76), (0.86, 0.845, 0.82), (0.76, 0.745, 0.72), (0.90, 0.885, 0.86)]
    GLINT = (0.90, 0.885, 0.86)


def tone():
    a = INK[RNG.randrange(4)]
    return a, mix(a, GLINT, RNG.random() * 0.5)


path = [Vector(P(0.40, 0, 1.36)), Vector(P(0.60, 0, 1.40)), Vector(P(0.77, 0, 1.58)), Vector(P(0.92, 0, 1.76)), J["head"]]


def along(t):
    f = t * (len(path) - 1)
    i = min(int(f), len(path) - 2)
    return path[i].lerp(path[i + 1], f - i), (path[i + 1] - path[i]).normalized()


crest = []
for i in range(64):
    t = i / 63
    c, d = along(lerp(0.1, 1.0, t))
    up = Vector((0, -d.z, d.y))
    if up.y < 0:
        up = -up
    if up.z < 0.2:
        up = Vector((0, up.y, 0.2)).normalized()
    hit = SKIN_TREE.ray_cast(c + up * 0.8, -up, 1.2)
    if hit[0] is not None:
        crest.append((hit[0], d, up, t))
print("puncak leher:", len(crest), [round(x, 2) for x in crest[0][0]], [round(x, 2) for x in crest[-1][0]])
for p, d, up, t in crest:
    for s_ in (1, -1):
        for k in range(2):
            root = p + d * RNG.uniform(-0.01, 0.01) + Vector((s_ * (0.003 + 0.008 * k), 0, 0)) - up * 0.006
            go = up * (0.75 - 0.35 * k) + Vector((s_ * (0.75 + 0.3 * k), 0, 0))
            length = RNG.uniform(0.5, 0.66) * lerp(0.3, 1.0, step(0, 0.45, t)) * (0.78 if k else 1)
            hair += lock(SKIN_TREE, root, go, length, 4, 0.022, 0.034, 0.028, 0.36, t * 7.5 + RNG.uniform(-0.35, 0.35),
                         tone, HAIR, fall=0.36, lift=0.012, steps=11, drift=Vector((0, 0.2, 0)), layer=0.022 * (1 - k))
ears = [centre(o) for o in part("Telinga")]
poll = sum(ears, Vector()) / len(ears)
hit = SKIN_TREE.find_nearest(poll + Vector((0, -0.01, -0.06)))
for k in range(8):
    x = (k - 3.5) / 3.5
    root = hit[0] + Vector((x * 0.028, RNG.uniform(-0.008, 0.015), 0.0))
    go = FACE * 0.8 + Vector((x * 0.32, 0, 0.55))
    hair += lock(SKIN_TREE, root, go, RNG.uniform(0.2, 0.28) * (1 - 0.25 * abs(x)), 3, 0.012, 0.024, 0.009, 0.24, x * 1.2,
                 tone, HAIR, fall=0.3, lift=0.012, steps=8, drift=FACE * 0.5, taper=0.5)
hair = [merge(hair, "rambut")]
transfer(hair[0])
for o in eyes:
    bind(o, ["head"])

dock = SKIN_TREE.find_nearest(J["tail1"])[0]
print("pangkal ekor", [round(x, 2) for x in dock])
tail = []
for k in range(34):
    layer = k / 34
    a0 = math.sin(k * 2.4) * math.sqrt(layer)
    up_dock = RNG.uniform(0, 1) ** 1.2
    root = dock + Vector((a0 * 0.022, 0.02 + 0.07 * up_dock, 0.012 - 0.09 * up_dock))
    go = Vector((a0 * 0.35, 1.0, 0.35 * (1 - up_dock)))
    tail += lock(SKIN_TREE, root, go, RNG.uniform(0.95, 1.25) * lerp(1.0, 0.86, up_dock), 8, 0.036, 0.05, 0.042, 0.58,
                 a0 * 0.7 + RNG.uniform(-0.3, 0.3), tone, HAIR, fall=0.32, lift=0.02, steps=15,
                 drift=Vector((a0 * 0.07, 0.1 + 0.12 * RNG.random(), 0)), taper=0.3)
tail = merge(tail, "ekor")
Z = [J["tail1"].z, J["tail2"].z, J["tail3"].z]
g = {n: tail.vertex_groups.new(name=n) for n in ("tail1", "tail2", "tail3")}
for v in tail.data.vertices:
    z = v.co.z
    t = 0 if z > Z[0] else (Z[0] - z) / (Z[0] - Z[1]) if z > Z[1] else 1 + (Z[1] - z) / (Z[1] - Z[2]) if z > Z[2] else 2
    t = max(0.0, min(2.0, t - 0.35))
    i = min(int(t), 1)
    g[f"tail{i + 1}"].add([v.index], 1 - (t - i), "REPLACE")
    g[f"tail{i + 2}"].add([v.index], t - i, "REPLACE")
attach(tail)
horse += eyes + hair + [tail]
