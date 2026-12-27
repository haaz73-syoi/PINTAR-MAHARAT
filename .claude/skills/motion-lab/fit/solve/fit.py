"""Trajectory fitting using robust sparse residuals on an anatomically constrained kinematic chain."""
from body import *
from scipy.linalg import solveh_banded
from scipy.interpolate import PchipInterpolator
import time
def axes(yaw=0,pitch=0):
 from raster import axes as camera_axes
 return camera_axes(yaw,pitch)
def interp(T,t):
 a=np.array(t,float)
 if a.ndim==0:return np.full(T,float(a))
 if len(a)==1:return np.broadcast_to(a[0,1:],(T,len(a[0])-1)).squeeze()
 return PchipInterpolator(a[:,0],a[:,1:])(np.arange(T).clip(a[0,0],a[-1,0])).squeeze()
def skewdot(J,v):return J@v
class System:
 """Gauss-Newton normal matrix. Only the two preceding frames are coupled."""
 def __init__(self,T,D):
  self.T,self.D=T,D
  self.H=np.zeros((3,T,D,D),float)
  self.b=np.zeros((T,D))
  self.cost={}
 def term(self,key,err,J,sigma=1,robust=0,prev=None):
  # err = desired value - current value
  T=len(err);o=self.T-T
  e=(err/sigma).reshape(T,-1)
  wt=np.ones_like(e) if not robust else 1./np.sqrt(1+(e/robust)**2)
  self.cost[key]=self.cost.get(key,0.)+np.sum(e*e*wt)/self.T
  J=(J/np.asarray(sigma)[...,None]).reshape(T,-1,self.D)
  self.accumulate(J,e,wt,prev if prev is None else (prev/np.asarray(sigma)[...,None]).reshape(T,-1,self.D),o)
 def accumulate(self,J,e,w,pr=None,o=0):
  Jw=reverse(J*w[...,None])
  self.H[0,o:]+=Jw@J
  self.b[o:]+=mul(Jw,e)
  if pr is not None:
   Pw=reverse(pr*w[...,None])
   self.H[0,o-1:-1]+=Pw@pr
   self.H[1,o-1:-1]+=Jw@pr
   self.b[o-1:-1]+=mul(Pw,e)
 def diag(self,key,err,sigma,order=0):
  w=np.broadcast_to(1/np.asarray(sigma)**2,err.shape)
  self.cost[key]=np.sum(w*err*err)/self.T
  ix=np.arange(self.D)
  co=[[1],[-1,1],[1,-2,1]][order]
  for i,a in enumerate(co):
   sl=slice(i,self.T-order+i)
   self.b[sl]+=w*err*a
   for j in range(i+1):self.H[i-j,j:self.T-order+j,ix,ix]+=w.T*a*co[j]
 def solve(self,damping):
  T,D=self.T,self.D
  ii=np.arange(D)
  self.H[0,:,ii,ii]+=np.broadcast_to(np.array(damping)**2,(D,))[:,None]
  # transpose to scalar-diagonal storage for LAPACK
  bands=len(self.H)
  ab=np.zeros((D*bands,T,D))
  for i in range(bands):
   r,c=np.tril_indices(D,k=i*D);ab[i*D+r-c,:,c]=self.H[i,:,r,c]
  return solveh_banded(ab.reshape(bands*D,-1),self.b.flatten(),lower=True,overwrite_ab=True,check_finite=False).reshape(T,D)
