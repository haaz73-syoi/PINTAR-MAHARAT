"""Inverse graphics over silhouettes and texture details, preserving fixed skeletal lengths.
World-space skinning and joint-angle Jacobians are analytic. Visibility is rerasterized between updates.
"""
from review import *
from scipy.spatial import cKDTree
cv2.setNumThreads(1)
def getmask(n,mask=None):
 if mask is not None:return mask
 with np.load(ROOT/'pose/mattes'/(n+'.npz'),allow_pickle=False) as store:return store['alpha']
def alpha(s,v,m,i,shape):
 x,y,w,h=v.crop
 return cv2.resize(m[v.idx[i],y:y+h,x:x+w],shape,interpolation=cv2.INTER_AREA) if m is not None else None
def cn(alpha,nsig=2.4):
 c,_=cv2.findContours((alpha>=127).astype(np.uint8),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE)
 c=[q[:,0] for q in c if len(q)>11]
 if not c:raise ValueError('no contour')
 pix=np.concatenate(c,axis=0)
 x,y=pix.T
 # foreground outline + sub-pixel iso distance
 a=alpha.astype(np.float32)/255.
 p=cv2.GaussianBlur(a,(0,0),nsig)
 dx=cv2.Sobel(p,cv2.CV_32F,1,0,ksize=3)[y,x]
 dy=cv2.Sobel(p,cv2.CV_32F,0,1,ksize=3)[y,x]
 n=-normalize(np.stack((dx,dy),axis=1))
 nbr=np.abs(n).max(1)
 xy=pix+n*(nbr*(a[y,x]-.5))[:,None]
 return pix,xy,n
def associate(c1,c2,unit,step=520,outlier=.038):
 # Bidirectional trimmed Chamfer with 4D nearest-neighbor matching of coordinates + normals.
 a,b,n=c1;d,e,m=c2
 u=np.concatenate((b,n*unit*.018),1)
 v=np.concatenate((e,m*unit*.018),1)
 def sel(a):return np.arange(min(step,len(a)),dtype=np.int64)*len(a)//min(step,len(a))
 i=sel(u);j=sel(v)
 a2=cKDTree(u,leafsize=20).query(v[j])[1]
 d2=cKDTree(v,leafsize=20).query(u[i])[1]
 ii=np.r_[i,a2];jj=np.r_[d2,j]
 dp=np.sum(n[ii]*m[jj],-1).clip(0,1)
 axis=normalize(n[ii]+m[jj])
 diff=e[jj]-b[ii]
 e1=(axis*diff).sum(1)
 dist=np.linalg.norm(diff,axis=1)
 weight=(dp*.9+.10)**1.4/np.sqrt(1+(dist/(outlier*unit))**2)
 keep=(dist<.20*unit)&(dp>.11)
 weight/=len(ii)
 return a[ii][keep],axis[keep],e1[keep],weight[keep]
