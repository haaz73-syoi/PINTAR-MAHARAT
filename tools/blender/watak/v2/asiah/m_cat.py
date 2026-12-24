"""Cat muka: lukisan pemilik diunjur pada muka 3D (sudah sepadan titiknya), mata dan helai kening dicat semula pada resolusi tinggi. -> muka.png (1024x1024)"""
import numpy as np,cv2
from PIL import Image
rng=np.random.default_rng(7)
m=np.load('m.npz'); PX,ZM,YM=float(m['PX']),float(m['ZM']),float(m['YM']); X0=511.33
N=1024; U=.176; V0,V1=ZM-.126,ZM+.104                          # liputan: x ±.088, z V0..V1
S=cv2.imread('../tiga/w4/refs/depan.png')[:,:,::-1].astype(np.float32)/255
# ruang kerja: 8 piksel setiap piksel lukisan
x0,x1,y0,y1=440,583,52,240; k=8; G=cv2.resize(S[y0:y1,x0:x1],None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); G=np.clip(G,0,1); H,W=G.shape[:2]
px=lambda x,y:((x-x0+.0)*k,(y-y0+.0)*k); g12=lambda x,y:px(462+x/12,100+y/12)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
# kulit sahaja: di luar bukaan tudung diisi dengan warna kulit
hsv=cv2.cvtColor(G,cv2.COLOR_RGB2HSV); c=np.array(px(X0,ZM and 151.5)); ang=np.arctan2(-(yy-c[1]),xx-c[0]); r=np.hypot(xx-c[0],yy-c[1])
ku=((G[...,0]-G[...,2])>.16)&(G[...,0]>.42); lab_n,lab,st,_=cv2.connectedComponentsWithStats(ku.astype(np.uint8)); kulit=(lab==lab[int(c[1]-60),int(c[0])]).astype(np.uint8)
kulit=cv2.morphologyEx(kulit,cv2.MORPH_CLOSE,np.ones((61,61),np.uint8)); f=kulit.copy(); mk=np.zeros((H+2,W+2),np.uint8); cv2.floodFill(f,mk,(0,0),1); kulit=kulit|(1-f); kulit=cv2.erode(kulit,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(27,27)))
def isi(I,ada,it=(65,33,17,9)):
    """isi luar topeng dengan purata berjiran yang makin halus"""
    o=I.copy(); w=ada.astype(np.float32); a=I*w[...,None]
    acc=None
    for s_ in (8,16,32,64,128):
        b=cv2.GaussianBlur(a,(0,0),s_); d=cv2.GaussianBlur(w,(0,0),s_); e=b/np.maximum(d,1e-4)[...,None]; q=np.clip(d*6,0,1)[...,None]
        acc=(e,q) if acc is None else (acc[0]*acc[1]+e*(1-acc[1]),np.maximum(acc[1],q))
    t=cv2.GaussianBlur(w,(0,0),4)[...,None]; t=np.clip(t*2-1,0,1); return I*t+acc[0]*(1-t)
G=isi(G,kulit)
# lubang mata: warna kelopak, supaya tiada putih mata melekat pada kulit
def poly(pts): 
    p=np.array([g12(*q) for q in pts],np.float32); return np.round(p*16).astype(np.int32)
up=[(85,465),(110,440),(150,420),(200,395),(265,385),(330,400),(385,445),(430,497)]; lo=[(395,505),(340,515),(268,522),(200,512),(150,485)]
mata=np.zeros((H,W),np.uint8)
for s_ in (1,-1):
    q=[(592+(x-592)*s_ if s_==1 else 1184-x,y) for x,y in up+lo]; cv2.fillPoly(mata,[poly(q)],1,shift=4)
