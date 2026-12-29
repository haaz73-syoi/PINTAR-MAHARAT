"""Kinematic model in metric Y-up rest-world axes. Analytic spatial Jacobians."""
import os,sys
from pathlib import Path as P
ROOT=P(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT),str(ROOT/'lib'),str(ROOT/'rig')]
for key in ('OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','MKL_NUM_THREADS'):os.environ[key]='1'
import numpy as np
from scipy.spatial.transform import Rotation
from skeleton import load,normalize,fk,skin,humanoid
from threadpoolctl import threadpool_limits
threads=threadpool_limits(1)
rad=np.pi/180
def skew(z):
 x,y,w=np.moveaxis(z,-1,0)
 o=np.zeros_like(x)
 return np.stack([o,-w,y,w,o,-x,-y,x,o],-1).reshape(z.shape[:-1]+(3,3))
def expder(v):
 th2=np.sum(v*v,-1,keepdims=True)[...,None].clip(1e-12)
 th=np.sqrt(th2); S=skew(v);T=S@S
 a=np.sin(th)/th
 b=(1-np.cos(th))/th2
 return np.eye(3)+a*S+b*T,np.eye(3)+b*S+((1-a)/th2)*T
def rot(axis,theta):
 a=skew(np.eye(3)[axis]); t=np.asarray(theta)[...,None,None]
 return np.eye(3)+np.sin(t)*a+(1-np.cos(t))*(a@a)
def crossjac(A,u):
 # A[K,3,D] cross u[K,3]
 return -skew(u)@A
def frame(down):
 y=normalize(-down)
 x=normalize(np.cross(y,[0,0,1]))
 return np.stack((x,y,np.cross(x,y)),axis=1)
def reverse(R):return np.swapaxes(R,-2,-1)
def mul(G,vec):return (G@vec[...,None])[...,0]
def make_rig(n):
 path=ROOT/'rig'/n/'rig.npz'
 if not path.exists():path=ROOT/'rig'/('test'+n)/'rig.npz'
 return load(path)
