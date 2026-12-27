"""Measure a clip and fit the Ash or Mira template. All input stays local."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import cv2

HERE=Path(__file__).resolve().parent
TRACK=HERE/'tracking'


def command(file,*args):
    subprocess.run([sys.executable,'-B',str(file),*map(str,args)],check=True)


def run(a):
    src=a.video.resolve(strict=True)
    out=a.out.resolve()
    if out.is_relative_to(HERE) or out.is_relative_to(HERE.parent/'dist'):
        raise ValueError('Choose a new folder outside fit and dist.')
    if out.exists() and any(out.iterdir()):
        raise ValueError('This run needs a fresh directory. Solve existing tracks with fit/custom.py.')
    cap=cv2.VideoCapture(str(src))
    w,h,n=map(int,(cap.get(3),cap.get(4),cap.get(7)))
    fps=cap.get(5)
    cap.release()
    if not (w>=320 and h>=300 and w%a.cols==0 and 5<=n<=720 and 1<=fps<=120):
        raise ValueError('Use a short constant-rate movie with equal-width panels, at least 300 pixels high.')
    if a.review and src.suffix.lower() != '.mp4':
        raise ValueError('For --review use a browser-playable MP4.')
    if not 0<=a.iterations<=40:
        raise ValueError('Choose 0 to 40 pixel passes.')
    if a.config:
        json.loads(a.config.read_text(encoding='utf-8-sig'))
    depth=['--depth'] if a.cols==1 else []
    command(TRACK/'fetch.py','--check','--models',a.models,*depth)
    out.mkdir(parents=True,exist_ok=True)
    landmarks=out/'tracks.npz'
    command(TRACK/'track.py',src,'-o',landmarks,'--models',a.models,'--cols',a.cols,
            '--passes',a.passes,'--device',a.device,*depth)
    print('Measured the source. Keep tracks.npz to refine the take without tracking again.',flush=True)
    refine=[]
    if not a.joints_only:
        from tracking.matte import process
        path=out/'alpha.npz'
        process(src,path,a.rig,a.cols)
        refine=['--matte',path,'--video',src,'--iterations',a.iterations]
    if a.config:
        refine+=['--config',a.config.resolve()]
    command(HERE/'custom.py',landmarks,'--rig',a.rig,'--out',out/'fit',*refine)
    if a.review:
        from make_review import build
        build(out/'fit',src)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('video',type=Path)
    p.add_argument('--rig',choices=('ash','mira'),required=True)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--cols',type=int,choices=(1,2),default=1,help='1 full frame or 2 equal front and side panels')
    p.add_argument('--models',type=Path,default=TRACK/'models')
    p.add_argument('--device',choices=('cpu','auto'),default='cpu')
    p.add_argument('--config',type=Path)
    p.add_argument('--passes',type=int,default=2,choices=range(1,5))
    p.add_argument('--iterations',type=int,default=5)
    p.add_argument('--review',action='store_true',help='Build a local review page with a copy of the input MP4')
    p.add_argument('--joints-only',action='store_true',help='Skip silhouette fitting and images')
    try:
        run(p.parse_args())
    except (FileNotFoundError, ValueError) as exc:
        p.error(str(exc))
    except subprocess.CalledProcessError as exc:
        raise SystemExit(exc.returncode)

