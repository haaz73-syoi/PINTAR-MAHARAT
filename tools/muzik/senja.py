"""
"Senja di Madinah": an original piece for RAWI, hummed by a few men; no words, no instruments, no drums.
It is not a call to prayer and not a recitation, and it follows no existing song.

    python -I tools/muzik/senja.py <folder of the CC0 takes> <out folder> [first bar] [last bar] [quick]

The tune stands on D in the Kurd scale (D Eb F G A Bb C), the middle part on D in Hijaz (with F#), the
chords beneath it in the same notes: Bb, G minor, D minor, F, E flat. It is written there and sung three
half steps higher (UP), where a light man's voice is at ease and a phone's small speaker still carries it.
About 56 beats a minute.
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, oaconvolve, sosfiltfilt

from suara import SR, Singer, Take, TAKES, breath, hall, hz

BEAT = 60 / 56
UP = 2 ** (3 / 12)
BAR = 4

# ------------------------------------------------------------------ the tune
# note:beats, two bars to a line; r is a rest. ' says the note anew, ^ opens the mouth, ! louder.
THEME = [
    'D3:1 A3:2 Bb3:.5 A3:.5 | G3:2.6 r:1.4',
    'F3:1 G3:1 A3:1 G3:.5 F3:.5 | Eb3:1 F3:1.9 r:1.1',
    "D3:1 A3:1.5 Bb3:.5 C4!:1 | Bb3:.5 A3:.5 G3:.5 A3:1.6 r:.9",
    "G3':1 F3:.5 Eb3:.5 F3:1 Eb3:.6 F3:.4 | D3:3 r:1",
]
# The same, more freely: small turns where a voice would put them.
THEME_2 = [
    "D3:.8 G3:.2 A3^:2 Bb3:.35 C4:.15 A3:.5 | G3^:1.6 F3:.2 G3:1 r:1.2",
    "F3:.75 G3:.25 G3:.6 A3:.2 Bb3:.2 A3^:1 G3:.5 F3:.5 | Eb3:.75 D3:.25 F3:2 r:1",
    "D3:.7 F3:.3 A3^:1.5 Bb3:.5 C4^!:1 | D4!:.4 C4:.3 Bb3:.3 A3:.5 G3:.5 A3^:1.3 r:.7",
    "G3':.8 A3:.2 F3:.5 Eb3:.5 F3:1 G3:.25 F3:.25 Eb3:.5 | D3^:3 r:1",
]
MIDDLE = [
    "A3^':1 D4^!:2 C4:.5 Bb3:.5 | A3^:2.6 r:1.4",
    "G3':1 A3:.5 Bb3:.5 A3:.5 G3:.5 F#3^:1 | Eb3:.5 F#3:.5 D3:2 r:1",
    "A3^':1 D4^!:1.5 Eb4:.4 D4^:1.1 | C4:.5 Bb3:.5 C4:.5 A3^:1.6 r:.9",
    "Bb3':.5 A3:.5 G3:.5 F#3:.5 G3^:1 F#3:.5 Eb3:.5 | D3^:3 r:1",
]
LAST = [
    'D3:1 A3:2 Bb3:.5 A3:.5 | G3:2.8 r:1.2',
    'F3:1 G3:1 A3:1.25 G3:.75 | F3:3 r:1',
    'G3:1 F3:.75 Eb3:.75 F3:1.5 | D3:3.4 r:.6',
    'r:1 D3:.75 F3:.75 Eb3:1.5 | D3:5 r:1',
]

# ------------------------------------------------------------------ what lies beneath: four voices, a bar each
# top, middle, low, bass
CHORDS = {
    'Bb': 'A3 F3 D3 Bb2',  # with its seventh: warm, a little wistful
    'Gm': 'Bb3 G3 D3 G2',
    'Dm': 'A3 F3 D3 A2',
    'Cm': 'Bb3 G3 Eb3 C3',
    'F': 'A3 F3 C3 F2',
    'Eb': 'Bb3 G3 Eb3 Bb2',
    'D5': 'A3 D3 A2 D2',
    'D': 'A3 F#3 D3 A2',
    'BbF': 'Bb3 F3 D3 Bb2',
    'Gm9': 'A3 G3 D3 G2',
}
UNDER = {
    'intro': 'D5 Bb Gm Eb F',
    'theme': 'Bb Gm Dm Cm/F Bb F Eb Dm',
    'link': 'Dm',
    'theme2': 'Bb Gm Dm Cm/F Bb F Eb BbF',
    'middle': 'Gm D Cm D Gm Eb/F Cm D',
    'rest': 'Gm9 Eb Bb F',
    'theme3': 'Bb Gm Dm Cm/F Bb F Eb Dm',
    'last': 'Bb Gm Eb F Eb Bb Bb BbF',
}
ORDER = ['intro', 'theme', 'link', 'theme2', 'middle', 'rest', 'theme3', 'last']


def seconds(beat):
    """Beats into seconds: the pace leans back a little at the end of every four bars, and of the piece."""
    beat = np.asarray(beat, float)
    lean = 0.045 * (1 - np.cos(2 * np.pi * beat / 16)) * 16 / (2 * np.pi)
    end = np.maximum(0, beat - TOTAL_BEATS + 12) ** 2 * 0.012
    return (beat + 0.35 * lean + end) * BEAT


STARTS, _b = {}, 0
for _p in ORDER:
    STARTS[_p] = _b
    _b += len(UNDER[_p].split())
BARS = _b
TOTAL_BEATS = BARS * BAR


def phrases(lines, bar, octave=0, gain=1.0, opened=0.0, dynamics=(0.92, 0.96, 1.08, 0.94)):
    """The tune's lines -> phrases of notes in seconds, cut at the rests."""
    out, now = [], []
    beat = bar * BAR
    for k, line in enumerate(lines):
        for word in line.replace('|', ' ').split():
            name, long = word.split(':')
            long = float(long)
            if name == 'r':
                if now:
                    out.append(now)
                    now = []
            else:
                again, wide, strong = "'" in name, '^' in name, '!' in name
                f = hz(name.strip("'^!")) * UP * 2 ** octave
                a, b = seconds(beat), seconds(beat + long)
                now.append((a, b - a, f, gain * dynamics[k % 4] * (1.12 if strong else 1), min(1, opened + (0.45 if wide else 0)), again))
            beat += long
    if now:
        out.append(now)
    return [(p[0][0], [(a - p[0][0], d, f, g, o, s) for a, d, f, g, o, s in p]) for p in out]