class Body:
 """The generalized coordinates are angles in radians except x,y,z in m.
 Arm/leg swing pairs are rotation vectors in the xz plane. Axial twist
 follows swing; elbow and knee hinges rotate about anatomical X.
 """
 def __init__(self,rig):
  self.rig=r=rig
  self.names=list(r['names']);self.N=len(self.names);self.I={n:j for j,n in enumerate(self.names)}
  self.joints=J=r['joints'].astype(float)
  self.parents=r['parents']
  self.lmk={str(n):(int(b),np.array(p,dtype=float)) for n,b,p in zip(r['landmark_names'],r['landmark_bones'],r['landmarks'])}
  self.lmk.update({str(n):(i,J[i]) for i,n in enumerate(r['names'])})
  for side in ['Left','Right']:
   sign=1 if side=='Left' else -1
   for suffix in ['Heel','Ball','BigToe','SmallToe','ToeTip']:
    bone,pos=self.lmk[side+suffix]
    self.lmk[side+suffix+'A']=(bone,pos+np.array([0,.023,0]))
   f=self.I[side+'Foot'];tid=self.I[side+'ToeBase']
   axis=self.lmk[side+'ToeTip'][1]-self.lmk[side+'Heel'][1];axis[1]=0
   perp=normalize(np.cross(np.array([0,1.,0]),axis))
   for part,ref,bone,w in [('Heel','Heel',f,.029),('Ball','Ball',tid,.041)]:
    center=self.lmk[side+ref][1].copy();center[1]=.001
    for label,sg in [('In',-1.),('Out',1.)]:
     self.lmk[side+part+label]=(bone,center+sg*w*perp)
   # hand volume proxy for tracking fist center
   bone,pos=self.lmk[side+'Knuckle']
   self.lmk[side+'Fist']=(bone,(pos-J[bone])*.84+J[bone])
  head=self.I['Head'];nose=self.lmk['Nose'][1];hJ=J[head]
  for i,(nm,offset) in enumerate([('Eye',[.033,.032,-.024]),('Ear',[.074,.012,-.105])]):
   for side,sign in [('Left',1),('Right',-1)]:
    self.lmk.setdefault(side+nm,(head,nose+np.array(offset)*[sign,1,1]))
  self.lmk['HeadAxis']=(head,hJ+[0,.17,0])
  self.lmk['Chest']=(self.I['Spine2'],J[self.I['Spine2']]+[0,.04,.13])
  self.lmk['Face']=(head,hJ+[0,.024,.18])
  # Anatomical orientation for each segment in bind.
  self.rest=R=np.tile(np.eye(3),(len(J),1,1))
  for side in ['Left','Right']:
   b=lambda n:self.I[side+n]
   for i,j in [('Arm','ForeArm'),('ForeArm','Hand'),('UpLeg','Leg'),('Leg','Foot')]:
    R[b(i)]=frame(J[b(j)]-J[b(i)])
   R[b('Hand')]=R[b('ForeArm')]
   d=self.lmk[side+'ToeTip'][1]-self.lmk[side+'Heel'][1]
   R[b('Foot')]=R[b('ToeBase')]=rot(1,np.arctan2(d[0],d[2]))
  # each angle's broad prior standard deviation, ROM, temporal scale
  coords=[('x',1,-4,4,.24),('y',.24,0,3,.24),('z',.48,-4,4,.24)]
  def add(name,sd,low,high,st=1):
   coords.append((name,sd*rad,low*rad,high*rad,st))
  add('yaw',27,-1080,1080,1.35);add('lean',18,-155,155,1.0);add('bend',21,-155,155,1.)
  add('turn',23,-70,70);add('lateral',15,-42,42);add('flex',19,-38,69)
  add('look',28,-86,86,1.7);add('tilt',14,-46,46,1.3);add('nod',20,-62,50,1.35)
  for s in 'LR':
   add(s+'reach',13,-21,36);add(s+'shrug',10,-18,34)
   add(s+'swing',42,-74,174,1.75);add(s+'spread',33,-88,172,1.75);add(s+'twist',36,-121,131,2.05)
   add(s+'elbow',42,-1,155,2.1);add(s+'wrist',33,-105,120,1.8)
   add(s+'curl',11,-42,42,1.6);add(s+'deviate',9,-35,35,1.45)
   add(s+'lift',40,-64,163,1.6);add(s+'open',28,-55,137,1.6);add(s+'rotate',32,-72,100,1.7)
   add(s+'knee',43,-1,157,1.6);add(s+'ankle',19,-49,58,1.7)
   add(s+'roll',14,-39,39,1.5);add(s+'pivot',14,-43,43,1.5);add(s+'toe',15,-13,72,1.4)
  self.keys=[c[0] for c in coords];self.D=len(self.keys);self.K={k:i for i,k in enumerate(self.keys)}
  self.sd,self.low,self.high,self.temporal=np.asarray([c[1:] for c in coords],float).T
  self.dofs=[[] for i in J]
  def spec(b,*args):
   for item in args:
    self.dofs[self.I[b]].append(tuple((axis,self.K[key],mul_) for axis,key,mul_ in item))
  spec('Hips',[(1,'yaw',1)],[(2,'lean',1)],[(0,'bend',1)])
  for key,t in zip(['Spine','Spine1','Spine2'],[.34,.34,.32]):spec(key,[(1,'turn',t)],[(2,'lateral',t)],[(0,'flex',t)])
  for key,t in zip(['Neck','Head'],[.44,.56]):spec(key,[(1,'look',t)],[(2,'tilt',t)],[(0,'nod',t)])
  for side,sign in [('Left',1),('Right',-1)]:
   s=side[0]
   spec(side+'Shoulder',[(1,s+'reach',-sign)],[(2,s+'shrug',sign)])
   spec(side+'Arm',[(0,s+'swing',-1),(2,s+'spread',sign)],[(1,s+'twist',sign)])
   spec(side+'ForeArm',[(0,s+'elbow',-1)],[(1,s+'wrist',sign*.35)])
   spec(side+'Hand',[(1,s+'wrist',sign*.65)],[(0,s+'curl',-1)],[(2,s+'deviate',sign)])
   spec(side+'UpLeg',[(0,s+'lift',-1),(2,s+'open',sign)],[(1,s+'rotate',sign)])
   spec(side+'Leg',[(0,s+'knee',1)])
   spec(side+'Foot',[(1,s+'pivot',sign)],[(0,s+'ankle',1)],[(2,s+'roll',sign)])
   spec(side+'ToeBase',[(0,s+'toe',-1)])
  self.inherit=[set() for _ in J]
  for i,j in enumerate(self.parents):
   q=self.inherit[j].copy() if j>=0 else {0,1,2}
   for f in self.dofs[i]:q.update(c for a,c,m in f)
   self.inherit[i]=q
 def neutral(self,T):
  q=np.zeros([T,self.D]);q[:,:3]=self.joints[0]
  for side in ['Left','Right']:
   s=side[0]
   for bone,angle in [('Arm','spread'),('UpLeg','open')]:
    R=self.rest[self.I[side+bone]]
    q[:,self.K[s+angle]]=np.arctan2(-R[0,1],R[1,1])*(1 if s=='L' else -1)
   q[:,self.K[s+'elbow']]=8*rad;q[:,self.K[s+'knee']]=6*rad
   q[:,self.K[s+'lift']]=3*rad;q[:,self.K[s+'ankle']]=-3*rad
  return q
 def evaluate(self,q,jac=True):
  T,D=q.shape;N=self.N;J=self.joints
  G=np.empty((T,N,3,3));P=np.empty((T,N,3))
  A,B=(np.zeros((2,T,N,3,D)) if jac else (None,None))
  for i,j in enumerate(self.parents):
   if j>=0:
    P[:,i]=P[:,j]+G[:,j]@(J[i]-J[j])
    O=G[:,j]@self.rest[j]
    if jac:A[:,i]=A[:,j];B[:,i]=B[:,j]
   else:
    P[:,i]=q[:,:3];O=np.tile(np.eye(3),(T,1,1)) if getattr(self,'base_rotation',None) is None else self.base_rotation
    if jac:B[:,i,:,:3]=np.eye(3)
   for spec in self.dofs[i]:
    if len(spec)==1:
     a,k,v=spec[0]
     if jac:
      axis=O[:,:,a]*v;A[:,i,:,k]+=axis;B[:,i,:,k]+=np.cross(P[:,i],axis)
     O=O@rot(a,q[:,k]*v)
    else:
     r=np.zeros((T,3))
     for a,k,v in spec:r[:,a]=q[:,k]*v
     e,d=expder(r)
     if jac:
      axes=O@d
      for a,k,v in spec:
       axis=axes[:,:,a]*v;A[:,i,:,k]+=axis;B[:,i,:,k]+=np.cross(P[:,i],axis)
     O=O@e
   G[:,i]=O@self.rest[i].T
  self.G,self.P,self.A,self.B=G,P,A,B
  self.tr=P-np.einsum('tnij,nj->tni',G,J)
  return P,G
 def markers(self,names):
  b,v=zip(*(self.lmk[n] for n in names));return np.asarray(b,dtype=int),np.asarray(v)
 def loc(self,markers,jac=True):
  b,v=self.markers(markers) if isinstance(markers,(list,tuple)) and isinstance(markers[0],str) else markers
  x=np.einsum('tnij,nj->tni',self.G[:,b],v)+self.tr[:,b]
  if not jac:return x
  return x,self.B[:,b]+crossjac(self.A[:,b],x)
 def rotations(self,q):
  self.evaluate(q,False)
  R=self.G.copy();R[:,1:]=reverse(self.G[:,self.parents[1:]])@self.G[:,1:]
  return R
 def save(self,p,q,fps=24,**extra):
  R=self.rotations(q)
  np.savez_compressed(p,rotations=R.astype('f4'),root=q[:,:3].astype('f4'),fps=float(fps),names=np.array(self.names),params=q,param_names=np.array(self.keys),**extra)
