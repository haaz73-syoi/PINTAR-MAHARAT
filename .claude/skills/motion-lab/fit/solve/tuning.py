"""Physical landmarks, orientation references and shot-specific controls."""
from pixels import *
import takes
def use_rig(s,name):
 b=s.b=Body(make_rig(name));s.rig=name;s.K=b.K
 return s
def setaxis(s,bone,axis,keys,sd,a=0,z=900):
 # World-space direction specified by smooth yaw-elevation tracks
 i=s.b.I[bone]
 p=interp(s.T,keys)*rad
 y,t=p.T
 n=np.stack((np.sin(y)*np.cos(t),np.sin(t),np.cos(y)*np.cos(t)),axis=-1)
 wt=np.full((s.T,1),1e5);wt[a:z+1]=sd*rad
 s.extra.directions.append((i,np.asarray(axis,dtype=float),n,wt))
def restrict(s,key,value,sd,start=0,end=1000):
 ix=s.K[key]
 w=slice(start,end+1)
 y=interp(s.T,value)
 s.ref[w,ix]=y[w]*rad;s.sigma[w,ix]=sd*rad
def tscale(s,k,start,end,scale,drag=1.):
 ix=[s.K[x] for x in k.split()]
 s.acc[start:end+1,ix]*=scale;s.drag[start:end+1,ix]*=drag
def direction(b,A,axis):
 x=mul(b.G[:,A],axis)
 return x,crossjac(b.A[:,A],x)
def addmarker(b,name,bone,pos):
 i=b.I[bone]
 b.lmk[name]=(i,b.joints[i]+np.asarray(pos,dtype=float))
class Controls:
 def __init__(self,s,collide=True):
  s.extra=self;self.directions=[];self.pair=[];self.pos=[];self.scale=1.
  if collide:
   b=s.b
   addmarker(b,'Forehead','Head',[0.,.05,.015])
   addmarker(b,'Mouth','Head',[0.,.02,.068])
   addmarker(b,'RibCage','Spine2',[0.,-.037,.036])
   addmarker(b,'Belly','Spine1',[0.,-.02,.019])
   self.gap('LeftFist','RightFist',.115)
   self.gap('LeftHand','RightHand',.083)
   for side in ['Left','Right']:
    self.gap(side+'Fist','Forehead',.155)
    self.gap(side+'Fist','Mouth',.123)
    self.gap(side+'Hand','Forehead',.139)
    self.gap(side+'Fist','RibCage',.172)
    self.gap(side+'Hand','RibCage',.156)
    self.gap(side+'ForeArm','RibCage',.159)
    self.gap(side+'ForeArm','Belly',.144)
    for z in ['Left','Right']:
     self.gap(z+'Fist',side+'Leg',.145)
   self.gap('LeftLeg','RightLeg',.131)
   self.gap('LeftFoot','RightFoot',.092)
 def gap(self,a,b,r,sd=.007):
  self.pair.append((a,b,r,sd))
 def __call__(self,s,sys,q,p,j,decay):
  b=s.b
  if self.directions:
   e=[];J=[];w=[]
   for i,axis,n,sd in self.directions:
    x,t=direction(b,i,axis)
    e.append(n-x);J.append(t);w.append(sd)
   sys.term('direction',np.stack(e,axis=1),np.stack(J,axis=1),np.stack(w,axis=1),robust=5.)
  if self.pair:
   keys=list(dict.fromkeys(k for a,c,*_ in self.pair for k in (a,c)))
   ai,ci,r,sd=zip(*[(keys.index(a),keys.index(c),r,sd) for a,c,r,sd in self.pair])
   x,J=b.loc(keys)
   dx=x[:,ai]-x[:,ci];d=np.linalg.norm(dx,axis=2)
   n=normalize(dx);jac=np.einsum('tni,tnid->tnd',n,J[:,ai]-J[:,ci])
   u=(np.array(r)-d)/.004
   w=1/(1+np.exp(-u.clip(-35,35)))
   gap=.004*np.logaddexp(0,u)/w
   sys.term('clearance',gap,jac,self.scale*np.array(sd)[None,:]*max(1.,decay*.55)/w)
