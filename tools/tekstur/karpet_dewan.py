"""Permaidani dewan solat RAWI, daripada gambar rujukan pemilik.

Masuk : docs/rujukan/karpet/karpet-dewan-solat.webp (dihasilkan pemilik, 16 Dis 2026)
Keluar: public/textures/madinah/sejadah_{diff,nor_gl,arm}.webp

Satu gambar = satu permaidani (UV 0..1). Corak warna diambil terus daripada gambar;
bulu permaidani (peta normal) dan kekasaran dijana dengan kod di sini.

Jalankan: python3 tools/tekstur/karpet_dewan.py
"""
import os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
SRC = os.path.join(ROOT, "docs", "rujukan", "karpet", "karpet-dewan-solat.webp")
OUT = os.path.join(ROOT, "public", "textures", "madinah")
rng = np.random.default_rng(16)

img = Image.open(SRC).convert("RGB")
W, H = img.size
img.save(os.path.join(OUT, "sejadah_diff.webp"), quality=90, method=6)

# Ketinggian: bulu halus (hingar) + motif cerah sedikit timbul (benang lebih padat).
lum = np.asarray(img.convert("L"), dtype=np.float32) / 255.0
lum = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255.0
pile = rng.random((H, W)).astype(np.float32)
pile = np.asarray(Image.fromarray((pile * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), dtype=np.float32) / 255.0
height = 0.55 * lum + 0.45 * pile

gy, gx = np.gradient(height)
k = 3.0
nx, ny, nz = -gx * k, gy * k, np.ones_like(height)
n = np.sqrt(nx * nx + ny * ny + nz * nz)
nor = np.stack([nx / n, ny / n, nz / n], axis=-1) * 0.5 + 0.5
Image.fromarray((nor * 255).astype(np.uint8)).save(os.path.join(OUT, "sejadah_nor_gl.webp"), quality=90, method=6)

ao = 0.78 + 0.22 * height
rough = 0.9 + 0.08 * (pile - 0.5)
arm = np.stack([ao, rough, np.zeros_like(ao)], axis=-1)
Image.fromarray((np.clip(arm, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, "sejadah_arm.webp"), quality=90, method=6)
print("siap", W, H)
