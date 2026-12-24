"""PNG daripada bahagian.py dan ikon.py -> public/hud/*.webp (telus). python kemas.py <folder png> <public/hud>"""
import math
import os
import sys

from PIL import Image, ImageDraw

src, dst = sys.argv[1:3]
os.makedirs(dst, exist_ok=True)
total = 0
for f in sorted(os.listdir(src)):
    if not f.endswith(".png"):
        continue
    name = f[:-4]
    im = Image.open(os.path.join(src, f)).convert("RGBA")
    if name == "kuda":
        # Leher kuda berhenti di garis emas dalam slot (112 x 106, garis dalam 5.4 + 0.7 dari tepi).
        k = 4
        w, h = im.size
        u = w / 108 * k
        m = Image.new("L", (w * k, h * k), 0)
        d = ImageDraw.Draw(m)
        cx, cy, i, r = w * k / 2, h * k / 2, 6.2, 11.5
        d.rectangle([cx - (53 - i) * u, cy - (50 - i) * u, cx + (53 - i) * u, cy + (50 - i) * u], fill=255)
        for sx in (-1, 1):
            for sy in (-1, 1):
                x, y, q = cx + sx * 53 * u, cy + sy * 50 * u, (r + i) * u
                d.ellipse([x - q, y - q, x + q, y + q], fill=0)
        m = m.resize((w, h), Image.LANCZOS)
        a = im.getchannel("A")
        im.putalpha(Image.composite(a, Image.new("L", a.size, 0), m))
    out = os.path.join(dst, name + ".webp")
    opaque = name in ("kulit", "zamrud", "perkamen")
    (im.convert("RGB") if opaque else im).save(out, quality=82 if opaque else 90, method=6, alpha_quality=95)
    total += os.path.getsize(out)
    print(name, im.size, os.path.getsize(out))
print("jumlah", total)
