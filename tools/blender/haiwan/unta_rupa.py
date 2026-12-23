# Rupa unta Arab (dijalankan oleh unta.py selepas rupa.py): satu bonggol, bulu pasir, lebih gelap dan
# panjang pada bonggol, tengkuk dan bawah leher; kaki bersendi jelas; tapak lebar berjari dua.
ONE = vc_material("Unta", 0.85)
KIT = vc_material("Unta_Kit", 0.78)
EYE = vc_material("Mata", 0.06)
HAIR = vc_material("Unta_Rambut", 0.6)
part = lambda *n: [o for o in parts["body"] if o != BODY and base(o.name).startswith(n)]
EYES = [centre(o) for o in part("Mata berkilau")]
NOSE = [centre(o) for o in part("Lubang hidung")]
LIPS = [centre(o) for o in part("Bibir berbelah")]
print("mata", EYES, "hidung", NOSE, "bibir", LIPS)
eye_mid = sum(EYES, Vector()) / len(EYES)
SNOUT = arm.bones["head"].tail_local.copy()
FACE = (SNOUT - eye_mid)
FACE.x = 0
FLEN = FACE.length
FACE.normalize()


def drop_parts(objs):
    for o in objs:
        parts["body"].remove(o)
        bpy.data.objects.remove(o, do_unlink=True)


drop_parts(part("Mata berkilau", "Iris", "Pupil", "Pantulan", "Garis bulu mata", "Lubang hidung", "Kelopak tebal",
                "Piawai cahaya", "Bibir berbelah", "Rumbai ekor"))

# telinga unta kecil: kecilkan ke arah pangkalnya
for o in part("Telinga", "Dalam telinga"):
    c = centre(o)
    lowest = min((v.co for v in o.data.vertices), key=lambda q: q.z).copy()
    for v in o.data.vertices:
        d = v.co - lowest
        v.co = lowest + Vector((d.x * 0.72, d.y * 0.66, d.z * 0.62)) - Vector((0, 0, 0.008))

# ---- kaki: tiub dijadikan kaki bersendi (lutut dan buku lali timbul, tulang kering ramping)
PROFILE = {"mid": [(0, 1.0), (0.25, 1.12), (0.55, 1.0), (0.8, 0.9), (1, 1.14)],
           "low": [(0, 1.14), (0.14, 1.06), (0.35, 0.84), (0.7, 0.8), (0.88, 0.92), (1, 1.1)]}


def profile(seg, t):
    q = PROFILE[seg]
    for (a, x), (b, y) in zip(q, q[1:]):
        if t <= b:
            return lerp(x, y, step(a, b, t))
    return q[-1][1]


SEGS = [(seg, k, arm.bones[f"{seg}.{k}"].head_local.copy(), arm.bones[f"{seg}.{k}"].tail_local.copy())
        for k in LEGS for seg in ("mid", "low")]
for v in BODY.data.vertices:
    p = v.co
    if p.z > 1.09 or p.z < 0.1:
        continue
    best = min(SEGS, key=lambda s: seg_dist(p, s[2], s[3]))
    seg, k, a, b = best
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    c = a + ab * t
    f = lerp(profile(seg, t), 1.0, step(0.86, 1.06, p.z))
    d = p - c
    # tulang kering unta leper di sisi: dalam lebih lebar daripada lebarnya
    v.co = c + Vector((d.x * f * lerp(0.86, 1.0, step(0.8, 1.05, p.z)), d.y * f, d.z))

# hujung kaki turun ke tapak dan melebar sedikit
Z0 = min(v.co.z for v in BODY.data.vertices)
for v in BODY.data.vertices:
    if v.co.z < Z0 + 0.09:
        k = min(LEGS, key=lambda k: (arm.bones[f"foot.{k}"].head_local.xy - v.co.xy).length)
        c = arm.bones[f"foot.{k}"].head_local
        h = 1 - (v.co.z - Z0) / 0.09
        w = 1 + 0.3 * h * h
        v.co = Vector((c.x + (v.co.x - c.x) * w, c.y + (v.co.y - c.y) * w - 0.03 * h, lerp(v.co.z, 0.045, h)))


def toe_in(c):
    """Rapatkan dua jari ke tengah tapak supaya menjadi satu tapak lebar yang berbelah."""
    f = min(LEGS, key=lambda k: (arm.bones[f"foot.{k}"].tail_local - c).length)
    return (c.x - arm.bones[f"foot.{f}"].tail_local.x) * 0.22


# tapak: dua jari lebar dan leper, bukan bebola
for o in part("Jari kaki", "Kuku kecil"):
    c = centre(o)
    low = min(v.co.z for v in o.data.vertices)
    nail = base(o.name).startswith("Kuku")
    for v in o.data.vertices:
        d = v.co - c
        if nail:
            v.co = c + d * 0.62 + Vector((0, 0.012, -0.012))
        else:
            z = (v.co.z - low)
            v.co = Vector((c.x + d.x * 1.12 - toe_in(c), c.y + d.y * 1.1, 0.004 + max(0.0, z - 0.042) * 0.98))   # tapak rata, atas melengkung
