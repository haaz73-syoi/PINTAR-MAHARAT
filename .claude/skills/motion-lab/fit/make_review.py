"""Build a local, double-clickable WebGL comparison from one Motion Lab solve."""
from pathlib import Path
import argparse
import base64
import csv
import gzip
import json
import re
import shutil

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
PLAYER = ROOT.parent / 'dist' / 'inspector'
EXAMPLES = {'ash-spin-seedance': 'ash', 'mira-ortho-kick-seedance': 'mira'}


def data(folder, movie, frame):
    config = json.loads((folder/'view.json').read_text(encoding='utf-8-sig'))
    rig = {'ash3':'Ash', 'mira3':'Mira'}[config['rig']]
    model = folder / (rig + '.glb')
    views = config['views']
    source = views[0]['video']
    with np.load(folder / 'motion.npz', allow_pickle=False) as a:
        n, fps = len(a['params']), float(a['fps'])
    if movie is None and source in EXAMPLES:
        movie = PLAYER / 'assets' / (EXAMPLES[source]+'.mp4')
    if not movie or not movie.is_file() or movie.suffix.lower() != '.mp4':
        raise ValueError('Supply the original browser-playable MP4 with --video.')
    cap = cv2.VideoCapture(str(movie))
    w, h, count = map(int, (cap.get(3), cap.get(4), cap.get(7)))
    rate = cap.get(5)
    cap.release()
    if n != count or abs(fps - rate) > .01:
        raise ValueError('Video frame count or rate does not match the fit.')
    if not 0 <= frame < n:
        raise ValueError(f'Choose a frame in 0..{n-1}.')
    panels = []
    for i, v in enumerate(views):
        x,y,pw,ph = v['crop']
        if min(x,y) < 0 or min(pw,ph) < 1 or x+pw > w or y+ph > h:
            raise ValueError('Invalid camera crop for this movie.')
        label = 'Source' if len(views)==1 else ('Front','Side')[i]
        if source not in EXAMPLES and len(views)==2:
            label = 'Camera '+str(i+1)
        if v.get('withheld'):
            label += ' · withheld'
        panels.append(dict(label=label, crop=v['crop'], camera=dict(v['camera'],space='image')))
    name = 'Guided fit' if source in EXAMPLES else 'Custom fit'
    if any(v.get('withheld') for v in views):
        name = 'Front-only fit'
    clip = dict(id='fit', name=rig, action=name, model='fit', animation=0,
                source='Seedance 2.6' if source in EXAMPLES else 'Reference',
                fps=fps, frames=n, start=frame, posterFrame=frame, videoStart=0,
                views=panels, video='assets/reference.mp4', material='softbox',
                light={'contact':.19,'brightness':1.02,'saturation':1.01},
                background=['#e0dfe0','#d7d7db'])
    scores = folder / 'scores.csv'
    if scores.is_file():
        a = np.full((len(views),n,2), np.nan)
        with scores.open(encoding='utf-8-sig') as f:
            for row in csv.DictReader(f):
                j = int(row['view'])
                if j < len(a):
                    a[j,int(row['frame'])] = [float(row['iou']),float(row['chamfer'])]
        if np.isfinite(a).all():
            clip['scores'] = a.round(6).tolist()
    if model.read_bytes()[:4] != b'glTF':
        raise ValueError('The solve needs an animated GLB.')
    return clip, model, movie


def build(folder, movie=None, frame=0):
    folder = Path(folder).resolve()
    if folder.is_relative_to(ROOT) or folder.is_relative_to(PLAYER.parent):
        raise ValueError('Use a results directory outside fit and dist.')
    dst = folder/'review'
    if dst.exists() and any(dst.iterdir()):
        raise ValueError('The review folder is already in use. Choose a fresh result folder.')
    clip, model, movie = data(folder, movie, frame)
    page = (PLAYER/'index.html').read_text(encoding='utf-8-sig')
    page = page.replace('href="../mobile.css"', 'href="mobile.css"')
    page = page.replace('<title>Motion Lab</title>', '<title>Motion Lab · '+clip['name']+' fit</title>')
    page = page.replace('Measured on the full model and original video at the source camera, before web compression.',
                        'Scored from the fitted skin and the measured silhouette at the original camera.')
    page = re.sub(r'<p>This preview keeps .*?</p>', '<p>This fit uses the camera in view.json. '
                  'The score compares projected silhouettes, which can agree even when a limb is at the wrong depth. '
                  'Try a side view and check the support foot during the fastest part of the move.</p>', page)
    page = page.replace('</head>', '<style>#prevTake,#nextTake,#picker>svg,#share{display:none!important}'
                        '#picker{pointer-events:none;background:transparent;border-color:transparent}</style></head>')
    assets = dst/'assets'
    assets.mkdir(parents=True, exist_ok=True)
    shutil.copy2(movie, assets/'reference.mp4')
    packed = gzip.compress(model.read_bytes(),compresslevel=3,mtime=0)
    wrapped = b'window.__motionBytes("fit","' + base64.b64encode(packed) + b'");\n'
    (assets/'fit.glb.js').write_bytes(wrapped)
    clip.update(modelBytes=model.stat().st_size,modelParts=1)
    body = dict(selected='fit',mode='split',autoplay=False,clips=[clip])
    (dst/'clips.js').write_text('window.MotionReel='+json.dumps(body,allow_nan=False)+';\n',encoding='utf-8')
    for script in re.findall(r'<script src="([a-z0-9.-]+\.js)"', page):
        if script != 'clips.js':
            shutil.copy2(PLAYER/script, dst/script)
    (dst/'vendor').mkdir(exist_ok=True)
    for f in (PLAYER/'vendor').iterdir():
        if f.is_file():
            shutil.copy2(f, dst/'vendor'/f.name)
    shutil.copy2(ROOT.parent/'LICENSE',dst/'LICENSE')
    shutil.copy2(PLAYER/'lab.css',dst/'lab.css')
    css = (PLAYER.parent/'mobile.css').read_text(encoding='utf-8-sig')
    (dst/'mobile.css').write_text(css.replace('content:"AI video"','content:"Reference"'), encoding='utf-8')
    (dst/'index.html').write_text(page,encoding='utf-8')
    print('Open',dst/'index.html')
    print('The review folder contains a local copy of your input movie and the animated rig.')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path,help='Folder with a GLB, motion.npz and view.json')
    p.add_argument('--video',type=Path,help='Original MP4, required for a new take')
    p.add_argument('--frame',type=int,default=0)
    a=p.parse_args()
    build(a.folder,a.video,a.frame)

