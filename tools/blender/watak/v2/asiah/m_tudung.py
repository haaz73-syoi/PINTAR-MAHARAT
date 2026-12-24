"""Tudung Asiah: tepi baharu dan jatuhan kain di atas muka baharu."""
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import scipy.sparse as sp
A=np.load('asas.npz'); L=np.load('lama.npz'); m=np.load('m.npz'); P,F,K,FKE,P0,PX,ZM,YM=[m[k] for k in ('P','F','K','FKE','P0','PX','ZM','YM')]; M=[m['M0'],m['M1']]
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def lapis(F,n):
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); E=np.unique(np.sort(E,1),axis=0); A_=sp.coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr(); return sp.diags(1/np.maximum(np.asarray(A_.sum(1)).ravel(),1))@A_
bv=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(f) for f in F])
# tepi bukaan tudung: ikut tepi lama, dilicinkan dan disimetrikan
B,kul=L['B'].astype(float),L['kulit']; C=np.array([0,1.852]); d=B[:,[0,2]]-C; th=np.arctan2(d[:,1],d[:,0]); r=np.hypot(*d.T)
q=kul&(B[:,2]>1.7)&(B[:,1]<0); a=np.linspace(-np.pi,np.pi,73)[:-1]; R=np.array([np.percentile(r[q&(abs((th-x+np.pi)%(2*np.pi)-np.pi)<.12)],95) for x in a])
X=np.stack([np.cos(k*(a-np.pi/2)) for k in range(6)],1); kf=np.linalg.lstsq(X,R,rcond=None)[0]
jej=lambda t:sum(kf[k]*np.cos(k*(t-np.pi/2)) for k in range(6))+.0015
def rim(t):
    """titik 3D tepi tudung pada sudut t: di atas kulit muka, renggang 6 mm"""
    o=[]
    for x in np.atleast_1d(t):
        R_=jej(x); u,z=C[0]+R_*np.cos(x),C[1]+R_*np.sin(x); h,n,_,_=bv.ray_cast(Vector((u,-1,z)),Vector((0,1,0))); o.append((u,h.y if h else np.nan,z))
    return np.array(o)
tt=np.linspace(-np.pi,np.pi,193)[:-1]; RM=rim(tt); y=RM[:,1]; print('U| tepi y muka',[(int(np.degrees(t)),None if np.isnan(v) else round(v,3)) for t,v in zip(tt[::16],y[::16])],'hilang',np.isnan(y).sum())
y=np.interp(np.arange(len(y)),np.nonzero(~np.isnan(y))[0],y[~np.isnan(y)]); X=np.stack([np.cos(k*(tt-np.pi/2)) for k in range(7)],1); ky=np.linalg.lstsq(X,y,rcond=None)[0]; ymuka=lambda t:sum(ky[k]*np.cos(k*(t-np.pi/2)) for k in range(7))
RIM=np.stack([C[0]+jej(tt)*np.cos(tt),ymuka(tt)-.0065,C[1]+jej(tt)*np.sin(tt)],1)
# tudung lama: bahagian muka dibuang, tepinya dibawa ke garis baharu, kain di sekelilingnya ikut beransur
F0=L['F']; bo=BVHTree.FromPolygons([tuple(p) for p in B],[tuple(int(i) for i in f) for f in F0])
lama=[]
for p in RIM:
    h=bo.ray_cast(Vector((p[0],-1,p[2])),Vector((0,1,0)))[0]; lama.append(h.y)