def beneath(part):
    """One of the four voices beneath, as phrases of two to four bars; each breathes at its own places."""
    notes = []
    for sec in ORDER:
        for i, bar in enumerate(UNDER[sec].split()):
            both = bar.split('/')
            for h, name in enumerate(both):
                f = hz(CHORDS[name].split()[part]) * UP
                beat = (STARTS[sec] + i) * BAR + h * BAR / len(both)
                notes.append([beat, BAR / len(both), f, sec])
    # The same note twice is one long note.
    joined = [notes[0]]
    for nt in notes[1:]:
        if abs(nt[2] - joined[-1][2]) < 0.01 and joined[-1][1] < 12:
            joined[-1][1] += nt[1]
        else:
            joined.append(nt)
    out, now, last = [], [], 0
    for nt in joined:
        if now and nt[0] - last >= (12, 8, 12, 16)[part] - (0, 4, 0, 0)[part]:
            out.append(now)
            now = []
        if not now:
            last = nt[0]
        now.append(nt)
    out.append(now)
    return out


LEVEL = {'intro': 0.8, 'theme': 0.8, 'link': 0.85, 'theme2': 0.95, 'middle': 1.0, 'rest': 1.05, 'theme3': 1.05, 'last': 0.8}
OPEN = {'intro': 0.0, 'theme': 0.05, 'link': 0.1, 'theme2': 0.25, 'middle': 0.4, 'rest': 0.45, 'theme3': 0.35, 'last': 0.1}

_takes = None


def takes(folder):
    global _takes
    if _takes is None:
        _takes = {k: Take(folder, k) for k in TAKES}
    return _takes


HUM = ('tutup-rendah', 'tutup-tinggi')
OH, LO = ('o-rendah', 'lo-tinggi'), ('lo-rendah', 'lo-tinggi')


def job(args):
    """One phrase by one singer: (stem, start in seconds, samples, pitch, pan, reverb)."""
    folder, stem, t0, line, who, how, pan, gain, wind = args
    s = Singer(takes(folder), *who[0], **who[1])
    y, f0, amp = s.sing(line, **how)
    if wind:
        rng = np.random.default_rng(int(t0 * 10))
        b = breath(0.42, rng) * wind * max(g for *_, g, _o, _s in line)
        return stem, t0, y * gain, pan, (t0 - 0.5, b * gain), (f0, amp)
    return stem, t0, y * gain, pan, None, (f0, amp)


