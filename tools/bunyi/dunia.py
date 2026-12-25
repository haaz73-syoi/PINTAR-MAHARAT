"""RAWI: bunyi dunia. Rakaman CC0 (FSD50K, senarai dalam public/audio/SUMBER.md) dipotong, dibersihkan dan
dimampatkan; angin dan dengus unta dibentuk di sini.

Guna: python -I dunia.py <folder rakaman .wav> <folder keluar .wav> <klip.json>
      (kemudian tools/bunyi/mampat.sh menukar .wav kepada .mp3)

Dua jenis fail:
  lembaran: banyak bunyi pendek dalam satu fail. Bermula dengan satu ketikan penanda pada MARK saat, supaya
            permainan tahu berapa jauh penyahkod mp3 pelayar menganjakkan bunyi. klip.json: [mula, panjang].
  gelung  : bunyi latar yang berulang tanpa sambungan. Isi fail ialah gelung + sedikit lebihan di kedua-dua hujung.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, istft, resample_poly, sosfiltfilt, stft

RAW, OUT, INFO = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
R = 44100
MARK = 0.1
EXTRA = 0.2
rng = np.random.default_rng(7)


# ------------------------------------------------------------------ alat
def load(name, a=0.0, b=None):
    r, x = wavfile.read(RAW / f"{name}.wav")
    if x.dtype.kind == "i":
        x = x / float(np.iinfo(x.dtype).max)
    elif x.dtype.kind == "u":
        x = (x - 128) / 128.0
    if x.ndim > 1:
        x = x.mean(1)
    x = x.astype(np.float64)
    if r != R:
        x = resample_poly(x, R, r)
    return x[int(a * R): None if b is None else int(b * R)].copy()


def filt(x, kind, f, order=2):
    pad = min(len(x) - 1, R // 4)
    return sosfiltfilt(butter(order, f, kind, fs=R, output="sos"), x, padlen=pad)


hp = lambda x, f, n=2: filt(x, "highpass", f, n)
lp = lambda x, f, n=2: filt(x, "lowpass", f, n)


def fade(x, up, down):
    x = x.copy()
    n, m = min(len(x), int(up * R)), min(len(x), int(down * R))
    if n:
        x[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    if m:
        x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return x


def level(x, db, win=0.05):
    """Tahap ikut 50 ms yang paling kuat (lebih dekat dengan telinga daripada puncak satu sampel)."""
    n = max(1, int(win * R))
    p = np.convolve(x ** 2, np.ones(n) / n, "same").max() ** 0.5 if len(x) > n else np.sqrt((x ** 2).mean())
    return x * (10 ** (db / 20) / (p + 1e-12))


def limit(x, top=0.89):
    """Puncak dilembutkan, bukan dipotong."""
    return np.where(np.abs(x) > top * 0.7, np.sign(x) * (top * 0.7 + top * 0.3 * np.tanh((np.abs(x) - top * 0.7) / (top * 0.3))), x)


def speed(x, k):
    """k < 1: lebih rendah dan lebih panjang."""
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


def clean(x, noise, keep=0.08, over=1.6):
    """Buang desis latar: profil desis diambil daripada bahagian yang senyap."""
    f, t, Z = stft(x, R, nperseg=1024, noverlap=768)
    N = np.abs(stft(noise, R, nperseg=1024, noverlap=768)[2]).mean(1, keepdims=True)
    g = np.clip(1 - over * N / (np.abs(Z) + 1e-9), keep, 1)
    k = np.ones(5) / 5  # laluan licin, supaya tiada bunyi "berair"
    g = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 1, g)
    return istft(Z * g, R, nperseg=1024, noverlap=768)[1][: len(x)]


def onsets(x, gap, thresh, lo=0.0):
    """Saat setiap hentakan bermula."""
    e = np.convolve(np.abs(x), np.ones(int(0.004 * R)) / int(0.004 * R), "same")
    out, last = [], -9.0
    top = np.percentile(e, 99.5)
    i = int(lo * R)
    while i < len(e):
        if e[i] > thresh * top and i / R - last > gap:
            j = i
            while j > 0 and e[j] > 0.25 * thresh * top and i - j < 0.012 * R:
                j -= 1
            out.append(j / R)
            last = i / R
        i += 32
    return out


def loop(x, length, cross):
    """Gelung sepanjang `length` saat: hujung dilebur ke permulaan (kuasa sama)."""
    n, m = int(length * R), int(cross * R)
    assert len(x) >= n + m, (len(x) / R, length, cross)
    y = x[:n].copy()
    w = np.linspace(0, np.pi / 2, m)
    y[:m] = y[:m] * np.sin(w) + x[n: n + m] * np.cos(w)
    return y


def periodic_noise(n):
    """Desis yang memang berulang setiap n sampel."""
    k = np.fft.rfftfreq(n, 1 / R)
    return k, np.exp(2j * np.pi * rng.random(len(k)))


def slow(n, most, seed):
    """Lengkung perlahan 0..1 yang berulang setiap n sampel (naik turun paling laju `most` kali segelung)."""
    q = np.random.default_rng(seed)
    t = np.arange(n) / n
    y = sum(q.random() / j ** 0.5 * np.cos(2 * np.pi * (j * t + q.random())) for j in range(1, most + 1))
    return (y - y.min()) / (y.max() - y.min())


# ------------------------------------------------------------------ lembaran
def step(x, a, long, soft, thump=0.0, die=0.1):
    """Satu tapak: sedikit sebelum hentakan, kemudian hilang cepat (die: saat sehingga tinggal sepertiga)."""
    y = x[max(0, int((a - 0.006) * R)): int((a + long) * R)]
    y = y * np.exp(-np.maximum(0, np.arange(len(y)) / R - 0.02) / die)
    y = fade(y, 0.004, long * 0.55)
    y = lp(hp(y, 70), soft)
    if thump:
        t = np.arange(len(y)) / R
        y = level(y, -14) + thump * np.sin(2 * np.pi * (78 * t - 60 * t ** 2)) * np.exp(-t * 34) * np.minimum(1, t * 400)
    return y


sheet = {}

dirt = load("dev-353799")
at = [0.335, 1.32, 2.285, 3.215, 4.19, 5.15]
sheet["pasir"] = [level(step(dirt, a, 0.30, 2600, 0.06, 0.085), -20) for a in at]
sheet["pasir-lari"] = [level(step(dirt, a, 0.19, 2600, 0.10, 0.055), -17) for a in at]

stone = load("dev-431902")
sheet["batu"] = [level(step(stone, a, 0.17, 5200, 0.03), -20) for a in (1.143, 1.695, 2.215, 2.785, 3.325)]
sheet["batu"].append(level(step(load("dev-422756"), 0.047, 0.15, 4200, 0.03), -20))

bare = load("eval-179714")
sheet["karpet"] = [level(lp(fade(hp(bare[int(a * R): int((a + 0.30) * R)], 55), 0.01, 0.2), 1500), -23) for a in (0.17, 0.77, 2.0, 4.42, 5.58, 8.13)]

# tapak kuda: hentakan tunggal daripada rakaman kuda berjalan, dengan dentum tanah
horse = hp(load("eval-173159"), 180)
hits = [a for a in onsets(horse, 0.14, 0.34, 6.0) if a < 15.2]
strength = sorted(hits, key=lambda a: -np.abs(horse[int(a * R): int((a + 0.05) * R)]).max())[:16]
hooves = [step(horse, a, 0.15, 2600, 0.12, 0.03) for a in sorted(strength)[:8]]
sheet["tapak-kuda"] = [level(h, -18) for h in hooves]
sheet["tapak-unta"] = [level(lp(speed(step(dirt, a, 0.24, 1500, 0.11, 0.07), 0.72), 900), -21) for a in at[:5]]

# suara kuda
snort, blow, whinny = load("dev-397236"), load("dev-400702"), load("dev-149024")
quiet = blow[int(9 * R): int(12 * R)]
sheet["dengus-kuda"] = [
    level(fade(hp(snort[int(0.41 * R): int(0.88 * R)], 90), 0.02, 0.14), -21),
    level(fade(hp(snort[int(1.88 * R): int(2.36 * R)], 90), 0.02, 0.14), -21),
    level(fade(hp(clean(blow, quiet)[int(6.12 * R): int(6.78 * R)], 90), 0.03, 0.18), -20),
    level(fade(hp(clean(blow, quiet)[int(17.58 * R): int(18.22 * R)], 90), 0.03, 0.18), -20),
]
sheet["ringkik"] = [level(fade(hp(whinny[int(3.36 * R): int(5.42 * R)], 250), 0.05, 0.35), -20)]

# kambing, sayup-sayup
goat = load("dev-200333")
g = clean(goat, goat[int(2.35 * R): int(3.0 * R)])
sheet["kambing"] = [level(lp(hp(fade(g[int(a * R): int(b * R)], 0.05, 0.12), 350), 3600), -20) for a, b in ((1.33, 2.2), (4.78, 5.56), (6.0, 6.8))]


def groan(x, k, seed, rate=17, depth=0.55):
    """Dengus unta: suara lembu yang direndahkan, digetarkan di kerongkong, dan dibentuk semula."""
    y = speed(x, k)
    n = len(y)
    q = np.random.default_rng(seed)
    t = np.arange(n) / R
    wob = np.interp(t, np.arange(0, t[-1] + 0.2, 0.09), 1 + 0.28 * q.standard_normal(len(np.arange(0, t[-1] + 0.2, 0.09))))
    ph = 2 * np.pi * np.cumsum(rate * wob) / R
    y = y * (1 - depth * (0.5 + 0.5 * np.cos(ph)) ** 2)
    body = filt(y, "bandpass", (170, 520)) * 1.0 + filt(y, "bandpass", (700, 1350)) * 1.5 + filt(y, "bandpass", (1900, 2900)) * 0.7
    return fade(lp(hp(body, 90), 3400), 0.14, 0.4)


cow, cows = load("dev-233146"), load("eval-401636")
sheet["unta"] = [
    level(groan(cow[int(0.45 * R): int(1.74 * R)], 0.70, 3), -20),
    level(groan(cows[int(0.7 * R): int(2.14 * R)], 0.66, 5, 13, 0.6), -20),
    level(groan(cows[int(2.35 * R): int(3.72 * R)], 0.74, 9, 21, 0.5), -20),
]

# pintu
wood, shut, old, big = load("dev-216881"), load("dev-216879"), load("dev-376477"), load("dev-402465")
sheet["pintu-buka"] = [level(fade(lp(hp(wood[int(0.42 * R): int(2.3 * R)], 90), 6000), 0.01, 0.8), -19)]
sheet["pintu-tutup"] = [level(fade(lp(hp(shut[int(0.855 * R): int(1.235 * R)], 70), 3800), 0.012, 0.25), -17)]
sheet["gerbang-buka"] = [level(fade(lp(hp(old[int(0.65 * R): int(3.6 * R)], 60), 4200), 0.01, 1.1), -18)]
sheet["gerbang-tutup"] = [level(fade(lp(hp(big[int(3.02 * R): int(3.85 * R)], 45), 2400), 0.012, 0.5), -15)]

# air dan duit
pour = load("dev-423488")
sheet["tuang"] = [level(fade(lp(hp(pour[int(6.0 * R): int(8.4 * R)], 160), 7000), 0.25, 0.7), -21)]
sheet["ceduk"] = [level(fade(lp(hp(load("eval-195955"), 120), 7000), 0.02, 0.2), -19)]
sheet["duit"] = [level(fade(lp(hp(load(k, 0.0, 0.62), 400), 9000), 0.01, 0.15), -23) for k in ("dev-336575", "dev-336578")]

birds = {"burung": [], "merpati": []}


def phrase(name, cuts, low, high=9500, floor=None, to=-24):
    x = load(name)
    if floor:
        x = clean(x, x[int(floor[0] * R): int(floor[1] * R)], keep=0.03, over=2.2)
    x = hp(x, low, 4)
    return [level(lp(fade(x[int(a * R): int(b * R)], 0.04, 0.1), high), to) for a, b in cuts]


birds["burung"] += phrase("dev-369546", [(0.08, 0.5), (0.98, 1.5), (2.04, 2.74)], 2500)
birds["burung"] += phrase("dev-414710", [(0.5, 1.0), (1.02, 1.62), (2.08, 2.85), (3.26, 3.95), (5.82, 6.45)], 2600, floor=(4.95, 5.2))
birds["burung"] += phrase("dev-389739", [(2.95, 3.98), (7.7, 9.18)], 2600)
birds["burung"] += phrase("dev-389742", [(0.02, 0.72), (2.0, 2.46)], 2700)
dove = load("dev-271038")
dove = filt(clean(dove, dove[int(5.05 * R): int(5.5 * R)], keep=0.05, over=1.3), "bandpass", (260, 760), 3)
birds["merpati"] = [level(fade(dove[int(a * R): int(b * R)], 0.12, 0.2), -24) for a, b in ((0.12, 0.95), (2.25, 3.15), (3.95, 4.8), (6.2, 7.4))]


def write(name, x):
    wavfile.write(OUT / f"{name}.wav", R, (np.clip(x, -1, 1) * 32767).astype(np.int16))


def put(name, groups):
    parts, clips, now = [], {}, 0.0

    def add(x):
        nonlocal now
        parts.append(x)
        now += len(x) / R

    mark = np.zeros(int(0.25 * R))
    i = int(MARK * R)
    mark[i - 20: i + 21] = 0.85 * np.hanning(41)
    add(mark)
    for g, list_ in groups.items():
        clips[g] = []
        for x in list_:
            x = limit(x)
            clips[g].append([round(now, 4), round(len(x) / R, 4)])
            add(np.concatenate([x, np.zeros(int(0.12 * R))]))
    write(name, np.concatenate(parts))
    print(name, f"{now:.1f} s", {k: len(v) for k, v in clips.items()})
    return clips


# Seruan peniaga: tiga orang yang benar-benar berjual di jalan. Suaranya direndahkan, diredupkan dan dipantulkan di
# lorong kedai, supaya terdengar seperti orang memanggil pembeli dari jauh dan tiada perkataan yang jelas.
def lane(x, seed):
    """Dari hujung lorong: huruf tajam hilang, dinding memantulkan suara, dan setiap bunyi dilebur 40 ms."""
    q = np.random.default_rng(seed)
    x = np.concatenate([lp(hp(x, 190), 1250), np.zeros(int(0.75 * R))])
    n = int(0.7 * R)
    t = np.arange(n) / R
    air = q.standard_normal(n) * np.exp(-t / 0.13) * np.minimum(1, t / 0.012)
    air = lp(air / np.sqrt((air ** 2).sum()), 1100)
    blur = q.standard_normal(int(0.04 * R)) * np.hanning(int(0.04 * R))
    blur /= np.sqrt((blur ** 2).sum())
    near = 0.35 * x + 0.75 * np.convolve(x, blur)[: len(x)]
    for wait, g in ((0.031, 0.5), (0.057, 0.42), (0.094, 0.3)):
        d = int(wait * R)
        near[d:] += g * x[:-d]
    return near + 0.9 * np.convolve(x, air)[: len(x)]


gas, fish, street = load("eval-210734"), load("eval-13647"), load("dev-364897")
fish = clean(fish, fish[int(9.6 * R): int(10.6 * R)], keep=0.03, over=2.0)
street = clean(street, street[int(6.0 * R): int(7.3 * R)], keep=0.03, over=2.0)
sellers = {
    "jual": [
        level(fade(lane(fade(speed(x[int(a * R): int(b * R)], k), 0.06, 0.2), 40 + i), 0.05, 0.5), -21)
        for i, (x, a, b, k) in enumerate([
            (gas, 0.02, 1.56, 0.84), (gas, 4.45, 5.58, 0.80), (gas, 6.08, 7.18, 0.93),
            (fish, 0.0, 2.35, 0.90), (fish, 7.1, 9.3, 0.82), (street, 2.4, 3.9, 0.86), (street, 4.3, 5.7, 0.80),
        ])
    ]
}

info = {"mark": MARK, "extra": EXTRA, "sheets": {"kesan": put("kesan", sheet), "burung": put("burung", birds), "jual": put("jual", sellers)}, "loops": {}}


# ------------------------------------------------------------------ gelung
def put_loop(name, y, db):
    y = y * (10 ** (db / 20) / np.sqrt((y ** 2).mean()))
    y = limit(y)
    m = int(EXTRA * R)
    write(name, np.concatenate([y[-m:], y, y[:m]]))
    info["loops"][name] = round(len(y) / R, 5)
    print(name, f"{len(y) / R:.1f} s, puncak {20 * np.log10(np.abs(y).max()):.0f} dB")


# angin padang pasir: hembusan lembut, tanpa desis pasir
n = int(22 * R)
k, spin = periodic_noise(n)
band = lambda a, b, s=1.0: np.fft.irfft(spin * np.exp(-0.5 * ((np.log(np.maximum(k, 1)) - np.log((a * b) ** 0.5)) / (np.log(b / a) / 2)) ** 2) / np.maximum(k, 30) ** 0.5 * s, n)
low, mid, air = band(110, 330), band(300, 900), band(900, 2600)
unit = lambda y: y / np.sqrt((y ** 2).mean())
g1, g2 = slow(n, 5, 11), slow(n, 9, 12)
put_loop("angin", unit(low) * (0.55 + 0.45 * g1) + unit(mid) * 0.55 * (0.15 + 0.85 * g1 ** 1.6) + unit(air) * 0.10 * g2 * g1, -27)

leaf = hp(load("dev-371719"), 300)
env = np.sqrt(np.convolve(leaf ** 2, np.ones(R) / R, "same"))
put_loop("daun", loop(lp(leaf / (env + env.mean() * 0.2), 5200), 11, 2.5) * (0.45 + 0.55 * slow(11 * R, 6, 21)), -28)
put_loop("cengkerik", loop(hp(load("dev-146033"), 3600, 4), 11.2, 0.9), -34)
put_loop("air", loop(lp(hp(load("dev-412748", 6, 24), 350), 6500), 13, 2), -28)
fire = lp(hp(load("eval-370938", 5, 21), 140), 6500)
put_loop("api", loop(limit(level(fire, -14), 0.08), 13, 1.5), -29)  # letusan yang kuat dilembutkan

# gumam pasar: tiga rakaman orang ramai, satu diterbalikkan dan semuanya ditapis, jadi tiada perkataan yang boleh difahami
a, b, c = load("eval-266191", 0.2, 13.4), load("dev-399070", 1.2, 11.2), load("dev-340968", 0.1, 6.7)
crowd = [loop(v, 0 + d, w) for v, d, w in ((a[::-1], 11, 2), (speed(b, 0.92), 9, 1.6), (c[::-1], 5.5, 1))]
n = int(11 * R)
mix = sum(g * unit(np.resize(np.roll(v, s), n)) for v, g, s in ((crowd[0], 1.0, 0), (crowd[1], 0.8, 40000), (crowd[2], 0.45, 9000)))
w = int(0.6 * R)  # dua gelung yang lebih pendek tidak genap 11 s: sambungannya dilebur
ramp = np.linspace(0, np.pi / 2, w)
tail = sum(g * unit(np.resize(np.roll(v, s), n + w))[n:] for v, g, s in ((crowd[1], 0.8, 40000), (crowd[2], 0.45, 9000))) + unit(crowd[0])[:w]
mix[:w] = mix[:w] * np.sin(ramp) + tail * np.cos(ramp)
put_loop("pasar", lp(lp(hp(mix, 160), 1500), 2200), -27)

INFO.write_text(json.dumps(info, separators=(",", ":")) + "\n")
