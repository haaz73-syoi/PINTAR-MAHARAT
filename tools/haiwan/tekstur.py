"""Tekstur bulu dan rambut haiwan, dijana sepenuhnya dari kod (tiada gambar luar).
Guna: python tools/haiwan/tekstur.py public/textures/haiwan"""
import sys
import numpy as np
from PIL import Image
out = sys.argv[1]
R = np.random.default_rng(5)


def blur(a, sx, sy):
    fx, fy = np.fft.fftfreq(a.shape[1]), np.fft.fftfreq(a.shape[0])
    g = np.exp(-2 * np.pi ** 2 * ((fx[None] * sx) ** 2 + (fy[:, None] * sy) ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def norm(a, k=2.4):
    a = (a - a.mean()) / a.std()
    return np.clip(a / (2 * k) + 0.5, 0, 1)


# bulu.webp: helaian memanjang ikut V, bersambung di tepi. R = tinggi, G = jalur kasar, B = rumpun lebar
n = 512
fine = blur(R.normal(size=(n, n)), 0.9, 17) + 0.0
mid = blur(R.normal(size=(n, n)), 2.4, 34)
clump = blur(R.normal(size=(n, n)), 9, 40)
height = norm(fine / fine.std() + 0.8 * mid / mid.std() + 0.5 * clump / clump.std())
broad = norm(blur(R.normal(size=(n, n)), 26, 40))
Image.fromarray((np.dstack([height, norm(mid), broad]) * 255).astype('uint8')).save(f'{out}/bulu.webp', quality=92, method=6)

# titik.webp: keratan helaian bagi lapisan bulu (setiap titik satu helaian, terang = tinggi)
m, cells = 256, 40
yy, xx = np.mgrid[0:m, 0:m] / m * cells
dots = np.zeros((m, m))
for i in range(cells):
    for j in range(cells):
        cx, cy, h = j + R.uniform(0.2, 0.8), i + R.uniform(0.2, 0.8), R.uniform(0.45, 1.0)
        dx = (xx - cx + cells / 2) % cells - cells / 2
        dy = (yy - cy + cells / 2) % cells - cells / 2
        dots = np.maximum(dots, h * np.clip(1 - np.hypot(dx, dy) / 0.62, 0, 1) ** 0.8)
Image.fromarray((np.clip(dots, 0, 1) * 255).astype('uint8')).convert('RGB').save(f'{out}/titik.webp', quality=95, method=6)

# rambut.webp: 4 rumpun; atas = pangkal, bawah = hujung yang menipis dan sedikit beralun. Alfa = helaian
w, h = 1024, 1024
rgb, alpha = np.full((h, w), 0.9), np.zeros((h, w))
t = np.arange(h) / h
for c in range(4):
    x0, cw = c * w // 4, w // 4
    ph0 = R.uniform(0, 6.3)
    for k in range(150):
        u = np.clip(R.normal(0, 0.5), -1, 1)
        under = k < 60          # lapisan bawah: lebar dan rapat, supaya rumpun tidak berlubang di pangkal
        end = R.uniform(0.6, 0.86) if under else 1 - 0.3 * abs(u) ** 1.5 - R.uniform(0, 0.2)
        wid, lum = (R.uniform(4, 8), R.uniform(0.8, 0.88)) if under else (R.uniform(1.6, 3.4), R.uniform(0.86, 1.0))
        x = x0 + cw * (0.5 + 0.44 * u)
        cx = x - (x - (x0 + cw / 2)) * 0.45 * t ** 1.8 + 9 * np.sin(ph0 + 5.2 * t) * t + R.uniform(0, 5) * np.sin(R.uniform(0, 6.3) + 6 * t) * t
        rad = np.where(t < end, wid * np.clip(1 - (t / end) ** 2.2, 0, 1) + 0.5, 0)
        for y in range(int(h * end)):
            r = rad[y]
            a, b = max(x0 + 2, int(cx[y] - r - 1)), min(x0 + cw - 2, int(cx[y] + r + 2))
            if b <= a:
                continue
            d = np.abs(np.arange(a, b) - cx[y])
            cov = np.clip(r + 0.5 - d, 0, 1)
            shade = lum * (0.9 + 0.1 * np.clip(1 - d / (r + 0.01), 0, 1))
            rgb[y, a:b] = rgb[y, a:b] * (1 - cov) + shade * cov
            alpha[y, a:b] = np.maximum(alpha[y, a:b], cov)
g = (rgb * 255).astype('uint8')
Image.fromarray(np.dstack([g, g, g, (alpha * 255).astype('uint8')])).save(f'{out}/rambut.webp', quality=88, method=6, exact=True)
