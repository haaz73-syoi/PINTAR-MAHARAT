"""Experimental starting pose fit for a new short locked-camera human take.
Provide measured 2D tracks. A matte and a movie enable silhouette and color passes.
See README.md for capture conventions, limitations and an example.
"""
from pathlib import Path
import argparse
import json
import numpy as np
from solve_clip import ROOT, save_glb, assess, pixel_loop, cv2
from scipy.ndimage import gaussian_filter1d, median_filter
from fit import Observation, Session, keypoints, rot, rad
from takes import setup
from review import look, raster, frames


def measurements(path):
    with np.load(path, allow_pickle=False) as store:
        a = {k: store[k] for k in
             ('xy','box','confidence','fps','depth','depth_confidence') if k in store}
    t, v, j, xy = a['xy'].shape
    if not (5 <= t <= 720 and v in (1,2) and j == 133 and xy == 2):
        raise ValueError('Expected xy[5..720,1..2,133,2]. Trim longer shots before tracking.')
    if a['box'].shape != (v,4) or np.any(a['box'] < 0) or np.any(a['box'][:,2:] < 32):
        raise ValueError('Set a positive crop in box[view] for every view.')
    if not 1 <= float(a['fps']) <= 120:
        raise ValueError('Use a constant rate between 1 and 120 fps.')
    for k in ['depth','depth_confidence']:
        a.setdefault(k, np.zeros((t,v,j), np.float32))
    for k in ['confidence','depth','depth_confidence']:
        if a[k].shape != (t,v,j):
            raise ValueError('Wrong shape for '+k)
    a['confidence'] = np.nan_to_num(a['confidence']).clip(0,1)
    a['confidence'][~np.isfinite(a['xy']).all(axis=-1)] = 0
    a['xy'] = np.nan_to_num(a['xy'],nan=0,posinf=0,neginf=0)
    a['depth_confidence'] = np.nan_to_num(a['depth_confidence']).clip(0,1)
    a['depth_confidence'][~np.isfinite(a['depth'])] = 0
    a['depth'] = np.nan_to_num(a['depth'],nan=0,posinf=0,neginf=0)
    if np.min(np.mean(a['confidence'][:,:,5:17],axis=(0,2))) < .15:
        raise ValueError('Check your landmarks. Very few came through.')
    return a


