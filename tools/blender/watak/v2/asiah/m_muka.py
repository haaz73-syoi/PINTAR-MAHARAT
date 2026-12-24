"""Muka 3D Asiah: bentuk muka, pasang dalam bukaan tudung asal, kelim tudung. -> muka.npz, badan.npz"""
import bpy,sys,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
A=np.load('asas.npz'); L=np.load('lama.npz')
P=A['P'].copy(); F=A['F']; K=A['KE'].copy(); M=[A['M0'].copy(),A['M1'].copy()]
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mata=np.array([[-.02675,-.127,1.5323],[.02675,-.127,1.5323]])
BESAR=.075
def bentuk(Q):
    """Muka remaja 13 tahun: mata lebih besar, pipi penuh, hidung kecil, dagu lembut, senyum sikit."""
    S=np.zeros_like(Q); g=lambda p,s:np.exp(-((Q-np.array(p))**2).sum(1)/(2*s*s)); depan=1-sm(-.075,-.045,Q[:,1])
    for c in mata:
        r=np.hypot(Q[:,0]-c[0],Q[:,2]-c[2]); w=(1-sm(.0165,.0262,r))*depan; S[:,0]+=(Q[:,0]-c[0])*BESAR*w; S[:,2]+=(Q[:,2]-c[2])*BESAR*w; S[:,1]+=(Q[:,1]-c[1])*BESAR*w
    h=g((0,-.160,1.502),.0125); S[:,0]-=Q[:,0]*.15*h; S[:,2]+=.0016*g((0,-.164,1.503),.010); S[:,1]+=.0050*g((0,-.166,1.504),.0100)
    S[:,1]+=.0012*g((0,-.156,1.522),.008)                         # batang hidung lebih rendah
    rah=(1-sm(1.455,1.505,Q[:,2]))*sm(1.408,1.434,Q[:,2])*depan; S[:,0]-=Q[:,0]*.055*rah
    S[:,2]+=.0035*(1-sm(1.440,1.470,Q[:,2]))*depan               # dagu lebih pendek
    for s in (1,-1):
        S+=np.outer(g((s*.041,-.128,1.492),.0135),(s*.0030,-.0036,.0004))   # pipi
        S+=np.outer(g((s*.0205,-.146,1.4765),.0062),(s*.0006,.0006,.0017))  # hujung bibir
    mu=g((0,-.150,1.4755),.0150); S[:,0]-=Q[:,0]*.13*mu                    # mulut lebih kecil
    for s,c in zip((-1,1),mata): S[:,2]-=.0011*g((s*.0275,-.139,1.5375),.0062)  # kelopak atas lebih tenang
    S+=np.outer(g((0,-.158,1.4825),.0065),(0,-.0010,.0002))+np.outer(g((0,-.156,1.4690),.0075),(0,-.0016,-.0002))
    return S
P0=P.copy()
import scipy.sparse as sp
def lapis(F,n):
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); E=np.unique(np.sort(E,1),axis=0); A_=sp.coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr(); return sp.diags(1/np.maximum(np.asarray(A_.sum(1)).ravel(),1))@A_
LP=lapis(F,len(P)); ax=abs(P0[:,0]); dp=1-sm(-.095,-.075,P0[:,1])
licin=np.clip(sm(.0125,.0185,ax)*(1-sm(.062,.075,ax))*sm(1.484,1.492,P0[:,2])*(1-sm(1.5140,1.5195,P0[:,2])+sm(.044,.049,ax)*sm(1.514,1.5195,P0[:,2])*(1-sm(1.535,1.548,P0[:,2]))),0,1)*dp  # bawah mata
licin=np.maximum(licin,.8*(1-sm(1.4895,1.4935,P0[:,2]))*sm(1.4795,1.4835,P0[:,2])*sm(.016,.022,ax)*dp)
licin=np.maximum(licin,sm(1.5585,1.5660,P0[:,2])*dp)   # dahi
for _ in range(220): P+=(LP@P-P)*licin[:,None]*.6
P0=P.copy(); P=P0+bentuk(P0)
hl=K.reshape(-1,15,3); kn=hl[:,:,2].mean(1)>1.5385; hl=hl[(abs(hl[:,:,0]).max(1)<.0455)|~kn]; kn=hl[:,:,2].mean(1)>1.5385
print('U| helai',len(hl),'kening',kn.sum()); hl[kn,:,2]=1.5462+(hl[kn,:,2]-1.5462)*.80; nh=len(hl); K=hl.reshape(-1,3); fk=A['FKE']; ts=np.repeat(~kn,15); FKE=fk[fk.max(1)<nh*15]; FKE=FKE[ts[FKE].all(1)]; bl=np.cumsum(ts)-1; FKE=bl[FKE]
K=K[ts]; K=K+bentuk(K)
for m,c in zip(M,mata if M[0][:,0].mean()<0 else mata[::-1]): m[:]=c+(m-c)*(1+BESAR)
# letak dalam kepala Asiah
SK=1.385; E0=np.array([0,-.154,1.5323]); PX=.00138; ZM=1.872; YM=100+450/12; E1=np.array([0,-.199,ZM]); MIRING=np.radians(3.5)
def letak(q):
    q=(q-E0)*SK; y,z=q[:,1].copy(),q[:,2].copy(); q[:,1]=y*np.cos(MIRING)+z*np.sin(MIRING)+.10*np.clip(z-.055,0,1); return q+E1
