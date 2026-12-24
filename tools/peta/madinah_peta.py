"""Lukis peta pandangan atas Madinah (Langkah 6) sebagai SVG.
Koordinat dunia dalam meter: x ke timur, z ke selatan, (0,0) di tengah kota 400 x 400 m.
Peta permainan 1240 x 800 m (21 Dis 2026; x -400 hingga +840, dibesarkan ke timur untuk Jannatul Baqi'): kota di tengah, masjid-masjid lain di sekelilingnya
(kedudukan dan ukuran dari src/world/madinah/aset-data.json, hasil tools/blender/aset-madinah/aset.py).
Fail ini juga menjadi sumber susun atur untuk rangka 3D nanti (ZONES)."""
import math
import random
import sys

# --game: peta bersih untuk permainan (tiada tajuk, label, kompas atau petunjuk; label
# dilukis oleh permainan dalam 3 bahasa), meliputi seluruh peta 1240 x 800 m.
GAME = "--game" in sys.argv
ARGS = [a for a in sys.argv[1:] if a != "--game"]
OUT = ARGS[0] if ARGS else "madinah-pandangan-atas.svg"
S = 2.0  # px per metre
CX, CY = 500, 560  # pusat peta dalam px


MAP = 800  # saiz peta permainan utara-selatan (m); barat dari x -400
EAST = 840  # sempadan timur (m): dibesarkan dari +400 untuk Jannatul Baqi' saiz penuh (pemilik, 21 Dis 2026)
H = MAP / 2 if GAME else 200  # separuh kawasan yang dilukis (utara-selatan)
X1 = EAST if GAME else H  # sempadan timur yang dilukis
MX, MY, MW, MH = CX - H * S, CY - H * S, (X1 + H) * S, 2 * H * S  # kawasan peta dalam px (lebar, tinggi)


def P(x, z):
    return CX + x * S, CY + z * S


# ---- susun atur (meter) ----
ZONES = {
    "karavan": {"x": 0, "z": 165, "w": 150, "h": 50},
    "pasar": {"x": 0, "z": 95, "w": 70, "h": 60},
    "masjid": {"x": 0, "z": -20, "w": 90, "h": 80},
    "rumah_ilmu": {"x": -82, "z": -18, "w": 34, "h": 28},
    "kebun": {"x": 140, "z": 0, "w": 80, "h": 150},
    "portal": {"x": 0, "z": -388},  # di hujung utara peta, di hadapan Uhud (21 Dis 2026)
}
ROAD = [(0, 190), (0, 60), (-6, 40), (-58, 30), (-62, -20), (-58, -70), (-10, -80), (0, -100), (0, -182)]
ROAD_EAST = [(-6, 40), (60, 35), (100, 20), (110, 0)]
# Jalan di luar kota ke masjid-masjid lain (21 Dis 2026): jalan lingkar di barat, utara dan selatan
# kota, dan cabang ke setiap tempat. Lebar (m) ialah nombor kedua.
ROADS_OUT = [
    ([(0, -182), (0, -205), (-6, -260), (-6, -320), (0, -372), (0, -386)], 9),  # utara: Uhud dan portal
    ([(0, 205), (-120, 206), (-192, 200), (-194, 100), (-192, 0), (-194, -100), (-192, -205), (-100, -206), (0, -205)], 8),  # lingkar
    ([(-6, -322), (36, -322)], 7),  # Sayyid al-Syuhada' (V2: pinggir barat halaman)
    ([(-192, -212), (-250, -216), (-278, -216)], 7),  # al-Fath (lalu di utaranya) dan Qiblatain (pinggir timur)
    ([(-194, 104), (-219, 107)], 7),  # al-Ghamamah (pinggir timur halaman)
    ([(-193, 30), (-250, 30), (-298, 30)], 7),  # Abu Bakar dan Ali (di antara keduanya)
    ([(-192, 200), (-230, 214), (-266, 218)], 7),  # Bir Ali (pinggir utara halaman)
    ([(0, 190), (0, 205), (30, 226), (63, 234)], 7),  # Quba' (V2: berakhir di pinggir utara halaman)
]
# Lorong dari hujung jalan timur, melalui kebun kurma (di utara telaga), ke pintu barat Jannatul Baqi'.
BAQI_ROAD = ([(110, 0), (126, -9), (158, -9), (186, 10), (201, 26)], 6)
ROADS_OUT.append(BAQI_ROAD)


def near_road(x, z, pts, gap):
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
        if math.hypot(x - ax - t * dx, z - az - t * dz) < gap:
            return True
    return False

