"""Cut a square close-up of the head (down to the shoulders) from each reference
picture, so the head can be generated on its own with far more detail.

Usage:
  python potong_kepala.py out_dir name=picture.png[:mask.png] ...
e.g. depan=depan-hd.png belakang=belakang-hd.png kiri=3-sisi-kanan.png kanan=7-sisi-kiri.png
Every crop uses the same framing (in head heights from the top of the figure), so the
views agree in scale: top -0.18, bottom +1.75, as tukar_kepala.py expects.
"""
import os
import sys

import numpy as np
from PIL import Image

HEADS_TALL = 7.2
TOP, BOTTOM = -0.18, 1.75

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for arg in sys.argv[2:]:
    name, files = arg.split("=", 1)
    pic, _, mask_path = files.partition(":")
    mask_path = mask_path or os.path.splitext(pic)[0] + "_mask.png"
    im = Image.open(pic).convert("RGB")
    m = np.asarray(Image.open(mask_path).convert("L")) > 127
    ys, xs = np.where(m)
    t, b = ys.min(), ys.max()
    hh = (b - t) / HEADS_TALL
    yy, xx = np.where(m[t:int(t + hh)])
    cx = (xx.min() + xx.max()) / 2
    top, bot = t + TOP * hh, t + BOTTOM * hh
    side = bot - top
    box = (int(cx - side / 2), int(top), int(cx + side / 2), int(bot))
    bg = tuple(int(v) for v in np.median(np.asarray(im)[:8].reshape(-1, 3), 0))
    canvas = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), bg)
    canvas.paste(im, (-box[0], -box[1]))
    canvas.resize((1024, 1024), Image.LANCZOS).save(os.path.join(out, f"{name}.png"))
    print(name, "crop", box)