SKIN_TREE = bvh([BODY] + part("Bibir", "Muncung"))

SAND, PALE, BROWN, DARK, MUZZLE, CALLUS = ((0.55, 0.36, 0.195), (0.66, 0.49, 0.31), (0.30, 0.168, 0.08), (0.085, 0.045, 0.024),
                                          (0.40, 0.29, 0.205), (0.11, 0.075, 0.052))
NECK = [arm.bones[n].head_local.copy() for n in ("neck1", "neck2", "neck3", "head")]
KNEES = [arm.bones[f"low.{k}"].head_local.copy() + Vector((0, -0.05 if k.endswith("f") else 0.05, 0)) for k in LEGS]
TOP = max(v.co.z for v in BODY.data.vertices if abs(v.co.y - HUMP.y) < 0.2)


def neck_at(p):
    """(jarak dari paksi leher, 0..1 sepanjang leher, arah belakang tengkuk)."""
    best = (9, 0, Vector((0, 1, 0)))
    for i in range(3):
        a, b = NECK[i], NECK[i + 1]
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        d = (a + ab * t - p).length
        if d < best[0]:
            u = ab.normalized()
            best = (d, (i + t) / 3, Vector((0, u.z, -u.y)))
    return best


def camel_colour(o, p, n):
    nm = base(o.name)
    if o in HALTER_COL:
        return HALTER_COL[o], 0.0
    if nm.startswith("Kuku"):
        return (0.05, 0.034, 0.025), 0.0
    m = mottle(p, 3.0)
    c = mix(SAND, PALE, m * 0.5)
    c = mix(c, BROWN, step(0.5, 0.8, mottle(p, 7, 9.0)) * 0.2)
    fur = 0.17
    # bawah badan dan sebelah dalam kaki pucat
    c = mix(c, PALE, step(-0.2, -0.9, n.z) * 0.5 * step(0.7, 1.0, p.z))
    # bonggol: puncak gelap, bulu panjang
    if abs(p.y - HUMP.y) < 0.75 and p.z > 1.35:
        h = step(TOP - 0.42, TOP - 0.03, p.z + (m - 0.5) * 0.16)
        c = mix(c, BROWN, h * 0.72)
        fur = max(fur, lerp(0.17, 0.62, h))
    # leher: tengkuk gelap, janggut leher panjang di bawah
    d, t, back = neck_at(p)
    if d < 0.34 and p.y < NECK[0].y + 0.12:
        side = n.dot(back)
        w = step(0.34, 0.26, d)
        c = mix(c, BROWN, w * step(0.45, 0.95, side + (m - 0.5) * 0.3) * 0.62)
        under = step(-0.35, -0.85, side) * w * step(1.02, 0.8, t)
        c = mix(c, BROWN, under * 0.5)
        fur = max(fur, 0.17 + 0.5 * under, 0.17 + 0.25 * w * step(0.5, 0.95, side))
    # bahu atas
    sh = step(1.32, 1.5, p.z) * step(0.3, 0.05, abs(p.y - arm.bones["chest"].tail_local.y - 0.1)) * step(0.2, 0.7, n.z)
    c = mix(c, BROWN, sh * 0.4)
    fur = max(fur, 0.17 + 0.3 * sh)
    # kaki pendek bulunya, kalus gelap di lutut
    leg = step(1.0, 0.72, p.z)
    fur = lerp(fur, 0.06, leg)
    c = mix(c, PALE, leg * 0.3)
    for k in KNEES:
        c = mix(c, CALLUS, step(0.085, 0.03, (p - k).length + (m - 0.5) * 0.03) * 0.75)
    if p.z < 0.14:
        c = mix(c, (0.20, 0.135, 0.09), step(0.12, 0.03, p.z) * 0.8)
        fur = 0.0 if p.z < 0.06 else 0.03
    # muka
    q = p - eye_mid
    along = q.dot(FACE) / FLEN
    if q.length < 0.6 and (q - FACE * q.dot(FACE)).length < 0.24:
        fur = min(fur, 0.055) if along > -0.25 else fur
        c = mix(c, MUZZLE, step(0.55, 0.95, along + (m - 0.5) * 0.2) * 0.8)
        c = mix(c, PALE, step(0.2, 0.5, along) * step(0.95, 0.6, along) * 0.3)
        fur *= 1 - step(0.75, 1.0, along) * 0.7
        for e in LIPS:
            c = mix(c, DARK, step(0.055, 0.012, (p - e).length) * 0.6)
        for e in NOSE:
            c = mix(c, (0.09, 0.055, 0.04), step(0.05, 0.015, (p - e).length) * 0.8)
        for e in EYES:
            r_ = (p - e).length + (mottle(p, 30) - 0.5) * 0.012
            c = mix(c, PALE, step(0.10, 0.06, r_) * 0.5)
            c = mix(c, (0.05, 0.03, 0.02), step(0.055, 0.028, r_) * 0.85)
            fur *= 1 - step(0.06, 0.035, r_)
    if nm.startswith("Ekor"):
        fur = 0.2
    return c, fur


