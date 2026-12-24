"""Alat bersama untuk poles watak: raster UV, bayang lipatan, tenunan, peta normal, tulis GLB."""
import bpy,json,struct,io,numpy as np,cv2,scipy.sparse as sp
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import median_filter,map_coordinates,distance_transform_edt,gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def kimpal(B,t=6):
    _,w0,inv=np.unique(np.round(B,t),axis=0,return_index=True,return_inverse=True); return w0,inv.ravel()
def lapis(F,n):
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); E=np.unique(np.sort(E,1),axis=0); E=E[E[:,0]!=E[:,1]]; A=sp.coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr(); return sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def normal(P,F):
    """normal bucu, dikimpal mengikut kedudukan supaya tiada garis di sempadan UV"""
    w0,inv=kimpal(P); N=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); V=np.zeros((len(w0),3)); [np.add.at(V,inv[F[:,i]],N) for i in range(3)]; V/=np.linalg.norm(V,axis=1,keepdims=True)+1e-15; return V[inv]
def teduh(P,N,bvh,n=40,jauh=.30,seed=1):
    """bahagian langit yang nampak bagi setiap titik (0 gelap..1 terang)"""
    r=np.random.default_rng(seed); i=np.arange(n)+.5; ph=np.arccos(np.sqrt(1-i/n)); th=np.pi*(1+5**.5)*i; D=np.stack([np.sin(ph)*np.cos(th),np.sin(ph)*np.sin(th),np.cos(ph)],1)
    a=np.where(abs(N[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]); T=np.cross(a,N); T/=np.linalg.norm(T,axis=1,keepdims=True); B=np.cross(N,T); o=np.zeros(len(P)); cast=bvh.ray_cast
    for k in range(len(P)):
        W=D[:,0:1]*T[k]+D[:,1:2]*B[k]+D[:,2:3]*N[k]; q=Vector(P[k]+N[k]*.0012); s=0.
        for d in W:
            h=cast(q,Vector(d),jauh)[3]; s+=1. if h is None else min(h/jauh,1)**.6*.75
        o[k]=s/n
    return o
def raster(UV,F,W,H):
    """UV dalam piksel -> indeks segi tiga dan koordinat barisentrik setiap teksel"""
    id_=np.full((H,W),-1,np.int32); ba=np.zeros((H,W,3),np.float32); T=UV[F]
    a,b,c=T[:,0],T[:,1],T[:,2]; det=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1]); lo=np.floor(T.min(1)-.8).astype(int); hi=np.ceil(T.max(1)+.8).astype(int)
    for i in range(len(F)):
        d=det[i]
        if abs(d)<1e-9: continue
        x0,y0=max(lo[i,0],0),max(lo[i,1],0); x1,y1=min(hi[i,0],W),min(hi[i,1],H)
        if x1<=x0 or y1<=y0: continue
        X=np.arange(x0,x1)+.5; Y=(np.arange(y0,y1)+.5)[:,None]; A,B_,C=a[i],b[i],c[i]
        v=((X-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Y-A[1]))/d; w=((B_[0]-A[0])*(Y-A[1])-(X-A[0])*(B_[1]-A[1]))/d; u=1-v-w; e=.75/np.sqrt(abs(d)) if abs(d)>1 else .75
        m=(u>=-e)&(v>=-e)&(w>=-e); sub=id_[y0:y1,x0:x1]; dlm=(u>=0)&(v>=0)&(w>=0); m&=(sub<0)|dlm
        sub[m]=i; bs=ba[y0:y1,x0:x1]; bs[m]=np.stack([u[m],v[m],w[m]],1)
    ba=np.clip(ba,0,1); ba/=np.maximum(ba.sum(2,keepdims=True),1e-6); return id_,ba