random.seed(7)
o = []
add = o.append
add(f'''<svg xmlns="http://www.w3.org/2000/svg" {f'width="{round(MW * 1.28)}" height="2048" viewBox="{MX:g} {MY:g} {MW:g} {MH:g}"' if GAME else 'width="1000" height="1180" viewBox="0 0 1000 1180"'}>
<defs>
<style>
@font-face{{font-family:Kufi;src:url(../../node_modules/@fontsource/reem-kufi/files/reem-kufi-latin-600-normal.woff2)}}
@font-face{{font-family:Alg;src:url(../../node_modules/@fontsource/alegreya/files/alegreya-latin-500-normal.woff2)}}
.t{{font-family:Kufi,serif;fill:#3b2414}} .b{{font-family:Alg,Georgia,serif;fill:#3b2414}}
</style>
<filter id="paper"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="3"/>
<feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.33  0 0 0 0 0.2  0 0 0 0.10 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<filter id="sand"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="4" seed="9"/>
<feColorMatrix values="0 0 0 0 0.62  0 0 0 0 0.45  0 0 0 0 0.25  0 0 0 0.22 0"/></filter>
<filter id="lava"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="5"/>
<feColorMatrix values="0 0 0 0 0.22  0 0 0 0 0.18  0 0 0 0 0.16  0 0 0 1.4 -0.45"/></filter>
<filter id="ink" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="stain"><feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="5" seed="21"/>
<feColorMatrix values="0 0 0 0 0.42  0 0 0 0 0.27  0 0 0 0 0.12  0 0 0 1.5 -0.72"/></filter>
<filter id="soft"><feDropShadow dx="1.5" dy="2" stdDeviation="1.2" flood-color="#5a3a1e" flood-opacity="0.45"/></filter>
<radialGradient id="glow"><stop offset="0" stop-color="#ffe7a0" stop-opacity=".95"/><stop offset="1" stop-color="#f0c060" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#4a2a10" stop-opacity=".35"/></radialGradient>
<clipPath id="map"><rect x="{MX:g}" y="{MY:g}" width="{MW:g}" height="{MH:g}"/></clipPath>
<pattern id="cols" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="1.4" fill="#8a6a45"/></pattern>
</defs>
{f'<rect x="{MX:g}" y="{MY:g}" width="{MW:g}" height="{MH:g}" fill="#ead6b0"/>' if GAME else '<rect width="1000" height="1180" fill="#ead6b0"/>'}
<rect x="{MX:g}" y="{MY:g}" width="{MW:g}" height="{MH:g}" fill="#dcc08e"/>
<rect x="{MX:g}" y="{MY:g}" width="{MW:g}" height="{MH:g}" filter="url(#sand)" clip-path="url(#map)"/>''')

# harrah (padang batu lava) di pinggir barat dan timur
for x0 in (MX, MX + MW - 35 * S):
    add(f'<rect x="{x0:g}" y="{MY:g}" width="{35 * S:g}" height="{MH:g}" filter="url(#lava)" opacity="{.38 if GAME else .9}" clip-path="url(#map)"/>')

# jalan
def path(pts):
    return " ".join(("M" if i == 0 else "L") + "%.1f,%.1f" % P(*p) for i, p in enumerate(pts))


ROADS_INK = []
for pts, wdt in [(ROAD, 22), (ROAD_EAST, 14)] + ([(p, w * S) for p, w in ROADS_OUT] if GAME else []):
    if GAME:  # peta dalam permainan: jalan pucat bergaris dakwat, seperti peta perkamen lama
        ROADS_INK.append((path(pts), wdt))
        continue
    add(f'<path d="{path(pts)}" fill="none" stroke="#c9a46c" stroke-width="{wdt}" stroke-linecap="round" stroke-linejoin="round"/>')
    add(f'<path d="{path(pts)}" fill="none" stroke="#e8cf9d" stroke-width="{wdt-7}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 5"/>')
if GAME:
    add('<g filter="url(#ink)" fill="none" stroke-linecap="round" stroke-linejoin="round">')
    for d, w in ROADS_INK:
        add(f'<path d="{d}" stroke="#7a5a38" stroke-width="{w + 1.6:g}" opacity=".8"/>')
    for d, w in ROADS_INK:
        add(f'<path d="{d}" stroke="#f1dfb8" stroke-width="{w - 0.6:g}"/>')
    add('</g>')


def inside_zone(x, z, pad=8):
    for k, zn in ZONES.items():
        if "w" not in zn:
            continue
        if abs(x - zn["x"]) < zn["w"] / 2 + pad and abs(z - zn["z"]) < zn["h"] / 2 + pad:
            return True
    for pts in (ROAD, ROAD_EAST):
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            dx, dz = bx - ax, bz - az
            t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
            if math.hypot(x - ax - t * dx, z - az - t * dz) < 14:
                return True
    return abs(x) < 20 and z < -150  # kawasan portal


# rumah-rumah bata lumpur (bumbung rata): kelompok rumah bercantum (berkongsi dinding),
# dengan lorong sempit di antara kelompok. Ruang lapang dikosongkan di depan pintu masjid.
GAP = 2.2


def near_gate(x, z):
    north = abs(x) < 24 and -86 < z < -55  # depan pintu utama (utara)
    west = -68 < x < -44 and abs(z + 34) < 13  # depan pintu barat
    return north or west


