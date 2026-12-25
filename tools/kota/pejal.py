#!/usr/bin/env python3
"""What the pack forgot to make solid: shut doors, plinths, low benches, tables, chests.

tools/uji/imbas-pepejal.cjs (KOTA=<id>, second argument <id>.json) finds every surface at body height one can
walk through; with RENDAH=1 also what is knee-high (sitting mats, low stools). Here its points are gathered into things, and each thing becomes a box:

  python3 tools/kota/pejal.py <folder with <id>.json> > src/world/kota/data/pejal.json

Left out: the land itself, trees and bushes, boats (they lie in deep water), and cloth that only hangs at
head height. To start afresh, empty pejal.json ({}) before scanning; otherwise new things are added to it.
"""
import json, math, sys
from pathlib import Path

KOTA = ['kufah', 'makkah', 'basrah', 'damsyik', 'fustat', 'baghdad']
SKIP = ('tanah', 'zaitun', 'serak', 'bangunan/perahu', 'pokok', 'kurma', 'Mesh|')
LAMA = Path(__file__).resolve().parents[2] / 'src/world/kota/data/pejal.json'


def things(points, link=0.42):
    cells = {}
    for i, (x, z, *_) in enumerate(points):
        cells.setdefault((int(x // link), int(z // link)), []).append(i)
    left = set(range(len(points)))
    while left:
        stack, one = [left.pop()], []
        while stack:
            i = stack.pop()
            one.append(points[i])
            a, b = int(points[i][0] // link), int(points[i][1] // link)
            for da in (-1, 0, 1):
                for db in (-1, 0, 1):
                    for j in cells.get((a + da, b + db), []):
                        if j in left and abs(points[j][0] - points[i][0]) < link and abs(points[j][1] - points[i][1]) < link:
                            left.discard(j)
                            stack.append(j)
        yield one


def snug(points):
    """The smallest box round the points, turned as it must be (as in the pack's data: x = u cos + v sin)."""
    best = None
    for deg in range(0, 90, 5):
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        u = [q[0] * c - q[1] * s for q in points]
        v = [q[0] * s + q[1] * c for q in points]
        w, d = max(u) - min(u), max(v) - min(v)
        area = (w + 0.1) * (d + 0.1)
        if best is None or area < best[0] - 1e-3:
            mu, mv = (max(u) + min(u)) / 2, (max(v) + min(v)) / 2
            best = (area, mu * c + mv * s, -mu * s + mv * c, w, d, math.radians(deg))
    return best[1:]


def main(folder):
    out = json.loads(LAMA.read_text()) if LAMA.exists() and LAMA.stat().st_size else {}
    for kota in KOTA:
        by = {}
        for x, z, h, who in json.loads((Path(folder) / f'pepejal-{kota}.json').read_text())['titik']:
            if not who.startswith(SKIP):
                by.setdefault(who, []).append((x, z, h))
        for points in by.values():
            for t in things(points):
                hs = [q[2] for q in t]
                x, z, w, d, yaw = snug(t)
                if len(t) < 4 or max(w, d) < 0.25 or min(hs) > 1.2 or w * d > 30:
                    continue
                out.setdefault(kota, []).append([round(x, 2), round(z, 2), round(max(w, 0.12), 2), round(max(d, 0.12), 2), round(max(hs) + 0.25, 2)] + ([round(yaw, 3)] if yaw else []))
    print('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in out.items()) + '\n}')
    print({k: len(v) for k, v in out.items()}, file=sys.stderr)


main(sys.argv[1])