_v={}
def bising(P,skala,seed=0,n=96):
    """bising 3D licin (purata 0, sisihan 1); skala = saiz butir (m) bagi x,y,z"""
    if seed not in _v:
        g=np.random.default_rng(100+seed).standard_normal((n,n,n)).astype(np.float32); g=gaussian_filter(g,.75,mode='wrap'); _v[seed]=(g-g.mean())/g.std()
    c=(P/np.asarray(skala,float)).T+[[11.3],[7.7],[3.1]]; return map_coordinates(_v[seed],c%n,order=1,mode='grid-wrap')
def isi(T,ada):
    """padding: teksel kosong ambil warna teksel terdekat"""
    j=distance_transform_edt(~ada,return_distances=False,return_indices=True); return T[tuple(j)]
class GLB:
    def __init__(s,f):
        from glb import G; g=G(f); s.g=g; s.j=g.j; s.buf=bytearray(); s.bv=[]; s.ac=[]; peta={}
        def pindah(i):
            if i in peta: return peta[i]
            A=dict(g.j['accessors'][i]); a=g.a(i); peta[i]=s.tambah(a,A['type'],A['componentType'],A.get('min'),A.get('max'),A.get('normalized')); return peta[i]
        for k in s.j['skins']: k['inverseBindMatrices']=pindah(k['inverseBindMatrices'])
        for a in s.j['animations']:
            for q in a['samplers']: q['input']=pindah(q['input']); q['output']=pindah(q['output'])
        s.j['images']=[]; s.j['textures']=[]; s.j['materials']=[]; s.prim=[]; s.j['samplers']=[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}]
    def view(s,b,target=None):
        while len(s.buf)%4: s.buf.append(0)
        v={'buffer':0,'byteOffset':len(s.buf),'byteLength':len(b)}; 
        if target: v['target']=target
        s.buf+=b; s.bv.append(v); return len(s.bv)-1
    def tambah(s,a,type_,ct,mn=None,mx=None,norm=None,target=None):
        d={'bufferView':s.view(a.tobytes(),target),'componentType':ct,'count':len(a),'type':type_}
        if mn is not None: d['min']=mn; d['max']=mx
        if norm: d['normalized']=True
        s.ac.append(d); return len(s.ac)-1
    def imej(s,im,nama):
        b=io.BytesIO(); im.save(b,'PNG',compress_level=1); s.j['images'].append({'name':nama,'mimeType':'image/png','bufferView':s.view(b.getvalue())}); s.j['textures'].append({'source':len(s.j['images'])-1,'sampler':0}); return len(s.j['textures'])-1
    def bahan(s,nama,tex,kasar,normal=None,dua=False,kuat=1.):
        m={'name':nama,'doubleSided':dua,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':kasar,'baseColorTexture':{'index':tex}}}
        if normal is not None: m['normalTexture']={'index':normal,'scale':kuat}
        s.j['materials'].append(m); return len(s.j['materials'])-1
    def jaring(s,P,N,UV,J,W,F,mat):
        y=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1).astype(np.float32); p=y(P); a={'POSITION':s.tambah(p,'VEC3',5126,p.min(0).tolist(),p.max(0).tolist(),target=34962),'NORMAL':s.tambah(y(N),'VEC3',5126,target=34962),'TEXCOORD_0':s.tambah(UV.astype(np.float32),'VEC2',5126,target=34962),'JOINTS_0':s.tambah(J.astype(np.uint8),'VEC4',5121,target=34962),'WEIGHTS_0':s.tambah(W.astype(np.float32),'VEC4',5126,target=34962)}
        s.prim.append({'attributes':a,'indices':s.tambah(F.astype(np.uint16 if len(P)<65535 else np.uint32).ravel(),'SCALAR',5123 if len(P)<65535 else 5125,target=34963),'material':mat})
    def simpan(s,f):
        s.j['meshes']=[{'name':'geometry_0','primitives':s.prim}]; s.j['accessors']=s.ac; s.j['bufferViews']=s.bv; s.j['buffers']=[{'byteLength':len(s.buf)}]
        j=json.dumps(s.j,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); s.buf+=b'\0'*(-len(s.buf)%4); open(f,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(s.buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.buf),0x004E4942)+bytes(s.buf))
