from fit import *
import cv2,raster,json
from posespace import Shapes
cv2.setNumThreads(1)
def set_shapes(s,x):
 s.shapes=Shapes(x) if x else None
 return s
def look(s):
 rig=raster.readrig(s.rig)
 if getattr(s,'atl',None):
  rig['albedo']=cv2.cvtColor(cv2.imread(str(s.atl)),cv2.COLOR_BGR2RGB)
 return rig
def apply_pose(s,g,t,skin=None):
 if getattr(s,'shapes',None):
  v,n=s.shapes.bind(g.rig,t)
  g.update(v,n)
  if skin is not None:skin.change(v)
def findvideo(name):
 ids={'ash-spin-seedance':'ash','mira-ortho-kick-seedance':'mira'}
 if name in ids:
  video=ROOT.parent/'dist'/'inspector'/'assets'/(ids[name]+'.mp4')
  if video.is_file():return video
 for p in ['ref']:
  file=ROOT/p/(name+'.mp4')
  if file.exists():return file
 raise FileNotFoundError(name)
def frames(v,idx=None):
 path=getattr(v,'movie',None) or findvideo(v.clip)
 cap=cv2.VideoCapture(str(path))
 a,b,w,h=v.crop
 if getattr(v,'skip',0):cap.set(cv2.CAP_PROP_POS_FRAMES,v.skip)
 for i in range(v.T):
  if idx is not None and i not in idx:cap.grab();continue
  ret,f=cap.read()
  if ret:yield i,cv2.cvtColor(f[b:b+h,a:a+w],cv2.COLOR_BGR2RGB)
 cap.release()
