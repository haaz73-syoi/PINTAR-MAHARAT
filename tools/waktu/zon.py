"""
Peta zon waktu solat JAKIM: daripada kedudukan (latitud, longitud) kepada kod zon, dalam telefon pemain
sendiri. Tiada kedudukan dihantar ke mana-mana.

Sempadan daerah: Jabatan Perangkaan Malaysia (DOSM), administrative_2_district.geojson (data terbuka).
Nama zon: senarai rasmi e-Solat JAKIM. Pembahagian daerah kepada zon ditulis di bawah, ikut nama itu.

    python -I tools/waktu/zon.py <daerah.geojson> <zon-rasmi.json> public/waktu/zon.json [semakan.png]
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

STEP = 0.01  # darjah, lebih kurang 1.1 km
W0, S0, E0, N0 = 99.55, 0.80, 119.35, 7.45

ZON = {
    'JHR02': 'Johor Bahru, Kota Tinggi, Mersing, Kulai', 'JHR03': 'Kluang, Pontian', 'JHR04': 'Batu Pahat, Muar, Segamat, Tangkak',
    'KDH01': 'Kota Setar, Kubang Pasu, Pokok Sena', 'KDH02': 'Kuala Muda, Yan, Pendang', 'KDH03': 'Padang Terap, Sik', 'KDH04': 'Baling', 'KDH05': 'Bandar Baharu, Kulim', 'KDH06': 'Langkawi',
    'KTN01': 'Bachok, Kota Bharu, Machang, Pasir Mas, Pasir Puteh, Tanah Merah, Tumpat, Kuala Krai', 'KTN02': 'Gua Musang, Jeli, Kecil Lojing',
    'MLK01': 'Alor Gajah, Jasin, Melaka Tengah',
    'NGS01': 'Tampin, Jempol', 'NGS02': 'Jelebu, Kuala Pilah, Rembau', 'NGS03': 'Port Dickson, Seremban',
    'PHG02': 'Kuantan, Pekan', 'PHG03': 'Jerantut, Temerloh, Maran, Bera', 'PHG04': 'Bentong, Lipis, Raub', 'PHG06': 'Cameron Highlands', 'PHG07': 'Rompin',
    'PLS01': 'Perlis', 'PNG01': 'Seberang Perai Tengah, Seberang Perai Utara, Seberang Perai Selatan, Timur Laut, Barat Daya',
    'PRK01': 'Batang Padang, Muallim', 'PRK02': 'Kuala Kangsar, Kinta, Kampar', 'PRK03': 'Hulu Perak', 'PRK05': 'Perak Tengah, Hilir Perak, Bagan Datuk, Manjung', 'PRK06': 'Selama, Larut Dan Matang, Kerian',
    'SBH01': 'Sandakan, Kinabatangan', 'SBH02': 'Beluran, Telupid, Tongod', 'SBH03': 'Lahad Datu, Kunak, Semporna', 'SBH04': 'Tawau, Kalabakan', 'SBH05': 'Kudat, Kota Marudu, Pitas',
    'SBH07': 'Kota Kinabalu, Ranau, Kota Belud, Tuaran, Penampang, Papar, Putatan', 'SBH08': 'Keningau, Tambunan, Nabawan', 'SBH09': 'Beaufort, Kuala Penyu, Sipitang, Tenom',
    'SGR01': 'Gombak, Petaling, Sepang, Ulu Langat, Ulu Selangor', 'SGR02': 'Kuala Selangor, Sabak Bernam', 'SGR03': 'Klang, Kuala Langat',
    'SWK01': 'Limbang, Lawas', 'SWK02': 'Miri, Subis, Marudi, Beluru, Telang Usan', 'SWK03': 'Bintulu, Tatau, Sebauh, Belaga', 'SWK04': 'Sibu, Mukah, Dalat, Song, Kanowit, Kapit, Selangau, Bukit Mabong',
    'SWK05': 'Sarikei, Matu, Julau, Daro, Maradong, Pakan, Tanjung Manis', 'SWK06': 'Lubok Antu, Sri Aman, Betong, Saratok, Pusa, Kabong', 'SWK07': 'Serian, Simunjan, Samarahan, Asajaya, Tebedu', 'SWK08': 'Kuching, Bau, Lundu',
    'TRG01': 'Kuala Terengganu, Marang, Kuala Nerus', 'TRG02': 'Besut, Setiu', 'TRG03': 'Hulu Terengganu', 'TRG04': 'Dungun, Kemaman',
    'WLY01': 'W.P. Kuala Lumpur, W.P. Putrajaya', 'WLY02': 'W.P. Labuan',
}
# Bahagian daerah yang mempunyai zon sendiri: (zon, daerah, barat, selatan, timur, utara). Anggaran;
# pemain boleh menukar kawasan sendiri di Tetapan.
KHAS = [
    ('JHR01', 'Mersing', 104.25, 2.30, 104.80, 2.75),  # Pulau Aur, Pulau Pemanggil
    ('PHG01', 'Rompin', 104.00, 2.60, 104.40, 3.00),  # Pulau Tioman
    ('PHG02', 'Rompin', 102.00, 2.00, 103.28, 3.60),  # Muadzam Shah (Mukim Keratong)
    ('PHG05', 'Bentong', 101.70, 3.27, 101.92, 3.39),  # Genting Sempah, Janda Baik, Bukit Tinggi
    ('PHG06', 'Bentong', 101.70, 3.39, 101.83, 3.47),  # Genting Highlands
    ('PHG06', 'Raub', 101.70, 3.68, 101.78, 3.75),  # Bukit Fraser
    ('PRK04', 'Hulu Perak', 101.25, 5.00, 102.00, 6.20),  # Temengor, Belum
    ('PRK07', 'Larut Dan Matang', 100.78, 4.85, 100.81, 4.88),  # Bukit Larut
    ('KDH07', 'Yan', 100.42, 5.775, 100.45, 5.80),  # Puncak Gunung Jerai
    ('KDH07', 'Kuala Muda', 100.42, 5.775, 100.45, 5.80),
    ('SBH02', 'Kinabatangan', 116.00, 4.00, 117.65, 6.50),  # Kuamut, Pinangah
    ('SBH06', 'Ranau', 116.53, 6.05, 116.59, 6.10),  # Gunung Kinabalu
    ('SBH06', 'Kota Belud', 116.53, 6.05, 116.59, 6.10),
]

src, official, out = sys.argv[1:4]
names = json.load(open(official, encoding='utf-8'))
codes = sorted(names)
index = {c: i + 1 for i, c in enumerate(codes)}  # 0 = bukan Malaysia, atau laut
where = {d.strip(): c for c, ds in ZON.items() for d in ds.split(',')}

w, h = round((E0 - W0) / STEP), round((N0 - S0) / STEP)
grid = np.zeros((h, w), np.uint8)
OVER = 4  # dilukis lebih halus, kemudian majoriti
px = lambda lon, lat: ((lon - W0) / STEP * OVER, (lat - S0) / STEP * OVER)
votes = np.zeros((h, w), np.uint8)
missing = []
for f in json.load(open(src, encoding='utf-8'))['features']:
    d = f['properties']['district']
    if d not in where:
        missing.append(d)
        continue
    mask = Image.new('L', (w * OVER, h * OVER))
    draw = ImageDraw.Draw(mask)
    g = f['geometry']
    for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
        draw.polygon([px(*p[:2]) for p in poly[0]], fill=1)
        for hole in poly[1:]:
            draw.polygon([px(*p[:2]) for p in hole], fill=0)
    n = np.asarray(mask).reshape(h, OVER, w, OVER).sum((1, 3)).astype(np.uint8)
    # Sel sempadan ikut daerah yang memenuhi paling banyak; sel pantai cukup ada sedikit darat.
    win = n > votes
    votes[win] = n[win]
    grid[win] = index[where[d]]
    for z, dd, x0, y0, x1, y1 in KHAS:
        if dd != d:
            continue
        a, b = round((x0 - W0) / STEP), round((x1 - W0) / STEP)
        c, e = round((y0 - S0) / STEP), round((y1 - S0) / STEP)
        part = np.zeros_like(win)
        part[max(0, c):e, max(0, a):b] = True
        grid[win & part] = index[z]
assert not missing, missing

# Setiap baris (dari selatan): "panjang.zon" berturut-turut, asas 36.
B = '0123456789abcdefghijklmnopqrstuvwxyz'
def b36(n):
    s = ''
    while True:
        s, n = B[n % 36] + s, n // 36
        if not n:
            return s
rows = []
for r in grid:
    cut = np.flatnonzero(np.diff(r)) + 1
    runs = zip(np.r_[0, cut], np.r_[cut, w])
    line = [f'{b36(b - a)}.{b36(int(r[a]))}' for a, b in runs]
    if line[-1].endswith('.0'):
        line.pop()
    rows.append(' '.join(line))

STATE = {'JHR': 'Johor', 'KDH': 'Kedah', 'KTN': 'Kelantan', 'MLK': 'Melaka', 'NGS': 'Negeri Sembilan', 'PHG': 'Pahang', 'PLS': 'Perlis', 'PNG': 'Pulau Pinang', 'PRK': 'Perak', 'SBH': 'Sabah', 'SGR': 'Selangor', 'SWK': 'Sarawak', 'TRG': 'Terengganu', 'WLY': 'Wilayah Persekutuan'}
TIDY = {'MLK01': 'Seluruh Melaka', 'PNG01': 'Seluruh Pulau Pinang', 'KTN02': 'Gua Musang, Jeli, Lojing', 'PHG07': 'Rompin, Endau, Pontian', 'PHG06': 'Cameron Highlands, Genting Highlands, Bukit Fraser',
        'SGR01': 'Gombak, Petaling, Sepang, Hulu Langat, Hulu Selangor, Shah Alam', 'JHR04': 'Batu Pahat, Muar, Segamat, Gemas, Tangkak', 'KDH01': 'Kota Setar, Kubang Pasu, Pokok Sena',
        'PRK02': 'Ipoh, Kuala Kangsar, Sungai Siput, Batu Gajah, Kampar', 'SWK09': 'Zon Khas (Kampung Patarikan)'}
zones = []
for c in codes:
    ys, xs = np.nonzero(grid == index[c])
    name = TIDY.get(c, names[c].split(' - ', 1)[1].strip())
    zones.append({'id': c, 'state': STATE[c[:3]], 'name': name, **({'at': [round(S0 + (ys.mean() + 0.5) * STEP, 2), round(W0 + (xs.mean() + 0.5) * STEP, 2)]} if len(ys) else {})})
json.dump({'west': W0, 'south': S0, 'step': STEP, 'zones': zones, 'rows': rows}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# Semakan: bandar yang zonnya diketahui daripada nama rasmi zon itu sendiri.
KNOWN = {'Putrajaya': (2.926, 101.696, 'WLY01'), 'Kuala Lumpur': (3.139, 101.687, 'WLY01'), 'Shah Alam': (3.073, 101.518, 'SGR01'), 'Klang': (3.045, 101.446, 'SGR03'), 'Kajang': (2.993, 101.788, 'SGR01'), 'Ipoh': (4.597, 101.090, 'PRK02'),
         'Taiping': (4.851, 100.741, 'PRK06'), 'Teluk Intan': (4.026, 101.021, 'PRK05'), 'Gerik': (5.429, 101.127, 'PRK03'), 'Georgetown': (5.414, 100.329, 'PNG01'), 'Alor Setar': (6.124, 100.368, 'KDH01'), 'Langkawi': (6.327, 99.843, 'KDH06'),
         'Kangar': (6.441, 100.198, 'PLS01'), 'Kota Bharu': (6.125, 102.238, 'KTN01'), 'Gua Musang': (4.884, 101.968, 'KTN02'), 'Kuala Terengganu': (5.330, 103.140, 'TRG01'), 'Dungun': (4.758, 103.425, 'TRG04'), 'Kuantan': (3.816, 103.327, 'PHG02'),
         'Temerloh': (3.450, 102.418, 'PHG03'), 'Bentong': (3.522, 101.909, 'PHG04'), 'Tanah Rata': (4.471, 101.376, 'PHG06'), 'Genting': (3.424, 101.793, 'PHG06'), 'Muadzam Shah': (3.06, 103.09, 'PHG02'), 'Kuala Rompin': (2.80, 103.48, 'PHG07'), 'Tioman': (2.79, 104.17, 'PHG01'),
         'Seremban': (2.726, 101.938, 'NGS03'), 'Kuala Pilah': (2.739, 102.249, 'NGS02'), 'Melaka': (2.195, 102.250, 'MLK01'), 'Muar': (2.044, 102.568, 'JHR04'), 'Johor Bahru': (1.493, 103.741, 'JHR02'), 'Kluang': (2.030, 103.318, 'JHR03'),
         'Kuching': (1.553, 110.344, 'SWK08'), 'Sibu': (2.287, 111.831, 'SWK04'), 'Bintulu': (3.171, 113.042, 'SWK03'), 'Miri': (4.399, 113.991, 'SWK02'), 'Limbang': (4.75, 115.00, 'SWK01'), 'Sri Aman': (1.237, 111.462, 'SWK06'), 'Kota Kinabalu': (5.980, 116.073, 'SBH07'),
         'Sandakan': (5.839, 118.117, 'SBH01'), 'Tawau': (4.245, 117.891, 'SBH04'), 'Lahad Datu': (5.027, 118.327, 'SBH03'), 'Keningau': (5.338, 116.160, 'SBH08'), 'Kudat': (6.883, 116.847, 'SBH05'), 'Labuan': (5.283, 115.230, 'WLY02'), 'Singapura': (1.30, 103.85, None), 'Bandar Seri Begawan': (4.903, 114.940, None)}
bad = 0
for city, (la, lo, want) in KNOWN.items():
    got = grid[int((la - S0) / STEP), int((lo - W0) / STEP)]
    got = codes[got - 1] if got else None
    if got != want:
        bad += 1
        print('TIDAK SAMA', city, got, 'sepatutnya', want)
have = {codes[i - 1] for i in np.unique(grid) if i}
print(f'{len(KNOWN) - bad}/{len(KNOWN)} bandar betul; zon dalam peta {len(have)}/{len(codes)}; tiada:', sorted(set(codes) - have), f'; {len(json.dumps(rows)) // 1024} KB')
if len(sys.argv) > 4:
    rng = np.random.default_rng(4)
    pal = np.r_[[[30, 40, 60]], rng.integers(70, 240, (len(codes), 3))].astype(np.uint8)
    Image.fromarray(pal[grid[::-1]]).save(sys.argv[4])