def steer_mira(mono=False,rig='mira3',blank=None):
 s=takes.mira(mono,blank=blank,rig=rig)
 ctrl=Controls(s)
 s.sigma[:,:3]=[.082,.09,.22]
 s.q[:,0]=np.nan_to_num(s.q[:,0]);s.q[:,1]=np.nan_to_num(s.q[:,1])
 s.acc*=.73;s.drag*=.95
 tscale(s,'Llift Lopen Lrotate Lknee Lankle Lroll Lpivot',58,66,2.0,1.34)
 tscale(s,'Llift Lopen Lrotate Lknee Lankle Lroll Lpivot',85,94,1.6,1.1)
 tscale(s,'x y z yaw lean bend turn lateral flex look tilt nod',57,94,.68,.78)
 tscale(s,'Rrotate Rpivot',54,100,1.35,1.)
 # Neutral hand roll from the authored bind, a stable short-legged guard and a pivot over the big toe.
 for k in ['Ltwist','Rtwist','Lwrist','Rwrist']:
  restrict(s,k,-12 if k.endswith('twist') else 0,13,0,11)
 for k in ['Lshrug','Rshrug']:
  restrict(s,k,4,6)
 restrict(s,'yaw',[[0,0],[17,40],[45,43],[58,36],[65,12],[86,12],[96,37],[104,42]],17)
 restrict(s,'Lknee',4,8,65,86)
 restrict(s,'Rknee',3,6,64,87)
 restrict(s,'Rroll',-7,19)
 restrict(s,'Rpivot',1,11)
 restrict(s,'Lpivot',-1,12)
 for k in ['Lswing','Rswing','Lspread','Rspread','Ltwist','Rtwist']:
  s.sigma[12:,s.K[k]]*=1.22
 for v in s.obs:
  v.xyweight[:,7:9]*=1.22
  v.xyweight[:,9:11]*=1.11
  v.xyweight[:,23:25]*=1.55
  v.xyweight[:,11:13]*=.81
  v.xyweight[60:93,0:5]*=.78
  v.xyweight[:,19]*=.65;v.xyweight[:,22]*=.65
 # Desired eye line. The side and front views provide complementary clues to head tilt.
 setaxis(s,'Head',[0,0,1],[[0,0,2],[5,8,1],[14,72,-2],[25,80,-6],[48,80,-6],[55,78,-11],[60,79,-8],[65,73,9],[86,73,9],[94,78,-9],[101,78,-7]],4.8)
 setaxis(s,'RightFoot',[0,0,1],[[0,1,0],[14,0,0],[23,41,0],[54,41,0],[58,30,0],[61,-52,0],[63,-74,0],[90,-75,0],[96,-6,0],[100,40,0]],5.8)
 setaxis(s,'LeftFoot',[0,-1,0],[[61,82,-22],[63,103,8],[65,103,13],[86,103,13],[90,96,0]],6.6,62,90)
 # Sole faces the target across both cameras.
 setaxis(s,'LeftFoot',[0,0,1],[[62,21,-8],[64,10,4],[86,10,4],[89,17,-10]],7.1,62,89)
 for a,z,sd in [(0,12,.5),(22,56,.38),(62,91,.42),(100,120,.42)]:
  for k in ['Ball','Heel']:s.hold_weight[('Right'+k,a,z)]=sd
 for a,z in [(0,4),(12,48),(103,120)]:
  for k in ['Ball','Heel']:s.hold_weight[('Left'+k,a,z)]=.46
 # measured axis and chamber key poses, only in dual view
 if not mono:
  s.target('LeftFist',25,43,[.397,1.338,-.034],[.019,.018,.018])
  s.target('RightFist',25,43,[.133,1.339,.123],[.019,.018,.018])
  s.target('LeftFist',64,87,[-.004,1.371,.246],[.020,.018,.02])
  s.target('RightFist',64,87,[-.270,1.212,.401],[.022,.018,.02])
  s.target('RightFoot',64,90,[-.059,.12,.068],[.016,.015,.014])
 s.hold_weight[('RightBall',54,97)]=2.7
 s.lock_scale=.97;s.floor_scale=.7
 return s
