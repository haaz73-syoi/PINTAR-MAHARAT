"""Lukis peta pandangan atas Madinah (Langkah 6) sebagai SVG.
Koordinat dunia dalam meter: x ke timur, z ke selatan, (0,0) di tengah peta 400 x 400 m.
Fail ini juga menjadi sumber susun atur untuk rangka 3D nanti (ZONES)."""
import math
import random
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "madinah-pandangan-atas.svg"
S = 2.0  # px per metre
CX, CY = 500, 560  # pusat peta dalam px


def P(x, z):
    return CX + x * S, CY + z * S


# ---- susun atur (meter) ----
ZONES = {
    "karavan": {"x": 0, "z": 165, "w": 150, "h": 50},
    "pasar": {"x": 0, "z": 95, "w": 70, "h": 60},
    "masjid": {"x": 0, "z": -20, "w": 90, "h": 80},
    "rumah_ilmu": {"x": -82, "z": -18, "w": 34, "h": 28},
    "kebun": {"x": 140, "z": 0, "w": 80, "h": 150},
    "portal": {"x": 0, "z": -182},
}
ROAD = [(0, 190), (0, 60), (-6, 40), (-58, 30), (-62, -20), (-58, -70), (-10, -80), (0, -100), (0, -182)]
ROAD_EAST = [(-6, 40), (60, 35), (100, 20), (110, 0)]

random.seed(7)
o = []
add = o.append
add(f'''<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1180" viewBox="0 0 1000 1180">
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
<filter id="soft"><feDropShadow dx="1.5" dy="2" stdDeviation="1.2" flood-color="#5a3a1e" flood-opacity="0.45"/></filter>
<radialGradient id="glow"><stop offset="0" stop-color="#ffe7a0" stop-opacity=".95"/><stop offset="1" stop-color="#f0c060" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#4a2a10" stop-opacity=".35"/></radialGradient>
<clipPath id="map"><rect x="100" y="160" width="800" height="800"/></clipPath>
<pattern id="cols" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="1.4" fill="#8a6a45"/></pattern>
</defs>
<rect width="1000" height="1180" fill="#ead6b0"/>
<rect x="100" y="160" width="800" height="800" fill="#dcc08e"/>
<rect x="100" y="160" width="800" height="800" filter="url(#sand)" clip-path="url(#map)"/>''')

# harrah (padang batu lava) di barat dan timur
for x0, w in ((100, 70), (830, 70)):
    add(f'<rect x="{x0}" y="160" width="{w}" height="800" filter="url(#lava)" opacity=".9" clip-path="url(#map)"/>')

# jalan
def path(pts):
    return " ".join(("M" if i == 0 else "L") + "%.1f,%.1f" % P(*p) for i, p in enumerate(pts))


for pts, wdt in ((ROAD, 22), (ROAD_EAST, 14)):
    add(f'<path d="{path(pts)}" fill="none" stroke="#c9a46c" stroke-width="{wdt}" stroke-linecap="round" stroke-linejoin="round"/>')
    add(f'<path d="{path(pts)}" fill="none" stroke="#e8cf9d" stroke-width="{wdt-7}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 5"/>')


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


# rumah-rumah bata lumpur (bumbung rata)
houses = []
for _ in range(900):
    x, z = random.uniform(-160, 120), random.uniform(-150, 135)
    w, h = random.uniform(8, 16), random.uniform(8, 14)
    if inside_zone(x, z, 10):
        continue
    if any(abs(x - hx) < (w + hw) / 2 + 3 and abs(z - hz) < (h + hh) / 2 + 3 for hx, hz, hw, hh in houses):
        continue
    houses.append((x, z, w, h))
for x, z, w, h in houses:
    px, py = P(x - w / 2, z - h / 2)
    shade = random.choice(["#c79c68", "#cfa673", "#bf935f", "#d4ae7c"])
    add(f'<rect x="{px:.1f}" y="{py:.1f}" width="{w*S:.1f}" height="{h*S:.1f}" rx="1.5" fill="{shade}" stroke="#8d6239" stroke-width="1" filter="url(#soft)"/>')
    if random.random() < .5:  # halaman kecil
        add(f'<rect x="{px+w*S*.3:.1f}" y="{py+h*S*.3:.1f}" width="{w*S*.4:.1f}" height="{h*S*.4:.1f}" fill="#e1c595" opacity=".8"/>')


PALMS = []
STALLS = []
TENTS = []


def palm(x, z, r=5):
    PALMS.append((x, z))
    px, py = P(x, z)
    leaves = "".join(
        f'<path d="M{px:.1f},{py:.1f} q{math.cos(a)*r*1.2:.1f},{math.sin(a)*r*1.2:.1f} {math.cos(a+.25)*r*2.2:.1f},{math.sin(a+.25)*r*2.2:.1f}" stroke="#4f6b2c" stroke-width="3.2" fill="none" stroke-linecap="round"/>'
        for a in [i * math.pi / 3.5 + random.uniform(0, .4) for i in range(7)])
    add(f'<g filter="url(#soft)">{leaves}<circle cx="{px:.1f}" cy="{py:.1f}" r="2.2" fill="#6b4a26"/></g>')


