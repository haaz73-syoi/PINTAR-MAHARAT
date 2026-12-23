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

# rambut.webp: 4 jalur helaian; atas = pangkal, bawah = hujung yang menipis. Alfa = helaian
w, h = 512, 512
rgb, alpha = np.full((h, w), 0.8), np.zeros((h, w))
for c in range(4):
    x0, cw = c * w // 4, w // 4
    for k in range(46):
        x = x0 + cw * (0.5 + 0.44 * np.clip(R.normal(0, 0.55), -1, 1))
        amp, ph, f = R.uniform(0, 5), R.uniform(0, 6.3), R.uniform(0.5, 1.4)
        end, wid, lum = R.uniform(0.78, 1.0), R.uniform(1.4, 4.0), R.uniform(0.74, 1.0)
        for y in range(h):
            t = y / h
            if t > end:
                break
            pull = (x - (x0 + cw / 2)) * -0.35 * t ** 2
            cx = x + pull + amp * np.sin(ph + f * t * 6.3) * t
            r = wid * (1 - (t / end) ** 3) + 0.35
            a, b = max(x0 + 1, int(cx - r - 1)), min(x0 + cw - 1, int(cx + r + 2))
            xs = np.arange(a, b)
            cov = np.clip(r + 0.5 - np.abs(xs - cx), 0, 1)
            shade = lum * (0.72 + 0.28 * np.clip(1 - np.abs(xs - cx) / (r + 0.01), 0, 1))
            rgb[y, a:b] = rgb[y, a:b] * (1 - cov) + shade * cov
            alpha[y, a:b] = np.maximum(alpha[y, a:b], cov)
g = (rgb * 255).astype('uint8')
Image.fromarray(np.dstack([g, g, g, (alpha * 255).astype('uint8')])).save(f'{out}/rambut.webp', quality=90, method=6, exact=True)
