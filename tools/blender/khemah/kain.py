"""Cloth pictures for the Bedouin tents (bayt al-sha'r): goat hair, sun-bleached cloth and sadu weave.

Everything is drawn thread by thread with numpy (no photographs). Method from the 3d-cloth-material
skill: bake the over-and-under of the threads, not noise.
  python kain.py <out folder>
"""
import sys
import numpy as np
from PIL import Image

OUT = sys.argv[1]
N = 1024
rng = np.random.default_rng(7)


def tiled_noise(n, cells, seed):
    """Smooth noise that repeats at the edges."""
    r = np.random.default_rng(seed)
    g = r.random((cells, cells))
    t = np.arange(n) * cells / n
    i = t.astype(int)
    f = t - i
    f = f * f * (3 - 2 * f)
    j = (i + 1) % cells
    a = g[np.ix_(i, i)] * (1 - f)[None] + g[np.ix_(i, j)] * f[None]
    b = g[np.ix_(j, i)] * (1 - f)[None] + g[np.ix_(j, j)] * f[None]
    return a * (1 - f)[:, None] + b * f[:, None]


def fbm(n, cells, seed, octaves=4):
    s, a, tot = 0, 1.0, 0
    for o in range(octaves):
        s = s + a * tiled_noise(n, cells * 2**o, seed + o)
        tot += a
        a *= 0.5
    return s / tot


def weave(threads, n=N):
    """Height, 'weft on top' and per-thread tone of a coarse plain weave."""
    px = np.arange(n) * threads / n
    k = px.astype(int)
    f = px - k - 0.5
    width = rng.uniform(0.80, 0.97, (2, threads))
    tone = rng.random((2, threads))
    round_ = lambda w: np.sqrt(np.clip(1 - (2 * f / w[k]) ** 2, 0, 1))
    warp = round_(width[0])[None, :]
    weft = round_(width[1])[:, None]
    lift = np.cos(np.pi * f)
    over = ((k[None, :] + k[:, None]) & 1).astype(float)
    hw = warp * (0.55 + 0.45 * np.where(over > 0, lift[:, None], -lift[:, None] * 0.6))
    hf = weft * (0.55 + 0.45 * np.where(over < 1, lift[None, :], -lift[None, :] * 0.6))
    # Spun yarn: a twist runs along every thread.
    yy, xx = np.mgrid[0:n, 0:n] / n * threads
    hw += 0.10 * np.sin(2 * np.pi * (2 * yy + 1.0 * xx))
    hf += 0.10 * np.sin(2 * np.pi * (2 * xx + 1.0 * yy))
    top = (hf > hw).astype(float)
    t = np.where(top > 0, tone[1][k][:, None], tone[0][k][None, :])
    return np.maximum(hw, hf), top, t


def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def save(name, a, q=88):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)


# --- the tent cloth: a 1.3 m tile, two woven strips sewn edge to edge (seams run along x)
h, top, tone = weave(176)
v = np.arange(N) / N
seam = np.zeros(N)
for c in (0.0, 0.5):
    d = np.abs((v - c + 0.5) % 1 - 0.5) * 1.3
    seam = np.maximum(seam, np.exp(-((d / 0.011) ** 2)))
seam2 = np.repeat(seam[:, None], N, 1)
u = np.arange(N) / N
stitch = (np.sin(2 * np.pi * u * 40)[None, :] > 0.1) * np.exp(-((np.minimum(v, 1 - v) * 1.3 / 0.006) ** 2))[:, None]
stitch = np.maximum(stitch, (np.sin(2 * np.pi * u * 40 + 1)[None, :] > 0.1) * np.exp(-(((v - 0.5) * 1.3 / 0.006) ** 2))[:, None])
pucker = seam2 * (0.6 + 0.4 * np.sin(2 * np.pi * u * 40)[None, :])
save('khemah_kain_nrm', normal(h + pucker * 2.4 + 1.2 * fbm(N, 10, 90), 1.5), 90)