def steer_ash(rig='ash3'):
 s=use_rig(takes.ash(),rig);v=s.obs[0];ctrl=Controls(s)
 s.acc*=.71
 tscale(s,'x y z yaw lean bend turn lateral flex look tilt nod',71,93,.86,.87)
 tscale(s,'Rlift Ropen Rrotate Rknee Rankle Rroll Rpivot',74,95,1.75,1.2)
 restrict(s,'bend',[[0,0],[27,4],[62,4],[75,18],[80,18],[85,14],[92,4],[101,3]],13)
 restrict(s,'yaw',[[0,0],[28,30],[59,30],[68,-2],[71,-16],[74,-51],[77,-116],[81,-163],[85,-189],[89,-243],[92,-292],[99,-330]],15)
 restrict(s,'Rknee',5,6,81,82)
 restrict(s,'Lknee',4,6,79,86)
 restrict(s,'Rrotate',[[0,0],[18,27],[59,24],[70,46],[76,9],[82,6],[91,19],[100,29]],18)
 restrict(s,'Lrotate',[[0,0],[22,33],[59,34],[72,0],[77,24],[82,76],[87,87],[93,24],[100,36]],19)
 for side in 'RL':
  restrict(s,side+'shrug',4,7)
  restrict(s,side+'pivot',3,11)
  restrict(s,side+'wrist',1,23)
  restrict(s,side+'twist',-12,14,0,13)
  restrict(s,side+'reach',0,9,0,13)
 setaxis(s,'Head',[0,0,1],[[0,0,0],[11,52,1],[26,79,-5],[58,79,-5],[67,8,-11],[72,-30,-15],[75,-100,-9],[77,-182,-4],[80,-237,3],[84,-245,1],[87,-238,-7],[91,-278,-5],[98,-283,-4]],6)
 setaxis(s,'LeftFoot',[0,0,1],[[0,1,0],[6,3,0],[12,49,11],[17,64,0],[59,64,0],[67,1,-8],[72,-13,-10],[76,-69,-18],[81,-93,0],[86,-94,0],[89,-178,-9],[91,-278,-5],[100,-298,0]],8.4)
 setaxis(s,'RightFoot',[0,0,1],[[0,-1,0],[17,0,0],[28,0,0],[59,0,0],[64,-18,-18],[68,-46,-10],[71,-60,0],[75,-70,-13]],10.,0,75)
 # Keyframe the striking heel path. The instep presents to camera at the end of the hook.
 setaxis(s,'RightFoot',[0,-1,0],[[80,106,-30],[82,92,12],[83,69,19],[84,21,22],[86,-6,7]],15.,80,86)
 s.target('RightFoot',75,95,[[75,.126,.205,-.63],[78,.615,.735,-.832],[80,1.,1.13,-.705],[82,1.236,1.48,-.25],[83,1.153,1.55,.085],[84,.943,1.485,.34],[87,.37,.909,.63],[90,.082,.598,.565],[95,-.423,.207,.267]],[.03,.031,.101])
 s.target('RightBall',0,16,[-.18,0,.077],[.013,.005,.047])
 s.target('LeftBall',0,6,[.193,0,.08],[.014,.005,.03])
 v.xyweight[79:94,16]*=1.3
 v.xyweight[79:94,14]*=1.22
 v.xyweight[:,3:5]*=.85
 v.xyweight[:,11:13]*=.86
 v.xyweight[:,23:25]*=1.57
 v.zc*=.75
 s.floor_scale=.68;s.lock_scale=.61
 s.hold_weight[('LeftBall',60,93)]=1.8
 return s