P,K,M=letak(P),letak(K),[letak(m) for m in M]
# ---- titik muka: 3D (sinar dari depan) lawan lukisan
def gb(x,y): return np.array([(462+x/12-(462+592/12))*PX,ZM-(100+y/12-YM)*PX])   # piksel potongan 12x -> dunia
bk=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(f) for f in F]); Mk=[BVHTree.FromPolygons([tuple(p) for p in m],[tuple(f) for f in A['F'+n]]) for m,n in zip(M,('M0','M1'))]
def dep(b,x,z):
    h=b.ray_cast(Vector((x,-1,z)),Vector((0,1,0)))[0]; return 9. if h is None else h.y
def cari(cetak=True):
    """kontur mata, mulut, cuping hidung pada muka 3D sekarang; sebelah kiri gambar (x negatif) dicermin ke kanan"""
    T3={}
    c=[m.mean(0) for m in M]; e=Mk[0] if c[0][0]<0 else Mk[1]; cx=min(c[0][0],c[1][0])
    xs=np.arange(cx-.030,cx+.030,.0006); zs=np.arange(ZM-.017,ZM+.017,.0005); G_=np.array([[dep(e,x,z)<dep(bk,x,z)-1e-5 for x in xs] for z in zs]); kol=np.nonzero(G_.sum(0)>1)[0]; a_,b_=kol[0],kol[-1]
    T3['luar']=(xs[a_],zs[G_[:,a_]].mean()); T3['dalam']=(xs[b_],zs[G_[:,b_]].mean())
    for k,t in enumerate((.2,.36,.53,.72,.88)):
        x=xs[a_]+(xs[b_]-xs[a_])*t; g=np.nonzero(G_[:,np.argmin(abs(xs-x))])[0]; T3['atas%d'%k]=(x,zs[g[-1]]); T3['bawah%d'%k]=(x,zs[g[0]])
    return T3
T3=cari()
import json; print('U| 3D', {k:(round(v[0],4),round(v[1]-ZM,4)) for k,v in T3.items()})
up=lambda t:np.interp(t,[0,.19,.333,.522,.71,.87,1],[468,430,408,398,412,452,499]); lo=lambda t:np.interp(t,[0,.19,.333,.53,.74,.9,1],[465,485,512,522,515,505,497])
TG={'luar':gb(85,465),'dalam':gb(430,497),}
for k,t in enumerate((.2,.36,.53,.72,.88)): TG['atas%d'%k]=gb(85+345*t,up(t)); TG['bawah%d'%k]=gb(85+345*t,lo(t))
# titik lain pada muka asas (sebelum letak) -> lukisan
t0=lambda x,z:letak(np.array([[x,-.154,z]])+bentuk(np.array([[x,-.154,z]])))[0][[0,2]]
LAIN={'mulut':((-.0205,1.4766),(345,1105)),'mulut_t':((0,1.4769),(592,1110)),'mulut_s':((-.0105,1.4772),(468,1098)),'cuping':((-.0160,1.5010),(415,815)),'lubang':((-.0121,1.4974),(470,858)),'pangkal':((0,1.4935),(592,895)),'hujung':((0,1.5045),(592,750)),'bibir_a':((0,1.4838),(592,1036)),'bibir_ap':((-.0060,1.4845),(530,1022)),'bibir_b':((0,1.4672),(592,1212)),'dagu':((0,1.4430),(592,1500)),'batang':((0,1.5323),(592,450))}
for k,(a_,b_) in LAIN.items(): T3[k]=t0(*a_); TG[k]=gb(*b_)
print('U| jarak titik mm',{k:tuple(np.round(1e3*(np.array(TG[k])-T3[k]),1).tolist()) for k in T3})
src=[];dst=[]
for k in T3:
    a_,b_=np.array(T3[k]),np.array(TG[k]); src.append(a_);dst.append(b_)
    if abs(a_[0])>1e-6: src.append(a_*[-1,1]);dst.append(b_*[-1,1])
for x,z in ((.085,1.85),(.085,1.90),(.07,1.79),(.06,1.96),(.0,1.98),(.03,1.735),(0,1.72)):
    for s_ in (1,-1): src.append([s_*x+(1e-5*s_),z]);dst.append([s_*x+(1e-5*s_),z])