def clear(x, z, w, h, group):
    if inside_zone(x, z, 9) or near_gate(x, z):
        return False
    for i, (hx, hz, hw, hh) in enumerate(houses):
        gap = -0.01 if i in group else GAP  # dalam kelompok: boleh bersentuh, tidak bertindih
        if abs(x - hx) < (w + hw) / 2 + gap and abs(z - hz) < (h + hh) / 2 + gap:
            return False
    return True


houses = []
for _ in range(1600):
    x, z = random.uniform(-160, 120), random.uniform(-150, 135)
    w, h = random.uniform(11, 18), random.uniform(10, 15)
    if not clear(x, z, w, h, set()):
        continue
    group = {len(houses)}
    houses.append((x, z, w, h))
    for _ in range(random.choice((0, 1, 1, 2, 2, 3))):
        mx, mz, mw, mh = houses[random.choice(sorted(group))]
        aw, ah = random.uniform(7, 12), random.uniform(7, 11)
        side = random.choice("nsew")
        if side in "ew":
            ax = mx + (1 if side == "e" else -1) * (mw + aw) / 2
            az = mz + random.uniform(-abs(mh - ah) / 2, abs(mh - ah) / 2)
        else:
            az = mz + (1 if side == "s" else -1) * (mh + ah) / 2
            ax = mx + random.uniform(-abs(mw - aw) / 2, abs(mw - aw) / 2)
        if clear(ax, az, aw, ah, group):
            group.add(len(houses))
            houses.append((ax, az, aw, ah))
if GAME:
    add('<g filter="url(#ink)">')
for x, z, w, h in houses:
    px, py = P(x - w / 2, z - h / 2)
    shade = random.choice(["#c79c68", "#cfa673", "#bf935f", "#d4ae7c"])
    add(f'<rect x="{px:.1f}" y="{py:.1f}" width="{w*S:.1f}" height="{h*S:.1f}" rx="1.5" fill="{shade}" stroke="#8d6239" stroke-width="1" filter="url(#soft)"/>')
    if random.random() < .5:  # halaman kecil
        add(f'<rect x="{px+w*S*.3:.1f}" y="{py+h*S*.3:.1f}" width="{w*S*.4:.1f}" height="{h*S*.4:.1f}" fill="#e1c595" opacity=".8"/>')
if GAME:
    add('</g>')


PALMS = []
TENTS = []


def palm(x, z, r=5):
    px, py = P(x, z)
    leaves = "".join(
        f'<path d="M{px:.1f},{py:.1f} q{math.cos(a)*r*1.2:.1f},{math.sin(a)*r*1.2:.1f} {math.cos(a+.25)*r*2.2:.1f},{math.sin(a+.25)*r*2.2:.1f}" stroke="#4f6b2c" stroke-width="3.2" fill="none" stroke-linecap="round"/>'
        for a in [i * math.pi / 3.5 + random.uniform(0, .4) for i in range(7)])
    # Tiada palma di atas lorong ke Baqi' (nombor rawak tetap diambil supaya susunan lain tidak berubah).
    if near_road(x, z, BAQI_ROAD[0], 4.5):
        return
    PALMS.append((x, z))
    add(f'<g filter="url(#soft)">{leaves}<circle cx="{px:.1f}" cy="{py:.1f}" r="2.2" fill="#6b4a26"/></g>')


# ---- kebun kurma + telaga ----
k = ZONES["kebun"]
kx, ky = P(k["x"] - k["w"] / 2, k["z"] - k["h"] / 2)
add(f'<rect x="{kx}" y="{ky}" width="{k["w"]*S}" height="{k["h"]*S}" rx="10" fill="#cdb27a" stroke="#8d6239" stroke-width="3"/>')
# parit, dua pintu terbuka dan jalan yang melaluinya (ukuran sama dengan src/world/madinah/kebun.ts)
for (ax, az), (bx, bz) in ([((144.2, -16.5), (144.2, 14.5))] + [((120, z), (168, z)) for z in (-16.5, 14.5)]
                           + [((x, z), (x, e)) for x in (120, 136, 152, 168) for z, e in ((-16.5, -69), (14.5, 69))]):
    (px, py), (qx, qy) = P(ax, az), P(bx, bz)
    add(f'<path d="M{px:g},{py:g} L{qx:g},{qy:g}" stroke="#7f9a55" stroke-width="5" opacity=".7"/><path d="M{px:g},{py:g} L{qx:g},{qy:g}" stroke="#4f8793" stroke-width="2"/>')
for gx, z0, z1 in ((k["x"] - k["w"] / 2, 7.5, 18.5), (k["x"] + k["w"] / 2, -1, 10)):
    (px, py), (_, qy) = P(gx, z0), P(gx, z1)
    add(f'<path d="M{px:g},{py:g} L{px:g},{qy:g}" stroke="#e3cb9b" stroke-width="5"/>')
pts = " ".join("%g,%g" % P(x, z) for x, z in [(97, 21), (100, 20), (110, 0), (126, -9), (158, -9), (186, 10)])
add(f'<polyline points="{pts}" fill="none" stroke="#e8d2a2" stroke-width="9" stroke-linejoin="round" opacity=".9"/>')
for i in range(5):
    for j in range(10):
        x = k["x"] - 32 + i * 16 + random.uniform(-2, 2)
        z = k["z"] - 68 + j * 15 + random.uniform(-2, 2)
        if math.hypot(x - k["x"], z - (k["z"] + 6)) > 14:
            palm(x, z)