dl=cv2.dilate(mata,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
E_=cv2.inpaint((G*255).astype(np.uint8),dl,7,cv2.INPAINT_TELEA).astype(np.float32)/255
G=np.where(dl[...,None]>0,E_,G)
# tajamkan sedikit, kemudian liang roma dan rona kulit halus
b=cv2.GaussianBlur(G,(0,0),7); G=np.clip(G+(G-b)*.45,0,1)
# ke tekstur muka
u=(np.arange(N)+.5)/N*U-U/2; v=V1-(np.arange(N)+.5)/N*(V1-V0); uu,vv=np.meshgrid(u,v); mx=((X0+uu/PX)-x0)*k; my=((YM-(vv-ZM)/PX)-y0)*k
T=cv2.remap(G,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); T=np.clip(T,0,1)
n=lambda s_:(lambda a:(a-a.mean())/a.std())(cv2.GaussianBlur(rng.standard_normal((N,N)).astype(np.float32),(0,0),s_))
liang=n(1.1)-n(2.2); rona=n(14); merah=n(26)
T*=(1+.012*liang+.010*rona)[...,None]; T[...,0]*=1+.008*merah; T[...,2]*=1-.010*merah
# helai kening: ikut arah kening lukisan
def ke(x,y): X,Y=462+x/12,100+y/12; return np.array([((X-X0)*PX+U/2)/U*N,(V1-(ZM-(Y-YM)*PX))/(V1-V0)*N])
lay=np.zeros((N,N),np.float32)
atas=np.array([(20,285),(80,218),(165,178),(300,182),(400,212),(470,262)],float); bawah=np.array([(22,298),(100,250),(180,236),(290,252),(380,276),(462,308)],float)
gambar=np.zeros((N*2,N*2),np.uint8)
for s_ in (0,1):
    for i in range(420):
        t=rng.beta(1.25,1.0); w_=rng.random(); tt=np.linspace(0,1,6); A_=np.array([np.interp(t,tt,atas[:,j]) for j in (0,1)]); B_=np.array([np.interp(t,tt,bawah[:,j]) for j in (0,1)]); p=A_*(1-w_)+B_*w_
        t2=max(t-.09,0); C_=np.array([np.interp(t2,tt,atas[:,j]) for j in (0,1)])*(1-w_)+np.array([np.interp(t2,tt,bawah[:,j]) for j in (0,1)])*w_; d=C_-p; d/=np.hypot(*d)+1e-6
        naik=np.array([-.25,-1.])*(.15+1.15*t**2.2)+np.array([-.2,.5])*(1-t)*w_*0; d=d+naik*(.55 if w_>.35 else .2); d/=np.hypot(*d); L_=rng.uniform(34,58)*(.75+.35*np.sin(np.pi*min(t+.15,1))); q=p+d*L_; mid=(p+q)/2+np.array([d[1],-d[0]])*rng.uniform(-3,5)
        c_=[]
        for a_ in np.linspace(0,1,9): z=(1-a_)**2*p+2*a_*(1-a_)*mid+a_*a_*q; z=(1184-z[0],z[1]) if s_ else z; c_.append(ke(*z)*2)
        tmp=np.zeros_like(gambar); 
        cv2.polylines(gambar,[np.round(np.array(c_)*16).astype(np.int32)],False,int(rng.uniform(120,235)),1,cv2.LINE_AA,4)
hl=cv2.resize(cv2.GaussianBlur(gambar,(0,0),.6),(N,N),interpolation=cv2.INTER_AREA).astype(np.float32)/255
T=T*(1-.85*hl[...,None])+np.array([.085,.050,.035])*(.85*hl[...,None])
Image.fromarray((np.clip(T,0,1)*255).astype(np.uint8)).save('muka.png')
# ---- mata: iris coklat, putih mata lembut, teduh kelopak atas (512 px, unjuran depan 34 mm)
M=512; q=(np.arange(M)+.5)/M*2-1; ex,ey=np.meshgrid(q,q); R=.0225; rr=np.hypot(ex,ey)*R; th=np.arctan2(ey,ex); ri=68/12*PX*1.03
sk=np.array([.74,.675,.635])[None,None]*(1-.34*np.clip((np.abs(ex)*R-.006)/.013,0,1)**1.2)[...,None]*np.stack([np.ones_like(ex),1-.10*np.clip((np.abs(ex)*R-.010)/.009,0,1),1-.12*np.clip((np.abs(ex)*R-.010)/.009,0,1)],2)
gar=np.zeros((M,M),np.float32); 
for f_,a_ in ((37,.5),(61,.35),(97,.25),(23,.4)): gar+=a_*np.sin(f_*th+rng.uniform(0,6)+2.2*np.sin(5*th+f_))
t=np.clip(rr/ri,0,1); ir=np.array([.17,.085,.045])*(1+.0*t)[...,None]; ir=ir*(1+.28*gar*np.clip((t-.35)/.3,0,1)*np.clip((1-t)/.2,0,1))[...,None]; ir=ir*(1+1.15*np.clip((ey*R/ri)*.9+.25,0,1)*np.clip((t-.38)/.2,0,1)*np.clip((.95-t)/.25,0,1))[...,None]
s1=lambda a,b_,x:(lambda z:z*z*(3-2*z))(np.clip((x-a)/(b_-a),0,1))
ir=ir*(1-.72*s1(.80,1.0,t))[...,None]; ir=ir*(1-.93*(1-s1(.36,.46,t)))[...,None]
al=s1(.93,1.07,rr/ri)[...,None]; I=ir*(1-al)+sk*al
ted=np.clip((-(ey*R)-.0002)/.0062,0,1)**1.1; I=I*(1-.62*ted)[...,None]
kil=np.exp(-(((ex*R-(-.0002+.0016))/.00125)**2+((ey*R+.0030)/.00105)**2)**1.4); I=I+(np.array([.92,.90,.86])-I)*(.80*kil)[...,None]
k2=np.exp(-(((ex*R+.0022)/.0011)**2+((ey*R-.0030)/.0008)**2)); I=I+.10*k2[...,None]
I=cv2.GaussianBlur(I.astype(np.float32),(0,0),1.0); Image.fromarray((np.clip(I,0,1)*255).astype(np.uint8)).save('mata.png'); np.savez('cat.npz',U=U,V0=V0,V1=V1,R=R)