def texture(src,im,m,unit,amb=.6):
 # Track patches from the visible albedo into the observed frame and back.
 a=src[...,3]
 y,x=np.where(a>100)
 extra=32
 x0,x1=max(0,x.min()-extra),min(a.shape[1],x.max()+extra)
 y0,y1=max(0,y.min()-extra),min(a.shape[0],y.max()+extra)
 sl=np.s_[y0:y1,x0:x1]
 orig=a[sl]
 rgb=src[sl][:,:,:3].copy()
 rgb[orig<128]=np.median(im[sl][orig<64][::23],axis=0).astype('u1')
 srcg=cv2.GaussianBlur(rgb,(5,5),.87)
 img=cv2.GaussianBlur(im[sl],(5,5),.8)
 radius=max(3,int(unit*.014))
 mask=cv2.erode(orig,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*radius+1,)*2))
 a=cv2.goodFeaturesToTrack(cv2.cvtColor(srcg,cv2.COLOR_RGB2GRAY),maxCorners=300,qualityLevel=.0015,minDistance=max(4,unit*.019),blockSize=5,mask=mask)
 if a is None:return None
 a=a[:,0]
 params=dict(winSize=(int(unit*.025)*2+1,)*2,maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,11,.05),minEigThreshold=.00012)
 b,s1,e1=cv2.calcOpticalFlowPyrLK(srcg,img,a,None,**params)
 c,s2,e2=cv2.calcOpticalFlowPyrLK(img,srcg,b,None,**params)
 mask=s1[:,0].astype(bool)&s2[:,0].astype(bool)
 ab=np.linalg.norm(b-a,axis=1)
 fb=np.linalg.norm(c-a,axis=1)
 good=mask&(ab<.118*unit)&(fb<.031*unit)&(e1[:,0]<45)
 if not np.any(good):return None
 ab=ab[good];fb=fb[good]
 w=np.exp(-.5*(fb/(.012*unit))**2-.5*(ab/(.063*unit))**2-.5*(e1[good,0]/23)**2)
 x,y=(b[good]+[x0,y0]).astype(int).T
 w*=m[y.clip(0,m.shape[0]-1),x.clip(0,m.shape[1]-1)].astype(float)/255.
 w=w/(np.sum(w)+12.)
 return (a[good]+[x0,y0]).astype(int),b[good]-a[good],w
class Skin:
 def __init__(self,rig):
  self.verts=rig['vertices'].astype(float)
  self.faces=rig['faces']
  self.indices=rig['skin_index']
  self.weights=rig['skin_weight'].astype(float)
  tri=self.verts[self.faces];self.base=tri[:,0];dirs=tri[:,1:]-tri[:,:1]
  self.inv=np.linalg.pinv(dirs,rcond=1e-6)
  self.dynamic=False
 def change(self,v):
  self.verts=v.astype(float,copy=False)
  self.dynamic=True
 def jac(self,b,i,aux,coords,axis,view=None):
  # screen space Jacobian of visible point w.r.t. all generalized coordinates
  # use exact barycentric weights of the rasterized triangle
  val=aux[coords[:,1],coords[:,0]]
  f=val[:,3].astype(int)-1
  if np.min(f)<0:raise ValueError('background')
  if self.dynamic:
   a=self.verts[self.faces[f]]
   dirs=a[:,1:]-a[:,:1]
   st=np.einsum('ki,kij->kj',val[:,:3]-a[:,0],np.linalg.pinv(dirs,rcond=1e-6))
  else:st=np.einsum('ki,kij->kj',val[:,:3]-self.base[f],self.inv[f])
  w=np.column_stack((1-st.sum(-1),st))
  vert=self.faces[f]
  ids=self.indices[vert].reshape(len(val),-1)
  wt=(self.weights[vert]*w[:,:,None]).reshape(len(val),-1)
  # reduce partial derivatives of deformed mesh positions to skinning matrix derivatives G and t
  idx=np.arange(len(val))[:,None]
  A=np.zeros((len(val),b.N,4))
  for c in range(3):
   np.add.at(A[:,:,c],(idx,ids),wt*np.repeat(self.verts[vert,c],4,axis=1))
  np.add.at(A[:,:,3],(idx,ids),wt)
  # spatial twist transforms world point y: dy = omega x y + u
  M=np.concatenate((b.G[i],b.tr[i,:,:,None]),axis=-1)
  N=np.einsum('kba,bia->kbi',A,M)
  if axis.shape[0]==1:axis=np.broadcast_to(axis,(len(val),3))
  if view is not None and view.camera.get('distance'):
   depth=view.R[2];distance=view.camera['distance']
   q=N.sum(1);div=1.-(q@depth)[:,None]/distance
   diff=q-view.center[i]@view.R[:2]
   axis=(axis+(axis*diff).sum(1)[:,None]*depth/(distance*div))/div
  t=np.concatenate((np.cross(N,axis[:,None]),A[:,:,3:4]*axis[:,None]),axis=2)
  Q=np.concatenate((b.A[i],b.B[i]),axis=1)
  return t.reshape(len(val),-1)@Q.reshape(-1,b.D)