wx, wy = P(k["x"], k["z"] + 6)
add(f'<circle cx="{wx}" cy="{wy}" r="11" fill="#9c7b55" stroke="#5e4126" stroke-width="2.5"/><circle cx="{wx}" cy="{wy}" r="6.5" fill="#3e6f7a"/>')
# palma bertaburan dalam kota
for _ in range(40):
    x, z = random.uniform(-150, 110), random.uniform(-150, 140)
    if not inside_zone(x, z, 4):
        palm(x, z, 4)

# Kebun lebih rimbun (pemilik, 23 Dis 2026): lajur baharu di antara lajur lama, mengapit parit air
# (parit di tengah setiap pasangan lajur, lihat src/world/madinah/kebun.ts). Rawak berasingan dan di
# hujung senarai, supaya rumah dan pokok lama tidak berubah tempat.
rk = random.Random(29)
_state = random.getstate()
for i in range(4):
    for j in range(19):
        x = k["x"] - 24 + i * 16 + rk.uniform(-0.9, 0.9)
        z = k["z"] - 68 + j * 7.5 + rk.uniform(-1.2, 1.2)
        # kosong: sekitar telaga, parit utama (z 14.5 dan -16.5) dan lorong
        if math.hypot(x - k["x"], z - (k["z"] + 6)) > 14 and min(abs(z - 14.5), abs(z + 16.5)) > 3:
            palm(x, z)
random.setstate(_state)

# ---- pasar: satu lorong tujuh kedai (model Blender pemilik), membujur di sepanjang jalan ----
add('<g filter="url(#soft)">')
x0, y0 = P(-8.8, 81.4)
add(f'<rect x="{x0}" y="{y0}" width="{17.6*S}" height="{27.2*S}" rx="2" fill="#d9c29a" stroke="#8a6a45" stroke-width="1.2"/>')
awn = ["#5c7a6a", "#3f5f7f", "#8a3b3b", "#5c7a6a"]
for j in range(4):  # deret barat: Kurma & Buah (paling selatan), Minyak Wangi, Kain & Sulaman, Manuskrip
    a_, b2 = P(-8.5, 104.4 - (j + 1) * 4.7)
    add(f'<rect x="{a_:.1f}" y="{b2:.1f}" width="{4.6*S:.1f}" height="{4.6*S:.1f}" fill="#cfa673" stroke="#6b4a26" stroke-width="1"/>'
        f'<rect x="{a_+4.6*S-5:.1f}" y="{b2:.1f}" width="5" height="{4.6*S:.1f}" fill="{awn[j]}"/>')
for j in range(3):  # deret timur: Daging, Sayur & Herba, Tembikar
    a_, b2 = P(3.9, 104.4 - (j + 1) * 4.7)
    add(f'<rect x="{a_:.1f}" y="{b2:.1f}" width="{4.6*S:.1f}" height="{4.6*S:.1f}" fill="#cfa673" stroke="#6b4a26" stroke-width="1"/>'
        f'<rect x="{a_:.1f}" y="{b2:.1f}" width="5" height="{4.6*S:.1f}" fill="{awn[(j + 2) % 4]}"/>')
add('</g>')

# ---- Ketibaan Kafilah (titik mula; zon "karavan" dalam kod) ----
kv = ZONES["karavan"]
x0, y0 = P(kv["x"] - kv["w"] / 2, kv["z"] - kv["h"] / 2)
add(f'<rect x="{x0}" y="{y0}" width="{kv["w"]*S}" height="{kv["h"]*S}" rx="14" fill="#d8bd88" stroke="#9a7a48" stroke-width="2" stroke-dasharray="6 4"/>')
# Khemah karavan (model Blender pemilik, 7.2 x 4.8 m): x, z, arah depan (darjah). Dua kem mengelilingi kawasan lapang.
TENTS += [
    [-33.82, 178.07, -151],
    [-48.07, 179.36, 161],
    [-59.09, 169.76, 104],
    [-57.26, 156.03, 72],
    [-47.4, 146.71, 14],
    [-32.31, 146.54, -31],
    [33.09, 179.42, 151],
    [48.31, 180.0, -166],
    [59.11, 169.77, -105],
    [58.46, 155.48, -61],
    [47.73, 145.71, -26],
    [32.61, 147.07, 32],
]
for x, z, deg in TENTS:
    px, py = P(x, z)
    ux, uy = 3.6 * S, 2.4 * S
    stripes = "".join(f'<path d="M{k*S:.1f},{-uy:.1f} V{uy:.1f}" stroke="{c}" stroke-width="{w}"/>' for k in (-2.5, -.9, .9, 2.5) for c, w in (("#e8d6b0", 3), ("#a8452c", 1.3)))
    add(f'<g transform="translate({px:.1f},{py:.1f}) rotate({-deg})"><rect x="{-ux:.1f}" y="{-uy:.1f}" width="{2*ux:.1f}" height="{2*uy:.1f}" rx="1.5" fill="#4a382c" stroke="#2b1f17" stroke-width="1.5" filter="url(#soft)"/>{stripes}<path d="M{-ux:.1f},0 H{ux:.1f}" stroke="#2b1f17" stroke-width="1" opacity=".6"/></g>')
