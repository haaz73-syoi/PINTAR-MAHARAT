"""Tangan berjari lima untuk watak: jari direhatkan (melengkung lembut, dirapatkan), diletak pada pergelangan watak.
bina(V,F,C, akar, hujung, lebar_arah, panjang) -> V dunia, F, C, a (0 pergelangan..1 hujung), dorsal"""
import numpy as np,scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
U=lambda v:v/np.linalg.norm(v)
def putar(P,c,k,th):
    """Rodrigues: th boleh berbeza setiap titik"""
    k=U(k); q=P-c; th=np.broadcast_to(th,(len(P),))[:,None]; return c+q*np.cos(th)+np.cross(k,q)*np.sin(th)+k*(q@k)[:,None]*(1-np.cos(th))
def rehat(V,F,genggam=1.0):
    """V tangan sebelah +x (kiri watak), jari ke bawah, ibu jari ke depan (-y). Pulang koordinat tangan: x=lebar(ke ibu jari), y=dorsal, z=ke jari."""
    top=V[:,2].max(); cuff=V[V[:,2]>top-.012].mean(0); far=V[np.argsort(V[:,2])[:len(V)//8]].mean(0); al=U(far-cuff)
    q=V-cuff; w0=np.array([0,-1.,0]); w=U(w0-al*(w0@al)); d=np.cross(al,w)     # d: arah belakang tangan?
    Q=np.stack([q@w,q@d,q@al],1)
    if np.median(Q[Q[:,2]>.6*Q[:,2].max(),1])>0: pass
    n=len(V); E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); L=Q[:,2].max()
    # putar supaya barisan buku jari rata pada paksi x
    def komp(z0):
        s=Q[:,2]>z0; e=E[s[E].all(1)]; A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)); nc,l=connected_components(A,False); ids=[i for i in np.unique(l[s]) if (l[s]==i).sum()>60]; return [np.nonzero(s&(l==i))[0] for i in ids]
    for z0 in np.arange(.5,.95,.01)*L:
        k=komp(z0)
        if len(k)>=4: break
    k=sorted(k,key=lambda s:-len(s))[:4]; k=sorted(k,key=lambda s:-Q[s,0].mean()) # telunjuk (dekat ibu jari) dahulu
    print('U| jari',[len(s) for s in k],'z0/L %.2f'%(z0/L))
    return Q,k,z0,L,E
def bina(V,F,genggam=1.0):
    Q,jari,z0,L,E=rehat(V,F); P=Q.copy(); n=len(Q)
    pus=[Q[s].mean(0) for s in jari]; tip=[Q[s][np.argmax(Q[s][:,2])] for s in jari]
    # garis tengah setiap jari: dari hirisan
    asal=np.zeros(n)-1; W=np.zeros((n,4))
    xs=[]
    for i,s in enumerate(jari):
        z=Q[s,2]; lo=Q[s][z<z0+.006].mean(0); hi=Q[s][z>z.max()-.008].mean(0); xs.append((lo,U(hi-lo),z.max()))
    # titik di bawah pangkal selaput dikongsi mengikut jarak x supaya lengkungan mula lembut di buku jari
    cx=np.array([a[0][0] for a in xs])
    for i,s in enumerate(jari): W[s,i]=1
    lain=np.nonzero(W.sum(1)==0)[0]; g=np.exp(-((Q[lain,0][:,None]-cx[None])/.0065)**2); W[lain]=g/(g.sum(1,keepdims=True)+1e-9)
    sel=[.10,.0,-.07,-.16]; kuat=[.80,.92,1.05,1.18]; O=np.zeros_like(P)
    aktif=sm(z0-.030,z0-.012,Q[:,2])
    dj=np.zeros(n,bool); dj[np.concatenate(jari)]=True; yt=Q[:,1]*(1 if Q[Q[:,0].argmax(),1]>0 else -1); wi=sm(cx[0]+.010,cx[0]+.019,Q[:,0])*(~dj); ibu=wi>.5
    for i,(lo,f,zt) in enumerate(xs):
        B=lo-f*.020; r=Q-B; s=r@f; Lf=(tip[i]-B)@f
        # luruskan arah jari (rapat), kemudian lengkung pada tiga sendi
        th=genggam*kuat[i]*(np.radians(20)*sm(-.008,.014,s)+np.radians(30)*sm(.40*Lf-.007,.40*Lf+.007,s)+np.radians(17)*sm(.68*Lf-.006,.68*Lf+.006,s))
        tapak=np.array([0,1.,0]) if TAPAK>0 else np.array([0,-1.,0])
        fr=U(np.array([sel[i]*.55,f[1]*.4,1.])); up=U(tapak-fr*(tapak@fr)); si=np.cross(up,fr)
        up0=U(tapak-f*(tapak@f)); si0=np.cross(up0,f); u_=r@up0; v_=r@si0
        ss=np.linspace(-.03,Lf+.01,400); tt=np.interp(ss,*[(lambda o:(s[o],th[o]))(np.argsort(s))][0]); ds=ss[1]-ss[0]; X=np.concatenate([[0],np.cumsum(np.cos(tt[:-1])*ds)]); Y=np.concatenate([[0],np.cumsum(np.sin(tt[:-1])*ds)]); i0=np.argmin(abs(ss)); X-=X[i0]; Y-=Y[i0]
        c=np.clip(s,ss[0],ss[-1]); xx=np.interp(c,ss,X); yy=np.interp(c,ss,Y)
        N=B+fr*xx[:,None]+up*yy[:,None]+(up*np.cos(th)[:,None]-fr*np.sin(th)[:,None])*u_[:,None]+si*v_[:,None]
        O+=(N-Q)*(W[:,i]*np.where(W[:,i]>.999,sm(-.02,.004,s),aktif))[:,None]
    P=Q+O*(1-wi)[:,None]
    return P,Q,L
TAPAK=1
