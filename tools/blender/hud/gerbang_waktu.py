"""Masjid Nabawi dalam permainan dilihat melalui gerbang emas, untuk skrin waktu solat (src/ui/solat).

python gerbang_waktu.py <gerbang.png> <folder gambar: siang.png senja.png malam.png> <public/hud>

gerbang.png dirender oleh ikon_tetapan.py. Setiap gambar ialah tangkapan skrin permainan sendiri,
dipotong 774 x 882 bahagian (tapak kamera x 46, z 52, pandangan 60 darjah). Di luar gerbang telus.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

frame, src, dst = sys.argv[1:4]
g = Image.open(frame).convert("RGBA")
a = np.asarray(g.getchannel("A")) / 255.0
# Ruang di dalam gerbang: kawasan lut sinar yang mengandungi titik tengah.
hollow, _ = ndimage.label(a < 0.5)
inside = hollow == hollow[a.shape[0] // 2, a.shape[1] // 2]
inside = ndimage.binary_dilation(inside, iterations=6)
W = 620
H = round(W * g.height / g.width)
for name in ("siang", "senja", "malam"):
    im = Image.open(os.path.join(src, name + ".png")).convert("RGB").resize(g.size, Image.LANCZOS)
    p = np.asarray(im) / 255.0
    if name == "malam":
        # Malam permainan gelap untuk mata yang sudah biasa; dalam bingkai kecil ia perlu lebih cahaya.
        p = 1 - (1 - np.clip(p, 0, 1)) ** 2.6
        p = p * np.array([0.93, 0.98, 1.06])
    # Sedikit gelap di tepi, seperti memandang dari dalam gerbang.
    y, x = np.mgrid[0 : g.height, 0 : g.width]
    d = np.hypot((x / g.width - 0.5) / 0.5, (y / g.height - 0.55) / 0.5)
    p = np.clip(p * (1 - 0.32 * np.clip(d - 0.55, 0, 1) ** 1.5)[..., None], 0, 1)
    out = np.dstack([p, inside.astype(float)])
    im = Image.fromarray((out * 255).round().astype(np.uint8), "RGBA")
    im.alpha_composite(g)
    im = im.resize((W, H), Image.LANCZOS)
    path = os.path.join(dst, f"masjid-{name}.webp")
    im.save(path, quality=84, method=6, alpha_quality=90)
    print(path, im.size, os.path.getsize(path))
