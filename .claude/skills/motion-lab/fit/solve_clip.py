
"""Fit the example cameras against one 3D rig and export an animated GLB."""
from pathlib import Path
import argparse
import json
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'solve'))
from tuning import steer_ash, steer_mira, pixel_loop
from metrics import assess
from review import frames, look, raster
from attributes import clean
from rig_glb import GLB, animate
from skeleton import load
import cv2
import numpy as np


def capture(session, name, directory):
    """The first two columns share a camera. Only the third changes viewpoint."""
    frames_of_interest = (41, 62, 69, 82, 96) if name == 'mira' else (46, 70, 77, 82, 91)
    camera = session.obs[0]
    h = 326
    w = round(h * camera.w / camera.h)
    side = 376 if name == 'ash' else 296
    model = look(session)
    front = raster.Body(model, w, h)
    other = raster.Body(model, side, h)
    session.b.evaluate(session.q, False)
    rows = []
    for i, frame in frames(camera, idx=frames_of_interest):
        pose = dict(G=session.b.G[i], joints=session.b.P[i])
        source = cv2.resize(frame, (w, h), interpolation=cv2.INTER_AREA)
        restored = raster.studio(front.render(**camera.at(i), **pose), gradient=5)
        alt = dict(x=0, y=.90, height=2.47, yaw=97 if name == 'mira' else -141, pitch=7)
        reverse = raster.studio(other.render(**alt, **pose), bg=(53, 64, 82), gradient=12)
        row = np.hstack([source, restored, reverse])
        row[:, [w-1, w, 2*w-1, 2*w]] = (24, 25, 29)
        row[-2:] = (24, 25, 29)
        cv2.putText(row, '%03d' % i, (12, h-14), cv2.FONT_HERSHEY_SIMPLEX, .53, (26, 29, 36), 1, cv2.LINE_AA)
        rows.append(row)
    front.close()
    other.close()
    if len(rows) != len(frames_of_interest):
        raise ValueError('The decoder could not read all five frames')
    title = np.full((46, w*2+side, 3), (24, 25, 29), np.uint8)
    for x, text in [(0, 'AI video'), (w, 'Fitted skeleton'), (2*w, 'New camera')]:
        cv2.putText(title, text, (x+14, 29), cv2.FONT_HERSHEY_SIMPLEX, .59,
                    (154, 239, 201) if x else (255, 182, 125), 1, cv2.LINE_AA)
    raster.write(directory/'compare.png', np.vstack([title, *rows]))


def save_glb(session, directory, name, label=None):
    src = ROOT/'rig'/session.rig
    dst = directory/(name.title()+'.glb')
    template = clean(GLB(src/'character.glb'))
    animate(template, load(src/'rig.npz'), load(directory/'motion.npz'),
            label or ('Spinning Kick' if name == 'ash' else 'High Kick'))
    template.write(dst)
    result = GLB(dst)
    tracks = result.j['animations'][-1]['samplers']
    for t in tracks:
        values = result.acc(t['output'])
        if not np.isfinite(values).all():
            raise ValueError('Invalid animation')
        if len(values) != session.T:
            raise ValueError('Incomplete animation')
    print(dst.name, len(result.j['skins'][0]['joints']), 'joints,',
          len(tracks), 'tracks,', session.T, 'poses')


def run(args):
    if args.front and args.name != 'mira':
        raise ValueError('Only Mira has a second observation to withhold')
    if not 0 <= args.iterations <= 40:
        raise ValueError('Choose between 0 and 40 pixel passes')
    out = args.out or ROOT.parent/'results'/(args.name+('-front' if args.front else ''))
    out = out.resolve()
    if out.is_relative_to(ROOT) or out.is_relative_to(ROOT.parent/'dist'):
        raise ValueError('Choose an output folder outside fit and dist')
    if out.exists() and any(out.iterdir()):
        raise ValueError('Use a fresh result folder. The --out flag lets you choose one.')
    out.mkdir(exist_ok=True, parents=True)
    s = steer_ash() if args.name == 'ash' else steer_mira()
    hidden = None
    if args.front:
        # Recreate the same initial pose without using the second camera's
        # measured depth anywhere in the initial translation or constraints.
        hidden = s.obs[1]
        s = steer_mira(mono=True)
    if args.name == 'mira':
        # Match the front-only and dual-view conditions at frame zero.
        s.q[:, 2] = -.012
        s.ref[:, 2] = -.012
        for side, x in [('Left', .176), ('Right', -.176)]:
            s.target(side+'Heel', 0, 3, [x, 0., -.10], [.018, .014, .018])

    depth = .65 if args.name == 'ash' else 0.
    print('Solving', s.T, 'frames against', len(s.obs), 'camera(s)')
    s.damp = 1.6
    s.optimize(34, depth=depth, scale=.66, log=12)
    if args.iterations and not args.joints_only:
        s.damp = 3.
        pixel_loop(s, args.iterations, h=540, edges=104, colors=22, it=5, depth=depth)
    # Record the withheld view for inspection only after all pose fitting has ended.
    if hidden is not None:
        s.obs.append(hidden)
    s.save(out)
    if hidden is not None:
        view = out/'view.json'
        spec = json.loads(view.read_text())
        spec['views'][1]['withheld'] = True
        view.write_text(json.dumps(spec,indent=2),encoding='utf-8')
    save_glb(s, out, args.name)
    if not args.joints_only:
        scores = assess(s, out, h=540, report=1)
        report = []
        for v in s.obs:
            ious = [r['iou'] for r in scores if r['view'] == v.view]
            report.append({'camera': int(v.view), 'used_for_fit': v is not hidden,
                           'mean_mask_iou': float(np.mean(ious)), 'frames': len(ious),
                           'lowest_iou_frame': int(np.argmin(ious))})
        (out/'metrics.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
        capture(s, args.name, out)
    print('Wrote', out)
    if args.review:
        from make_review import build
        build(out, frame=(82 if args.name == 'ash' else 51))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('name', choices=('ash', 'mira'))
    parser.add_argument('--out', type=Path)
    parser.add_argument('--iterations', type=int, default=7,
                        help='Pixel refinement passes at half resolution (default 7)')
    parser.add_argument('--review', action='store_true', help='Build a local review page with a copy of the video')
    parser.add_argument('--front', action='store_true', help='Withhold Mira’s second camera')
    parser.add_argument('--joints-only', action='store_true',
                        help='Skip the pixel passes and image reports. No GPU required.')
    run(parser.parse_args())


if __name__ == '__main__':
    main()