def kecilkan(P,F,had,kumpulan=None):
    """kurangkan segi tiga (kedudukan sahaja); UV dikira semula daripada kedudukan"""
    me=bpy.data.meshes.new('k'); me.from_pydata([tuple(p) for p in P],[],[tuple(int(i) for i in f) for f in F]); o=bpy.data.objects.new('k',me); bpy.context.scene.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,had/len(F))
    if kumpulan is not None:
        g=o.vertex_groups.new(name='g'); [g.add([int(i)],float(w),'REPLACE') for i,w in enumerate(kumpulan) if w>0]; m.vertex_group='g'; m.vertex_group_factor=8
    for _ in range(12):
        bpy.context.view_layer.update(); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        if len(e.polygons)<=had*1.08: break
        m.ratio*=.72
    e.calc_loop_triangles(); v=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',v); t=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('vertices',t); bpy.data.objects.remove(o); return v.reshape(-1,3),t.reshape(-1,3)

def asing_uv(B,UV,FB,N_,terisi=None):
    """segi tiga yang tekselnya dimiliki bahagian lain (UV bertindih) diberi petak sendiri di ruang kosong. Pulang UV, FB, sumber bucu"""
    id_,ba=raster(UV*N_,FB,N_,N_); uv=UV[FB]*N_; ce=B[FB].mean(1); rebut=np.zeros(len(FB),bool)
    for w in ((1/3,1/3,1/3),(.7,.15,.15),(.15,.7,.15),(.15,.15,.7),(.9,.05,.05),(.05,.9,.05),(.05,.05,.9),(.46,.46,.08),(.46,.08,.46),(.08,.46,.46)):
        q=(uv*np.array(w)[None,:,None]).sum(1).astype(int).clip(0,N_-1); o=id_[q[:,1],q[:,0]]; j=np.linalg.norm(ce-ce[np.maximum(o,0)],axis=1); rebut|=(o>=0)&(o!=np.arange(len(FB)))&(j>(.022 if min(w)>.1 else .07))
    ls=abs((uv[:,1,0]-uv[:,0,0])*(uv[:,2,1]-uv[:,0,1])-(uv[:,2,0]-uv[:,0,0])*(uv[:,1,1]-uv[:,0,1]))/2; mil=np.bincount(id_[id_>=0],minlength=len(FB)); rebut|=(ls>3)&(mil<.62*ls)
    A3=np.linalg.norm(np.cross(B[FB[:,1]]-B[FB[:,0]],B[FB[:,2]]-B[FB[:,0]]),axis=1)/2; pj=np.linalg.norm(uv-uv[:,[1,2,0]],axis=2).max(1); e3=np.linalg.norm(B[FB]-B[FB][:,[1,2,0]],axis=2).max(1); rebut|=(A3>1.5e-6)&(2*A3/e3>.0016)&((ls<.12*A3/.0015**2)|(2*ls<1.3*pj))   # jalur UV nipis tanpa teksel
    k=np.nonzero(rebut)[0]
    if not len(k): return UV,FB,np.arange(len(B)),0
    S=22; kos=cv2.dilate((id_>=0).astype(np.uint8),np.ones((5,5),np.uint8)); kos=kos if terisi is None else np.maximum(kos,terisi); g=kos[:N_//S*S,:N_//S*S].reshape(N_//S,S,N_//S,S).max((1,3))==0; cy,cx=np.nonzero(g); assert len(cy)>=len(k),(len(cy),len(k))
    UV=UV.copy(); FB=FB.copy(); src=[np.arange(len(B))]; nu=[]; n=len(B)
    for i,t in enumerate(k):
        a,b,c=B[FB[t]]; e=b-a; l=np.linalg.norm(e); e/=l; x=(c-a)@e; y=np.linalg.norm(c-a-e*x); q=np.array([[0,0],[l,0],[x,y]])/.0015; q-=q.min(0); q*=min(1,(S-6)/max(q.max(),1e-6)); 
        # kekalkan arah pusingan UV asal
        d=lambda u:(u[1,0]-u[0,0])*(u[2,1]-u[0,1])-(u[2,0]-u[0,0])*(u[1,1]-u[0,1])
        if d(q)*d(uv[t])<0: q[:,1]=q[:,1].max()-q[:,1]
        nu.append((q+3+[cx[i]*S,cy[i]*S])/N_); src.append(FB[t].copy()); FB[t]=[n,n+1,n+2]; n+=3
    return np.concatenate([UV]+nu),FB,np.concatenate(src),len(k)

def gelung_sempadan(G,Fw,lw,a=0,b=1):
    """gelung titik tengah antara kawasan a dan b, paling panjang dahulu"""
    from collections import defaultdict
    nb=defaultdict(list); pos={}
    for f in Fw:
        m=[]
        for i,j in ((0,1),(1,2),(2,0)):
            p,q=int(f[i]),int(f[j])
            if {int(lw[p]),int(lw[q])}=={a,b}: k=(min(p,q),max(p,q)); pos[k]=(G[p]+G[q])/2; m.append(k)
        if len(m)==2: nb[m[0]].append(m[1]); nb[m[1]].append(m[0])
    lihat=set(); L=[]
    for s in list(nb):
        if s in lihat: continue
        r=[s]; lihat.add(s)
        while True:
            n=[k for k in nb[r[-1]] if k not in lihat]
            if not n: break
            r.append(n[0]); lihat.add(n[0])
        L.append(np.array([pos[k] for k in r]))
    return sorted(L,key=lambda x:-np.linalg.norm(np.diff(x,axis=0),axis=1).sum())
def sampel(P,n):
    P=np.r_[P,P[:1]]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; t=np.arange(n)/n*s[-1]; return np.stack([np.interp(t,s,P[:,i]) for i in range(3)],1),s[-1]
def licin1(a,sg): return gaussian_filter(a,[sg]+[0]*(a.ndim-1),mode='wrap')
def jalur_kelim(G,Fw,lw,LK,n=440,lebar=(.0150,.0080),tebal=.0016,sg=.014):
    """jalur kelim tertutup: pulang P,F,baris u, rangka gelung (C,U,N)"""
    NVx=normal(G,Fw); LPx=lapis(Fw,len(G))
    for _ in range(3): NVx=.5*NVx+.5*(LPx@NVx)
    kt=cKDTree(G); bt=BVHTree.FromPolygons([tuple(p) for p in G],[tuple(int(i) for i in f) for f in Fw]); C,pj=sampel(LK,n); ds=pj/n
    def rangka(C):
        # normal daripada pandangan atas gelung: sentiasa licin, tidak terganggu lipatan kecil
        T=np.roll(C,-2,0)-np.roll(C,2,0); T/=np.linalg.norm(T,axis=1,keepdims=True); Th=licin1(T*[1,1,0],.020/ds); N=np.stack([Th[:,1],-Th[:,0],0*Th[:,0]],1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        if (N*C).sum()<0: N=-N
        N-=T*(N*T).sum(1)[:,None]; N/=np.linalg.norm(N,axis=1,keepdims=True); U=np.cross(N,T); return N,U*np.sign(np.median(U[:,2]))
    def tinggi(C,N,U,u):
        r=[]
        for c,nn,uu in zip(C,N,U):
            o=c+uu*u+nn*.030; h=bt.ray_cast(Vector(o),Vector(-nn),.075)[0]; r.append(.030-(Vector(o)-h).length if h else np.nan)
        r=np.array(r); k=np.isnan(r); r[k]=np.interp(np.nonzero(k)[0],np.nonzero(~k)[0],r[~k]) if k.any() else 0; m=median_filter(r,31,mode='wrap'); return np.clip(r,m-.007,m+.005)
    C=licin1(C,.006/ds)
    for it in range(2):
        N,U=rangka(C); us=np.arange(-.016,.0361,.004); Hh=np.stack([tinggi(C,N,U,u) for u in us],1); D=Hh[:,2:]-Hh[:,:-2]; um=us[1:-1]; j=np.argmax(D-.05*abs(um)[None],1); da=np.where((D[np.arange(n),j]>.0022)&(abs(um[j])<.026),um[j],0); from_=np.median(np.stack([np.roll(da,i) for i in range(-5,6)]),0); C=C+U*from_[:,None]; C=licin1(C,sg/ds); C=C-0
    N,U=rangka(C); q=np.stack([tinggi(C,N,U,u) for u in (-.007,-.003,.001,.005,.009,.013,.016)],1); hm=licin1(q[:,2:].max(1),.005/ds); ha=licin1(q[:,-1],.003/ds); ha=np.maximum(ha,q[:,-1]-.001); a,b=lebar
    br=[(a+.0010,ha-.0010),(a-.0006,np.maximum(ha,hm-.002)+.0010),(.0085,hm+tebal),(.0010,hm+tebal*1.1),(-b+.0022,hm+tebal*.9),(-b,hm-.0002),(-b+.0006,hm-.0022),(-b+.005,hm-.0070)]
    P=np.concatenate([C+U*u+N*np.asarray(h)[:,None] for u,h in br]); q=np.array([[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for i in range(len(br)-1) for j in range(n)]); F=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); m=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); 
    if (m[2*n:4*n]*N[F[2*n:4*n,0]%n]).sum()<0: F=F[:,::-1]
    return P,F,np.repeat([u for u,_ in br],n),C,U,N,pj
def petak(kos,w,h,n):
    """n petak kosong w x h pada atlas (kos=1 bermakna terisi); terus ditanda terisi"""
    r=[]; 
    for _ in range(n):
        I=cv2.integral(kos.astype(np.uint8)); s=I[h:,w:]-I[:-h,w:]-I[h:,:-w]+I[:-h,:-w]; y,x=np.nonzero(s==0)
        if not len(y): return None
        k=np.lexsort((x,y))[0]; r.append((int(x[k]),int(y[k]))); kos[y[k]:y[k]+h,x[k]:x[k]+w]=1
    return r

def uv_jalur(P,F,u,n,UV,FB,N_,px=.0015):
    """susun jalur tertutup (baris x n) ke ruang kosong atlas: pulang indeks bucu asal, UV, F baharu, topeng terisi"""
    id_,_=raster(UV*N_,FB,N_,N_); kos=cv2.dilate((id_>=0).astype(np.uint8),np.ones((5,5),np.uint8)); nr=len(P)//n; R=P.reshape(nr,n,3); v=np.r_[0,np.cumsum(np.linalg.norm(np.diff(R,axis=0),axis=2).mean(1))]/px; pj=np.linalg.norm(np.roll(R,-1,1)-R,axis=2).mean()/px
    for k in (6,8,10,14,20,28,44):
        s=int(np.ceil(n/k)); w=int(s*pj)+9; h=int(v[-1])+9; pt=petak(kos.copy(),w,h,k)
        if pt: break
    assert pt,'tiada ruang'
    T=np.zeros_like(kos); src=[];uv=[];f=[];o=0; balik=not ((F[0]==[0,1,n+1]).all())
    for i,(x,y) in enumerate(pt):
        T[y:y+h,x:x+w]=1; a=np.arange(i*s,min((i+1)*s,n)+1); m=len(a)
        if m<2: continue
        src.append((np.arange(nr)[:,None]*n+(a%n)[None]).ravel()); uv.append(np.stack([np.tile(x+4+(a-a[0])*pj,nr),np.repeat(y+4+v,m)],1)/N_); q=np.array([[r*m+j,r*m+j+1,(r+1)*m+j+1,(r+1)*m+j] for r in range(nr-1) for j in range(m-1)]); g=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); f.append((g[:,::-1] if balik else g)+o); o+=nr*m
    return np.concatenate(src),np.concatenate(uv),np.concatenate(f),T
