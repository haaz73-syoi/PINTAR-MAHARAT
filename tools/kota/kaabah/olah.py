"""Lukisan lukis.cjs -> tekstur game: benang emas dan perak yang timbul, pintu emas, tenunan kiswah.

  python3 tools/kota/kaabah/olah.py <folder lukis> <folder keluar>

sulam.webp + sulam-n.webp   hizam, kepingan ayat, samadiyah, qandil   (12 m x 6 m pada 340 px/m)
pintu.webp + pintu-n.webp   sitarah, pintu emas, jeriji Maqam
tenun.webp                  tenunan jakar 1 m x 1 m (kelabu: terang = huruf)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

IN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
KAIN = np.array([0.050, 0.049, 0.053])
EMAS = np.array([0.88, 0.69, 0.36])
PERAK = np.array([0.83, 0.82, 0.79])


def baca(n):
    return np.asarray(Image.open(IN / f'{n}.png').convert('RGB')).astype('f4') / 255


def tinggi(c, puncak=9.0):
    """Benang disulam di atas isian: bulat di tengah huruf, turun di tepinya."""
    d = nd.distance_transform_edt(c > 0.5)
    h = np.sqrt(np.clip(d / puncak, 0, 1))
    return nd.gaussian_filter(h * (c > 0.02), 0.9)


def benang(shape, arah=1.0):
    y, x = np.mgrid[0 : shape[0], 0 : shape[1]].astype('f4')
    r = np.random.default_rng(7)
    kasar = nd.gaussian_filter(r.standard_normal(shape).astype('f4'), (1.2, 2.2))
    kasar /= kasar.std()
    return 0.5 + 0.5 * np.sin((x * arah + y) * 1.55 + kasar * 0.5), kasar


def normal(h, kuat):
    gx = nd.sobel(h, 1) / 8 * kuat
    gy = nd.sobel(h, 0) / 8 * kuat
    n = np.dstack([-gx, gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def simpan(a, nama, q, saiz=None):
    im = Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype('u1'))
    if saiz:
        im = im.resize(saiz, Image.LANCZOS)
    im.save(OUT / nama, quality=q, method=6)
    print(nama, im.size, (OUT / nama).stat().st_size // 1024, 'KB')


def sulam(a):
    g, s = a[..., 0], a[..., 1]
    c = np.maximum(g, s)
    h = tinggi(c)
    b, kasar = benang(c.shape)
    warna = EMAS * g[..., None] / np.maximum(c, 1e-4)[..., None] + PERAK * s[..., None] / np.maximum(c, 1e-4)[..., None]
    # Terang di puncak benang, tembaga gelap di lereng.
    terang = 0.5 + 0.5 * h + 0.1 * (b - 0.5) * (0.4 + h) + 0.035 * kasar
    emas = warna * terang[..., None] * np.array([1, 0.96 + 0, 0.9]) ** (1 - h[..., None])
    # Bayang kecil di kain, di sekeliling sulaman.
    bayang = 1 - 0.55 * np.clip(nd.gaussian_filter(c, 5) * 1.6, 0, 1)
    kain = KAIN * (bayang * (1 + 0.1 * kasar))[..., None]
    return kain * (1 - c[..., None]) + emas * c[..., None], h + 0.06 * (b - 0.5) * c


a = baca('sulam')
w, h = sulam(a)
simpan(w, 'sulam.webp', 82)
simpan(normal(h, 5.0), 'sulam-n.webp', 80, (2048, 1024))

a = baca('pintu')
w, h = sulam(a)
P = (slice(0, 1065), slice(1060, 1810))
t = nd.gaussian_filter(a[P][..., 2], 1.5)
halus = nd.gaussian_filter(t, 14)
rng = np.random.default_rng(3)
tompok = nd.gaussian_filter(rng.standard_normal(t.shape), 22)
tompok /= tompok.std()
ketuk = nd.gaussian_filter(rng.standard_normal(t.shape), 1.6)
ketuk /= ketuk.std()
cekung = np.clip((halus - t) * 4.2, 0, 1)
kilat = np.clip((t - halus) * 3.4, 0, 1)
emas = np.array([0.80, 0.585, 0.25])
pintu = emas * (0.86 + 0.05 * tompok + 0.03 * ketuk)[..., None] * (1 - 0.62 * cekung[..., None]) + np.array([0.17, 0.15, 0.10]) * kilat[..., None]
# Celah antara dua daun pintu dan lekuk yang dalam menjadi perang tua.
pintu = pintu * (1 - 0.35 * cekung[..., None] * np.array([0.2, 0.6, 1.0]))
w[P] = pintu
h[P] = t * 3.2 + ketuk * 0.012
simpan(w, 'pintu.webp', 82)
simpan(normal(h, 5.0), 'pintu-n.webp', 80, (1024, 1024))

a = baca('tenun')[..., 0]
# Berulang tanpa sambungan: ditapis secara melingkar.
r = np.random.default_rng(5)
y, x = np.mgrid[0:1024, 0:1024].astype('f4')
kepar = 0.5 + 0.5 * np.sin((x + y) * 2 * np.pi / 8)
bintik = nd.gaussian_filter(r.standard_normal(a.shape), 1.1, mode='wrap')
bintik /= bintik.std()
m = nd.gaussian_filter(a, 0.8, mode='wrap')
k = 0.42 + 0.33 * m + 0.05 * (kepar - 0.5) * (1 - 2 * m) + 0.02 * bintik
im = Image.fromarray(np.clip(k * 255, 0, 255).astype('u1'))
im.save(OUT / 'tenun.webp', quality=78, method=6)
print('tenun.webp', (OUT / 'tenun.webp').stat().st_size // 1024, 'KB')
# Untuk peranti ringan: separuh saiz, tanpa peta timbul.
for n in ('sulam', 'pintu'):
    im = Image.open(OUT / f'{n}.webp').convert('RGB')
    im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(OUT / f'{n}-rendah.webp', quality=80, method=6)
    print(f'{n}-rendah.webp', (OUT / f'{n}-rendah.webp').stat().st_size // 1024, 'KB')
