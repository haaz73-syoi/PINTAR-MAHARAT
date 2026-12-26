"""Ukuran Kaabah (meter). Dipakai oleh bentuk.py (rupa) dan ../bina.py (perlanggaran).

Paksi: x ke arah muka pintu, y ke arah Hijr Ismail (kiri-kanan ikut Blender, z ke atas).
Sumber: empat sisi - Saudipedia; tinggi 13.1, pintu 2.22 m dari lantai - Wikipedia (EN/AR); pintu 3.18 x 1.71,
Multazam lebih kurang 2 m, 41 gelang, syadzarwan tiga sisi - Wikipedia AR; Hijr 1.31 x 1.5 m - Wikipedia EN;
hizam 0.95 m di sepertiga atas - Wikipedia AR; Hajar Aswad 1.5 m - ajnet.me. Jarak Maqam dan jejari
Hijr ialah anggaran. Arah: muka pintu menghadap timur laut, penjuru Hajar Aswad ke timur.
"""
from math import cos, hypot, pi, radians, sin

TEMPAT = (-3.26, 0.0)  # dalam bidang masjid (pek pemilik)
PUSING = radians(28)  # muka pintu ke azimut 62 darjah
TINGGI = 13.1
# Penjuru, lawan jam dari atas: Hajar Aswad, Iraqi, Syami, Yamani.
SUDUT = [(5.02, -5.93), (5.02, 5.75), (-4.88, 5.93), (-5.16, -6.11)]
SISI = [hypot(SUDUT[(i + 1) % 4][0] - SUDUT[i][0], SUDUT[(i + 1) % 4][1] - SUDUT[i][1]) for i in range(4)]
SYADZ_LEBAR, SYADZ_TINGGI = 0.46, 0.42
PINTU_TENGAH, PINTU_BAWAH = 2.86, 2.22  # dari penjuru Hajar Aswad; dari lantai
HIZAM = (8.53, 9.48)
HIJR_PUSAT = (0.07, 5.84 + 4.46)
HIJR_DALAM, HIJR_TEBAL, HIJR_TINGGI = 4.0, 1.5, 1.31
HIJR_KAKI = 5.84 + 2.3  # hujung dinding: 2.3 m dari Kaabah
MAQAM = (18.0, 0.52)
MATAF = 20.4


def kotak():
    """Kotak perlanggaran: (x, y, pusing, lebar, dalam, tinggi, tag) dalam bidang Kaabah."""
    x0 = (SUDUT[0][0] + (SUDUT[2][0] + SUDUT[3][0]) / 2) / 2
    w = SUDUT[0][0] - min(SUDUT[2][0], SUDUT[3][0])
    out = [(x0, 0, 0, w + 0.3, 12.1, TINGGI, 'Kaaba')]
    # Syadzarwan: tidak dipijak (tiga sisi; bawah pintu tiada).
    out += [
        (SUDUT[0][0] + SYADZ_LEBAR / 2, -5.93 + 0.72, 0, SYADZ_LEBAR, 2.4, SYADZ_TINGGI, 'edge'),
        (SUDUT[0][0] + SYADZ_LEBAR / 2, (5.75 - 5.93 + 4.2) / 2 + 0.0, 0, SYADZ_LEBAR, 5.75 + 5.93 - 4.2, SYADZ_TINGGI, 'edge'),
        (-5.02 - SYADZ_LEBAR / 2, -0.1, 0, SYADZ_LEBAR + 0.2, 13.0, SYADZ_TINGGI, 'edge'),
        (-0.07, -6.02 - SYADZ_LEBAR / 2, 0, 11.0, SYADZ_LEBAR + 0.2, SYADZ_TINGGI, 'edge'),
    ]
    r = HIJR_DALAM + HIJR_TEBAL / 2
    n = 14
    for i in range(n):
        a = pi * (i + 0.5) / n
        out.append((HIJR_PUSAT[0] + r * cos(a), HIJR_PUSAT[1] + r * sin(a), a + pi / 2, pi * r / n + 0.34, HIJR_TEBAL + 0.12, HIJR_TINGGI, 'Hijr'))
    for s in (-1, 1):
        out.append((HIJR_PUSAT[0] + s * r, (HIJR_KAKI + HIJR_PUSAT[1]) / 2, 0, HIJR_TEBAL + 0.12, HIJR_PUSAT[1] - HIJR_KAKI + 0.1, HIJR_TINGGI, 'Hijr'))
    out.append((*MAQAM, pi / 8, 1.5, 1.5, 3.2, 'Maqam'))
    return out
