"""Senarai semua tulisan pada Kaabah dalam game, untuk disemak pemilik -> docs/semakan/kaabah.md"""
import json
import re
from pathlib import Path

DI = Path(__file__).resolve().parent
ayat = json.loads((DI / 'ayat.json').read_text())


def kata(k):
    return re.sub('[\u06d6-\u06ed]', '', ayat[k]['penuh']).split()


def A(k, n=None):
    w = kata(k)
    if k.endswith(':1') and k != '1:1':
        assert w[:4] == kata('1:1')
        w = w[4:]
    return ' '.join(w[:n])


BARIS = [
    ('Hizam, sisi pintu', '2:125', A('2:125'), 'S'),
    ('Hizam, sisi Hijr Ismail', '2:197', A('2:197'), 'S'),
    ('Hizam, sisi barat', '22:26-27', A('22:26') + ' ' + A('22:27'), 'S'),
    ('Hizam, antara Rukun Yamani dan Hajar Aswad', '3:96-97', A('3:96') + ' ' + A('3:97'), 'S'),
    ('Bawah hizam, sisi pintu', '2:127', A('2:127'), 'S'),
    ('Bawah hizam, sisi pintu', '39:53 (sebahagian)', A('39:53', 12), 'S'),
    ('Bawah hizam, sisi Hijr', '15:49', A('15:49'), 'S'),
    ('Bawah hizam, sisi Hijr', '2:186 (sebahagian)', A('2:186', 11), 'S'),
    ('Bawah hizam, sisi barat', '33:47', A('33:47'), 'S'),
    ('Bawah hizam, sisi barat', '4:110', A('4:110'), 'S'),
    ('Bawah hizam, sisi Yamani', '22:32', A('22:32'), 'S'),
    ('Bawah hizam, sisi Yamani', '20:82', A('20:82'), 'S'),
    ('Empat penjuru (bulatan) dan sitarah', '1:1 dan 112:1-4', ' '.join(A(k) for k in ('1:1', '112:1', '112:2', '112:3', '112:4')), 'S'),
    ('Sitarah, atas', '3:133', A('3:133'), 'S'),
    ('Sitarah, tulisan perak besar', '1:1 dan 48:27 (sebahagian)', A('1:1') + ' ' + A('48:27', 13), 'S'),
    ('Sitarah', '24:35 (sebahagian)', A('24:35', 4), 'S'),
    ('Sitarah', '2:144 (sebahagian)', A('2:144', 6), 'S'),
    ('Sitarah', '1:1 dan 106:1-4', ' '.join(A(k) for k in ('1:1', '106:1', '106:2', '106:3', '106:4')), 'S'),
    ('Sitarah', '39:53', A('39:53'), 'S'),
    ('Pintu', '1:1', A('1:1'), 'S'),
    ('Pintu', '15:46', A('15:46'), 'S'),
    ('Qandil (1)', '-', 'يا حي يا قيوم', 'Q'),
    ('Qandil (2)', '-', 'يا رحمن يا رحيم', 'Q'),
    ('Qandil (3)', '-', 'الحمد لله رب العالمين', 'Q'),
    ('Tenunan kain', '-', 'لا إله إلا الله محمد رسول الله', 'T'),
    ('Tenunan kain', '-', 'سبحان الله وبحمده · سبحان الله العظيم', 'T'),
    ('Tenunan kain', '-', 'الله جل جلاله', 'T'),
    ('Tenunan kain', '-', 'يا حنان يا منان', 'T'),
]
SUMBER = {'S': 'Kedudukan: sotor.com', 'Q': '[al-Iqtisadiah 2010](https://www.aleqt.com/2010/08/19/article_431546.html), [al-Bayan 2015](https://www.albayan.ae/amp/five-senses/last-page/2015-09-06-1.2452948)', 'T': 'Wikipedia AR'}
o = ['# Tulisan pada Kaabah (kota Makkah)', '',
     'Teks ayat datang terus daripada Tanzil (edisi *Simple*, melalui api.alquran.cloud) dan **tidak ditaip oleh Claude**. Status semua: `semakan: belum`, menunggu pemilik.', '',
     'Dijana oleh `tools/kota/kaabah/semakan.py`.', '',
     '| Tempat | Surah:ayat | Tulisan | Rujukan kedudukan | Status |', '|---|---|---|---|---|']
o += [f'| {t} | {a} | <span dir="rtl">{x}</span> | {SUMBER[s]} | menunggu semakan |' for t, a, x, s in BARIS]
o += ['', '## Yang bukan salinan tepat kiswah sebenar', '',
      '- **Khat:** Amiri (naskh). Kiswah sebenar memakai khat Tsuluts Jali yang bersilang; susunan barisnya juga berbeza.',
      '- Bahagian sitarah yang menyebut nama pemberi dan tempat buatan **ditinggalkan** dan diganti dengan ragam bunga.',
      '- Susunan qandil (yang mana di sebelah mana) ialah susunan Claude.', '',
      '## Ukuran', '',
      '| Perkara | Dalam game | Sumber |', '|---|---|---|',
      '| Empat sisi | 11.68 (pintu), 9.90 (Hijr), 12.04 (barat), 10.18 m (Yamani) | [Saudipedia](https://saudipedia.com/en/a-list-of-the-dimensions-of-the-four-sides-of-the-holy-kaaba) |',
      '| Tinggi | 13.1 m | [Wikipedia](https://en.wikipedia.org/wiki/Kaaba) |',
      '| Pintu | 3.18 x 1.71 m, 2.22 m dari lantai, dekat Hajar Aswad | [ويكيبيديا](https://ar.wikipedia.org/wiki/الكعبة) |',
      '| Hizam | 0.95 m, sepertiga atas | [ويكيبيديا](https://ar.wikipedia.org/wiki/كسوة_الكعبة) |',
      '| Dinding Hijr | tinggi 1.31, tebal 1.5 m | [Wikipedia](https://en.wikipedia.org/wiki/Kaaba) |',
      '| Syadzarwan | tiga sisi, tiada di bawah pintu dan sisi Hijr, 41 gelang | [ويكيبيديا](https://ar.wikipedia.org/wiki/الكعبة) |',
      '| Arah pintu, jejari Hijr, tempat dan ukuran Maqam Ibrahim | **anggaran** (62°, 4 m, 13 m dari dinding) | daripada gambar; semakan: belum |', '',
      'Rupa ini ialah kiswah dan Maqam **zaman sekarang**, sedangkan cerita game berlaku pada zaman para imam qiraat. Pada zaman itu kiswah, pintu, bingkai Hajar Aswad dan Maqam berbeza rupanya.', '']
p = DI.parents[2] / 'docs/semakan/kaabah.md'
p.write_text('\n'.join(o))
print(p, len(BARIS), 'baris')
