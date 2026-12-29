"""Per-frame comparison of the reference mask, outlines and the independently rendered articulated figure."""
from pixels import *
import csv
def outlines(a):
 co,_=cv2.findContours((a>=128).astype('uint8'),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE)
 return np.concatenate([c[:,0] for c in co if len(c)>10],0)
def quality(org,out,sc=1.):
 x=org>=128;y=out>=128
 ll=np.count_nonzero(x&y);ss=np.count_nonzero(x);tt=np.count_nonzero(y);denom=ss+tt-ll
 a=outlines(org);b=outlines(out);d=cKDTree(a).query(b)[0]/sc;e=cKDTree(b).query(a)[0]/sc
 prec=np.mean(d<=5);rec=np.mean(e<=5)
 return dict(iou=ll/denom,coverage=tt/ss,chamfer=(np.mean(d)+np.mean(e))/2,edge_p90=np.percentile(np.r_[d,e],90),edge_f5=2*prec*rec/max(prec+rec,1e-9))
def mkpanel(src,out,mask,tag='',scale=.6,x0=0,y0=0,x1=None,y1=None):
 a=raster.studio(out,gradient=4)
 both=np.minimum(mask,out[:,:,3])
 er=mask.astype(float)-out[:,:,3].astype(float)
 diff=np.where(er[:,:,None]<0,np.array([24,180,205]),np.array([246,71,79]))
 grey=cv2.cvtColor(src,cv2.COLOR_RGB2GRAY)[:,:,None].astype(float)
 img=np.clip(diff*np.minimum(1,np.abs(er[:,:,None])/130)+(grey*.55+75)*(1-np.minimum(1,np.abs(er[:,:,None])/130)),0,255).astype(np.uint8)
 r=np.hstack([p[y0:y1,x0:x1] for p in [src,a,img]])
 if scale!=1:r=cv2.resize(r,None,fx=scale,fy=scale,interpolation=cv2.INTER_AREA)
 if tag:cv2.putText(r,tag,(8,20),cv2.FONT_HERSHEY_SIMPLEX,.53,(0,0,0),1,cv2.LINE_AA)
 return r
def compare(s,vis,save,**kw):
 s.b.evaluate(s.q,False)
 gdata=[]
 matte={v.clip:getmask(v.clip,getattr(v,'matte',None)) for v in s.obs}
 for ix,i,*crop in vis:
  v=s.obs[ix]
  g=raster.Body(look(s),v.w,v.h,2)
  src=next(frames(v,[i]))[1]
  apply_pose(s,g,i)
  out=g.render(**v.at(i),G=s.b.G[i],joints=s.b.P[i],unlit=.49)
  mask=alpha(s,v,matte[v.clip],i,(v.w,v.h))
  m=mkpanel(src,out,mask,str(i),*(crop if crop else []),**kw)
  g.close();gdata.append(m)
 n=max(r.shape[1] for r in gdata)
 raster.write(save,np.vstack([np.pad(p,((0,0),(0,n-p.shape[1]),(0,0))) for p in gdata]))
def assess(s,path,h=1080,report=2):
 s.b.evaluate(s.q,False)
 m={v.clip:getmask(v.clip,getattr(v,'matte',None)) for v in s.obs}
 scores=[]
 amounts=[]
 for j,v in enumerate(s.obs):
  w=round(h*v.w/v.h);g=raster.Body(look(s),w,h)
  offset=len(scores)
  for i in range(s.T):
   apply_pose(s,g,i)
   out=g.render(**v.at(i),G=s.b.G[i],joints=s.b.P[i])
   mask=alpha(s,v,m[v.clip],i,(w,h))
   q=quality(mask,out[:,:,3],h/v.h)
   scores.append(dict(clip=v.clip,view=v.view,frame=i,**q))
  g.close()
  iou=np.array([a['iou'] for a in scores[offset:]])
  if report:print(str(path).split('\\')[-1],v.view,' '.join('%s %.4f'%(k,np.mean([x[k] for x in scores[offset:]])) for k in q),flush=True)
  if report>1:print('worst',[(int(i),round(float(iou[i]),3)) for i in np.argsort(iou)[:9]],'series',np.round(iou[::8],3))
 if path:
  with open(P(path)/'scores.csv','w',newline='') as f:
   wr=csv.DictWriter(f,fieldnames=list(scores[0]));wr.writeheader();wr.writerows(scores)
 return scores