for x, z in [(-60, 182), (-48, 186), (55, 186), (68, 182)]:  # unta (ikon ringkas)
    px, py = P(x, z)
    add(f'<g fill="#9b6b3c" filter="url(#soft)"><ellipse cx="{px}" cy="{py}" rx="7" ry="3.5"/><circle cx="{px+8}" cy="{py-3}" r="2.4"/></g>')
sx, sy = P(0, 178)
if not GAME:  # titik mula: hanya pada pelan, bukan pada peta permainan
    add(f'<circle cx="{sx}" cy="{sy}" r="22" fill="url(#glow)"/><path d="M{sx},{sy-12} l3.5,8 8.5,.8 -6.5,5.6 2,8.4 -7.5,-4.4 -7.5,4.4 2,-8.4 -6.5,-5.6 8.5,-.8z" fill="#f6d27a" stroke="#7a4f12" stroke-width="1.5"/>')

# ---- Masjid Nabawi (model Blender pemilik, RAWI-Masjid-Nabawi-90x78; ukuran dari tools/blender/masjid) ----
def R(x0, z0, x1, z1, extra):
    a, b_ = P(x0, z0)
    c, d = P(x1, z1)
    add(f'<rect x="{a:.1f}" y="{b_:.1f}" width="{c-a:.1f}" height="{d-b_:.1f}" {extra}/>')
add('<g filter="url(#soft)">')
R(-44.3, -58.3, 44.3, 18.3, 'fill="#efe1c2" stroke="#6b4a26" stroke-width="3"')
R(-42.7, -13.5, 42.7, 16.8, 'fill="url(#cols)" stroke="#8a6a45" stroke-width="1.5"')  # dewan solat (kiblat di selatan)
for sx in (-1, 1):  # serambi bertiang di sisi halaman
    R(min(sx * 31, sx * 42.7), -56.8, max(sx * 31, sx * 42.7), -13.5, 'fill="url(#cols)"')
R(-31, -56.8, 31, -51.8, 'fill="url(#cols)"')  # serambi utara
R(33.3, -51.4, 43.4, -18.9, 'fill="#e3d2ae" stroke="#8a6a45" stroke-width="1.2"')  # wuduk dan tandas
R(19.1, -2.4, 36.6, 16.8, 'fill="#b9a47c" stroke="#6b4a26" stroke-width="2"')  # maqsurah (tidak dimasuki)
dx, dy = P(27.8, 7.2)
add(f'<circle cx="{dx}" cy="{dy}" r="{7*S}" fill="#2e7a55" stroke="#d8b46e" stroke-width="2"/>')  # kubah hijau
for cx_, cz_ in ((-40, -54), (40, -54), (-40, 14), (40, 14)):  # empat menara
    a, b_ = P(cx_, cz_)
    add(f'<circle cx="{a}" cy="{b_}" r="5" fill="#d9c39a" stroke="#6b4a26" stroke-width="2"/>')
for gx_, gz_, side in ((-44.3, 3, "w"), (-44.3, -32, "w"), (0, -58.3, "n"), (-16.75, -58.3, "n"), (16.75, -58.3, "n"), (44.3, -8, "e")):  # enam pintu
    gx, gy = P(gx_, gz_)
    if side == "n":
        add(f'<rect x="{gx-10}" y="{gy-4}" width="20" height="8" fill="#c9a46c" stroke="#6b4a26" stroke-width="1"/>')
    else:
        add(f'<rect x="{gx-4}" y="{gy-10}" width="8" height="20" fill="#c9a46c" stroke="#6b4a26" stroke-width="1"/>')
add('</g>')

# ---- rumah ilmu ----
r = ZONES["rumah_ilmu"]
rx, ry = P(r["x"] - r["w"] / 2, r["z"] - r["h"] / 2)
add(f'<g filter="url(#soft)"><rect x="{rx}" y="{ry}" width="{r["w"]*S}" height="{r["h"]*S}" fill="#d9b98a" stroke="#6b4a26" stroke-width="2.5"/>'
    f'<rect x="{rx+14}" y="{ry+12}" width="{r["w"]*S-28}" height="{r["h"]*S-24}" fill="#ecdcb8"/></g>')

# ---- portal berkunci ----
ox, oy = P(ZONES["portal"]["x"], ZONES["portal"]["z"])
add(f'<circle cx="{ox}" cy="{oy}" r="34" fill="url(#glow)"/>'
    f'<path d="M{ox-16},{oy+14} v-14 a16,16 0 0 1 32,0 v14" fill="none" stroke="#b8862e" stroke-width="6"/>'
    f'<rect x="{ox-5}" y="{oy-1}" width="10" height="8" rx="1.5" fill="#7a4f12"/><path d="M{ox-3},{oy-1} v-3 a3,3 0 0 1 6,0 v3" fill="none" stroke="#7a4f12" stroke-width="1.6"/>')


