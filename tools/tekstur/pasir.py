"""Pasir HD (ambientCG, CC0) -> tekstur kecil untuk web.

    python3 -I tools/tekstur/pasir.py <folder bahan> public/textures/madinah

Folder bahan mengandungi Ground097/, Ground080/, Ground079S/ (zip 2K-JPG yang dibuka).
Setiap bahan jadi satu gambar: R,G = arah permukaan (normal GL), B = tinggi x oklusi (lekuk gelap).
Hanya pasir kota (079S) perlukan gambar warna; dua lagi hampir sewarna, jadi warnanya dalam kod.
"""
import sys
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]


def load(name, kind, mode, size):
    return np.asarray(Image.open(f'{SRC}/{name}/{name}_2K-JPG_{kind}.jpg').convert(mode).resize((size, size), Image.LANCZOS)).astype(float)


for name, out, size in (('Ground097', 'pasir_alun', 1024), ('Ground080', 'pasir_lembut', 1024), ('Ground079S', 'pasir_kota', 1024)):
    n = load(name, 'NormalGL', 'RGB', size)
    h = load(name, 'Displacement', 'L', size)
    ao = load(name, 'AmbientOcclusion', 'L', size) / 255
    lo, hi = np.percentile(h, [1, 99])
    h = np.clip((h - lo) / (hi - lo), 0, 1)
    b = np.clip(h * 0.6 + 0.4 * ao, 0, 1) * 255
    Image.fromarray(np.dstack([n[..., 0], n[..., 1], b]).round().astype('uint8')).save(f'{OUT}/{out}_nrm.webp', quality=82, method=6)

c = load('Ground079S', 'Color', 'RGB', 2048)
Image.fromarray(c.round().clip(0, 255).astype('uint8')).save(f'{OUT}/pasir_kota_diff.webp', quality=72, method=6)

# Butiran plaster untuk dinding Masjid Nabawi, gerbang dan pasar (model pemilik berwarna rata):
# arah permukaan Poly Haven clay_plaster (R, G) + warna yang ditegangkan jadi kelabu (B).
n = np.asarray(Image.open(f'{OUT}/clay_plaster_nor_gl.webp').convert('RGB')).astype(float)
c = np.asarray(Image.open(f'{OUT}/clay_plaster_diff.webp').convert('L')).astype(float)
c = np.clip(127.5 + (c - c.mean()) / max(c.std(), 1e-3) * 38, 0, 255)
Image.fromarray(np.dstack([n[..., 0], n[..., 1], c]).round().astype('uint8')).save(f'{OUT}/plaster_halus_nrm.webp', quality=80, method=6)