def estimate(v, s, alpha, single=False):
    # A front or side neutral stance, visible feet, nearly level optical axis.
    # Estimate scale from several trunk and leg lengths over the first few frames.
    b = s.b
    b.evaluate(b.neutral(1),False)
    rest = b.loc(keypoints,False)[0] @ v.R[:2].T
    sizes, floors = [], []
    if alpha is not None:
        # The matte measures total height without the landmark model's
        # bias at the hip and ankles. Use the first three neutral poses.
        x,y,w,h=v.crop
        up=look(s)['vertices']@v.R[1]
        lo,hi=float(up.min()),float(up.max())
        crop=alpha[:3,y:y+h,x:x+w]
        extents=[]
        for panel in crop:
            rows=np.flatnonzero(np.count_nonzero(panel>=128,axis=1)>max(1,w//240))
            if len(rows)>h*.26:
                extents.append(rows[[0,-1]])
        if extents:
            top,bottom=np.median(extents,axis=0)
            scale=(hi-lo)*h/(bottom-top+1)
            if 1.3<scale<8:
                # A fighting stance can shorten the apparent height at frame zero.
                # Bound it with the longest reliable nose-to-ankle projections.
                if single and abs(v.pitch)<8:
                    bound=[]
                    for j in (15,16):
                        trust=(v.cf[:,j]>.56)&(v.cf[:,0]>.6)
                        span=np.linalg.norm(v.xy[:,0]-v.xy[:,j],axis=-1)
                        bound.extend(h*np.linalg.norm(rest[0]-rest[j])/span[trust].clip(1))
                    if len(bound)>16:
                        scale=max(scale*.84,min(scale,np.percentile(bound,10)))
                return float(scale),float(lo+scale*((bottom+1)/h-.5))
    sel = [0, 5, 6, 11, 12, 15, 16, 19, 22]
    for i in range(min(6,v.T)):
        for j in sel:
            for k in [15,16,19,22]:
                delta = (v.xy[i,k,1]-v.xy[i,j,1])/v.h
                if delta > .2 and min(v.cf[i,k],v.cf[i,j]) > .35:
                    sizes.append((rest[j,1]-rest[k,1])/delta)
    if not sizes or np.median(sizes)<1.3 or np.median(sizes)>8:
        raise ValueError('The first frames need a full standing figure or explicit camera settings.')
    height = float(np.median(sizes))
    for i in range(min(6,v.T)):
        for j in sel:
            if v.cf[i,j]>.4:
                floors.append(rest[j,1]+height*(v.xy[i,j,1]/v.h-.5))
    return height, float(np.median(floors))


def complete(a,w):
    t = np.arange(len(a))
    filled = a.copy()
    for j in range(a.shape[1]):
        keep = w[:,j]>.16
        if not keep.any():
            continue
        for dim in range(3):
            filled[:,j,dim]=np.interp(t,t[keep],a[keep,j,dim])
    return gaussian_filter1d(filled,.86,axis=0,mode='nearest')


def points(s):
    """Triangulate two orthographic panels. Depth tracks are a weak fallback for a single view."""
    v=s.obs[0]
    if len(s.obs)==1:
        z=v.z*v.zgain
        out=np.concatenate((v.target()[:,:23],z[:,:,None]),axis=-1)@v.R
        return complete(out,v.cf[:,:23])
    a,b=s.obs
    design=np.vstack([a.R[:2],b.R[:2]])
    if np.linalg.cond(design)>6:
        raise ValueError('These two cameras are too close together to infer depth reliably.')
    uv=np.concatenate((a.target()[:,:23],b.target()[:,:23]),axis=-1)
    obs=np.repeat(np.stack((a.cf[:,:23],b.cf[:,:23]),-1),2,axis=-1).clip(.02,1)
    W=design.T*obs[...,None,:]**2
    xyz=np.linalg.solve(W@design,W@uv[...,None])[...,0]
    return complete(xyz,np.minimum(a.cf[:,:23],b.cf[:,:23]))


def direction(x):
    # Hip axis, from anatomical right to anatomical left.
    raw=median_filter(x[:,[0,2]],size=(5,1),mode='nearest')
    return gaussian_filter1d(np.unwrap(np.arctan2(-raw[:,1],raw[:,0])),2,mode='nearest')


def seed(s, data):
    p=points(s)
    obs=s.obs
    q=s.q
    k=s.K
    mid=(p[:,11]+p[:,12])/2
    q[:,:3]=mid
    q[:,1]+=.045
    q[:,2]=mid[:,2] if len(obs)==2 else 0
    a=direction(p[:,11]-p[:,12])
    z=direction(p[:,5]-p[:,6])
    if len(obs)==1 and np.max(obs[0].zc)<.05:
        a=z=np.zeros(s.T)
    twist=(z-a+np.pi)%(2*np.pi)-np.pi
    q[:,k['yaw']]=a+.28*twist
    q[:,k['turn']]=(.67*twist).clip(-.98,.98)
    for idx,side in enumerate('LR'):
        sign=[1,-1][idx]
        for arm,root,hinge,tip,fwd,away,bend in [
            (True,5,7,9,'swing','spread','elbow'),(False,11,13,15,'lift','open','knee')]:
            u=p[:,hinge+idx]-p[:,root+idx]
            v=p[:,tip+idx]-p[:,hinge+idx]
            u/=np.maximum(.02,np.linalg.norm(u,axis=1,keepdims=True))
            v/=np.maximum(.02,np.linalg.norm(v,axis=1,keepdims=True))
            yaw=q[:,k['yaw']]+int(arm)*q[:,k['turn']]
            local=(rot(1,-yaw)@u[...,None])[...,0]
            angle=np.arccos((-local[:,1]).clip(-1,1))
            factor=angle/np.maximum(.1,np.sin(angle))
            q[:,k[side+fwd]]=local[:,2]*factor
            q[:,k[side+away]]=local[:,0]*factor*sign
            bend0=np.arccos((u*v).sum(1).clip(-1,1))
            q[:,k[side+bend]]=np.clip(bend0,.1,2.55)
            if not arm:q[:,k[side+'ankle']]=(local[:,2]*factor-bend0).clip(-.55,.62)
    s.q[:]=np.clip(q,s.b.low,s.b.high)
    s.sigma[:,3:]*=1.45
    s.sigma[:,2]=.28 if len(obs)==2 else .12
    s.acc*=(24/s.fps)**2
    s.drag*=24/s.fps
    for name,curve in data.get('angles',{}).items():
        if name not in k or name in ['x','y','z']:
            raise ValueError('Unknown angle '+name)
        s.curve(name,curve,sd=14)
    s.init()


def contact_pass(s, manual):
    if manual is not None:
        for side,i,j,part in manual:
            if not (side in ('Left','Right') and 0<=i<=j<s.T and part in ('tip','whole','toe','heel')):
                raise ValueError('Incorrect contact. Use [side, first, last, part].')
            s.contact(side,i,j,mode=part)
        return
    # Lock only slow, grounded stretches in the first approximation.
    s.b.evaluate(s.q,False)
    for side in ['Left','Right']:
        sole=s.b.loc([side+'Ball',side+'Heel'],False)
        y=sole[:,:,1]
        speed=np.linalg.norm(np.gradient(sole,axis=0),axis=-1)*s.fps
        fixed=(y[:,0]<.038)&(speed[:,0]<.29)
        if len(s.obs)==1:
            # A noisy single-camera depth estimate can move the ankle while
            # the ball of the foot remains pinned in the source image.
            v=s.obs[0]
            start=17 if side=='Left' else 20
            toe=gaussian_filter1d(v.target()[:,start:start+2].mean(1),1.7,axis=0,mode='nearest')
            quiet=np.linalg.norm(np.gradient(toe,axis=0),axis=-1)*s.fps<.20
            reliable=v.cf[:,start:start+2].max(1)>.42
            fixed|=quiet & reliable & (y[:,0]<.045)
        spans=np.flatnonzero(np.diff(np.array([False,*fixed,False],int)))
        for a,b in spans.reshape(-1,2):
            if b-a < max(3, round(.14*s.fps)): continue
            heel=np.percentile(y[a:b,1],85)<.035 and np.percentile(speed[a:b,1],85)<.30
            s.contact(side,int(a),int(b-1),mode='whole' if heel else 'toe')


def start(a,rig,settings,alpha=None):
    cameras=settings.get('cameras',[{} for _ in a['box']])
    if len(cameras)!=len(a['box']):
        raise ValueError('One camera is required per panel.')
    views=[]
    for j,cam in enumerate(cameras):
        if set(cam)-{'x','y','height','yaw','pitch'}:
            raise ValueError('Invalid camera setting.')
        opts=dict(yaw=90*j,pitch=0,x=0)
        opts.update(cam)
        v=Observation('custom',j,**opts,samples=a)
        if 'height' not in cam or 'y' not in cam:
            height,center=estimate(v,Session(rig,v),alpha,len(cameras)==1)
            opts.setdefault('height',height)
            opts.setdefault('y',center)
            v=Observation('custom',j,**opts,samples=a)
        if not .3<v.height<50:raise ValueError('Camera height is in metres.')
        print('Camera',j,v.camera)
        views.append(v)
    s=Session(rig,views)
    setup(s,views)
    seed(s,settings)
    depth=.90 if len(views)==1 else 0
    if depth and not np.max(views[0].zc):
        print('Caution: single view and no depth prior. Expect depth errors.')
    s.damp=1.75
    s.optimize(31,depth=depth,scale=.68,log=12)
    contact_pass(s,settings.get('contacts'))
    s.damp=1.5
    s.optimize(19,depth=depth,scale=.7,log=12)
    return s,depth


def sheet(s,out):
    indices=np.linspace(0,s.T-1,6,dtype=int)
    model=look(s)
    blocks=[]
    s.b.evaluate(s.q,False)
    for v in s.obs:
        h=252
        w=round(h*v.w/v.h)
        stage=raster.Body(model,w,h)
        strips=[]
        for i,rgb in frames(v,indices):
            img=stage.render(**v.at(i),G=s.b.G[i],joints=s.b.P[i])
            render=raster.studio(img,gradient=5)
            pair=np.hstack((cv2.resize(rgb,(w,h),interpolation=cv2.INTER_AREA),render))
            pair[:,w-1:w+1]=20
            pair[:,-2:]=20
            pair[-2:]=20
            cv2.putText(pair,str(i),(10,h-13),0,.52,(20,30,40),1,16)
            strips.append(pair)
        stage.close()
        if len(strips)!=len(indices):
            raise ValueError('The decoder could not reach every requested frame.')
        blocks.append(np.vstack(strips))
    raster.write(out/'compare.png',np.hstack(blocks))


def run(args):
    data=measurements(args.tracks)
    dest=args.out.resolve()
    if dest.is_relative_to(ROOT) or dest.is_relative_to(ROOT.parent/'dist'):
        raise ValueError('Keep generated files outside fit and dist.')
    if dest.exists() and any(dest.iterdir()) and not args.replace:
        raise ValueError('Choose an empty output folder or add --replace.')
    if not 0<=args.iterations<=40:raise ValueError('Use 0–40 pixel passes.')
    cfg=json.loads(args.config.read_text(encoding='utf-8-sig')) if args.config else {}
    if set(cfg)-{'angles','cameras','contacts'}:
        raise ValueError('Unknown setting in config.')
    video=args.video
    t=len(data['xy'])
    size=None
    if video:
        cap=cv2.VideoCapture(str(video))
        w,h=int(cap.get(3)),int(cap.get(4))
        n=int(cap.get(7))
        fps=cap.get(5)
        cap.release()
        if min(w,h)<=0 or n!=t or abs(fps-float(data['fps']))>.01:
            raise ValueError('Use the same constant-rate movie you measured.')
        size=(t,h,w)
    alpha=None
    if args.matte:
        with np.load(args.matte,allow_pickle=False) as m:alpha=m['alpha']
        if alpha.ndim!=3 or len(alpha)!=t or (size and alpha.shape!=size) or alpha.dtype!=np.uint8:
            raise ValueError('Alpha should be uint8 with shape [frames,height,width].')
        size=alpha.shape
    if size:
        for x,y,w,h in data['box'].astype(int):
            if x+w>size[2] or y+h>size[1]:raise ValueError('Invalid panel rectangle.')
            if alpha is not None:
                ok=(alpha[:,y:y+h:5,x:x+w:5]>=128).sum((1,2))>18
                if not np.all(ok):raise ValueError('Missing silhouette at frame '+str(np.flatnonzero(~ok)[0]))
    s,depth=start(data,args.rig+'3',cfg,alpha)
    for v in s.obs:
        v.movie=video
        v.matte=alpha
    dest.mkdir(parents=True,exist_ok=True)
    if alpha is not None and args.iterations:
        s.damp=3.
        pixel_loop(s,args.iterations,h=480,edges=95,colors=13 if video else 0,it=5,depth=depth)
    s.save(dest)
    save_glb(s,dest,args.rig,'Custom')
    if alpha is not None:assess(s,dest,h=480,report=1)
    if video:sheet(s,dest)
    (dest/'contacts.json').write_text(json.dumps(s.contacts,indent=2),encoding='utf-8')
    print('Review the result in the original camera and from the side.',dest)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('tracks',type=Path)
    p.add_argument('--rig',choices=['ash','mira'],required=True)
    p.add_argument('--video',type=Path,help='Original movie, for inspection and texture correspondence')
    p.add_argument('--matte',type=Path,help='Optional full-frame silhouette sequence')
    p.add_argument('--config',type=Path,help='Optional JSON for lenses, poses and planted feet')
    p.add_argument('--iterations',type=int,default=5)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--replace',action='store_true',help='Allow overwriting the usual output files')
    run(p.parse_args())

