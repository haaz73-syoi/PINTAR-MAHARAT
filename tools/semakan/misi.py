#!/usr/bin/env python3
"""Senarai semakan pemilik untuk misi, bukti dan sejarah: docs/semakan/misi/*.md.

Dijana daripada src/content/misi/*.json, sejarah.ts dan bukti.ts. Jalankan semula selepas teks berubah:
    python3 tools/semakan/misi.py
Status dan catatan yang ditulis pemilik dikekalkan bagi baris yang teks Arabnya tidak berubah; jika teks
berubah, statusnya kembali kepada "menunggu semakan" dan catatan lama kekal.
"""
import json
import re
from pathlib import Path

AKAR = Path(__file__).resolve().parents[2]
ISI = AKAR / 'src/content/misi'
KELUAR = AKAR / 'docs/semakan/misi'
KOTA = ['madinah', 'kufah', 'makkah', 'basrah', 'damsyik', 'fustat', 'baghdad']
MENUNGGU = 'menunggu semakan'


def rata(o, awal=''):
    """Every line with its key: a.b.c, and a.b.2 in a list."""
    if isinstance(o, str):
        yield awal, o
        return
    for k, v in o.items() if isinstance(o, dict) else ((str(i + 1), q) for i, q in enumerate(o)):
        yield from rata(v, f'{awal}.{k}' if awal else k)


def baca(nama):
    return {b: dict(rata(json.loads((ISI / f'{nama}.{b}.json').read_text()))) for b in ('ms', 'en', 'ar')}


def sel(s):
    return s.replace('|', '\\|').replace('\n', ' ')


def lama(fail):
    """What the owner has written so far: key -> (Arabic then, status, note)."""
    out = {}
    if fail.exists():
        for baris in fail.read_text().splitlines():
            m = re.match(r'\| `([^`]+)` \| .* \| <span dir="rtl">(.*?)</span> \| (.*?) \| (.*?) ?\|$', baris)
            if m:
                out[m[1]] = m.groups()[1:]
    return out


def baris(kunci, bm, ar, dulu):
    a, status, catatan = dulu.get(kunci, (None, MENUNGGU, ''))
    if a != sel(ar):
        status = MENUNGGU
    return f'| `{kunci}` | {sel(bm)} | <span dir="rtl">{sel(ar)}</span> | {status} | {catatan} |'


KEPALA = ['| Kunci | BM | Arab | Status | Catatan |', '|---|---|---|---|---|']


def jadual(teks, kunci, dulu):
    return KEPALA + [baris(k, teks['ms'][k], teks['ar'][k], dulu) for k in kunci]


def tulis(nama, tajuk, pendahuluan, bahagian):
    out = [f'# {tajuk}', '', *pendahuluan, '']
    for t, isi in bahagian:
        out += [f'## {t}', '', *isi, '']
    (KELUAR / f'{nama}.md').write_text('\n'.join(out).rstrip() + '\n')


CARA = 'Dijana oleh `tools/semakan/misi.py`. Tukar **Status** kepada `lulus`, atau tulis pembetulan dalam **Catatan**; saya akan masukkan ke dalam permainan.'


def kota(nama, dunia):
    t = baca(nama)
    dulu = lama(KELUAR / f'{nama}.md')
    kod = [k.split('.')[0] for k in t['ms'] if re.match(r'^[A-Z]{2}-\d\.', k)]
    bahagian = [(f'{m}: {t["ms"][m + ".tajuk"]}', jadual(t, [k for k in t['ms'] if k.startswith(m + '.')], dulu)) for m in dict.fromkeys(kod)]
    lain = [k for k in t['ms'] if not re.match(r'^[A-Z]{2}-\d\.', k)]
    bahagian.append(('Penduduk, tempat dan barang', jadual(t, lain, dulu)))
    tulis(nama, f'Semakan misi: {dunia[nama]}', [CARA], bahagian)
    return len(t['ms'])