HALTER_COL = {o: tuple(base_colour(o.data.materials[0])) for o in parts["body"] if base(o.name) in HALTER}
paint(parts["body"], bvh(parts["body"]), camel_colour, 0.6)
for o in parts["body"]:
    o.data.materials.clear()
    o.data.materials.append(ONE)
    for f in o.data.polygons:
        f.material_index = 0
        f.use_smooth = True

extra = []
for m in EYES:
    extra += eye(SKIN_TREE, m, Vector((0, -1, -0.18)), 0.034, (0.15, 0.092, 0.056), (0.05, 0.021, 0.008), EYE, ONE, HAIR,
                 open_=(-42, 30), lash=0.021, sink=0.58)
for m in NOSE:
    extra.append(nostril(SKIN_TREE, m, FACE + Vector((0, 0, 0.6)), 0.036, 0.011, (0.10, 0.062, 0.045), ONE, 0.6))
for o in extra:
    bind(o, ["head"])


def camel_hair(root, go, length, lift, width, lo, hi, group, drift=None, fall=0.45):
    pts, ac = strand(SKIN_TREE, root, go, length, fall=fall, lift=lift, steps=5, drift=drift)
    a = mix(lo, hi, RNG.random())
    o = ribbon(pts, ac, width, mix(a, lo, 0.4), mix(a, hi, 0.35), HAIR, taper=0.4, sway=length * 1.3)
    bind(o, group, per_vertex=False)
    extra.append(o)


# janggut leher: di garis bawah leher; jambul di puncak bonggol dan ubun-ubun
for i in range(70):
    t = RNG.uniform(0.02, 0.72)
    j = min(int(t * 3), 2)
    a, b = NECK[j], NECK[j + 1]
    c = a.lerp(b, t * 3 - j)
    u = (b - a).normalized()
    front = Vector((0, -u.z, u.y))
    hit = SKIN_TREE.ray_cast(c + front * 0.6 + Vector((RNG.gauss(0, 0.035), 0, 0)), -front, 0.7)
    if hit[0] is None or hit[0].y < eye_mid.y + 0.02:
        continue
    camel_hair(hit[0] - front * 0.006, front * 0.55 + Vector((RNG.uniform(-0.5, 0.5), 0, -0.4)), RNG.uniform(0.09, 0.16) * lerp(1.15, 0.7, t), 0.008,
               RNG.uniform(0.035, 0.06), mix(DARK, BROWN, 0.6), mix(BROWN, SAND, 0.45), [f"neck{j + 1}"])
for i in range(46):
    a = RNG.uniform(0, 6.28)
    q = math.sqrt(RNG.random())
    hit = SKIN_TREE.ray_cast(Vector((math.cos(a) * 0.1 * q, HUMP.y + math.sin(a) * 0.17 * q, TOP + 0.5)), Vector((0, 0, -1)), 1)
    if hit[0] is None:
        continue
    camel_hair(hit[0] - Vector((0, 0, 0.006)), Vector((math.cos(a) * 0.8, math.sin(a) * 0.6 + 0.3, 0.55)), RNG.uniform(0.08, 0.13), 0.01,
               RNG.uniform(0.035, 0.055), mix(DARK, BROWN, 0.6), mix(BROWN, SAND, 0.4), ["hump"], fall=0.3)
crown = arm.bones["head"].head_local
for i in range(22):
    hit = SKIN_TREE.ray_cast(Vector((RNG.gauss(0, 0.028), eye_mid.y + RNG.uniform(0.02, 0.15), crown.z + 0.6)), Vector((0, 0, -1)), 1)
    if hit[0] is None:
        continue
    camel_hair(hit[0] - Vector((0, 0, 0.005)), Vector((RNG.uniform(-0.6, 0.6), 0.5, 0.7)), RNG.uniform(0.045, 0.075), 0.006,
               RNG.uniform(0.02, 0.035), BROWN, SAND, ["head"], fall=0.25)
# hujung ekor
tail = [v.co for o in part("Ekor") for v in o.data.vertices]
end = min(tail, key=lambda q: q.z)
for i in range(26):
    a = RNG.uniform(0, 6.28)
    root = end + Vector((math.cos(a) * 0.008, math.sin(a) * 0.008, RNG.uniform(0, 0.09)))
    pts = [root, root + Vector((math.cos(a) * 0.022, math.sin(a) * 0.022, -0.05)), root + Vector((math.cos(a) * 0.026, math.sin(a) * 0.026, -0.13)),
           root + Vector((math.cos(a) * 0.012, math.sin(a) * 0.012, -RNG.uniform(0.19, 0.25)))]
    o = ribbon(pts, [Vector((-math.sin(a), math.cos(a), 0))] * 4, 0.035, DARK, BROWN, HAIR, sway=0.24)
    bind(o, ["tail2"])
    extra.append(o)
parts["body"] += extra
print("tambahan", len(extra))
