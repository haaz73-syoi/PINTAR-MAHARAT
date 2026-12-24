"""Dinding lumpur HD (Poly Haven, CC0) -> dua gambar kecil untuk web.

    python3 -I tools/tekstur/dinding.py <folder bahan> public/textures/madinah

Folder bahan mengandungi clay_plaster_{diff,nor_gl,disp,ao}.jpg dan clay_block_wall_{...}.jpg (1K).
Setiap gambar: R,G = arah permukaan (normal GL), B = tinggi x oklusi x terang warna (rekahan gelap).
Warna dinding sendiri datang daripada kod (src/world/madinah/mud.ts), supaya setiap rumah lain sedikit.
"""
import sys
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]


def load(name, kind, mode):
    return np.asarray(Image.open(f'{SRC}/{name}_{kind}.jpg').convert(mode)).astype(float)


def level(a):
    lo, hi = np.percentile(a, [1, 99])
    return np.clip((a - lo) / (hi - lo), 0, 1)


for name, out, (wh, wa, wc) in (('clay_plaster', 'dinding_lumpur', (0.45, 0.15, 0.4)), ('clay_block_wall', 'dinding_bata', (0.35, 0.35, 0.3))):
    n = load(name, 'nor_gl', 'RGB')
    b = wh * level(load(name, 'disp', 'L')) + wa * load(name, 'ao', 'L') / 255 + wc * level(load(name, 'diff', 'L'))
    print(out, 'purata B', b.mean().round(3))
    Image.fromarray(np.dstack([n[..., 0], n[..., 1], b * 255]).round().clip(0, 255).astype('uint8')).save(f'{OUT}/{out}_nrm.webp', quality=84, method=6)
