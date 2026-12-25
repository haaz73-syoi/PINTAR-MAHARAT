"""
"Menuju Madinah": an original piece for RAWI in the manner of the hida', the song of camel drivers on the
road: one man hums a line, the others take it up, over a low held note. Voices only; no words, no
instruments, no drums. It follows no existing song. It keeps an even walking beat from the first bar and
has no long free calls, so that nobody can take it for a call to prayer or a recitation.

    python -I tools/muzik/menuju.py <folder of the CC0 takes> <out folder> [seorang] [first bar] [last bar]

The tune stands on D in Hijaz (D Eb F# G A Bb C), its second and third drawn a little together as singers
do, and turns to G for the middle part. Its walk is that of the rajaz verse, long long short long, one
foot to a bar, about 70 beats a minute: the pace of a laden camel. Sung a whole tone higher than written.
"seorang" is the same tune for one man alone, slower.
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, oaconvolve, sosfiltfilt

from suara import SR, Singer, Take, TAKES, breath, hall, hz

ALONE = 'seorang' in sys.argv
BEAT = 60 / (58 if ALONE else 70)
UP = 2 ** (2 / 12)
# The second a little high, the third a little low (cents): Hijaz as it is sung, not as a piano has it.
BEND = {'Eb': 14, 'F#': -16}

# ------------------------------------------------------------------ the tune, two bars to a line
# note:beats; ' says the note anew, ^ opens the mouth, ! louder, ~ a quick turn through the note above.
VERSE = [
    "A3:1 A3':1 Bb3:.5 A3'^:1.5 | G3':1 A3:.5 G3:.5 F#3:.5 Eb3':1.1 r:.4",
    "F#3:1 G3':1 A3:.5 G3'^:1.5 | F#3':1 Eb3:.5 F#3:.5 Eb3:.5 D3':1.1 r:.4",
    "A3:1 C4'^!:1 Bb3:.5 A3'^:1.5 | Bb3':1 A3:.5 G3:.5 A3:.5 F#3':1.1 r:.4",
    "G3:1 F#3':.5 Eb3:.5 F#3:.5 G3'^:1.5 | F#3':.5 Eb3:.5 D3':2.5 r:.5",
]
ANSWER = VERSE[:2]
HIGH = [
    "D4^':1 D4':1 Eb4!:.5 D4'^:1.5 | C4':1 Bb3:.5 C4:.5 D4:.5 Bb3'^:1.1 r:.4",
    "G3:1 Bb3':1 C4:.5 Bb3'^:1.5 | A3':1 Bb3:.5 A3:.5 G3:.5 A3'^:1.1 r:.4",
    "D4^':1 D4':1 Eb4!:.5 D4'^:1.5 | C4':.5 D4:.5 C4:.5 Bb3:.5 C4:.5 A3'^:1.1 r:.4",
    "Bb3:1 A3':.5 G3:.5 F#3:.5 G3'^:1.5 | F#3':.5 Eb3:.5 D3':2.5 r:.5",
]
END = ["F#3:1 G3':1 F#3:.5 Eb3':1.5 | D3':3.4 r:.6"]

# (part, bars, the held note beneath)
PARTS = [('walk', 2, 'D'), ('verse', 8, 'D'), ('answer', 4, 'D'), ('high', 8, 'G'), ('verse2', 8, 'D'), ('end', 4, 'D')]
STARTS, BARS = {}, 0
for _name, _bars, _ in PARTS:
    STARTS[_name] = BARS * 4
    BARS += _bars
TOTAL = BARS * 4


def seconds(beat):
    """The pace gives way a little at the end of every eight bars, and at the end of the song."""
    beat = np.asarray(beat, float)
    lean = 0.03 * (beat - np.sin(2 * np.pi * beat / 32) * 32 / (2 * np.pi))
    return (beat + lean + np.maximum(0, beat - TOTAL + 10) ** 2 * 0.014) * BEAT


def pitch(name):
    note = name.rstrip("0123456789")
    return hz(name) * 2 ** (BEND.get(note, 0) / 1200) * UP


SCALE = ['D', 'Eb', 'F#', 'G', 'A', 'Bb', 'C']


def above(name):
    note, octave = name[:-1], int(name[-1])
    i = SCALE.index(note)
    return f'{SCALE[(i + 1) % 7]}{octave + (note == "Bb")}'


def phrases(lines, beat, octave=0, gain=1.0, opened=0.0, late=0.0):
    """The lines -> phrases of notes in seconds, cut at the rests."""
    out, now = [], []

    def add(a, b, name, g, o, again):
        f = pitch(name) * 2.0 ** octave
        now.append((float(seconds(a)), float(seconds(b) - seconds(a)), f, g, o, again))

    for line in lines:
        for word in line.replace('|', ' ').split():
            name, long = word.split(':')
            long = float(long)
            if name == 'r':
                out.append(list(now))
                now.clear()
                beat += long
                continue
            again, wide, strong, turn = ("'" in name), ('^' in name), ('!' in name), ('~' in name)
            name = name.strip("'^!~")
            g, o = gain * (1.1 if strong else 1), min(1, opened + (0.4 if wide else 0))
            a = beat
            if turn:
                q = min(0.16, long * 0.2)
                add(a, a + q, name, g, o, again)
                add(a + q, a + 2 * q, above(name), g, o, False)
                a, again = a + 2 * q, False
            add(a, beat + long, name, g, o, again)
            beat += long
    if now:
        out.append(list(now))
    return [(p[0][0] + late, [(a - p[0][0], d, f, g, o, s) for a, d, f, g, o, s in p]) for p in out if p]


_takes = None


def job(args):
    """One phrase by one singer: (stem, start, samples, pan, the breath before it, pitch)."""
    global _takes
    folder, stem, t0, line, who, how, pan, gain, wind = args
    if _takes is None:
        _takes = {k: Take(folder, k) for k in TAKES}
    s = Singer(_takes, *who[0], **who[1])
    y, f0, amp = s.sing(line, **how)
    air = None
    if wind:
        air = (t0 - 0.5, breath(0.42, np.random.default_rng(int(t0 * 10))) * wind * gain)
    return stem, t0, y * gain, pan, air, (f0, amp)


HUM = ('tutup-rendah', 'tutup-tinggi')
OH, LO = ('o-rendah', 'lo-tinggi'), ('lo-rendah', 'lo-tinggi')


def score(folder):
    jobs = []

    def voice(stem, parts, who, how, pan, gain, wind=0.0):
        for t0, line in parts:
            jobs.append((folder, stem, t0, line, who, how, pan, gain, wind))

    lead = ([HUM, OH], dict(size=1.0, seed=23, air=1.1))
    song = dict(soft=0.16, fade=0.55, glide=22, tremble=20, drift=6, legato=2.0, swell=1.6)
    voice('lead', phrases(VERSE, STARTS['verse'], opened=0.25), lead, song, 0, 0.95, wind=0.005)
    if ALONE:
        voice('lead', phrases(ANSWER, STARTS['answer'], opened=0.15), lead, song, 0, 0.8, wind=0.005)
        voice('lead', phrases(HIGH, STARTS['high'], opened=0.4), lead, song, 0, 1.0, wind=0.005)
        voice('lead', phrases(VERSE, STARTS['verse2'], opened=0.3), lead, song, 0, 0.95, wind=0.005)
    else:
        voice('lead', phrases(HIGH[:1], STARTS['high'], opened=0.4), lead, song, 0, 1.0, wind=0.005)
        voice('lead', phrases(HIGH[2:3], STARTS['high'] + 16, opened=0.45), lead, song, 0, 1.03, wind=0.005)
        voice('lead', phrases(VERSE, STARTS['verse2'], opened=0.4), lead, song, 0, 1.0, wind=0.005)
    voice('lead', phrases(END, STARTS['end'], opened=0.15), lead, song | dict(fade=1.4), 0, 0.85, wind=0.005)

    # The step of the road: a short low hum on the first beat, a lighter one on the third, one to lead back.
    step = dict(soft=0.05, fade=0.26, glide=40, tremble=0, drift=5, legato=0, swell=0)
    for name, bars, root in PARTS[:-1]:
        # The first two bars come from further off.
        near = [0.4, 0.7] if name == 'walk' else [1] * bars
        low, fifth = ('D3', 'A2') if root == 'D' else ('G2', 'D3')
        for bar in range(bars):
            beat = STARTS[name] + bar * 4
            for on, long, note, g in [(0, 0.6, low, 1.0), (2, 0.45, low, 0.62), (3.5, 0.3, fifth, 0.5)]:
                for k, pan in enumerate((-0.35, 0.3)):
                    t = float(seconds(beat + on)) + 0.012 * k
                    voice('step', [(t, [(0.0, long * BEAT, pitch(note), g, 0.22, False)])], ([HUM, LO], dict(size=1.08 + 0.04 * k, seed=81 + k + bar, detune=(-4, 5)[k])), step, pan, (0.36 if ALONE else 0.5) * near[bar])

    if not ALONE:
        # The others: the same line, not quite together, each a little out of tune in his own way.
        men = [((HUM, LO), 0.98, -0.5, -7, 0.03), ((HUM, OH), 1.05, 0.45, 6, 0.0), ((HUM, LO), 1.03, 0.1, 2, 0.05)]
        for k, (pair, size, pan, off, late) in enumerate(men):
            w = (pair, dict(size=size, seed=61 + k, detune=off))
            voice('men', phrases(ANSWER, STARTS['answer'], opened=0.35, late=late), w, song, pan, 0.42)
            voice('men', phrases(HIGH[1:2], STARTS['high'] + 8, opened=0.35, late=late), w, song, pan, 0.42)
            voice('men', phrases(HIGH[3:4], STARTS['high'] + 24, opened=0.35, late=late), w, song, pan, 0.42)
            voice('men', phrases(VERSE[1:2], STARTS['verse2'] + 8, opened=0.3, late=late), w, song, pan, 0.34)
            voice('men', phrases(VERSE[3:4], STARTS['verse2'] + 24, opened=0.3, late=late), w, song, pan, 0.36)
            # They hum the last line once more, going on along the road.
            voice('men', phrases(END, STARTS['end'] + 8, opened=0.1, late=late), w, song | dict(fade=1.4), pan, 0.3)
        # The oldest of them an octave below.
        old = ([HUM, LO], dict(size=1.1, seed=71))
        for lines, at in [(ANSWER, STARTS['answer']), (HIGH[3:4], STARTS['high'] + 24), (VERSE[2:], STARTS['verse2'] + 16), (END, STARTS['end'] + 8)]:
            voice('men', phrases(lines, at, octave=-1, opened=0.15, late=0.04), old, song, -0.15, 0.4)
    # The held note: three men, each breathing at his own time, so that it never stops.
    held = dict(soft=1.8, fade=2.2, glide=8, tremble=7, drift=7, legato=0.6, swell=0.8)
    for k, (note_d, note_g, size, pan, g) in enumerate([('D3', 'G3', 1.02, -0.5, 0.06), ('A2', 'D3', 1.06, 0.5, 0.07), ('D2', 'G2', 1.12, 0.0, 0.12)]):
        notes = []
        for name, bars, root in PARTS:
            f = pitch(note_d if root == 'D' else note_g)
            if notes and notes[-1][2] == f:
                notes[-1][1] += bars * 4
            else:
                notes.append([STARTS[name], bars * 4, f])
        for beat, long, f in notes:
            size_ = 12 + 2 * k
            cuts = list(np.arange(beat, beat + long, size_)) + [beat + long]
            if len(cuts) > 2 and cuts[-1] - cuts[-2] < 5:
                cuts.pop(-2)
            for a, b in zip(cuts, cuts[1:]):
                a, b = float(seconds(a)), float(seconds(b))
                for twin in range(2):
                    w = ([HUM, LO], dict(size=size + 0.02 * twin, seed=90 + 10 * k + twin, detune=(-5, 5)[twin], air=1.3))
                    voice('held', [(a + 0.5 * twin, [(0.0, b - a, f, 1.0, 0.08 + 0.12 * twin, False)])], w, held, pan + (0.18, -0.18)[twin], g * 0.7)
    return jobs


def main():
    folder, out = sys.argv[1:3]
    cut = [int(a) for a in sys.argv[3:] if a.isdigit()]
    length = float(seconds(TOTAL)) + 5.0
    span = (float(seconds(cut[0] * 4)), float(seconds(cut[1] * 4))) if cut else (0, length)
    jobs = [j for j in score(folder) if j[2] + j[3][-1][0] + j[3][-1][1] > span[0] - 0.1 and j[2] < span[1]]
    jobs.sort(key=lambda j: -(j[3][-1][0] + j[3][-1][1]))
    print(f'{BARS} bars, {length:.1f} s, {len(jobs)} phrases', flush=True)
    n = int(length * SR)
    stems = {k: np.zeros((2, n + SR * 5)) for k in ('lead', 'men', 'step', 'held')}
    tune = []
    with ProcessPoolExecutor(3) as pool:
        for stem, t0, y, pan, air, (f0, amp) in pool.map(job, jobs, chunksize=4):
            sides = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
            for at, s in [(t0, y)] + ([air] if air else []):
                i = int(at * SR)
                if i < 0:
                    s, i = s[-i:], 0
                s = s[: max(0, stems[stem].shape[1] - i)]
                for c in (0, 1):
                    stems[stem][c, i:i + len(s)] += s * sides[c]
            if stem == 'lead':
                tune.append((t0, f0, amp))

    # Open country: a long soft tail, and the voices come back once or twice from the hills.
    room = hall(3.4, seed=9)
    wet = {'lead': 0.30, 'men': 0.42, 'step': 0.25, 'held': 0.45}
    hills = {'lead': 0.08, 'men': 0.12}
    dull = butter(1, 1500, 'low', fs=SR, output='sos')
    soft = {'held': butter(1, 1300, 'low', fs=SR, output='sos'), 'step': butter(1, 900, 'low', fs=SR, output='sos')}
    size = stems['lead'].shape[1]
    mix = np.zeros((2, size))
    for k, x in stems.items():
        if k in soft:
            x = sosfiltfilt(soft[k], x)
        send = x.copy()
        if k in hills:
            y = sosfiltfilt(dull, x)
            for wait, g, cross in [(1.5 * BEAT, 1.0, 1), (3.0 * BEAT, 0.5, 0)]:
                d = int(wait * SR)
                send[:, d:] += hills[k] * g * (y[::-1] if cross else y)[:, :-d]
        r = np.stack([oaconvolve(send[c] * 0.75 + send[1 - c] * 0.25, room[c])[:size] for c in (0, 1)])
        mix += x + (send - x) * 0.8 + wet[k] * r
        print(k, f'{20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9):.1f} dB', flush=True)
    mix = sosfiltfilt(butter(2, 60, 'high', fs=SR, output='sos'), mix)
    # A hum gathers around 250 Hz: take a little of it away.
    mix -= 0.2 * sosfiltfilt(butter(1, [190, 340], 'band', fs=SR, output='sos'), mix)
    mix = mix[:, int(span[0] * SR):int(span[1] * SR)]
    k = sosfiltfilt(butter(1, 90, 'high', fs=SR, output='sos'), mix)
    mix *= 0.13 / np.sqrt((k ** 2).mean())
    over = np.abs(mix) > 0.6
    mix[over] = np.sign(mix[over]) * (0.6 + 0.24 * np.tanh((np.abs(mix[over]) - 0.6) / 0.24))
    print(f'{over.mean() * 100:.3f}% rounded, peak {np.abs(mix).max():.2f}')
    edge, tail = int(0.02 * SR), int((3.5 if not cut else 0.5) * SR)
    mix[:, :edge] *= np.linspace(0, 1, edge)
    mix[:, -tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
    os.makedirs(out, exist_ok=True)
    name = 'menuju-seorang' if ALONE else 'menuju'
    wavfile.write(f'{out}/{name}.wav', SR, (mix.T * 32767).astype(np.int16))
    np.savez(f'{out}/{name}-nada.npz', t0=np.array([t for t, *_ in tune]), f0=np.array([f for _, f, _ in tune], object), amp=np.array([a for *_, a in tune], object))


if __name__ == '__main__':
    main()