# ---- masjid-masjid lain, Bukit Pemanah, kaktus (peta permainan sahaja) ----
import json as _json
import os as _os
ASET = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "../../src/world/madinah/aset-data.json")
ITEMS = _json.load(open(ASET))["items"]
# Tempat pek RAWI-Madinah-V2 (tools/aset-v2/proses.mjs): model berputar (yaw) di sekeliling pos.
# Gunung latar (Uhud, Sila) di luar kawasan main tidak dilukis.
V2SITES = [s for s in _json.load(open(_os.path.join(_os.path.dirname(ASET), "tapak-v2.json")))["sites"] if not s.get("backdrop")]


def v2world(s, lx, lz):
    c, sn = math.cos(s["yaw"]), math.sin(s["yaw"])
    return s["pos"][0] + lx * c + lz * sn, s["pos"][2] - lx * sn + lz * c


def v2corners(s, cx, cz, hx, hz, yaw=0.0):
    c, sn = math.cos(yaw), math.sin(yaw)
    return [v2world(s, cx + u * c + v * sn, cz - u * sn + v * c) for u, v in ((-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz))]


def v2box(s):
    f = s["foot"]
    pts = v2corners(s, (f[0] + f[2]) / 2, (f[1] + f[3]) / 2, (f[2] - f[0]) / 2, (f[3] - f[1]) / 2)
    return min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)


CACTI = []
rc = random.Random(11)  # rawak berasingan: susunan rumah dan palma di atas tidak berubah


def free(x, z, pad):
    if abs(x) < 200 and -175 < z < 200:  # kota
        return False
    for it in ITEMS:
        if it["kind"] == "latar":
            continue
        x0, z0, x1, z1 = it["box"][:4]
        if x0 - pad < x < x1 + pad and z0 - pad < z < z1 + pad:
            return False
    for s in V2SITES:
        x0, z0, x1, z1 = v2box(s)
        if x0 - pad < x < x1 + pad and z0 - pad < z < z1 + pad:
            return False
    for pts, w in ROADS_OUT:
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            dx, dz = bx - ax, bz - az
            t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
            if math.hypot(x - ax - t * dx, z - az - t * dz) < w / 2 + pad:
                return False
    return math.hypot(x - ZONES["portal"]["x"], z - ZONES["portal"]["z"]) > 16


while len(CACTI) < 230:
    x, z = rc.uniform(-385, EAST - 15), rc.uniform(-385, 385)
    if not free(x, z, 8):
        continue
    for _ in range(rc.choice((1, 1, 2, 3))):  # rumpun kecil
        cx, cz = x + rc.uniform(-3, 3), z + rc.uniform(-3, 3)
        if free(cx, cz, 6) and all(math.hypot(cx - a, cz - b) > 2.4 for a, b, _r, _s in CACTI):
            CACTI.append((round(cx, 2), round(cz, 2), round(rc.uniform(0, 6.28), 2), round(rc.uniform(0.8, 1.35), 2)))
