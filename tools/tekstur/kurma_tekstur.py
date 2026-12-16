"""Tekstur pokok kurma RAWI (dilukis dengan kod, ikut lakaran pemilik).

Rujukan: docs/rujukan/kurma/kurma-variasi-rendah.webp
Keluar ke public/textures/madinah/:
  kurma_pelepah_diff.webp     satu pelepah (anak daun kiri dan kanan), alfa; x = pangkal -> hujung
  kurma_batang_{diff,nor_gl,arm}.webp  sisik pangkal pelepah pada batang (berulang)

Jalankan: python3 tools/tekstur/kurma_tekstur.py
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "textures", "madinah")
rng = np.random.default_rng(26)


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


# ---------- pelepah ----------
def pelepah():
    S = 2  # lukis 2x, kecilkan untuk tepi licin
    W, H = 1024 * S, 256 * S
    im = Image.new("RGBA", (W, H), (110, 138, 44, 0))
    d = ImageDraw.Draw(im)
    mid = H / 2
    dark, base, light = (84, 116, 32), (128, 160, 50), (186, 200, 84)
    start = 0.06 * W
    x = start
    while x < W - 4 * S:
        t = (x - start) / (W - start)
        # Panjang anak daun: pendek di pangkal (duri), paling panjang di sepertiga, pendek di hujung.
        prof = min(1.0, t / 0.3) ** 0.7 * (1 - 0.7 * max(0.0, (t - 0.3) / 0.7) ** 1.4)
        length = (mid - 4 * S) * (0.1 + 0.9 * prof)
        width = (6 + 9 * prof) * S
        for side in (-1, 1):
            a = math.radians(42 + 12 * t + rng.uniform(-5, 5))
            x0 = x + rng.uniform(-2, 2) * S
            left, right, rib = [], [], []
            n = 10
            for i in range(n + 1):
                u = i / n
                aa = a - 0.35 * u * u  # melengkung ke arah hujung pelepah
                px = x0 + math.cos(aa) * length * u + 0.1 * length * u * u
                py = mid + side * math.sin(aa) * length * u
                dx, dy = math.cos(aa), side * math.sin(aa)
                w = width * (math.sin(math.pi * min(1.0, 0.15 + u)) ** 0.8) * (1 - u) ** 0.35
                left.append((px - dy * w / 2, py + dx * w / 2))
                right.append((px + dy * w / 2, py - dx * w / 2))
                rib.append((px, py))
            shade = rng.uniform(0, 1)
            col = mix(dark, base, 0.35 + 0.65 * shade)
            d.polygon(left + right[::-1], fill=col + (255,))
            # Separuh anak daun lebih cerah (lipatan), urat tengah cerah.
            d.polygon(rib + right[::-1], fill=mix(col, light, 0.35) + (255,))
            d.line(rib[:-1], fill=mix(col, light, 0.7) + (255,), width=max(1, S))
        x += (9 + 4 * t) * S
    # Pelepah (rachis): kuning kehijauan, tebal di pangkal.
    for i in range(0, W, 2):
        t = i / W
        w = (12 - 9 * t) * S
        d.line([(i, mid - w / 2), (i, mid + w / 2)], fill=mix((206, 190, 80), (160, 170, 64), t) + (255,), width=3)
    im = im.resize((1024, 256), Image.LANCZOS)
    im.save(os.path.join(OUT, "kurma_pelepah_diff.webp"), quality=92, method=6)


# ---------- batang ----------
def batang():
    """Sisik pangkal pelepah bersilang, 5 sisik melintang x 4 baris; berulang pada u dan v.
    Baris bawah dilukis dahulu, baris atas menindih: hujung bulat setiap sisik menghala ke bawah.
    Dilukis pada kanvas 3 x 3 kali ganda, kemudian bahagian tengah dipotong supaya sambungan sepadan."""
    N = 512
    S = 2
    big = N * S
    cols, rows = 5, 4
    cw, rh = big / cols, big / rows
    hgt = Image.new("L", (big * 3, big * 3), 30)
    col = Image.new("RGB", (big * 3, big * 3), (82, 52, 30))
    dh, dc = ImageDraw.Draw(hgt), ImageDraw.Draw(col)
    shades = rng.uniform(0.84, 1.1, size=(rows, cols))
    for r in range(rows * 3, -2, -1):
        for c in range(-1, cols * 3 + 1):
            cx = (c + (0.5 if r % 2 else 0)) * cw
            top = r * rh
            sh = shades[r % rows, c % cols]
            x0, x1 = cx - cw * 0.66, cx + cw * 0.66
            y0, y1 = top - rh * 0.1, top + rh * 1.2
            for k in range(12, 0, -1):
                t = k / 12
                ins = (1 - t) * cw * 0.14
                cc = mix((96, 60, 32), (190, 140, 86), (1 - t) ** 0.6)
                cc = tuple(min(255, int(v * sh)) for v in cc)
                hv = int(50 + 200 * (1 - t) ** 0.6)
                ex = [x0 + ins, y1 - (y1 - y0) * 0.62, x1 - ins, y1 - ins * 0.4]
                rc = [x0 + ins, y0, x1 - ins, (ex[1] + ex[3]) / 2]
                for dr, fill in ((dc, cc), (dh, hv)):
                    dr.ellipse(ex, fill=fill)
                    dr.rectangle(rc, fill=fill)
    box = (big, big, big * 2, big * 2)
    col, hgt = col.crop(box), hgt.crop(box)
    col = col.resize((N, N), Image.LANCZOS)
    hgt = hgt.resize((N, N), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.0))
    # Gentian menegak pada sisik.
    c = np.asarray(col).astype(np.float32)
    fib = rng.random((N, N)).astype(np.float32)
    fib = np.asarray(Image.fromarray((fib * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
    streak = np.asarray(Image.fromarray((rng.random((N, N)) * 255).astype(np.uint8)).resize((N, N // 16)).resize((N, N)), np.float32) / 255
    c *= (0.86 + 0.14 * fib + 0.14 * streak)[..., None]
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "kurma_batang_diff.webp"), quality=90, method=6)
    h = np.asarray(hgt, np.float32) / 255 + 0.04 * fib + 0.04 * streak
    gy, gx = np.gradient(h)
    k = 6.0
    nx, ny, nz = -gx * k, gy * k, np.ones_like(h)
    n = np.sqrt(nx * nx + ny * ny + nz * nz)
    nor = np.stack([nx / n, ny / n, nz / n], -1) * 0.5 + 0.5
    Image.fromarray((nor * 255).astype(np.uint8)).save(os.path.join(OUT, "kurma_batang_nor_gl.webp"), quality=90, method=6)
    arm = np.stack([0.55 + 0.45 * h, np.full_like(h, 0.88), np.zeros_like(h)], -1)
    Image.fromarray((np.clip(arm, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, "kurma_batang_arm.webp"), quality=90, method=6)


if __name__ == "__main__":
    pelepah()
    batang()
    print("siap")
