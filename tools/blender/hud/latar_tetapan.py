"""Latar menu Tetapan (pasar waktu senja, kabur) dan muka album "Senja di Madinah".

Kedua-duanya gambar dunia RAWI sendiri (tools/uji, High, waktu senja), diwarnakan semula kepada emas.
python latar_tetapan.py <pasar.png> <masjid.png> <folder keluar>
"""
import sys

import cv2
import numpy as np
from PIL import Image

market, mosque, out = sys.argv[1:4]


def golden(img, amount):
    """Langit ungu menjadi emas: cahaya kekal, warna ditarik ke umber, emas dan krim."""
    f = img.astype(np.float32) / 255
    lum = f @ np.array([0.30, 0.59, 0.11], np.float32)
    stops = np.array([0, 0.16, 0.42, 0.7, 1.0])
    tones = np.array([[20, 9, 4], [78, 42, 20], [186, 118, 56], [240, 190, 116], [255, 240, 208]], np.float32) / 255
    warm = np.stack([np.interp(lum, stops, tones[:, c]) for c in range(3)], -1)
    # Hijau kubah dan pokok kurma dikekalkan; ungu dan biru paling banyak diwarnakan.
    blue = np.clip((f[..., 2] - 0.62 * f[..., 0]) * 4, 0, 1)
    green = np.clip((f[..., 1] - np.maximum(f[..., 0], f[..., 2])) * 5, 0, 1)
    k = np.clip(amount + 0.45 * blue - 0.5 * green, 0, 0.95)[..., None]
    return f * (1 - k) + warm * k


def save(f, name, quality):
    Image.fromarray((np.clip(f, 0, 1) * 255).round().astype(np.uint8)).save(f"{out}/{name}.webp", quality=quality, method=6)


# Latar: kabur seperti di luar fokus lensa, cahaya hangat dari kanan.
m = np.asarray(Image.open(market).convert("RGB").resize((1600, 900), Image.LANCZOS))
g = golden(m, 0.34)
h, w = g.shape[:2]
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
sun = np.exp(-(((xx - 0.80 * w) / (0.36 * w)) ** 2 + ((yy - 0.30 * h) / (0.42 * h)) ** 2))[..., None]
g = g * (0.92 + 0.30 * sun) + np.array([0.16, 0.09, 0.03], np.float32) * sun
# Cakera kabur (bokeh): lampu menjadi bulatan lembut, bukan cuma pudar.
r = 9
yy2, xx2 = np.mgrid[-r : r + 1, -r : r + 1]
disc = ((xx2**2 + yy2**2) <= r * r).astype(np.float32)
lin = np.clip(g, 0, 1) ** 2.2
lin = cv2.filter2D(lin * (1 + 2.2 * np.clip(lin.max(-1, keepdims=True) - 0.6, 0, 1)), -1, disc / disc.sum(), borderType=cv2.BORDER_REFLECT)
g = cv2.GaussianBlur(np.clip(lin, 0, 1) ** (1 / 2.2), (0, 0), 2.2)
save(g, "latar-tetapan", 78)

# Muka album: dilicinkan seperti lukisan, dengan butir kanvas halus.
a = np.asarray(Image.open(mosque).convert("RGB"))
x0, y0, n = 872, 26, 690
a = a[y0 : y0 + n, x0 : x0 + n]
p = cv2.edgePreservingFilter(a, flags=1, sigma_s=14, sigma_r=0.28)
p = golden(p, 0.22)
yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
sun = np.exp(-(((xx - 0.90) / 0.42) ** 2 + ((yy - 0.52) / 0.36) ** 2))[..., None]
p = p * (0.95 + 0.22 * sun) + np.array([0.20, 0.11, 0.03], np.float32) * sun
edge = np.clip(1.12 - 0.62 * ((xx - 0.5) ** 2 + (yy - 0.5) ** 2) ** 0.5 * 1.35, 0.55, 1.02)[..., None]
grain = cv2.GaussianBlur(np.random.default_rng(3).normal(0, 1, (n, n)).astype(np.float32), (0, 0), 0.8)[..., None]
p = cv2.resize(np.clip(p * edge * (1 + 0.02 * grain), 0, 1).astype(np.float32), (640, 640), interpolation=cv2.INTER_AREA)
save(p, "album-senja", 84)
