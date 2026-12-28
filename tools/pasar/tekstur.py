#!/usr/bin/env python3
"""Lapisan bahan pasar: kayu, kain, anyaman, tembikar (satu fail, empat petak 512 x 512 dari atas ke bawah).

Merah dan hijau = arah permukaan (normal, x dan y); biru = tona dan tinggi (0.5 = tiada perubahan).
Kayu diambil daripada rough_wood Poly Haven (CC0, sudah ada dalam projek); tiga lagi dilukis oleh kod ini.
Guna: python -I tools/pasar/tekstur.py   (perlu numpy dan Pillow)
"""
from pathlib import Path
import numpy as np
from PIL import Image

N = 512
D = Path(__file__).resolve().parents[2] / 'public/textures/madinah'
rng = np.random.default_rng(7)
y, x = np.mgrid[0:N, 0:N] / N
T = 2 * np.pi


def hingar(kasar, rata=(1, 1)):
    """Hingar berulang (tileable) dengan spektrum lembut; rata = regangan (y, x)."""
    f = np.fft.fft2(rng.standard_normal((N, N)))
    fy, fx = np.meshgrid(np.fft.fftfreq(N) * N * rata[0], np.fft.fftfreq(N) * N * rata[1], indexing='ij')
    r = np.hypot(fx, fy)
    out = np.real(np.fft.ifft2(f * np.exp(-((r / kasar) ** 2)) * (r > 0)))
    return out / out.std()


def lapis(tinggi, tona, kuat):
    dx = (np.roll(tinggi, -1, 1) - np.roll(tinggi, 1, 1)) * kuat
    dy = (np.roll(tinggi, -1, 0) - np.roll(tinggi, 1, 0)) * kuat
    n = np.stack([-dx, dy, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    b = np.clip(0.5 + (tona - tona.mean()), 0, 1)
    return np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, b], -1)


def kayu():
    nor = np.asarray(Image.open(D / 'rough_wood_nor_gl.webp').convert('RGB').resize((N, N), Image.LANCZOS)) / 255
    lum = np.asarray(Image.open(D / 'rough_wood_diff.webp').convert('L').resize((N, N), Image.LANCZOS)) / 255
    # Tompok besar dibuang supaya hanya urat dan retak yang tinggal.
    f = np.fft.fft2(lum)
    r = np.hypot(*np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij'))
    urat = np.real(np.fft.ifft2(f * (1 - 0.75 * np.exp(-((r / 2.5) ** 2)))))
    urat = (urat - urat.mean()) / urat.std()
    return np.stack([nor[..., 0], nor[..., 1], np.clip(0.5 + urat * 0.17, 0, 1)], -1)


def kain():
    """Tenunan biasa: benang atas-bawah, setiap benang tidak sama tebal."""
    n = 40
    u, v = x * n, y * n
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    atas = (iu + iv) % 2 == 0
    a, b = np.cos((u % 1 - 0.5) * np.pi), np.cos((v % 1 - 0.5) * np.pi)
    tinggi = np.where(atas, a * (0.55 + 0.45 * b), b * (0.55 + 0.45 * a))
    lusi, pakan = rng.normal(0, 1, n), rng.normal(0, 1, n)
    tona = np.where(atas, lusi[iu], pakan[iv]) * 0.055 + tinggi * 0.22 + hingar(5) * 0.02
    return lapis(tinggi, tona, 0.9)


def anyaman():
    """Bakul lingkar: tali pelepah berlapis, dijahit serong."""
    n, m = 8, 20
    v = y * n
    iv = np.floor(v)
    f = v % 1
    u = (x * m + f * 0.55 + (iv % 2) * 0.5)
    bulat = np.sqrt(np.clip(1 - (2 * f - 1) ** 2, 0, 1))
    jahit = np.abs(np.sin(u * np.pi)) ** 0.6
    tinggi = bulat * (0.62 + 0.38 * jahit)
    helai = rng.normal(0, 1, (n, m + 1))[iv.astype(int), np.floor(u).astype(int) % m]
    tona = tinggi * 0.42 + helai * 0.05 + hingar(60, (3, 1)) * 0.02
    return lapis(tinggi, tona, 2.6)


def tembikar():
    """Gelang jari tukang pada tanah liat, dengan butir pasir."""
    gelang = hingar(26, (1, 30))
    butir = hingar(130)
    tinggi = gelang * 0.5 + np.clip(butir - 1.6, 0, 2) * 0.35
    tona = gelang * 0.045 + hingar(7) * 0.05 - np.clip(butir - 1.9, 0, 1) * 0.22
    return lapis(tinggi, tona, 0.5)


semua = np.concatenate([kayu(), kain(), anyaman(), tembikar()], 0)
im = Image.fromarray(np.round(semua * 255).astype(np.uint8))
im.save(D / 'bahan_pasar_nrm.webp', quality=88, method=6)
print(im.size, (D / 'bahan_pasar_nrm.webp').stat().st_size)