def umum():
    t = baca('umum')
    dulu = lama(KELUAR / 'umum.md')
    bukti_ts = (AKAR / 'src/world/misi/bukti.ts').read_text()
    rujuk = {m[1]: m[2] for m in re.finditer(r"^  (\w\w): (\{ G.*\}),$", bukti_ts, re.M)}

    dari = {m[1]: ('GM' if m[2] == 'GM' else ''.join(re.findall(r"'([GM])'", m[2])), m[3]) for m in re.finditer(r"^  (\w\w\d): \{ dari: (GM|\[[^\]]*\])(?:, ar: '([^']*)')? \},$", bukti_ts, re.M)}

    def di(id):
        """Only the books the register names for this very statement, and the words it quotes."""
        kitab, petikan = dari[id]
        out = []
        for k, nama in (('G', 'Ghayat al-Nihayah'), ('M', 'Ma‘rifat al-Qurra’')):
            if k in kitab:
                m = re.search(k + r": \{ hlm: '([^']+)', pdf: '([^']+)', no: (\d+) \}", rujuk[id[:2]])
                out.append(f'{nama} {m[1]}, halaman imbasan {m[2]}, no. {m[3]}')
        return '; '.join(out) + (f'<br>Petikan: <span dir="rtl">{petikan}</span>' if petikan else '')

    bukti = [k for k in t['ms'] if re.match(r'^bukti\.', k)]
    isi = ['Setiap kenyataan yang diajar atau ditanya dalam misi. **Semak dengan halaman imbasan sebelum dianggap sah.**', '']
    isi += ['| Kunci | BM | Arab | Status | Catatan |', '|---|---|---|---|---|']
    for k in bukti:
        isi.append(baris(k, f'{t["ms"][k]}<br>{di(k.split(".")[1])}', t['ar'][k], dulu))
    lain = [k for k in t['ms'] if k not in bukti]
    kump = {}
    for k in lain:
        kump.setdefault(k.split('.')[0], []).append(k)
    NAMA = {'nama': 'Nama imam dan perawi', 'ui': 'Butang dan teks antara muka', 'benda': 'Nama barang'}
    tulis('umum', 'Semakan misi: bukti, nama dan butang', [CARA], [('Daftar bukti (G dan M)', isi)] + [(NAMA.get(g, g), jadual(t, ks, dulu)) for g, ks in kump.items()])
    return len(t['ms'])


def sejarah(dunia):
    t = baca('sejarah')
    dulu = lama(KELUAR / 'sejarah.md')
    ts = (AKAR / 'src/world/misi/sejarah.ts').read_text()
    kota_kini, ent = None, []
    for b in ts.splitlines():
        m = re.search(r"\.\.\.di\('(\w+)', \[", b)
        if m:
            kota_kini = m[1]
        for m in re.finditer(r"\['(H\d\d)', \[(.*?)\](?:, '(\w+)')?\],", b):
            ent.append((kota_kini, m[1], re.findall(r"(hadis|sejarah|konteks)\(([^)]*)\)", m[2])))
    pautan = dict(re.findall(r"^  (S\d+): '([^']+)'", ts, re.M))

    def sumber(s):
        m = re.match(r'^(B|Mu)(\d+[a-z]?)$', s)
        nama = t['ms'][f'sumber.{m[1] if m else s}'].replace('{{no}}', m[2] if m else '')
        url = f'https://sunnah.com/{"bukhari" if m[1] == "B" else "muslim"}:{m[2]}' if m else pautan[s]
        return f'[{nama}]({url})'

    LABEL = {'hadis': 'Hadis', 'sejarah': 'Sejarah', 'konteks': 'Konteks'}
    bahagian = []
    for c in KOTA:
        isi = []
        for _, h, perenggan in [e for e in ent if e[0] == c]:
            isi += [f'### {h}: {t["ms"][f"sejarah.{h}.tajuk"]}', '']
            for i, (jenis, s) in enumerate(perenggan):
                isi.append(f'{i + 1}. **{LABEL[jenis]}**: ' + '; '.join(sumber(q) for q in re.findall(r"'([^']+)'", s)))
            isi += ['', *jadual(t, [k for k in t['ms'] if k.startswith(f'sejarah.{h}.')], dulu), '']
        if isi:
            bahagian.append((dunia[c], isi[:-1]))
    bahagian.append(('Nama sumber', jadual(t, [k for k in t['ms'] if k.startswith('sumber.')], dulu)))
    tulis('sejarah', 'Semakan: 48 sejarah tempat', [CARA, '', 'Semua teks ialah **ringkasan kami sendiri** daripada sumber dalam `RAWI-Prompt.txt`, bukan petikan kata demi kata. Buka pautan di atas setiap jadual untuk membandingkannya.'], bahagian)
    assert len(ent) == 48, len(ent)
    return len(t['ms'])


def main():
    KELUAR.mkdir(parents=True, exist_ok=True)
    dunia = json.loads((AKAR / 'src/i18n/ms.json').read_text())['world']['cities']
    kira = {'umum': umum(), **{c: kota(c, dunia) for c in KOTA}, 'sejarah': sejarah(dunia)}
    for k, n in kira.items():
        print(f'{k}: {n} baris')
    print('jumlah', sum(kira.values()))


main()