if GAME:
    add('<g filter="url(#soft)">')
    for it in ITEMS:
        if it["kind"] == "latar":
            continue
        x0, z0, x1, z1 = it["box"][:4]
        a, b_ = P(x0, z0)
        c, d = P(x1, z1)
        hill = it["kind"] == "bukit"
        if hill:
            add(f'<ellipse cx="{(a+c)/2:.1f}" cy="{(b_+d)/2:.1f}" rx="{(c-a)/2:.1f}" ry="{(d-b_)/2:.1f}" fill="#9c6a4a" opacity=".85"/>')
        else:
            add(f'<rect x="{a:.1f}" y="{b_:.1f}" width="{c-a:.1f}" height="{d-b_:.1f}" rx="3" fill="#e0cba0" stroke="#8a6a45" stroke-width="1.5"/>')
        for bx0, bz0, bx1, bz1, h in it["boxes"]:
            if hill and h < 3:
                continue
            a, b_ = P(bx0, bz0)
            c, d = P(bx1, bz1)
            if hill:
                add(f'<rect x="{a:.1f}" y="{b_:.1f}" width="{c-a:.1f}" height="{d-b_:.1f}" fill="#7a4a33"/>')
            elif h > 4:
                add(f'<rect x="{a:.1f}" y="{b_:.1f}" width="{c-a:.1f}" height="{d-b_:.1f}" fill="#f7eedb" stroke="#6b4a26" stroke-width=".6"/>')
    for s in V2SITES:
        f = s["foot"]
        poly = lambda pts: " ".join("%.1f,%.1f" % P(x, z) for x, z in pts)
        if s.get("quiet"):  # Jannatul Baqi': sempadan, petak kubur (tanpa nama) dan tembok
            add(f'<polygon points="{poly([v2world(s, x, z) for x, z in s["boundary"]])}" fill="#d6c29a" stroke="#8a6a45" stroke-width="1.5"/>')
            for b in s["boxes"]:
                role, cx, cy, cz, sx, sy, sz, yaw = b[:8]
                tag = b[9]
                if tag == "quiet-plot":
                    add(f'<polygon points="{poly(v2corners(s, cx, cz, sx / 2, sz / 2, yaw))}" fill="#b9a27a" opacity=".9"/>')
                elif tag in ("wall", "jamb"):
                    add(f'<polygon points="{poly(v2corners(s, cx, cz, sx / 2 + .6, sz / 2 + .6, yaw))}" fill="#7d5d3c"/>')
            continue
        if s.get("grid"):  # bukit
            cx, cz = v2world(s, (f[0] + f[2]) / 2, (f[1] + f[3]) / 2)
            add(f'<ellipse cx="{P(cx, cz)[0]:.1f}" cy="{P(cx, cz)[1]:.1f}" rx="{(f[2] - f[0]) / 2 * S:.1f}" ry="{(f[3] - f[1]) / 2 * S:.1f}" fill="#9c6a4a" opacity=".85"/>')
            continue
        add(f'<polygon points="{poly(v2corners(s, (f[0] + f[2]) / 2, (f[1] + f[3]) / 2, (f[2] - f[0]) / 2, (f[3] - f[1]) / 2))}" fill="#e0cba0" stroke="#8a6a45" stroke-width="1.5"/>')
        for b in s["boxes"]:
            role, cx, cy, cz, sx, sy, sz, yaw = b[:8]
            if role == 0 and cy + sy / 2 > 4 and min(sx, sz) > 0.5:
                add(f'<polygon points="{poly(v2corners(s, cx, cz, sx / 2, sz / 2, yaw))}" fill="#f7eedb" stroke="#6b4a26" stroke-width=".6"/>')
    add('</g>')
    for x, z, _r, sc in CACTI:
        px, py = P(x, z)
        add(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{1.6 * sc:.1f}" fill="#5b7a3a" stroke="#34481f" stroke-width=".8"/>')

# ---- label ----
def label(n, text, x, z, dx=0, dy=0, anchor="middle"):
    px, py = P(x, z)
    px += dx
    py += dy
    add(f'<g><circle cx="{px - (len(text.replace('&amp;','&'))*4.4+16 if anchor=="middle" else -2)}" cy="{py-5}" r="10" fill="#3b2414"/>'
        f'<text x="{px - (len(text.replace('&amp;','&'))*4.4+16 if anchor=="middle" else -2)}" y="{py-1}" text-anchor="middle" class="t" style="fill:#f6d27a;font-size:12px">{n}</text>'
        f'<text x="{px - (0 if anchor=="middle" else -16)}" y="{py}" text-anchor="{anchor}" class="t" style="font-size:16px;paint-order:stroke;stroke:#f4e6c8;stroke-width:4px">{text}</text></g>')


if not GAME:
    label(1, "Ketibaan Kafilah", 0, 200, dy=6)
    label(2, "Pasar", 40, 95, anchor="start")
    label(3, "Masjid Nabawi", 0, -66)
    label(4, "Rumah Ilmu", -82, -40)
    label(5, "Kebun Kurma &amp; Telaga", 140, -82)
    for tx, txt in ((122, "Harrah (padang batu lava)"), (878, "Harrah (padang batu lava)")):
        add(f'<text x="{tx}" y="560" transform="rotate(-90 {tx} 560)" text-anchor="middle" class="b" style="font-size:14px;fill:#f1e3c6">{txt}</text>')

    # tajuk, kompas, skala, petunjuk
    add('<text x="500" y="62" text-anchor="middle" class="t" style="font-size:34px">Peta Madinah: Peringkat 1</text>'
        '<text x="500" y="92" text-anchor="middle" class="b" style="font-size:17px">Gambaran rekaan untuk permainan: Masjid Nabawi versi kubah hijau (reka bentuk pemilik).</text>'
        '<text x="500" y="122" text-anchor="middle" class="b" style="font-size:14px;font-style:italic">Gunung Uhud di latar, jauh ke utara (tidak boleh dicapai)</text>'
        '<path d="M330,152 l30,-14 20,8 24,-16 26,14 30,-6 22,10" fill="none" stroke="#8d6239" stroke-width="2"/>')
    cx_, cy_ = 840, 230
    add(f'<g transform="translate({cx_},{cy_})"><circle r="34" fill="#f1e3c6" stroke="#8d6239" stroke-width="2"/>'
        '<path d="M0,-28 L7,0 L0,28 L-7,0Z" fill="#3b2414"/><path d="M0,-28 L7,0 L-7,0Z" fill="#b8862e"/>'
        '<text y="-38" text-anchor="middle" class="t" style="font-size:15px">U</text>'
        '<text y="52" text-anchor="middle" class="b" style="font-size:12px">kiblat: selatan</text></g>')
    add('<g transform="translate(120,1000)"><rect width="200" height="8" fill="#3b2414"/><rect width="100" height="8" fill="#f1e3c6" stroke="#3b2414"/>'
        '<text x="0" y="28" class="b" style="font-size:13px">0</text><text x="100" y="28" text-anchor="middle" class="b" style="font-size:13px">50 m</text>'
        '<text x="200" y="28" text-anchor="middle" class="b" style="font-size:13px">100 m</text>'
        '<text x="0" y="52" class="b" style="font-size:13px">Saiz peta: 400 &#215; 400 m</text></g>')
    leg = [("star", "Titik mula pemain"), ("hujrah", "Maqsurah: dilihat dari laluan pelawat, tidak dimasuki"),
           ("cols", "Kawasan beratap bertiang (dewan solat di sebelah kiblat, serambi)"), ("tower", "Menara")]
    add('<g transform="translate(420,990)">')
    for i, (kind, txt) in enumerate(leg):
        y = i * 26
        if kind == "star":
            add(f'<path d="M10,{y-10} l3,7 7.5,.7 -5.7,5 1.8,7.4 -6.6,-3.9 -6.6,3.9 1.8,-7.4 -5.7,-5 7.5,-.7z" fill="#f6d27a" stroke="#7a4f12"/>')
        elif kind == "hujrah":
            add(f'<rect x="0" y="{y-11}" width="20" height="16" fill="#b9a47c" stroke="#6b4a26"/>')
        elif kind == "cols":
            add(f'<rect x="0" y="{y-11}" width="20" height="16" fill="url(#cols)" stroke="#8a6a45"/>')
        else:
            add(f'<circle cx="10" cy="{y-3}" r="7" fill="#d9c39a" stroke="#6b4a26" stroke-width="2"/>')
        add(f'<text x="30" y="{y+2}" class="b" style="font-size:14px">{txt}</text>')
    add('</g>')
add(f'<rect x="{MX:g}" y="{MY:g}" width="{MW:g}" height="{MH:g}" fill="url(#vig)" pointer-events="none"/><rect x="{MX:g}" y="{MY:g}" width="{MW:g}" height="{MH:g}" filter="url(#paper)" opacity=".8"/>' if GAME else
    '<rect width="1000" height="1180" fill="url(#vig)" pointer-events="none"/><rect width="1000" height="1180" filter="url(#paper)" opacity=".8"/>')
add("</svg>")
svg = "\n".join(o)
if GAME:
    # Warna perkamen dan dakwat (gambar rujukan HUD pemilik, 24 Dis 2026); bentuk dan kedudukan sama.
    for old, new in (
        ("#dcc08e", "#e6d0a2"), ("#ead6b0", "#e9d5a9"),
        ("#c79c68", "#b59b75"), ("#cfa673", "#aa9069"), ("#bf935f", "#bca47f"), ("#d4ae7c", "#a28862"),
        ('stroke="#8d6239" stroke-width="1"', 'stroke="#55391f" stroke-width="1.5"'), ("#8d6239", "#55391f"), ("#e1c595", "#cdb78e"),
        ('stroke="#4f6b2c" stroke-width="3.2"', 'stroke="#75763a" stroke-width="3"'), ("#cdb27a", "#d6c08e"),
        ("#e0cba0", "#dcc79b"), ("#8a6a45", "#6d4e2f"), ("#6b4a26", "#4f331b"), ("#9c6a4a", "#a98560"), ("#7a4a33", "#8a6440"),
        ("#d6c29a", "#dac699"), ("#b9a27a", "#bca67d"), ("#7d5d3c", "#5b4025"), ("#2e7a55", "#3f7a5a"),
        ("#5c7a6a", "#7d8a72"), ("#3f5f7f", "#7f8288"), ("#8a3b3b", "#96523f"), ("#5b7a3a", "#84854a"), ("#34481f", "#55562c"),
    ):
        svg = svg.replace(old, new)
    # Tompok usia pada kulit kambing.
    svg = svg.replace("</svg>", f'<rect x="{MX:g}" y="{MY:g}" width="{MW:g}" height="{MH:g}" filter="url(#stain)" opacity=".42"/></svg>')
open(OUT, "w").write(svg)
import json, os
LAYOUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/world/madinah/layout.json")
os.makedirs(os.path.dirname(LAYOUT), exist_ok=True)
json.dump({
    "_nota": "Dijana oleh tools/peta/madinah_peta.py. Jangan sunting dengan tangan. Meter: x ke timur, z ke selatan.",
    "size": MAP, "east": EAST, "zones": ZONES, "road": ROAD, "roadEast": ROAD_EAST, "roadsOut": ROADS_OUT, "cacti": CACTI,
    "houses": [[round(x, 2), round(z, 2), round(w, 2), round(h, 2)] for x, z, w, h in houses],
    "palms": [[round(x, 2), round(z, 2)] for x, z in PALMS],
    "tents": TENTS, "well": [ZONES["kebun"]["x"], ZONES["kebun"]["z"] + 6],
}, open(LAYOUT, "w"), indent=None, separators=(",", ":"))
print("rumah", len(houses), "palma", len(PALMS), "->", os.path.normpath(LAYOUT))
