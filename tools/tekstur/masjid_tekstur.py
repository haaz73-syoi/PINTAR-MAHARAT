"""Tekstur Masjid Nabawi RAWI (dilukis dengan kod, tiada sumber luar).

Menjana ke public/textures/madinah/:
  star_tiles_{diff,nor_gl,arm}.webp  jubin bintang hijau-krim (2x2 bintang, 0.9 m)
  carpet_{diff,nor_gl,arm}.webp      permaidani hijau dengan garis saf (1.2 m)
  lattice_diff.webp                  kekisi kayu bercorak bintang, dengan alfa (0.8 m)

Jalankan: python3 tools/tekstur/masjid_tekstur.py
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "textures", "madinah")
N = 1024
rng = np.random.default_rng(7)


def star(cx, cy, r, k=8, inner=0.72):
    """Bintang 8 bucu: dua segi empat bersilang."""
    pts = []
    for i in range(k * 2):
        a = math.pi * i / k + math.pi / 8
        rr = r if i % 2 == 0 else r * inner
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return pts


def normal_from_height(h, strength):
    gy, gx = np.gradient(h.astype(np.float32))
    nx, ny, nz = -gx * strength, gy * strength, np.ones_like(h, dtype=np.float32)
    ln = np.sqrt(nx * nx + ny * ny + nz * nz)
    n = np.stack([nx / ln, ny / ln, nz / ln], -1)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))


def arm(ao, rough):
    a = np.full((N, N), ao, np.uint8) if np.isscalar(ao) else ao
    r = np.full((N, N), rough, np.uint8) if np.isscalar(rough) else rough
    return Image.fromarray(np.stack([a, r, np.zeros((N, N), np.uint8)], -1))


def save(img, name):
    img.save(os.path.join(OUT, name), "WEBP", quality=88, method=6)
    print("->", name, img.size, img.mode)


def wrap_draw(draw_fn, size, tiles):
    """Lukis setiap sel dan sel jiran, supaya tekstur bersambung di tepi."""
    c = size // tiles
    for i in range(-1, tiles + 1):
        for j in range(-1, tiles + 1):
            draw_fn(i * c + c / 2, j * c + c / 2, c)


# ---------- jubin bintang ----------
def star_tiles():
    img = Image.new("RGB", (N, N), (233, 219, 187))
    hgt = Image.new("L", (N, N), 70)
    d, dh = ImageDraw.Draw(img), ImageDraw.Draw(hgt)

    def cell(cx, cy, c):
        # Bintang besar di tengah sel, bintang kecil di bucu sel.
        for (x, y, r, big) in ((cx, cy, c * 0.42, True), (cx - c / 2, cy - c / 2, c * 0.2, False)):
            d.polygon(star(x, y, r + 10), fill=(196, 160, 88))
            d.polygon(star(x, y, r), fill=(28, 104, 74) if big else (38, 122, 88))
            dh.polygon(star(x, y, r + 10), fill=150)
            dh.polygon(star(x, y, r), fill=230)
            if big:
                d.polygon(star(x, y, r * 0.5, inner=0.6), fill=(233, 219, 187))
                d.polygon(star(x, y, r * 0.36, inner=0.6), fill=(46, 138, 98))
                dh.polygon(star(x, y, r * 0.5, inner=0.6), fill=180)
        # Jalur krim yang menghubungkan bintang (seperti jubin zellige).
        for a in range(4):
            ang = a * math.pi / 2
            x0, y0 = cx + math.cos(ang) * c * 0.42, cy + math.sin(ang) * c * 0.42
            x1, y1 = cx + math.cos(ang) * c * 0.5, cy + math.sin(ang) * c * 0.5
            d.line((x0, y0, x1, y1), fill=(196, 160, 88), width=12)
            dh.line((x0, y0, x1, y1), fill=150, width=12)

    wrap_draw(cell, N, 2)
    a = np.asarray(img).astype(np.float32)
    a *= 1 + rng.normal(0, 0.035, (N, N, 1))  # kilau sayu glasir
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    save(img, "star_tiles_diff.webp")
    h = np.asarray(hgt.filter(ImageFilter.GaussianBlur(3)), np.float32) / 255
    save(normal_from_height(h, 9), "star_tiles_nor_gl.webp")
    rough = np.where(np.asarray(hgt) > 200, 70, 120).astype(np.uint8)  # bintang berglasir lebih licin
    save(arm(240, rough), "star_tiles_arm.webp")


# ---------- permaidani ----------
def carpet():
    pile = rng.normal(0, 1, (N, N)).astype(np.float32)
    pile = np.asarray(Image.fromarray(((pile * 18) + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1)), np.float32)
    base = np.array([50, 150, 102], np.float32)
    img = base[None, None, :] * (0.86 + (pile[..., None] - 128) / 128 * 0.3)
    im = Image.fromarray(img.clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    hgt = Image.fromarray(pile.clip(0, 255).astype(np.uint8))
    dh = ImageDraw.Draw(hgt)
    gold, gold2 = (204, 170, 98), (150, 120, 62)
    # Garis saf di hadapan setiap baris: dua garis emas dengan wajik kecil di antaranya.
    for y in (8, 52):
        d.rectangle((0, y, N, y + 6), fill=gold)
        dh.rectangle((0, y, N, y + 6), fill=190)
    for x in range(0, N, 64):
        d.polygon([(x + 32, 18), (x + 48, 33), (x + 32, 48), (x + 16, 33)], fill=gold2)
        d.polygon([(x + 32, 25), (x + 40, 33), (x + 32, 41), (x + 24, 33)], fill=gold)
    # Lengkung sejadah halus di setiap 1.2 m sepanjang baris.
    for x in range(0, N, 256):
        d.arc((x + 40, 120, x + 216, 420), 180, 360, fill=(40, 112, 80), width=6)
        d.line((x + 40, 270, x + 40, 980), fill=(40, 112, 80), width=6)
        d.line((x + 216, 270, x + 216, 980), fill=(40, 112, 80), width=6)
    im = im.filter(ImageFilter.GaussianBlur(0.7))
    save(im, "carpet_diff.webp")
    save(normal_from_height(np.asarray(hgt, np.float32) / 255, 2.2), "carpet_nor_gl.webp")
    save(arm(255, 242), "carpet_arm.webp")


# ---------- kekisi (mashrabiya) ----------
def lattice():
    S = 4  # lukis besar, kecilkan untuk tepi licin
    M = N * S
    img = Image.new("RGBA", (M, M), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    wood, dark = (122, 78, 40, 255), (84, 50, 24, 255)
    wdt = 15 * S

    def cell(cx, cy, c):
        p = star(cx, cy, c * 0.36)
        for w, col in ((wdt + 6 * S, dark), (wdt, wood)):
            d.line(p + [p[0]], fill=col, width=w, joint="curve")
            # Dari setiap bucu bintang ke tepi sel: membentuk kekisi bersambung.
            for i in range(0, 16, 2):
                a = math.pi * i / 8 + math.pi / 8
                x1, y1 = cx + math.cos(a) * c * 0.72, cy + math.sin(a) * c * 0.72
                d.line((p[i][0], p[i][1], x1, y1), fill=col, width=w)
            d.ellipse((cx - c * 0.08, cy - c * 0.08, cx + c * 0.08, cy + c * 0.08), fill=col)

    wrap_draw(cell, M, 4)
    img = img.resize((N, N), Image.LANCZOS)
    save(img, "lattice_diff.webp")


if __name__ == "__main__":
    star_tiles()
    carpet()
    lattice()