def score(folder, quick):
    jobs = []

    def voice(stem, parts, who, how, pan, gain, late=0.0, wind=0.0):
        for t0, line in parts:
            jobs.append((folder, stem, t0 + late, line, who, how, pan, gain, wind))

    lead = ([HUM, OH], dict(size=1.0, seed=11, air=1.1))
    slow = dict(soft=0.32, fade=0.7, glide=17, tremble=24, drift=7)
    voice('lead', phrases(THEME, STARTS['theme'], opened=0.3), lead, slow, 0, 1, wind=0.006)
    voice('lead', phrases(THEME_2, STARTS['theme2'], opened=0.4), lead, slow, 0, 1.0, wind=0.006)
    voice('lead', phrases(MIDDLE[:1], STARTS['middle'], opened=0.55), lead, slow, 0, 1.0, wind=0.006)
    voice('lead', phrases(MIDDLE[2:3], STARTS['middle'] + 4, opened=0.55), lead, slow, 0, 1.04, wind=0.006)
    voice('lead', phrases(THEME_2, STARTS['theme3'], opened=0.45), lead, slow, 0, 1.02, wind=0.006)
    voice('lead', phrases(LAST, STARTS['last'], opened=0.3, dynamics=(0.92, 0.86, 0.8, 0.66)), lead, slow, 0, 0.95, wind=0.006)
    # A few answer him in the middle part, together.
    for k, (pair, size, pan) in enumerate([((HUM, LO), 0.97, -0.45), ((HUM, OH), 1.05, 0.4), ((HUM, LO), 1.03, -0.1)][: 1 if quick else 3]):
        w = (pair, dict(size=size, seed=31 + k, detune=(-5, 6, 1)[k]))
        voice('group', phrases(MIDDLE[1:2], STARTS['middle'] + 2, opened=0.3), w, slow, pan, 0.42, late=(0, 0.035, 0.02)[k])
        voice('group', phrases(MIDDLE[3:4], STARTS['middle'] + 6, opened=0.3), w, slow, pan, 0.42, late=(0.01, 0, 0.04)[k])
    # An older voice an octave below, the last time.
    voice('group', phrases(THEME[2:], STARTS['theme3'] + 4, octave=-1, opened=0.1), ([HUM, LO], dict(size=1.1, seed=41)), slow, 0.18, 0.5, late=0.03)

    many = 1 if quick else 3
    calm = dict(soft=1.6, fade=2.0, glide=9, tremble=11, drift=8, legato=1.0, swell=1.2)
    for part in range(4):
        for k in range(many if part < 3 else max(1, many - 1)):
            pair = [(HUM, OH), (HUM, LO), (HUM, HUM)][(k + part) % 3]
            size = [1.0, 1.05, 0.96][k] * (1.0, 1.0, 1.03, 1.1)[part]
            pan = [(-0.55, 0.5, -0.1), (0.62, -0.35, 0.2), (-0.4, 0.35, 0.05), (-0.12, 0.14, 0)][part][k]
            w = (pair, dict(size=size, seed=100 + part * 10 + k, detune=(-6, 5, 0)[k], air=1.25))
            out = []
            for ph in beneath(part):
                a0 = float(seconds(ph[0][0]))
                line = []
                for beat, long, f, sec in ph:
                    a, b = float(seconds(beat)), float(seconds(beat + long))
                    line.append((a - a0, b - a, f, LEVEL[sec], OPEN[sec], False))
                out.append((a0, line))
            # Nobody in a choir comes in quite together.
            voice('pad', out, w, calm, pan, (0.105, 0.105, 0.115, 0.15)[part] * (3 / many) ** 0.5, late=(0.0, 0.16, 0.3)[k])
    # High and far away, in the fuller parts only.
    for k in range(1 if quick else 2):
        w = ([('tutup-tinggi', 'tutup-tinggi'), ('tutup-tinggi', 'lo-tinggi')], dict(size=(0.93, 0.98)[k], seed=200 + k, detune=(-5, 6)[k], air=1.5))
        out = []
        for sec, tops in [('theme2', 'D4:16 F4:8 G4:4 F4:4'), ('middle', 'D4:12 F#4:4 G4:8 Eb4:4 D4:4'), ('rest', 'D4:4 Eb4:4 F4:8'), ('theme3', 'F4:4 D4:4 F4:4 G4:2 F4:2 F4:4 A4:4 G4:4 F4:4')]:
            beat, now = STARTS[sec] * BAR, []
            for word in tops.split():
                name, long = word.split(':')
                now.append((float(seconds(beat)), float(seconds(beat + float(long)) - seconds(beat)), hz(name) * UP, 1.0, 0.35, False))
                beat += float(long)
            a0 = now[0][0]
            out.append((a0, [(a - a0, d, f, g, o, s) for a, d, f, g, o, s in now]))
        voice('high', out, w, calm | dict(soft=2.6, fade=2.6), (-0.6, 0.6)[k], 0.045, late=(0.1, 0.35)[k])
    return jobs


