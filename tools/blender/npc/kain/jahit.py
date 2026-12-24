"""Pakaian berjahit untuk warga wanita RAWI: medan badan, kepingan kain, jahitan dan pelari simulasi (jahit.cpp)."""
import os, struct, subprocess
import cv2
import numpy as np
from scipy import ndimage as nd
D=os.path.dirname(os.path.abspath(__file__))
H=.005; LO=np.array([-.50,-.46,-.02]); DIM=np.array([200,192,342])
def titik(V,F,seed=1,rapat=3):
    t=V[F]; a=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)/2; ix=np.repeat(np.arange(len(F)),np.maximum(1,np.ceil(a/(H*H)*rapat)).astype(int))
    r=np.random.default_rng(seed).random((len(ix),2)); s=np.sqrt(r[:,:1]); q=t[ix,0]*(1-s)+t[ix,1]*s*(1-r[:,1:])+t[ix,2]*s*r[:,1:]
    g=np.floor((q-LO)/H).astype(int); return g[((g>=0)&(g<DIM)).all(1)]
def grid_axes(): return [LO[i]+(np.arange(DIM[i])+.5)*H for i in range(3)]
def isi(kulit=(),hull=(),extra=None,tutup=5):
    """kulit: bahagian yang ditutup lubangnya; hull: diisi pejal setiap keratan mendatar."""
    S=np.zeros(DIM,bool)
    for V,F in kulit: S[tuple(titik(V,F).T)]=True
    for grp in hull:
        g=np.concatenate([titik(V,F) for V,F in grp])
        for z in np.unique(g[:,2]):
            p=g[g[:,2]==z][:,:2]
            if len(p)>2:
                m=np.zeros((DIM[1],DIM[0]),np.uint8); cv2.fillConvexPoly(m,cv2.convexHull(p.astype(np.int32)),1); S[:,:,z]|=m.T>0
    if extra is not None: S|=extra
    C=nd.binary_fill_holes(nd.binary_closing(np.pad(S,tutup+2),iterations=tutup)[tutup+2:-tutup-2,tutup+2:-tutup-2,tutup+2:-tutup-2]|S)
    return C
def jarak(C,licin=.9):
    d=nd.distance_transform_edt(~C)-nd.distance_transform_edt(C); return (nd.gaussian_filter(np.where(C,d+.5,d-.5).astype(np.float32),licin)*H).astype(np.float32)
class Medan:
    def __init__(s,sd): s.sd=sd
    def __call__(s,q):
        f=(np.asarray(q,float)-LO)/H-.5; return nd.map_coordinates(s.sd,f.reshape(-1,3).T,order=1,mode='nearest').reshape(f.shape[:-1])
    def arah(s,q,e=.004):
        q=np.asarray(q,float); g=np.stack([s(q+np.eye(3)[k]*e)-s(q-np.eye(3)[k]*e) for k in range(3)],-1); return g/(np.linalg.norm(g,axis=-1,keepdims=True)+1e-9)
    def luar(s,q,g,n=15):
        q=np.array(q,float)
        for _ in range(n):
            d=s(q); k=np.clip(g-d,0,.03); q=q+s.arah(q)*k[...,None]
        return q
def _rapat(s,q,g,n=30,datar=False):   # tarik atau tolak sehingga tepat pada jarak g dari badan
    q=np.array(q,float)
    for _ in range(n):
        d=s(q); a=s.arah(q)
        if datar: a=a*[1,1,0]; a/=np.linalg.norm(a,axis=-1,keepdims=True)+1e-6
        q=q+a*np.clip(g-d,-.02,.02)[...,None]*(.6 if datar else 1)
    return q
Medan.rapat=_rapat
def garis(c,n):
    L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]); t=np.linspace(0,L[-1],n); return np.stack([np.interp(t,L,c[:,k]) for k in range(3)],1)