class Pixel:
 """Accumulate robust frozen-correspondence blocks and relinearize at each outer iteration."""
 def __init__(self,s):
  self.s=s
  self.rig=look(s)
  self.skin=Skin(self.rig)
  self.mattes={v.clip:getmask(v.clip,getattr(v,'matte',None)) for v in s.obs}
  self.images={}
  self.data=None
 def getimages(self,v,h,w):
  key=(v.clip,v.view,h,w)
  if key not in self.images:
   self.images[key]=[cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA) for i,im in frames(v)]
  return self.images[key]
 def build(self,h=540,edges=75,colors=15,limit=.036,report=True,sample=370):
  s=self.s;b=s.b
  b.evaluate(s.q)
  self.q0=s.q.copy()
  H=np.zeros((s.T,b.D,b.D));r=np.zeros((s.T,b.D));cost=0
  iou=[];dists=[];nc=[];t0=time.time()
  for v in s.obs:
   w=int(round(h*v.w/v.h))
   g=raster.Body(self.rig,w,h)
   scale=h/v.height
   data=self.mattes[v.clip]
   if colors:images=self.getimages(v,h,w)
   for i in range(s.T):
    scale=h/v.at(i)['height']
    apply_pose(s,g,i,self.skin)
    rgba,aux=g.render(**v.at(i),G=b.G[i],joints=b.P[i],unlit=.45,info=True)
    target=alpha(s,v,data,i,(w,h))
    src=rgba[:,:,3]
    sl=src>=127;tl=target>=127
    iou.append(np.count_nonzero(sl&tl)/np.count_nonzero(sl|tl))
    Y=v.R[:2]*[[1],[-1]]
    c1=cn(src);c2=cn(target)
    pix,n,err,weight=associate(c1,c2,scale,sample,limit)
    dists.append(np.mean(abs(err))*v.h/h)
    J=[self.skin.jac(b,i,aux,pix,n@Y,v)]
    E=[err/scale];W=[weight*edges/.016**2]
    if colors:
     tracks=texture(rgba,images[v.idx[i]],target,scale)
     if tracks is not None:
      xy,e,wt=tracks
      nc.append(len(xy))
      for d in range(2):
       J.append(self.skin.jac(b,i,aux,xy,Y[d:d+1],v));E.append(e[:,d]/scale);W.append(wt*colors/.019**2)
    J=np.vstack(J);E=np.concatenate(E);W=np.concatenate(W)*v.W**2
    T=J.T*W[None]
    H[i]+=T@J;r[i]+=T@E
    cost+=W@(E**2)
   g.close()
  self.data=H,r,cost
  if report:print(' %dpx %.2fs IoU %.4f / p10 %.4f | edge %.2fpx | %d texture features | cost %.1f'%(h,time.time()-t0,np.mean(iou),np.percentile(iou,10),np.mean(dists),np.mean(nc) if nc else 0,cost/s.T),flush=True)
  return np.asarray(iou).reshape(len(s.obs),-1),np.array(dists).reshape(len(s.obs),-1)
 def terms(self,sys,s,q,i):
  H,r,cst=self.data
  e=q-self.q0
  g=mul(H,e)
  sys.H[0]+=H;sys.b+=r-g
  sys.cost['pixel']=(cst+np.sum((g-2*r)*e))/s.T
def pixel_loop(s,steps=6,h=540,edges=88,colors=15,it=4,depth=.5,report=True,save=None):
 if not s.px:s.px=Pixel(s)
 for i in range(steps):
  s.px.build(h,edges=edges,colors=colors,report=report)
  s.optimize(it,depth=depth,warm=False,scale=.54,report=False)
  if save:s.save(ROOT/'solve'/save)
