"""
Hummed voices for RAWI's music: voices only, no instruments and no words.

Three men each sang one long plain note (CC0 recordings, public/audio/SUMBER.md). The WORLD vocoder takes
such a note apart into pitch, colour and breath; here the colour and breath stay theirs, and the pitch is
drawn anew, note by note, the way a voice moves: it slides into a note, overshoots a little, trembles
once it has settled, and never stands quite still. The melodies are written for RAWI (senja.py …).
"""
import os

import numpy as np
import pyworld as pw
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfiltfilt

SR = 44100
STEP = 0.005  # seconds between frames
NAMES = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])} | {'F#': 6, 'C#': 1, 'G#': 8}

# file, seconds, how open the mouth is (0 = lips closed, "mm"; 1 = "oh")
TAKES = {
    'tutup-rendah': ('dev-84913', 1.45, 3.5),
    'tutup-tinggi': ('dev-84913', 4.4, 5.38),
    'o-rendah': ('dev-156554', 0.3, 3.6),
    'lo-rendah': ('eval-213260', 1.7, 3.4),
    'lo-tinggi': ('eval-213258', 0.8, 2.7),
}


def hz(note):
    """'Bb3' -> its pitch."""
    name, octave = note[:-1], int(note[-1])
    return 440.0 * 2 ** ((NAMES[name] + 12 * (octave + 1) - 69) / 12)


class Take:
    """One long note taken apart. (Kept beside the recording: the analysis is the slow part.)"""

    def __init__(self, folder, name):
        kept = f'{folder}/{name}.npz'
        if os.path.exists(kept):
            d = np.load(kept)
            self.f0, self.log, self.ap = float(d['f0']), d['log'], d['ap']
            return
        file, a, b = TAKES[name]
        r, x = wavfile.read(f'{folder}/{file}.wav')
        assert r == SR
        x = x[int(a * r):int(b * r)].astype(np.float64) / 32768
        f0, t = pw.harvest(x, r, f0_floor=70, f0_ceil=500, frame_period=STEP * 1000)
        f0 = pw.stonemask(x, f0, t, r)
        keep = f0 > 0
        self.f0 = float(np.median(f0[keep]))
        sp = pw.cheaptrick(x, f0, t, r, fft_size=2048)[keep][4:-4]
        ap = pw.d4c(x, f0, t, r, fft_size=2048)[keep][4:-4]
        # Colour as a curve in decibels, freed of the loudness it was sung at.
        self.log = gaussian_filter1d(np.log(sp + 1e-16), 3, axis=0)
        k = np.arange(1, 24) * self.f0 / (SR / 2) * (sp.shape[1] - 1)
        level = np.log(np.exp(np.stack([np.interp(k, np.arange(sp.shape[1]), row) for row in self.log])).sum(1))
        self.log -= level[:, None]
        self.ap = np.clip(gaussian_filter1d(ap, 3, axis=0), 1e-4, 1)
        np.savez(kept, f0=self.f0, log=self.log, ap=self.ap)

    def frames(self, n, rng):
        """n frames in a row, there and back, beginning anywhere."""
        m = len(self.log)
        i = (np.arange(n) + rng.integers(0, 2 * m)) % (2 * m - 2)
        i = np.where(i >= m, 2 * m - 2 - i, i)
        return self.log[i], self.ap[i]


def slow_noise(n, hertz, rng):
    """Wandering, about one unit strong, no faster than so many times a second."""
    s = 1 / (2 * np.pi * hertz * STEP)
    pad = int(4 * s) + 1
    y = gaussian_filter1d(rng.standard_normal(n + 2 * pad), s)[pad:-pad]
    return y / (y.std() + 1e-9)