src,dst=np.array(src),np.array(dst); _,iu=np.unique(src.round(6),axis=0,return_index=True); src,dst=src[iu],dst[iu]; print('U| anjakan titik (mm) purata %.1f maks %.1f'%(1e3*np.hypot(*(dst-src).T).mean(),1e3*np.hypot(*(dst-src).T).max()))
from scipy.interpolate import RBFInterpolator
RB=RBFInterpolator(src,dst-src,kernel='thin_plate_spline',smoothing=2e-6)
def lentur(q):
    d_=RB(q[:,[0,2]]); w=(1-sm(-.10,-.03,q[:,1]))[:,None]; w=w*(1-sm(.095,.14,np.hypot(q[:,0],q[:,2]-1.852)))[:,None]; q=q.copy(); q[:,[0,2]]+=d_*w; return q
P=lentur(P); IR=gb(268,450)
for m in M: s_=np.sign(m[:,0].mean()); m[:,0]+=s_*abs(IR[0])-(m[:,0].min()+m[:,0].max())/2; m[:,2]+=ZM-(m[:,2].min()+m[:,2].max())/2
bk=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(f) for f in F]); Mk=[BVHTree.FromPolygons([tuple(p) for p in m],[tuple(f) for f in A['F'+n]]) for m,n in zip(M,('M0','M1'))]
# bibir dirapatkan
zc=lambda x:np.interp(abs(x),[0,.0145,.0286],[gb(592,1110)[1],gb(468,1098)[1],gb(345,1105)[1]])
for _ in range(3):
    bk=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(f) for f in F]); xs=np.linspace(0,.028,15); cel=[]
    for x in xs:
        zz=np.arange(zc(x)-.008,zc(x)+.008,.00025); d_=np.array([dep(bk,x,z) for z in zz]); g_=d_>np.minimum(np.interp(x,xs,[d_[abs(zz-zc(x))>.005].max()]*len(xs)),9)+.006; cel.append((zz[g_].min(),zz[g_].max()) if g_.any() else (np.nan,np.nan))
    cel=np.array(cel); lb=np.nan_to_num(cel[:,1]-cel[:,0])
    tg_=np.where(np.isnan(cel).any(1),zc(xs),cel.mean(1)); d2=P[:,2]-np.interp(abs(P[:,0]),xs,tg_); h=np.interp(abs(P[:,0]),xs,lb+.0004*(lb>0))*(abs(P[:,0])<.028)
    if _==0: print('U| celah bibir mm',(1e3*lb).round(1))
    P[:,2]-=np.sign(d2)*h/2*np.exp(-(np.maximum(abs(d2)-h/2,0)/.0045)**2)*(P[:,1]<-.13)
print('U| celah akhir mm',(1e3*lb).round(1))
# bulu mata: helai pendek dari tepi kelopak atas
KV=[];KF=[]; rg=np.random.default_rng(3); bk=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(f) for f in F])
for s_ in (1,-1):
    for t in np.linspace(.03,.86,44):
        t+=rg.normal()*.006; g_=gb(85+345*t,up(t)); x,z=g_[0],g_[1]
        while dep(bk,x*s_*1,z)>dep(Mk[0] if x*s_<0 else Mk[1],x*s_,z) and z<g_[1]+.004: z+=.00015
        y=dep(bk,x*s_,z+.0002); n_=np.array([-(.9*(1-t)**1.3)+.25*max(t-.5,0),-1.,.55]); n_/=np.linalg.norm(n_); pj=(.0036*(1-t)**.45+.0014)*rg.uniform(.8,1.1); up_=np.array([-.10*(1-t),.15,1.]); sis=np.cross(n_,up_); sis/=np.linalg.norm(sis); b0=len(KV)
        for a_,w_ in ((0,.00032),(.4,.00026),(.75,.00015),(1,.00002)):
            c_=np.array([x,y+.0002,z])+n_*pj*a_+up_*pj*.62*a_*a_
            for e_ in (-1,1): q_=c_+sis*w_*e_; KV.append((q_[0]*s_,q_[1],q_[2]))
        for a_ in range(3): i_=b0+2*a_; KF+=[(i_,i_+1,i_+3),(i_,i_+3,i_+2)]
K=np.array(KV); FKE=np.array(KF); print('U| bulu mata',len(KF),'segi tiga')
T4=cari(); print('U| ralat selepas (mm)',{k:tuple(np.round(1e3*(np.array(T4[k])-TG[k]),1)) for k in T4})
np.savez('m.npz',P=P,F=F,K=K,FKE=FKE,M0=M[0],M1=M[1],nk=kn.sum(),P0=P0,FM0=A['FM0'],FM1=A['FM1'],PX=PX,ZM=ZM,YM=YM)
