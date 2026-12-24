"""Tudung sebagai sehelai kain: grid (keliling x tinggi) yang menyelaputi permukaan luar tudung lama."""
from poles import *
mw=lambda X,a,b:median_filter(np.pad(np.pad(X,((0,0),(b,b)),'wrap'),((a,a),(0,0)),'edge'),(a,b))[a:-a,b:-b]
def bina(G,Fw,lw,lk,RIM,tt_rim,nf=168,r1=58,r2=18,zc=1.86,yc=.02):
    # garis kelim: tinggi mengikut sudut
    ph=np.arctan2(lk[:,0],-(lk[:,1]-yc)); s=np.argsort(ph); ph,zz=ph[s],lk[s,2]; f=np.linspace(-np.pi,np.pi,nf,endpoint=False); ff=np.linspace(-np.pi,np.pi,1440,endpoint=False); zf=np.interp(ff,np.r_[ph-2*np.pi,ph,ph+2*np.pi],np.r_[zz,zz,zz]); zf=gaussian_filter(median_filter(zf,31,mode='wrap'),14,mode='wrap'); zf=(zf+zf[(-np.arange(1440))%1440])/2; gg=np.angle(np.exp(1j*(ff-np.pi))); z0=zf.min(); zt=np.interp(.62,np.sort(gg[gg>0]),zf[gg>0][np.argsort(gg[gg>0])]); lk_=z0-.006+(zt-z0+.006)*(np.sqrt(1+(abs(gg)/.20)**2)-1)/(np.sqrt(1+(.62/.20)**2)-1); t=1-sm(.44,.62,abs(gg)); zf=zf*(1-t)+lk_*t; hem=np.interp(f,ff,zf)-.004
    k=(lw[Fw]==0).all(1); bt=BVHTree.FromPolygons([tuple(p) for p in G],[tuple(int(i) for i in q) for q in Fw[k]]); D=np.stack([np.sin(f),-np.cos(f),0*f],1)
    a1=np.linspace(0,1,r1)**.92; el=np.linspace(0,np.pi/2,r2+1)[1:]; R=np.full((r1+r2,nf),np.nan); O=np.zeros((r1+r2,nf,3)); V=np.zeros((r1+r2,nf,3))
    for i in range(r1+r2):
        for j in range(nf):
            if i<r1: o=np.array([0,yc,hem[j]+(zc-hem[j])*a1[i]]); d=D[j]
            else: e=el[i-r1]; o=np.array([0,yc,zc]); d=D[j]*np.cos(e)+np.array([0,0,np.sin(e)])
            O[i,j]=o; V[i,j]=d; h=bt.ray_cast(Vector(o+d*.62),Vector(-d),.62)[0]
            if h: R[i,j]=(np.array(h)-o)@d
    ada=~np.isnan(R)
    # isi kawasan tanpa tudung (bukaan muka) dan pancang luar dibuang
    Q=np.where(ada,R,0.); w=ada.astype(float); X=np.zeros_like(Q); sudah=w.copy(); X=Q.copy()
    for sg in (1,2,4,8,16): a=gaussian_filter(Q,[sg,sg],mode=['nearest','wrap']); b=gaussian_filter(w,[sg,sg],mode=['nearest','wrap']); u=(sudah==0)&(b>.05); X[u]=(a/np.maximum(b,1e-6))[u]; sudah[u]=1
    M=mw(X,5,5); X=np.where(abs(X-M)>.006,M,X); 
    # tepi bawah: sambung daripada kain di atasnya (baris 3..8) supaya hujung tidak terlipat ke dalam
    y=np.arange(3,11.); A=np.stack([np.ones(8),y],1); co=np.linalg.lstsq(A,X[3:11],rcond=None)[0]; 
    for i in range(3): t=(3-i)/3; X[i]=X[i]*(1-t)+(co[0]+co[1]*i)*t
    X=np.maximum(X,mw(X,1,9)-.012); bl=abs(np.angle(np.exp(1j*(f-np.pi))))<.42; 
    # belahan belakang: baris bawah di tengah belakang ikut lengkung licin kiri-kanan
    jl=np.nonzero(bl)[0]; g=np.angle(np.exp(1j*(f-np.pi))); 
    for i in range(0,26):
        q=np.nonzero((abs(g)<.62))[0]; x=g[q]; wt=1/(1+0*x); wt=np.where(abs(x)<.26,.02,1.); r=X[i,q]; C=np.stack([np.ones_like(x),x,x*x,x**4],1)
        for _ in range(4): cf=np.linalg.lstsq(C*wt[:,None],r*wt,rcond=None)[0]; e=r-C@cf; wt=np.where(abs(x)<.26,.02,1/(1+(e/.006)**2))
        t=(1-sm(.20,.40,abs(x)))*(1-sm(18,26,float(i))); X[i,q]=r*(1-t)+(C@cf)*t
    X=gaussian_filter(X,[.75,.75],mode=['nearest','wrap']); X[-1]=X[-1].mean(); X[-2]=.5*X[-2]+.5*X[-2].mean()
    P=O+V*(X+.0016)[...,None]; return P,hem,f,ada