class Singer:
    """One person: whose colour, how big a head, how steady a pitch."""

    def __init__(self, takes, closed, opened, size=1.0, seed=0, detune=0.0, air=1.0):
        self.closed, self.opened = [takes[k] for k in closed], [takes[k] for k in opened]
        self.size, self.detune, self.air = size, detune, air
        self.rng = np.random.default_rng(seed)
        self.rate = 5.0 + 0.5 * self.rng.random()

    def colour(self, pair, f0, n):
        """Between the low note's colour and the high one's, by how high it sings now."""
        low, high = pair
        if low is high:
            return low.frames(n, self.rng)
        w = np.clip(np.log(f0 / low.f0) / np.log(high.f0 / low.f0), 0, 1)[:, None]
        (a, x), (b, y) = low.frames(n, self.rng), high.frames(n, self.rng)
        return a * (1 - w) + b * w, x * (1 - w) + y * w

    def sing(self, line, soft=0.3, fade=0.6, glide=20.0, tremble=26, drift=7, legato=1.6, swell=2.0):
        """
        line: [(seconds from the start, seconds long, pitch in Hz, loudness, openness, spoken again?)].
        soft/fade: seconds to swell in and to die away. Returns the samples; the first is at time 0.
        """
        rng = self.rng
        end = line[-1][0] + line[-1][1]
        n = int((end + fade) / STEP) + 2
        t = np.arange(n) * STEP
        want = np.zeros(n)
        loud = np.zeros(n)
        open_ = np.zeros(n)
        since = np.zeros(n)
        dip = np.zeros(n)
        for k, (a, d, f, g, o, again) in enumerate(line):
            i0 = 0 if k == 0 else int(a / STEP)
            want[i0:] = np.log2(f)
            u = np.clip((t[i0:] - a) / d, 0, 1)
            # A long note grows and gives way again; how far, by how long it is.
            loud[i0:] = 20 * np.log10(g) + swell * min(1, d / 2.5) * (np.sin(np.pi * u ** 0.8) - 0.6)
            open_[i0:] = o
            since[i0:] = t[i0:] - a
            if k:
                deep, wide = (6.0, 0.05) if again else (legato, 0.045)
                dip += deep * np.exp(-0.5 * ((t - a) / wide) ** 2)
        # The pitch follows like a weight on a spring: late, and a touch too far.
        p = np.empty(n)
        y, v = want[0] - 0.09, 0.0
        z = 0.68
        for i in range(n):
            v += STEP * (glide ** 2 * (want[i] - y) - 2 * z * glide * v)
            y += STEP * v
            p[i] = y
        settled = np.clip((since - 0.35) / 0.7, 0, 1)
        wobble = np.cumsum(self.rate * (1 + 0.05 * slow_noise(n, 1.0, rng))) * STEP * 2 * np.pi
        depth = tremble * settled * (1 + 0.25 * slow_noise(n, 0.7, rng))
        cents = depth * np.sin(wobble) + drift * slow_noise(n, 0.8, rng) + 2.5 * slow_noise(n, 9.0, rng) + self.detune
        f0 = 2 ** (p + cents / 1200)
        loud = gaussian_filter1d(loud, 0.05 / STEP) - dip + 0.02 * depth * np.sin(wobble + 0.6) + 0.5 * slow_noise(n, 2.0, rng)
        gate = np.clip(t / soft, 0, 1)
        gate = np.sin(gate * np.pi / 2) ** 2 * np.cos(np.clip((t - end + 0.12) / fade, 0, 1) * np.pi / 2) ** 2
        amp = 10 ** (loud / 20) * gate
        # Lips part slowly, and close again as the note is spoken anew.
        o = gaussian_filter1d(open_, 0.09 / STEP) * np.exp(-dip / 9) * (0.55 + 0.45 * gate)
        o = np.clip(o + 0.05 * slow_noise(n, 1.2, rng), 0, 1)[:, None]
        (c, ca), (q, qa) = self.colour(self.closed, f0, n), self.colour(self.opened, f0, n)
        log, ap = c * (1 - o) + q * o, ca * (1 - o) + qa * o
        if self.size != 1:
            # A bigger head rings lower: the whole colour slides along.
            at = np.clip(np.arange(log.shape[1]) * self.size, 0, log.shape[1] - 1)
            lo = np.floor(at).astype(int)
            hi, w = np.minimum(lo + 1, log.shape[1] - 1), at - lo
            log = log[:, lo] * (1 - w) + log[:, hi] * w
            ap = ap[:, lo] * (1 - w) + ap[:, hi] * w
        ap = np.clip(ap * self.air, 1e-3, 1)
        y = pw.synthesize(f0.astype(np.float64), np.ascontiguousarray(np.exp(log) + 1e-16), np.ascontiguousarray(ap), SR, STEP * 1000)
        # Whatever the vowel and the pitch, it is heard as loud as it is meant to be (the ear is duller to low tones).
        heard = sosfiltfilt(butter(1, 220, 'high', fs=SR, output='sos'), y) ** 2
        size = int(0.012 * SR)
        level = gaussian_filter1d(np.add.reduceat(heard, np.arange(0, len(heard), size)) / size, 0.07 / 0.012) ** 0.5
        at = np.arange(len(y))
        level = np.interp(at, np.arange(len(level)) * size + size / 2, level)
        return y * np.interp(at / SR, t, amp) / (level + 0.05 * level.max()) * 0.1, f0, amp


def breath(seconds, rng):
    """A quiet breath in, before a phrase."""
    n = int(seconds * SR)
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR) + 1
    shape = sum(g * np.exp(-0.5 * (np.log2(f / c) / w) ** 2) for c, w, g in [(900, 0.45, 0.8), (2100, 0.35, 1.0), (3700, 0.4, 0.6)])
    y = np.fft.irfft(spec * shape, n)
    u = np.linspace(0, 1, n)
    y *= np.sin(np.pi * u ** 1.5) ** 1.3
    return y / np.abs(y).max()


def hall(seconds=2.9, seed=5):
    """The air of a wide, soft place: two uncorrelated tails, the high tones gone first."""
    rng = np.random.default_rng(seed)
    n = int(seconds * 1.15 * SR)
    t = np.arange(n) / SR
    out = []
    for _ in range(2):
        tail = np.zeros(n)
        for lo, hi, rt in [(90, 300, 1.0), (300, 900, 1.0), (900, 2400, 0.78), (2400, 6000, 0.5), (6000, 12000, 0.28)]:
            spec = np.fft.rfft(rng.standard_normal(n))
            f = np.fft.rfftfreq(n, 1 / SR)
            spec *= (f > lo) & (f <= hi)
            tail += np.fft.irfft(spec, n) * 10 ** (-3 * t / (seconds * rt)) * (0.8 if lo < 300 else 1)
        # It gathers for a moment before it dies away, so it never sounds like an echo.
        tail *= 1 - np.exp(-t / 0.045)
        out.append(np.concatenate([np.zeros(int(0.022 * SR)), tail]))
    h = np.stack(out)
    return h / np.sqrt((h ** 2).sum(1)).mean()