def main():
    folder, out = sys.argv[1:3]
    quick = 'quick' in sys.argv
    cut = [int(a) for a in sys.argv[3:] if a.isdigit()]
    length = float(seconds(TOTAL_BEATS)) + 6.0
    n = int(length * SR)
    span = (float(seconds(cut[0] * BAR)), float(seconds(cut[1] * BAR))) if cut else (0, length)
    jobs = [j for j in score(folder, quick) if j[2] + j[3][-1][0] + j[3][-1][1] > span[0] - 0.1 and j[2] < span[1]]
    jobs.sort(key=lambda j: -(j[3][-1][0] + j[3][-1][1]))
    print(f'{BARS} bars, {length:.1f} s, {len(jobs)} phrases', flush=True)
    # Only the bars asked for are put together.
    first = int(max(0, span[0] - 6) * SR)
    n = min(n, int((span[1] + 4) * SR)) - first
    stems = {k: np.zeros((2, n + SR * 4)) for k in ('lead', 'group', 'pad', 'high')}
    tune = []
    with ProcessPoolExecutor(3) as pool:
        for stem, t0, y, pan, air, (f0, amp) in pool.map(job, jobs, chunksize=2):
            left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
            for at, s in [(t0, y)] + ([air] if air else []):
                i = int(at * SR) - first
                if i < 0:
                    s, i = s[-i:], 0
                s = s[: max(0, n + SR * 4 - i)]
                if not len(s):
                    continue
                stems[stem][0, i:i + len(s)] += s * left
                stems[stem][1, i:i + len(s)] += s * right
            if stem == 'lead':
                tune.append((t0, f0, amp))
    room = hall()
    wet = {'lead': 0.30, 'group': 0.42, 'pad': 0.5, 'high': 0.9}
    # The pads keep out of the way of the tune: nothing sharp in them.
    soft = {'pad': butter(1, 1500, 'low', fs=SR, output='sos'), 'high': butter(2, 2600, 'low', fs=SR, output='sos')}
    mix = np.zeros((2, n))
    for k, x in stems.items():
        if k in soft:
            x = sosfiltfilt(soft[k], x)
        r = np.stack([oaconvolve(x[c] * 0.75 + x[1 - c] * 0.25, room[c])[:n] for c in (0, 1)])
        mix += x[:, :n] + wet[k] * r
        print(k, f'dry {20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9):.1f} dB', flush=True)
    mix = sosfiltfilt(butter(2, 58, 'high', fs=SR, output='sos'), mix)
    # A hum gathers around 250 Hz: take a little of it away.
    low = sosfiltfilt(butter(1, [190, 340], 'band', fs=SR, output='sos'), mix)
    mix -= 0.2 * low
    a, b = int(span[0] * SR) - first, min(n, int((span[1] + (0 if not cut else 1.5)) * SR) - first)
    mix = mix[:, a:b]
    # As loud as a quiet song is (-17 LUFS or so), with the few highest peaks rounded off.
    k = sosfiltfilt(butter(1, 90, 'high', fs=SR, output='sos'), mix)
    mix *= 0.135 / np.sqrt((k ** 2).mean())
    over = np.abs(mix) > 0.6
    mix[over] = np.sign(mix[over]) * (0.6 + 0.24 * np.tanh((np.abs(mix[over]) - 0.6) / 0.24))
    print(f'{over.mean() * 100:.3f}% rounded, peak {np.abs(mix).max():.2f}')
    edge = int(0.02 * SR)
    mix[:, :edge] *= np.linspace(0, 1, edge)
    tail = int((3.0 if not cut else 0.5) * SR)
    mix[:, -tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
    os.makedirs(out, exist_ok=True)
    wavfile.write(f'{out}/senja.wav', SR, (mix.T * 32767).astype(np.int16))
    np.savez(f'{out}/senja-nada.npz', t0=np.array([t for t, *_ in tune]), f0=np.array([f for _, f, _ in tune], object), amp=np.array([a for *_, a in tune], object))


if __name__ == '__main__':
    main()