class Pakaian:
    """Kumpulan kepingan grid. Setiap kepingan: X (nu,nv,3), panjang rehat arah u (nu,nv) dan v (nu,nv), topeng, balut (tiub)."""
    def __init__(s): s.X=[];s.keping=[];s.n=0;s.C={};s.nb=[];s.ex=[];s.G=[]
    def tambah(s,X,ru,rv,mask=None,balut=False,lentur=6e-5,tebal=.006,pola=None,ricih=2e-5,regang=1e-7):
        nu,nv=X.shape[:2]; ru=np.broadcast_to(ru,(nu,nv)).astype(float); rv=np.broadcast_to(rv,(nu,nv)).astype(float)
        m=np.ones((nu,nv),bool) if mask is None else mask; id_=np.full((nu,nv),-1); id_[m]=np.arange(m.sum())+s.n; k=len(s.keping)
        s.X.append(X[m]); s.keping.append((id_,balut)); s.n+=int(m.sum())
        I,J=np.meshgrid(np.arange(nu),np.arange(nv),indexing='ij')
        def pas(di,dj):
            a=I+di; ok=(J+dj>=0)&(J+dj<nv)&((a<nu)&(a>=0) if not balut else True); a=a%nu; b=np.clip(J+dj,0,nv-1); A=id_; B=id_[a,b]; ok=ok&(A>=0)&(B>=0)
            du=(ru+ru[a,b])/2*di; dv=(rv+rv[a,b])/2*dj; return ok,A,B,(np.sqrt(du**2+dv**2) if pola is None else np.linalg.norm(pola-pola[a,b],axis=2))
        for di,dj,c in ((1,0,regang),(0,1,regang),(1,1,ricih),(1,-1,ricih),(2,0,lentur),(0,2,lentur)):
            ok,A,B,r=pas(di,dj)
            if di: 
                col=(I//di)%2; 
                if balut: col=np.where(I>=nu-nu%(2*di),2+I%di if di>1 else 2,col) if nu%(2*di) else col
            else: col=(J//dj)%2
            for q in np.unique(col[ok]): w=ok&(col==q); s.C.setdefault((di,dj,int(q),c),[]).append((A[w],B[w],r[w]))
        self_=[]
        ru0=max(ru.min(),1e-3); ku=int(min(8,np.ceil(1.7*tebal/ru0))); kv=int(np.ceil(1.7*tebal/rv.min()))
        for di in range(-ku,ku+1):
            for dj in range(-kv,kv+1):
                if di or dj:
                    ok,A,B,r=pas(di,dj); w=ok&((r<1.7*tebal)|((abs(di)<=1)&(abs(dj)<=1))); self_.append(np.stack([A[w],B[w]],1))
        s.ex.append(np.concatenate(self_))
        nb=[]
        for di,dj in ((1,0),(-1,0),(0,1),(0,-1)): ok,A,B,_=pas(di,dj); nb.append(np.where(ok,B,A)[m])
        s.nb.append(np.stack(nb,1)); return k
    def id(s,k,i,j): return s.keping[k][0][i,j]
    def jahit(s,a,b,r=.0015,c=1e-7,warna=0):
        a,b=np.asarray(a),np.asarray(b); ok=(a>=0)&(b>=0); a,b=a[ok],b[ok]; s.C.setdefault(('j',len([k for k in s.C if k[0]=='j']),warna,c),[]).append((a,b,np.full(len(a),r)))
        P=np.concatenate([np.stack([a,b],1),np.stack([b,a],1)]); s.ex.append(P)
        # jiran kepada titik yang dijahit juga dikecualikan
        nb=np.concatenate(s.nb); s.ex.append(np.concatenate([np.stack([nb[a,k],b],1) for k in range(4)]+[np.stack([b,nb[a,k]],1) for k in range(4)]+[np.stack([nb[b,k],a],1) for k in range(4)]+[np.stack([a,nb[b,k]],1) for k in range(4)]))
    def pegang(s,i,t0,t1,t,p):
        if i>=0: s.G.append((int(i),t0,t1,list(t),[np.asarray(q,float) for q in p]))
    def lari(s,nama,med,frames,sub=20,every=10,thick=.006,skin=.004,mu=.45,muc=.25,drag=26.,damp=.35,V=None,X=None,log=True):
        X=np.concatenate(s.X) if X is None else X; V=np.zeros_like(X) if V is None else V; E=np.unique(np.concatenate(s.ex),axis=0); E=E[E[:,0]!=E[:,1]]; st=np.searchsorted(E[:,0],np.arange(s.n+1)); f32=lambda a:np.asarray(a,np.float32).tobytes(); i32=lambda a:np.asarray(a,np.int32).tobytes()
        X=X+np.random.default_rng(3).normal(0,1.5e-4,X.shape)
        with open(nama+'.m','wb') as f:
            f.write(struct.pack('4i',s.n,frames,sub,every)); f.write(struct.pack('7f',thick,skin,mu,muc,drag,damp,0)); f.write(f32(X)); f.write(f32(V)); f.write(i32(np.concatenate(s.nb))); f.write(struct.pack('i',len(s.C)))
            for k,v in s.C.items():
                a,b,r=[np.concatenate([q[t] for q in v]) for t in range(3)]; f.write(struct.pack('if',len(a),k[-1])); f.write(i32(a)); f.write(i32(b)); f.write(f32(r))
            f.write(i32(st)); f.write(i32(E[:,1])); f.write(i32(DIM)); f.write(f32(LO)); f.write(struct.pack('f',H)); f.write(med.sd.tobytes()); f.write(struct.pack('i',len(s.G)))
            for i,a,b,t,p in s.G: f.write(struct.pack('iffi',i,a,b,len(t))); f.write(f32(t)); f.write(f32(p))
        r=subprocess.run([D+'/jahit',nama+'.m',nama+'.k'],capture_output=True,text=True); 
        if log: print(nama,s.n,'titik'); print(r.stdout[-700:],r.stderr[-300:],flush=True)
        d=np.fromfile(nama+'.k',np.float32).reshape(-1,s.n,3); os.remove(nama+'.m'); os.remove(nama+'.k'); return d[:-1],d[-1]
    def ambil(s,P,k):
        id_,_=s.keping[k]; o=np.full(id_.shape+(3,),np.nan); o[id_>=0]=P[id_[id_>=0]]; return o
def muka(X,balut=False,mask=None):
    nu,nv=X.shape[:2]; ok=~np.isnan(X[...,0]); id_=np.arange(nu*nv).reshape(nu,nv); a=id_ if balut else id_[:-1]; b=np.roll(id_,-1,0) if balut else id_[1:]
    F=np.stack([a[:,:-1],b[:,:-1],b[:,1:],a[:,1:]],-1).reshape(-1,4); return F[ok.ravel()[F].all(1)]