def kemas(P,RIM,uu):
    """potong bukaan muka, tambah kelim berlapis. Pulang V,F,UV,baris"""
    nr,nf=P.shape[:2]; V=P.reshape(-1,3); N=normal(V,np.concatenate([[[a*nf+b,a*nf+(b+1)%nf,(a+1)*nf+(b+1)%nf],[a*nf+b,(a+1)*nf+(b+1)%nf,(a+1)*nf+b]] for a in range(nr-1) for b in range(nf)]))
    if (N*(V-[0,.02,1.5])*[1,1,0]).sum()<0: N=-N
    N=N.reshape(P.shape); P=P.copy(); P[0]+=N[0]*.0012; P[1]+=N[1]*.0010; T=P[1]-P[0]; T/=np.linalg.norm(T,axis=1,keepdims=True)
    dlm=[P[0]+T*u-N[0]*w for u,w in ((.050,.011),(.014,.0052),(.0012,.0042),(-.0012,.0018))]; Q=np.concatenate([np.array(dlm),P]); nb=len(dlm)
    # bukaan muka
    X=Q.reshape(-1,3); rx=RIM[:,[0,2]].astype(np.float32); dl=np.array([cv2.pointPolygonTest(rx.reshape(-1,1,2),(float(p[0]),float(p[2])),True) if p[1]<-.02 and p[2]>1.66 else -1. for p in X])
    idx=lambda a,b:a*nf+(b%nf); q=np.array([[idx(a,b),idx(a,b+1),idx(a+1,b+1),idx(a+1,b)] for a in range(len(Q)-1) for b in range(nf)]); buang=(dl[q]>-.0040).any(1); tepi=np.intersect1d(np.unique(q[buang]),np.unique(q[~buang])); q=q[~buang]
    kt=cKDTree(RIM[:,[0,2]]); j=kt.query(X[tepi][:,[0,2]])[1]; X[tepi]=np.stack([RIM[j,0]+uu[j,0]*.0045,RIM[j,1]+.0005,RIM[j,2]+uu[j,2]*.0045],1)
    LX=lapis(np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]),len(X)); dr=cKDTree(RIM).query(X)[0]; wt=(1-sm(.022,.045,dr))*.75; wt[tepi]=0; wt[dl>-.004]=0; pk=np.unique(q); mk=np.zeros(len(X)); mk[pk]=1; wt*=mk
    for _ in range(10): X+=(LX@X-X)*wt[:,None]
    # UV: keliling x panjang lengkung (dengan jahitan di belakang)
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=2).mean(1))]; s/=s[-1]; cb=q%nf; rb=q//nf; bel=0   # lajur 0 = belakang (-pi)
    u=cb/nf; pb=(cb[:,[0]]==nf-1)&(cb==0); u=np.where(pb,1.,u); key=rb*(nf+1)+np.where(pb,nf,cb); un,inv=np.unique(key.ravel(),return_inverse=True); r_=un//(nf+1); c_=un%(nf+1); VV=X[r_*nf+c_%nf]; UVv=np.stack([.004+.992*c_/nf,.004+.992*(1-s[r_])],1); f=inv.reshape(-1,4); F=np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]]); m=np.cross(VV[F[:,1]]-VV[F[:,0]],VV[F[:,2]]-VV[F[:,0]]); ct=VV[F].mean(1)-[0,.02,1.5]; luar=(m*ct*[1,1,0]).sum()
    if luar<0: F=F[:,::-1]
    NN=np.zeros_like(X); f0=(r_*nf+c_%nf)[F]; mm=np.cross(X[f0[:,1]]-X[f0[:,0]],X[f0[:,2]]-X[f0[:,0]]); [np.add.at(NN,f0[:,i],mm) for i in range(3)]; NN/=np.linalg.norm(NN,axis=1,keepdims=True)+1e-15
    return VV,F,UVv,r_-nb,NN[r_*nf+c_%nf]