keypoints=['Nose','LeftEye','RightEye','LeftEar','RightEar','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftBigToeA','LeftSmallToeA','LeftHeelA','RightBigToeA','RightSmallToeA','RightHeelA','LeftFist','RightFist']
class Observation:
 def __init__(self,clip,view=0,height=2.25,x=0,y=.88,yaw=0,pitch=0,weight=1.,lead=0,refined=False,track=None,distance=None,blank=None,samples=None):
  path=ROOT/'pose/tracks'/f'{clip}.npz'
  if refined:path=ROOT/'pose/refined'/f'{clip}.npz'
  if blank is not None:
   T,fps,panels=blank
   f=(T,len(panels),133);scalar=np.zeros(f,dtype=np.float32)
   a={'fps':fps,'box':np.array(panels),'xy':np.zeros((*f,2)),'confidence':scalar,'depth':scalar,'depth_confidence':scalar}
  elif samples is not None:a=samples
  else:a=load(path)
  self.fps=float(a['fps'])
  self.clip=clip;self.view=view
  self.crop=a['box'][view].astype(int)
  self.w,self.h=self.crop[-2:]
  self.cx=x;self.cy=y;self.yaw=yaw;self.pitch=pitch;self.height=height
  self.R=axes(yaw,pitch)
  self.scale=self.h/height;self.camera=dict(x=x,y=y,yaw=yaw,pitch=pitch,height=height)
  self.W=weight;xy=a['xy'][:,view].astype(float);cf=a['confidence'][:,view].astype(float)
  self.T=T=len(xy)
  self.xy=np.zeros((T,25,2));self.xy[:,:23]=xy[:,:23]
  self.cf=np.ones((T,25));self.cf[:,:23]=cf[:,:23]
  for k,base in enumerate([91,112]):
   # midpoint of the clenched fingers, biased towards knuckles.
   ids=base+np.array([5,6,9,10,13,14,17,18])
   self.xy[:,23+k]=np.median(xy[:,ids],axis=1)
   self.cf[:,23+k]=np.minimum(np.mean(cf[:,ids],axis=1)*1.3,1)
   self.cf[:,23+k]*=np.clip(2.5-np.linalg.norm(self.xy[:,23+k]-xy[:,9+k],axis=1)/self.scale/.096,0,1)
  self.xy=np.nan_to_num(self.xy)
  self.cf=np.nan_to_num(self.cf)
  self.z=-a['depth'][:,view,:23].astype(float)
  self.z-=self.z[:,:1]*0
  self.zc=a['depth_confidence'][:,view,:23].copy()
  bl=ROOT/'pose/blaze'/f'{clip}.npz'
  if blank is None and bl.exists() and len(a['box'])==1:
   m=load(bl)
   if len(m['xyz'])==T:
    valid=np.exp(-np.sum((m['xy'][:,:23]-self.xy[:,:23])**2,-1)/(self.scale*.126)**2)
    w=np.clip(m['confidence'][:,:23],0,1)*valid
    self.zc=np.maximum(self.zc,w);w=np.sqrt(w)
    self.z=self.z*(1-w)-m['xyz'][:,:23,2]*w
  self.z=np.nan_to_num(self.z)
  self.zc=np.nan_to_num(self.zc)
  self.z-=self.z[:,11:13].mean(1,keepdims=True)
  self.zgain=.95
  self.dev=np.array([.018,.019,.019,.025,.025,.028,.028,.021,.021,.019,.019,.034,.034,.023,.023,.021,.021,.024,.029,.026,.024,.029,.026,.025,.025])
  self.idx=np.arange(T)
  self.off=np.zeros_like(self.xy)
  self.xyweight=np.ones_like(self.xy)
  self.set_track(track)
  if distance:self.camera['distance']=float(distance)
 def set_track(self,track):
  self.camera.pop('track',None)
  if track is not None:self.camera['track']=track
  self.fx=np.array([self.at(i)['height'] for i in range(self.T)]) / self.h
  self.center=np.array([[self.at(i)[k] for k in ('x','y')] for i in range(self.T)])
 def at(self,i):
  if 'track' not in self.camera:return self.camera
  c=self.camera.copy();c.update(c.pop('track')[i+getattr(self,'frame_offset',0)])
  return c
 def project(self,p):
  v=p@self.R[:2].T-self.center[:,None,:]
  if self.camera.get('distance'):v=v/(1.-(p@self.R[2])[:,:,None]/self.camera['distance'])
  return v*[1,-1]/self.fx[:,None,None]+[self.w/2,self.h/2]
 def target(self):return (self.xy+self.off-[self.w/2,self.h/2])*[1,-1]*self.fx[:,None,None]+self.center[:,None,:]
 def terms(self,sys,pos,J,decay,depth):
  target=self.target()[self.idx];wt=self.cf[self.idx]*self.W
  sig=self.dev[None,:,None]/(wt[:,:,None]*self.xyweight[self.idx]).clip(.00001)
  # rounded landmarks tolerate 2D outliers
  if self.camera.get('distance'):
   d=self.camera['distance']
   div=(1.-(pos@self.R[2])[:,:,None]/d)
   r=pos@self.R[:2].T-self.center[self.idx,None,:]
   pred=r/div+self.center[self.idx,None,:]
   deriv=(self.R[:2]+(r/div)[:,:,:,None]*self.R[2]/d)/div[:,:,:,None]
   sys.term('image',target-pred,deriv@J,sig,robust=2.4)
  else:sys.term('image',target-pos@self.R[:2].T,self.R[:2]@J,sig,robust=2.4)
  if depth<=0:return
  z=(pos[:,:23]-pos[:,11:13].mean(1,keepdims=True))@self.R[2]
  j=self.R[2]@(J[:,:23]-J[:,11:13].mean(1,keepdims=True))
  sigz=(.142/(depth*wt[:,:23]*self.zc[self.idx]).clip(.00001))
  sigz[:,0:5]*=1.4
  sys.term('depth',self.z[self.idx]*self.zgain-z,j,sigz,robust=1.6)