# ---- kebun kurma + telaga ----
k = ZONES["kebun"]
kx, ky = P(k["x"] - k["w"] / 2, k["z"] - k["h"] / 2)
add(f'<rect x="{kx}" y="{ky}" width="{k["w"]*S}" height="{k["h"]*S}" rx="10" fill="#cdb27a" stroke="#9a7a48" stroke-width="2" stroke-dasharray="6 4"/>')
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

# ---- pasar ----
pz = ZONES["pasar"]
awn = ["#a8432b", "#2f5d73", "#c58a2c", "#6d4d8a", "#3f7a4f"]
for side in (-1, 1):
    for j in range(6):
        x = pz["x"] + side * 22
        z = pz["z"] - 25 + j * 10
        px, py = P(x - 7, z - 4)
        c = awn[(j + (side > 0)) % len(awn)]
        STALLS.append([x, z, c])
        add(f'<g filter="url(#soft)"><rect x="{px}" y="{py}" width="28" height="16" fill="{c}"/>'
            + "".join(f'<rect x="{px+i*7}" y="{py}" width="3.5" height="16" fill="#f2e3c4" opacity=".55"/>' for i in range(4)) + "</g>")

# ---- tempat karavan (titik mula) ----
kv = ZONES["karavan"]
x0, y0 = P(kv["x"] - kv["w"] / 2, kv["z"] - kv["h"] / 2)
add(f'<rect x="{x0}" y="{y0}" width="{kv["w"]*S}" height="{kv["h"]*S}" rx="14" fill="#d8bd88" stroke="#9a7a48" stroke-width="2" stroke-dasharray="6 4"/>')
for i, (x, z) in enumerate([(-55, 155), (-40, 172), (-25, 158), (30, 160), (48, 174), (62, 156)]):
    TENTS.append([x, z, ["#f0e4c8","#b65a34","#e9d8b4"][i%3]])
    px, py = P(x, z)
    add(f'<path d="M{px-11},{py+8} L{px},{py-9} L{px+11},{py+8} Z" fill="{["#f0e4c8","#b65a34","#e9d8b4"][i%3]}" stroke="#6b4a26" stroke-width="1.5" filter="url(#soft)"/>')
for x, z in [(-60, 182), (-48, 186), (55, 186), (68, 182)]:  # unta (ikon ringkas)
    px, py = P(x, z)
    add(f'<g fill="#9b6b3c" filter="url(#soft)"><ellipse cx="{px}" cy="{py}" rx="7" ry="3.5"/><circle cx="{px+8}" cy="{py-3}" r="2.4"/></g>')
sx, sy = P(0, 178)
add(f'<circle cx="{sx}" cy="{sy}" r="22" fill="url(#glow)"/><path d="M{sx},{sy-12} l3.5,8 8.5,.8 -6.5,5.6 2,8.4 -7.5,-4.4 -7.5,4.4 2,-8.4 -6.5,-5.6 8.5,-.8z" fill="#f6d27a" stroke="#7a4f12" stroke-width="1.5"/>')

# ---- Masjid Nabawi ----
m = ZONES["masjid"]
mx, my = P(m["x"] - m["w"] / 2, m["z"] - m["h"] / 2)
mw, mh = m["w"] * S, m["h"] * S
add(f'<g filter="url(#soft)"><rect x="{mx}" y="{my}" width="{mw}" height="{mh}" fill="#efe1c2" stroke="#6b4a26" stroke-width="3"/>')
hall = mh * 0.42  # dewan solat beratap di sebelah kiblat (selatan)
add(f'<rect x="{mx+6}" y="{my+mh-hall-6}" width="{mw-12}" height="{hall}" fill="url(#cols)" stroke="#8a6a45" stroke-width="1.5"/>')
for side in (0, 1):  # serambi beratap timur & barat
    add(f'<rect x="{mx+6 if side==0 else mx+mw-30}" y="{my+6}" width="24" height="{mh-hall-14}" fill="url(#cols)"/>')
add(f'<rect x="{mx+6}" y="{my+6}" width="{mw-12}" height="20" fill="url(#cols)"/>')
for cx_, cy_ in ((mx, my), (mx + mw, my), (mx, my + mh), (mx + mw, my + mh)):  # menara (perlu disahkan)
    add(f'<circle cx="{cx_}" cy="{cy_}" r="7" fill="#d9c39a" stroke="#6b4a26" stroke-width="2"/>')
hx, hy = mx + mw - 44, my + mh - 40  # hujrah di penjuru tenggara
add(f'<rect x="{hx}" y="{hy}" width="30" height="28" fill="#b9a47c" stroke="#6b4a26" stroke-width="2"/>'
    f'<path d="M{hx},{hy} l30,28 M{hx+30},{hy} l-30,28" stroke="#6b4a26" stroke-width="1" opacity=".6"/></g>')
