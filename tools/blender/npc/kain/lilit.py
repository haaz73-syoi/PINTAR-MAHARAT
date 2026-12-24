"""Cara memakai: sehelai selendang diletak, dirapatkan di muka, disilang di bawah dagu, disangkut di bahu."""
import numpy as np, struct, subprocess, sys, json
B=np.load(__import__('os').environ.get('BADAN','badan.npz')); sd,lo,H=B['sd'],B['lo'],float(B['H'])
def field(q):
    f=(np.asarray(q)-lo)/H-.5; i=np.clip(np.floor(f).astype(int),0,np.array(sd.shape)-2); t=f-i; r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+sd[i[...,0]+a,i[...,1]+b,i[...,2]+c]*(t[...,0] if a else 1-t[...,0])*(t[...,1] if b else 1-t[...,1])*(t[...,2] if c else 1-t[...,2])
    return r
def top(x,y,g):  # permukaan atas badan di (x,y)
    z=np.arange(1.425,.8,-.002); d=field(np.stack([np.full_like(z,x),np.full_like(z,y),z],1)); return z[np.argmax(d<g)]
def out(q,g):   # tolak keluar dari badan sehingga jarak g
    q=np.array(q,float)
    for _ in range(12):
        d=field(q); e=2e-3; n=np.array([field(q+np.eye(3)[k]*e)-field(q-np.eye(3)[k]*e) for k in range(3)]); n/=np.linalg.norm(n)+1e-9
        if d>=g-1e-4: break
        q=q+n*(g-d)
    return q
K=dict(h=.008,W=.70,kanan=.17,silang=.25,ekor=.31,thick=.0062,skin=.004,sub=24)
for a in sys.argv[2:]:
    k,v=a.split('='); K[k]=float(v)
h=K['h']; oval=B['Bingkai_002']; oval=np.concatenate([oval,oval[:1]]); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(oval,axis=0),axis=1))]); half=L[-1]/2
face=lambda s:np.array([np.interp(s%L[-1],L,oval[:,k]) for k in range(3)])
G=[]; ID=lambda i,j:i*nv+j
dalam=B['Bingkai_001']; dalam=np.concatenate([dalam,dalam[:1]]); Ld=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(dalam,axis=0),axis=1))])
def depan(z,g=0,x=0.):   # muka depan badan di garis tengah
    y=np.arange(-.26,.02,.0005); d=field(np.stack([0*y+x,y,0*y+z],1)); return y[np.argmax(d<g)]
DAGU=1.424
def oval_(t):   # dahi ikut lengkung luar, pipi dan dagu ikut lengkung dalam, dagu diangkat rapat
    a=face(t); f=(t%L[-1])/L[-1]*Ld[-1]; b=np.array([np.interp(f,Ld,dalam[:,k]) for k in range(3)]); w=np.clip((a[2]-1.50)/.09,0,1); w=w*w*(3-2*w); q=b*(1-w)+a*w
    if q[2]<1.50: q[2]=1.50-(1.50-q[2])*(1.50-DAGU)/(1.50-dalam[:,2].min())
    return q
ns=721; ring=np.array([out(oval_(t),.0045) for t in np.linspace(-half,half,ns)])
def soft(a,k,closed=True):
    g=np.exp(-.5*(np.arange(-3*k,3*k+1)/k)**2); g/=g.sum(); q=np.concatenate([a[-3*k-1:-1],a,a[1:3*k+1]]) if closed else np.pad(a,((3*k,3*k),(0,0)),'edge'); return np.stack([np.convolve(q[:,c],g,'valid') for c in range(3)],1)