blot = fbm(N, 4, 11)
streak = np.repeat(fbm(N, 64, 31)[:, :1], N, 1)  # along the strips, as the yarn lots changed
streak = 0.6 * streak + 0.4 * np.repeat(np.repeat(rng.random(32), N // 32)[:, None], N, 1)
cav = 0.5 + 0.5 * np.clip((h - 0.05) / 0.8, 0, 1)
shade = (0.80 + 0.40 * tone) * cav * (1 + 0.5 * (blot - 0.5) + 0.35 * (streak - 0.5))


def dye(a, b, k):
    return np.array(a)[None, None] * (1 - k[..., None]) + np.array(b)[None, None] * k[..., None]


# Goat hair: dark brown to near black, some threads grey-brown, one paler band in each strip.
band = np.exp(-((((v * 2) % 1 - 0.80) / 0.035) ** 2)) * 0.55
fleck = (tone > 0.955) * 0.22 + band[:, None] * (0.4 + 0.6 * tone)
goat = dye((0.215, 0.165, 0.130), (0.50, 0.42, 0.33), np.clip(fleck, 0, 1)) * shade[..., None] * 1.25
goat = goat * (1 - 0.35 * seam2[..., None]) + stitch[..., None] * np.array([0.30, 0.25, 0.19])
dust = np.clip((fbm(N, 6, 51) - 0.5) * 2.4, 0, 1) * 0.28
goat = goat * (1 - dust[..., None]) + np.array([0.50, 0.40, 0.29]) * dust[..., None] * cav[..., None]
save('khemah_bulu_diff', goat)

# Sun-bleached cloth, for a few of the tents.
pale = dye((0.80, 0.70, 0.54), (0.66, 0.54, 0.38), np.clip((tone > 0.94) * 0.25 + band[:, None], 0, 1)) * (0.55 + 0.5 * shade[..., None])
pale = pale * (1 - 0.3 * seam2[..., None]) + stitch[..., None] * np.array([0.12, 0.09, 0.05])
stain = np.clip((fbm(N, 5, 71) - 0.52) * 3, 0, 1) * 0.3
pale = pale * (1 - stain[..., None] * np.array([0.35, 0.5, 0.7]))
save('khemah_cerah_diff', pale)

# --- sadu weave: 2.4 m along (repeats) by 1.2 m, geometric bands only
W, H = 1024, 512
RED, BLACK, CREAM, OCHRE, NAVY = [np.array(c) for c in ((0.50, 0.085, 0.060), (0.085, 0.060, 0.055), (0.80, 0.70, 0.52), (0.72, 0.40, 0.12), (0.10, 0.13, 0.24))]
img = np.zeros((H, W, 3))
yy, xx = np.mgrid[0:H, 0:W].astype(float)
# Stepped like real weaving: colours change only on thread crossings (4 px).
xs, ys = np.floor(xx / 4) * 4 + 2, np.floor(yy / 4) * 4 + 2


def put(y0, y1, mask_fn, a, b):
    m = (ys >= y0) & (ys < y1)
    k = mask_fn(xs, (ys - y0) / (y1 - y0))
    img[m] = np.where(k[..., None], a, b)[m]


tri = lambda n: lambda x, t: np.abs(((x * n / W) % 1) - 0.5) * 2 > t
diam = lambda n, s: lambda x, t: np.abs(((x * n / W) % 1) - 0.5) * 2 + np.abs(t - 0.5) * 2 < s
ring = lambda n: lambda x, t: (lambda d: (d < 0.95) & ((d > 0.62) | (d < 0.3)))(np.abs(((x * n / W) % 1) - 0.5) * 2 + np.abs(t - 0.5) * 2)
flat = lambda x, t: np.ones_like(x, bool)
dash = lambda n: lambda x, t: ((x * n / W) % 1) < 0.5
half = [
    (0, 16, flat, BLACK, BLACK), (16, 24, dash(64), CREAM, BLACK), (24, 56, tri(32), RED, BLACK), (56, 64, flat, CREAM, CREAM),
    (64, 72, flat, RED, RED), (72, 104, diam(32, 0.9), CREAM, NAVY), (104, 112, flat, RED, RED), (112, 120, dash(64), BLACK, CREAM),
    (120, 144, flat, RED, RED), (144, 152, flat, OCHRE, OCHRE), (152, 192, tri(16), BLACK, CREAM), (192, 200, flat, OCHRE, OCHRE),
    (200, 212, flat, BLACK, BLACK),
]
for y0, y1, fn, a, b in half:
    put(y0, y1, fn, a, b)
    put(H - y1, H - y0, (lambda f: lambda x, t: f(x, 1 - t))(fn), a, b)
put(212, 300, ring(12), CREAM, RED)
sy, sx = np.mgrid[0:H, 0:W]
h2, _, tone2 = weave(256)
h2, tone2 = h2[:H], tone2[:H]
wear = fbm(1024, 8, 5)[:H]
img = img * ((0.72 + 0.4 * tone2) * (0.55 + 0.5 * np.clip(h2, 0, 1)) * (0.8 + 0.4 * wear))[..., None] * 1.12
save('khemah_sadu_diff', img)
print('ok')