lama=np.array(lama); lama=sum(np.linalg.lstsq(X,lama,rcond=None)[0][k]*X[:,k] for k in range(7)); print('U| anjak y tepi',[(int(np.degrees(t)),round(v,3)) for t,v in zip(tt[::16],(RIM[:,1]-lama)[::16])])
dalam=(r<jej(th)+.0008)&(B[:,1]<-.10); buang=dalam[F0].all(1); F1=F0[~buang]; pakai=np.zeros(len(B),bool); pakai[F1]=True; tepi=dalam&pakai
kd=KDTree(len(RIM)); [kd.insert((p[0],l,p[2]),i) for i,(p,l) in enumerate(zip(RIM,lama))]; kd.balance()
# kain: dikimpal, kemudian anjakan dilicinkan sebagai satu helai; tidak pernah masuk ke dalam kepala
_,w0,inv=np.unique(np.round(B,6),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); G=B[w0]; Fw=inv[F1]; Fw=Fw[(Fw[:,0]!=Fw[:,1])&(Fw[:,1]!=Fw[:,2])&(Fw[:,2]!=Fw[:,0])]; LG=lapis(Fw,len(G)); tw=np.zeros(len(G),bool); tw[inv[tepi]]=True; tg=th[w0]
D=np.zeros_like(G); T_=np.stack([C[0]+jej(tg)*np.cos(tg),np.interp(tg,tt,RIM[:,1]),C[1]+jej(tg)*np.sin(tg)],1)-G; bebas=(G[:,2]>1.58)&(G[:,1]<.10)&~tw
luar=np.zeros(len(P),bool); luar[:]=True
kep=np.nonzero(bebas&(G[:,2]>1.72))[0]
def tolak():
    n=0
    for i in kep:
        q=Vector(G[i]+D[i]); h=bv.find_nearest(q,.06)
        if h[0] is None: continue
        s_=(q-h[0]).dot(h[1])
        if s_<.0085: D[i]+=np.array(h[1])*(.0085-s_)*1.0; n+=1
    return n
for k in range(260):
    D[tw]=T_[tw]
    D[bebas]+=.6*((LG@D)-D)[bebas]*np.minimum(1,1)
    if k%26==25: nn=tolak()
print('U| titik ditolak keluar pada pusingan akhir',nn); D[tw]=T_[tw]
N=(G+D)[inv]
print('U| segi tiga dibuang',buang.sum(),'tepi',tepi.sum(),'anjak paling besar',np.abs(D).max().round(3))
# kelim: tepi kain bergulung, kemudian masuk ke belakang muka
prof=[(0.0035,.0022),(.0012,-.0010),(-.0016,-.0012),(-.0036,.0010),(-.0040,.0045),(-.0024,.012),(.004,.030),(.016,.052)]  # (ke luar, ke belakang)
u=np.stack([np.cos(tt),0*tt,np.sin(tt)],1); KL=np.concatenate([RIM+u*o+np.array([0,b_,0]) for o,b_ in prof]); nt=len(tt)
FK=np.array([[(i*nt+j),(i*nt+(j+1)%nt),((i+1)*nt+(j+1)%nt),((i+1)*nt+j)] for i in range(len(prof)-1) for j in range(nt)]); FK=np.concatenate([FK[:,[0,1,2]],FK[:,[0,2,3]]])
tp=np.arctan2(P[:,2]-C[1],P[:,0]); rp=np.hypot(P[:,0],P[:,2]-C[1]); ada=(rp<jej(tp)+.009)&(P[:,1]<-.05); FS=F[ada[F].all(1)]
np.savez('muka.npz',P=P,F=FS,K=K,FK_=FKE,nk=m['nk'],M0=M[0],M1=M[1],FM0=A['FM0'],FM1=A['FM1'],KL=KL,FKL=FK,P0=P0,PX=PX,ZM=ZM,YM=YM,RIM=RIM,tt=tt,nt=nt)
np.savez('badan.npz',B=N,F=F1,ubah=np.abs(N-B).max(1)>1e-6,tepi=tepi)
bn=BVHTree.FromPolygons([tuple(p) for p in N],[tuple(int(i) for i in f) for f in F1]); jel=0; tot=0
for i in np.nonzero(ada&(rp>jej(tp)+.003))[0][::3]:
    p=P[i]; tot+=1; h=bn.ray_cast(Vector((p[0],-1,p[2])),Vector((0,1,0)))[0]; jel+=h is None or h.y>p[1]
print('U| kulit di luar kain',jel,'/',tot)