kk=np.clip((1.46-ring[:,2])/.036,0,1); ring[:,1]+=kk*kk*(3-2*kk)*.010; ring=soft(ring,22); ring=(ring+ring[::-1]*[-1,1,1])/2          # licin dan sama kiri kanan
rl=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(ring,axis=0),axis=1))]); half=rl[-1]/2
if ring[ns//2+90,0]<0: ring=ring[::-1]
edge=lambda t:np.array([np.interp(t+half,rl,ring[:,k]) for k in range(3)])
LEHER=.085
def tepi(t):   # sasaran tepi depan kain pada jarak t dari ubun-ubun; None = bebas
    m=abs(t); sd_=np.sign(t)
    if m<=half: return edge(t)
    if m<=half+LEHER:   # dua belah bertindih di garis tengah leher, kiri di atas kanan
        d=m-half; z=ring[0][2]-d*.96; q=np.array([-sd_*(.004+.12*d),0,z]); q[1]=min(depan(z-.01*k,.0045,q[0]) for k in (-1,0,1))-.0065*(t>0); w=min(1,d/.02); q[1]=ring[0][1]*(1-w)+q[1]*w; return q
def dalam_tepi(t,jauh):   # arah kain meninggalkan muka: ke belakang dan keluar, di permukaan kepala
    q=edge(t); r=q-np.array([0,q[1],1.51]); r/=np.linalg.norm(r); bawah=np.clip((1.47-q[2])/.05,0,1); d=r*np.array([.55,1,.75+.2*bawah])+np.array([0,.85-.35*bawah,0]); d/=np.linalg.norm(d); return out(q+d*jauh,.0050)
def bingkai(ts,j0,t0,dur):
    r=[]
    for i,t in ts:
        g=tepi(t)
        if g is None: continue
        side=np.sign(t); k=min(1,abs(t)/.10)
        r.append((ID(i,j0),t0,99,[t0+dur*.47,t0+dur],[g+np.array([side*.09*k,.03*k-.012*(1-k),.05*(1-k)+.015]),g]) if dur>0 else (ID(i,j0),t0,99,[t0+.05],[g]))
    return r
nl,nr=int(round((half+K['silang']+K['ekor'])/h)),int(round((half+K['kanan'])/h)); nu,nv=nl+nr+1,int(round(K['W']/h))+1
s=(np.arange(nu)-nr)*h; v=np.arange(nv)*h
X=np.stack(np.broadcast_arrays(s[:,None],-.125+v[None],1.690+.0*v[None]),2).astype(np.float32); X+=np.random.default_rng(3).normal(0,2e-4,X.shape)
G+=bingkai([(i,s[i]) for i in range(nu)],0,0,.95)
ii=[i for i in range(nu) if abs(s[i])<=half-.01]; T2=soft(np.array([dalam_tepi(s[i],2*h) for i in ii]),2,False)
for i,g in zip(ii,T2):
    k=min(1,abs(s[i])/.10); G.append((ID(i,2),0,99,[.45,.95],[g+np.array([np.sign(s[i])*.09*k,.035*k,.05*(1-k)+.02]),g]))
def hand(iu,j,t0,t1,ts,ps): G.append((ID(iu,j),t0,t1,ts,ps))
iu=nr+int(round((half+K['silang'])/h)); js=list(range(int(K.get('j0',3)),int(round(.52/h))+1,int(round(K.get('jj',.056)/h))))
for n,j in enumerate(js):
    f=n/(len(js)-1); x=K.get('hx',-.072)-.083*f; y=K.get('hy',-.030)+.016*f; tg=np.array([x,y,top(x,y,.0125+.0015*(n%2))])
    hand(iu,j,1.5,99,[2.1,2.7,3.15],[np.array([.04-.02*f,-.40+.04*f,1.40-.16*f]),np.array([-.11-.05*f,-.22,1.56-.05*f]),tg])
for n,j in enumerate((0,int(.2/h),int(.4/h))):
    f=n/2; hand(nu-1,j,1.5,3.7,[2.1,2.7,3.2,3.7],[np.array([-.13,-.55,1.47-.10*f]),np.array([-.22,-.27,1.78-.05*f]),np.array([-.17-.04*f,.16,1.72]),np.array([-.10-.08*f,.27,1.36])])
frames=int(K.get('frames',330)); every=int(K.get('every',6))
def write(fn,X,V,nu,nv,frames,sub,every,h,thick,skin,t0,G,st=1e-7,sh=2e-5,be=6e-5):
    with open(fn,'wb') as f:
        f.write(struct.pack('5i',nu,nv,frames,sub,every)); f.write(struct.pack('11f',h,thick,skin,.45,.25,st,sh,be,26.,.35,t0))
        f.write(np.asarray(X,np.float32).tobytes()); f.write(np.asarray(V,np.float32).tobytes()); f.write(struct.pack('3i',*sd.shape)); f.write(struct.pack('4f',*lo,H)); f.write(sd.astype(np.float32).tobytes())
        f.write(struct.pack('i',len(G)))
        for i,a,b,t,p in G: f.write(struct.pack('iffi',i,a,b,len(t))); f.write(np.asarray(t,np.float32).tobytes()); f.write(np.asarray(p,np.float32).tobytes())
def run(fn,out,n,frames,every):
    r=subprocess.run(['./kain',fn,out],capture_output=True,text=True); print(r.stdout[-1500:],r.stderr[-300:]); d=np.fromfile(out,np.float32).reshape(-1,n,3); return d[:-1],d[-1]
if __name__=='__main__':
    name=sys.argv[1]; print('grid',nu,nv,nu*nv,'pemegang',len(G)); write(name+'.m',X,np.zeros_like(X),nu,nv,frames,int(K['sub']),every,h,K['thick'],K['skin'],0,G)
    P,Vv=run(name+'.m',name+'.k',nu*nv,frames,every); np.savez(name,P=P,V=Vv,nu=nu,nv=nv,h=h,every=every,nr=nr,iu=iu,half=half); print('siap',P.shape, 'dalam badan',(field(P[-1])<0).sum())
