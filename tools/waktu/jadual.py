"""
Jadual waktu solat rasmi JAKIM, satu fail kecil bagi setiap zon.

1. Muat turun daripada pelayan rasmi e-Solat (satu permintaan setahun bagi setiap zon, perlahan-lahan):
     python -I tools/waktu/jadual.py ambil <zon-rasmi.json> <folder mentah> 2027-01-01 2027-12-31
2. Susun untuk permainan:
     python -I tools/waktu/jadual.py susun <folder mentah> public/waktu

Pelayan itu menolak julat lebih daripada setahun. Setiap hari ditulis "subuh zohor asar maghrib isyak"
dalam waktu Malaysia (UTC+8), supaya mudah disemak dengan mata.
"""
import datetime as dt
import glob
import json
import os
import re
import subprocess
import sys
import time

URL = 'https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=duration&zone='
MONTH = {m: i // 2 + 1 for i, m in enumerate('Jan Jan Feb Feb Mar Mac Apr Apr May Mei Jun Jun Jul Jul Aug Ogos Sep Sep Oct Okt Nov Nov Dec Dis'.split())}
MONTH['Ogo'] = 8
NAMES = ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')


def fetch(official, folder, first, last):
    os.makedirs(folder, exist_ok=True)
    for zone in json.load(open(official, encoding='utf-8')):
        path = f'{folder}/{zone}-{first}.json'
        r = subprocess.run(['curl', '-s', '-m', '30', '-A', 'prayer-times-check/1.0', '-o', path, '-w', '%{http_code}', '-d', f'datestart={first}&dateend={last}', URL + zone], capture_output=True, text=True)
        if r.stdout != '200':
            sys.exit(f'{zone}: pelayan menjawab {r.stdout}; berhenti')
        time.sleep(0.5)


def arrange(folder, out):
    zones = sorted({os.path.basename(f)[:5] for f in glob.glob(folder + '/*.json')})
    os.makedirs(out, exist_ok=True)
    spans = set()
    for zone in zones:
        days = {}
        for f in sorted(glob.glob(f'{folder}/{zone}-*.json')):
            data = json.load(open(f, encoding='utf-8'))
            assert data['zone'] == zone, (f, data['zone'])
            for row in data['prayerTime']:
                d, m, y = re.fullmatch(r'(\d\d)-(\w+)-(\d{4})', row['date']).groups()
                hhmm = [row[n][:5] for n in NAMES]
                assert hhmm == sorted(hhmm) and all(re.fullmatch(r'\d\d:\d\d', t) for t in hhmm), (zone, row)
                days[dt.date(int(y), MONTH[m], int(d))] = ' '.join(hhmm)
        keys = sorted(days)
        assert (keys[-1] - keys[0]).days + 1 == len(keys), f'{zone}: ada hari yang hilang'
        # Hari ke hari waktu bergerak seminit dua. Lonjakan yang lebih besar datang daripada JAKIM sendiri
        # (zon diselaraskan pada 1 Januari; puncak Gunung Kinabalu): dikekalkan, dan disenaraikan untuk dilihat.
        for a, b in zip(keys, keys[1:]):
            jump = max(abs(int(s[:2]) * 60 + int(s[3:]) - int(t[:2]) * 60 - int(t[3:])) for s, t in zip(days[a].split(), days[b].split()))
            assert jump <= 12, (zone, a, days[a], days[b])
            if jump > 3:
                print('  lonjakan', zone, a, days[a], '->', days[b])
        spans.add((keys[0].isoformat(), keys[-1].isoformat()))
        json.dump({'from': keys[0].isoformat(), 'days': [days[k] for k in keys]}, open(f'{out}/{zone}.json', 'w'), separators=(',', ':'))
    print(len(zones), 'zon,', spans)


if sys.argv[1] == 'ambil':
    fetch(*sys.argv[2:6])
else:
    arrange(*sys.argv[2:4])