class Session:
 def __init__(self,rig,obs):
  self.rig=rig
  if not isinstance(obs,list):obs=[obs]
  self.obs=obs;self.b=b=Body(make_rig(rig))
  self.T=T=obs[0].T;self.fps=obs[0].fps
  self.q=b.neutral(T);self.K=b.K;self.sigma=np.tile(b.sd,(T,1))
  self.curves={};self.contacts=[]
  self.targets=[];self.holds=[]
  self.extra=None;self.kp=keypoints.copy()
  self.speed=np.ones(T);self.px=None
  self.acc=np.ones_like(self.q);self.drag=np.ones_like(self.q)
  self.lock_scale=1.;self.floor_scale=1.;self.hold_weight={}
  self.damp=1.
 def curve(self,keys,values,sd=None,radians=False):
  if isinstance(keys,str):keys=[keys]
  a=interp(self.T,values)
  if a.ndim==1:a=a[:,None]
  ix=[self.K[k] for k in keys]
  self.q[:,ix]=a*(1 if radians else rad)
  if sd is not None:self.sigma[:,ix]=np.asarray(sd)*(1 if radians else rad)
 def contact(self,side,a,b,ball=None,heel=True,mode='whole',fix=True):
  # Pin both ends of the sole or just the toe. To pivot, lock only ball.
  if mode=='whole':names=['HeelIn','HeelOut','BallIn','BallOut','ToeTip']
  elif mode=='toe':names=['BallIn','BallOut','ToeTip']
  elif mode=='tip':names=['ToeTip']
  elif mode=='heel':names=['HeelIn','HeelOut']
  else:names=mode
  self.contacts.append((side,a,b,names))
  if ball is not None:
   self.targets.append((side+'Ball',a,b,[ball[0],0,ball[1]],[.010,.005,.022]))
  if fix:
   for part in (['Ball','Heel'] if mode=='whole' and heel else ['Heel'] if mode=='heel' else ['Ball'] if mode!='tip' else ['ToeTip']):
    self.holds.append((side+part,a,b))
 def target(self,name,a,b,value,sd):self.targets.append((name,a,b,value,sd))
 def init(self):
  self.ref=self.q.copy()
 def ground(self,sys,decay=1):
  b=self.b;T=self.T
  nms=[s+n for s in ['Left','Right'] for n in ['HeelIn','HeelOut','BallIn','BallOut','ToeTip','BigToe','SmallToe','Ball','Heel']]
  p,j=b.loc(nms)
  y=p[:,:,1]
  sy=np.where(y<-.0001,.002*decay*self.floor_scale,1e5)
  for side,i,k,names in self.contacts:
   for name in names:sy[i:k+1,nms.index(side+name)]=.0028*decay*self.floor_scale
  sys.term('floor',-y,j[:,:,1],sy)
  vel=np.diff(p,axis=0);sv=np.full(vel.shape[:2],1e6)
  for name,a,z in self.holds:sv[a:z,nms.index(name)]=.0026*decay*self.lock_scale*self.hold_weight.get((name,a,z),1.)
  sys.term('locks',-vel,j[1:],sv[:,:,None],prev=-j[:-1])
  if self.targets:
   names=list(dict.fromkeys(t[0] for t in self.targets))
   xp,xj=b.loc(names)
   sig=np.full_like(xp,1e6);pts=np.zeros_like(xp)
   for n,a,z,v,sd in self.targets:
    idx=names.index(n);sig[a:z+1,idx]=np.array(sd)*max(1.,decay*.65)
    if np.ndim(v)==2:v=interp(T,v)[a:z+1]
    pts[a:z+1,idx]=v
   sys.term('anchor',pts-xp,xj,sig,robust=5)
 def terms(self,sys,q,iteration,decay,depth):
  b=self.b
  b.evaluate(q)
  p,j=b.loc(self.kp)
  for v in self.obs:v.terms(sys,p,j,decay,depth)
  self.ground(sys,decay)
  # Temporal terms in local axes. Smooth jerk and acceleration of visible joints.
  sys.diag('prior',self.ref-q,self.sigma)
  low,high=b.low,b.high
  # Differentiable joint-stop barriers. Retain a finite tangent at the boundary.
  sign=np.sign(q-(low+high)*.5)
  u=np.maximum(low-q,q-high)/.013
  w=1/(1+np.exp(-u.clip(-35,35)))
  gap=-sign*.013*np.logaddexp(0,u)/w
  sys.diag('limits',gap,.012/w)
  sys.diag('drag',-np.diff(q,axis=0),.185*b.temporal[None]*self.speed[1:,None]*self.drag[1:],1)
  sys.diag('accel',-np.diff(q,axis=0,n=2),.041*b.temporal[None]*self.speed[1:-1,None]*self.acc[1:-1],2)
  if self.extra:self.extra(self,sys,q,p,j,decay)
 def optimize(self,iterations=30,depth=.65,warm=True,log=5,scale=1.,report=True):
  q=self.q.copy();b=self.b;t0=time.time()
  def fmt(sys):
   return ' '.join('%s:%.1f'%(k,v) for k,v in sys.cost.items() if v>.05)
  for i in range(iterations):
   sys=System(len(q),q.shape[1])
   decay=1+(max(1-i/12,0)*5 if warm else 0)
   self.terms(sys,q,i,decay,depth)
   if self.px is not None:self.px.terms(sys,self,q,i)
   damp=(3 if i<8 else 1.6)*self.damp/b.temporal
   step=sys.solve(damp)
   # trust region reduction for extreme single-frame motion
   limit=np.maximum(1,np.max(abs(step)/(.29*b.temporal[None]),axis=1))
   dq=step/limit[:,None]*scale
   q+=dq
   q=np.maximum(b.low-.018,np.minimum(q,b.high+.018))
   if report and (i%log==0 or i==iterations-1):
    print('%3d %.2fs %.4f '%(i,time.time()-t0,np.max(abs(dq)))+fmt(sys),flush=True)
  self.q=q;return q
 def save(self,root):
  root=P(root);root.mkdir(exist_ok=True,parents=True)
  self.b.save(root/'motion.npz',self.q,self.fps)
  import json
  (root/'view.json').write_text(json.dumps(dict(rig=self.rig,views=[dict(video=v.clip,crop=v.crop.tolist(),camera=v.camera) for v in self.obs]),indent=2))
