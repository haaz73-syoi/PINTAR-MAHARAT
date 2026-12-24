"""Perkamen lama untuk menu Tetapan, dibina daripada hingar (noise) sendiri. python perkamen.py <keluar.png>"""
import sys

import cv2
import numpy as np
from PIL import Image

N = 640
rnd = np.random.default_rng(7)


def noise(cell, seed):
    q = np.random.default_rng(seed).random((N // cell + 4, N // cell + 4)).astype(np.float32)
    big = cv2.resize(q, None, fx=cell, fy=cell, interpolation=cv2.INTER_CUBIC)
    return big[cell : cell + N, cell : cell + N]


cloud = sum(noise(c, i) * w for i, (c, w) in enumerate(((160, 0.42), (80, 0.26), (40, 0.18), (20, 0.14))))
cloud = (cloud - cloud.min()) / (cloud.max() - cloud.min())
# Serat halus dan butir kulit.
fibre = np.zeros((N, N), np.float32)
for _ in range(2600):
    x, y = rnd.integers(0, N, 2)
    a, ln = rnd.normal(0, 1.0), rnd.integers(8, 40)
    cv2.line(fibre, (int(x), int(y)), (int(x + ln * np.cos(a)), int(y + ln * np.sin(a))), float(rnd.uniform(-1, 1)), 1, cv2.LINE_AA)
fibre = cv2.GaussianBlur(fibre, (0, 0), 0.8)
grain = cv2.GaussianBlur(rnd.normal(0, 1, (N, N)).astype(np.float32), (0, 0), 0.9)
yy, xx = np.mgrid[0:N, 0:N] / (N - 1) * 2 - 1
edge = np.clip((np.maximum(abs(xx), abs(yy)) - 0.58 + 0.34 * (noise(64, 40) - 0.5) + 0.16 * (noise(24, 41) - 0.5)) / 0.42, 0, 1) ** 1.8
age = np.clip(0.21 * (1 - cloud) + 0.60 * edge, 0, 1)[..., None]
light = 1 + 0.035 * fibre + 0.024 * grain + 0.05 * (cloud - 0.5)
page, brown = np.array([238, 222, 188.0]), np.array([178, 138, 88.0])
img = (page * (1 - age) + brown * age) * light[..., None]
Image.fromarray(np.clip(img, 0, 255).round().astype(np.uint8)).save(sys.argv[1])