gx, gy = mx, my + mh * .45  # pintu barat
add(f'<rect x="{gx-4}" y="{gy-8}" width="8" height="16" fill="#c9a46c"/>')

# ---- rumah ilmu ----
r = ZONES["rumah_ilmu"]
rx, ry = P(r["x"] - r["w"] / 2, r["z"] - r["h"] / 2)
add(f'<g filter="url(#soft)"><rect x="{rx}" y="{ry}" width="{r["w"]*S}" height="{r["h"]*S}" fill="#d9b98a" stroke="#6b4a26" stroke-width="2.5"/>'
    f'<rect x="{rx+14}" y="{ry+12}" width="{r["w"]*S-28}" height="{r["h"]*S-24}" fill="#ecdcb8"/></g>')

# ---- portal berkunci ----
ox, oy = P(0, -182)
add(f'<circle cx="{ox}" cy="{oy}" r="34" fill="url(#glow)"/>'
    f'<path d="M{ox-16},{oy+14} v-14 a16,16 0 0 1 32,0 v14" fill="none" stroke="#b8862e" stroke-width="6"/>'
    f'<rect x="{ox-5}" y="{oy-1}" width="10" height="8" rx="1.5" fill="#7a4f12"/><path d="M{ox-3},{oy-1} v-3 a3,3 0 0 1 6,0 v3" fill="none" stroke="#7a4f12" stroke-width="1.6"/>')


# ---- label ----
def label(n, text, x, z, dx=0, dy=0, anchor="middle"):
    px, py = P(x, z)
    px += dx
    py += dy
    add(f'<g><circle cx="{px - (len(text.replace('&amp;','&'))*4.4+16 if anchor=="middle" else -2)}" cy="{py-5}" r="10" fill="#3b2414"/>'
        f'<text x="{px - (len(text.replace('&amp;','&'))*4.4+16 if anchor=="middle" else -2)}" y="{py-1}" text-anchor="middle" class="t" style="fill:#f6d27a;font-size:12px">{n}</text>'
        f'<text x="{px - (0 if anchor=="middle" else -16)}" y="{py}" text-anchor="{anchor}" class="t" style="font-size:16px;paint-order:stroke;stroke:#f4e6c8;stroke-width:4px">{text}</text></g>')


label(1, "Tempat Karavan", 0, 200, dy=6)
label(2, "Pasar", 40, 95, anchor="start")
label(3, "Masjid Nabawi", 0, -66)
label(4, "Rumah Ilmu", -82, -40)
label(5, "Kebun Kurma &amp; Telaga", 140, -82)
label(6, "Portal (berkunci)", 14, -186, anchor="start")
for tx, txt in ((122, "Harrah (padang batu lava)"), (878, "Harrah (padang batu lava)")):
    add(f'<text x="{tx}" y="560" transform="rotate(-90 {tx} 560)" text-anchor="middle" class="b" style="font-size:14px;fill:#f1e3c6">{txt}</text>')

# tajuk, kompas, skala, petunjuk
add('<text x="500" y="62" text-anchor="middle" class="t" style="font-size:34px">Peta Madinah: Peringkat 1</text>'
    '<text x="500" y="92" text-anchor="middle" class="b" style="font-size:17px">Gambaran rekaan, zaman Imam Nafi&#8217; (tanpa kubah hijau). Draf untuk kelulusan pemilik.</text>'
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
leg = [("star", "Titik mula pemain"), ("hujrah", "Hujrah: tidak dimodel terperinci, tidak boleh dimasuki"),
       ("cols", "Kawasan beratap bertiang (dewan solat di sebelah kiblat)"), ("tower", "Menara (bilangan &amp; kedudukan perlu disahkan)")]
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
add('<rect width="1000" height="1180" fill="url(#vig)" pointer-events="none"/><rect width="1000" height="1180" filter="url(#paper)" opacity=".8"/>')
add("</svg>")
open(OUT, "w").write("\n".join(o))
import json, os
LAYOUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/world/madinah/layout.json")
os.makedirs(os.path.dirname(LAYOUT), exist_ok=True)
json.dump({
    "_nota": "Dijana oleh tools/peta/madinah_peta.py. Jangan sunting dengan tangan. Meter: x ke timur, z ke selatan.",
    "size": 400, "zones": ZONES, "road": ROAD, "roadEast": ROAD_EAST,
    "houses": [[round(x, 2), round(z, 2), round(w, 2), round(h, 2)] for x, z, w, h in houses],
    "palms": [[round(x, 2), round(z, 2)] for x, z in PALMS],
    "stalls": STALLS, "tents": TENTS, "well": [ZONES["kebun"]["x"], ZONES["kebun"]["z"] + 6],
}, open(LAYOUT, "w"), indent=None, separators=(",", ":"))
print("rumah", len(houses), "palma", len(PALMS), "->", os.path.normpath(LAYOUT))
