"""Corak kaftan rekaan sendiri: jalur tenun, sulur bunga, medalion. Keluar: kaftan.png, lengan-kaftan.png"""
import numpy as np, cv2
from scipy import ndimage as nd
rng=np.random.default_rng(11); SS=2
C=dict(pasir=(166,124,80),krim=(214,196,158),karat=(170,68,32),jingga=(204,104,46),teal=(26,102,106),hijau=(70,108,72),biru=(48,82,136),nila=(38,58,104),pirus=(104,158,154),coklat=(104,70,46))
def kanvas(w,h,c): return np.full((h*SS,w*SS,3),C[c],np.float32)
def poli(I,p,c,a=1.):   # hanya kotak kecil di sekeliling bentuk yang dikira
    p=np.asarray(p,float)*SS; x0,y0=np.maximum(np.floor(p.min(0)).astype(int)-2,0); x1,y1=np.minimum(np.ceil(p.max(0)).astype(int)+3,[I.shape[1],I.shape[0]])
    if x1<=x0 or y1<=y0: return
    m=np.zeros((y1-y0,x1-x0),np.uint8); cv2.fillPoly(m,[np.round((p-[x0,y0])*16).astype(np.int32)],255,cv2.LINE_AA,4); m=(m/255.*a)[...,None]; I[y0:y1,x0:x1]=I[y0:y1,x0:x1]*(1-m)+np.array(C[c] if isinstance(c,str) else c,np.float32)*m
def kelopak(I,x,y,r,a,l,c,al=1.): t=np.linspace(0,np.pi,14); q=np.stack([np.cos(t)*0+np.linspace(0,1,14)*r,np.sin(t)*l],1); q=np.concatenate([q,q[::-1]*[1,-1]]); R=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]]); poli(I,q@R.T+[x,y],c,al)
def bunga(I,x,y,r,luar,dalam,tengah,n=8,a0=0):
    for k in range(n): kelopak(I,x,y,r,a0+k*2*np.pi/n,r*.21,luar)
    for k in range(n): kelopak(I,x,y,r*.66,a0+(k+.5)*2*np.pi/n,r*.13,dalam)
    t=np.linspace(0,2*np.pi,20); poli(I,np.stack([np.cos(t),np.sin(t)],1)*r*.20+[x,y],tengah)
def sulur(I,x0,y0,y1,amp,lam,cs,rb):
    y=np.arange(y0,y1,4.); x=x0+amp*np.sin(y/lam*2*np.pi); p=np.stack([x,y],1); cv2.polylines(I,[np.round(p*SS*16).astype(np.int32)],False,tuple(map(float,C['hijau'])),int(2.2*SS),cv2.LINE_AA,4)
    k=0
    for yy in np.arange(y0+lam*.12,y1-10,lam*.25):
        xx=x0+amp*np.sin(yy/lam*2*np.pi); s=1 if k%2 else -1
        for d in (-.5,.2,.9): kelopak(I,xx,yy,rb*.85,(0 if s>0 else np.pi)+d*s*.9,rb*.17,'hijau' if d<.5 else 'teal')
        bunga(I,xx-s*rb*1.05,yy+rb*.3,rb*rng.uniform(.8,1.05),['karat','jingga','biru'][k%3],['jingga','krim','pirus'][k%3],'krim' if k%3 else 'nila',7+k%2,rng.uniform(0,1)); k+=1
def jalur(I,y,h,c): I[int(y*SS):int((y+h)*SS)]=C[c]
def gigi(I,y,h,c,step): 
    w=I.shape[1]//SS
    for x in np.arange(0,w,step): poli(I,[[x,y+h],[x+step/2,y],[x+step,y+h]],c)
def permata(I,y,h,c,step,c2):
    w=I.shape[1]//SS
    for x in np.arange(step/2,w,step): poli(I,[[x-step*.36,y+h/2],[x,y],[x+step*.36,y+h/2],[x,y+h]],c); poli(I,[[x-step*.16,y+h/2],[x,y+h*.28],[x+step*.16,y+h/2],[x,y+h*.72]],c2)
def medalion(I,x,y,r):
    for q,c in ((1,'karat'),(.90,'krim'),(.84,'teal'),(.58,'karat'),(.52,'jingga')):
        t=np.linspace(0,2*np.pi,97)[:-1]; rr=r*q*(1+.07*abs(np.sin(t*8))); poli(I,np.stack([np.cos(t)*rr,np.sin(t)*rr*1.25],1)+[x,y],c)
    for k in range(16): a=k*np.pi/8; kelopak(I,x+np.cos(a)*r*.60,y+np.sin(a)*r*.75,r*.22,a,r*.06,'krim')
    bunga(I,x,y,r*.46,'krim','pirus','karat',12)
def border(I,h,kecil=1.):
    k=kecil; y=h-34*k; jalur(I,y,34*k,'biru'); jalur(I,y-5*k,5*k,'krim'); jalur(I,y-33*k,28*k,'nila'); permata(I,y-31*k,24*k,'jingga',38*k,'krim'); jalur(I,y-38*k,5*k,'krim'); jalur(I,y-62*k,24*k,'karat'); gigi(I,y-62*k,24*k,'pasir',22*k); jalur(I,y-68*k,6*k,'teal')
def tenunan(I):
    h,w=I.shape[:2]; I=cv2.resize(I,(w//SS,h//SS),interpolation=cv2.INTER_AREA); h,w=I.shape[:2]; n=nd.gaussian_filter1d(rng.normal(0,1,(h,w)),14,axis=1)*4.5+nd.gaussian_filter1d(rng.normal(0,1,(h,w)),14,axis=0)*3; b=nd.gaussian_filter(rng.normal(0,1,(h,w)),40)*60
    gr=np.where((np.arange(h)//2%2)[:,None]^(np.arange(w)//2%2)[None],1.035,.965); I=I*gr[...,None]*(1+.030*np.clip(n,-3,3)+.05*np.clip(b,-1.5,1.5))[...,None]; return np.clip(I,0,255).astype(np.uint8)
# badan: u=0 jahitan belakang, u=.5 depan. 2048 x 1536 (lebih kurang 1.55 m x 1.15 m)
w,h=2048,1536; I=kanvas(w,h,'pasir')
for q,y in enumerate(np.arange(0,h,11.5)):   # jalur tenun halus, warna pudar
    a=(.20,.10,.30,.10)[q%4]; Y=slice(int(y*SS),int((y+(3 if q%4==2 else 1.8))*SS)); I[Y]=I[Y]*(1-a)+np.array(C[('coklat','krim','karat','krim')[q%4]])*a
b=cv2.resize(nd.gaussian_filter(rng.normal(0,1,(h//8,w//8)),(3,16),mode='wrap').astype(np.float32),(w*SS,h*SS)); b=np.clip(b/b.std()*.5,0,1)[...,None]*.42; I[:]=I*(1-b)+np.array(C['karat'],np.float32)*b   # tompok celupan ikat
for cx,wd,bg in ((512,250,'krim'),(1536,250,'krim')):
    I[:,int((cx-wd/2)*SS):int((cx+wd/2)*SS)]=C[bg]
    for e,c in ((wd/2,'nila'),(wd/2+9,'jingga'),(wd/2+16,'teal')):
        for s in (-1,1): x=cx+s*e; I[:,int((x-4)*SS):int((x+4)*SS)]=C[c]
    sulur(I,cx,-30,h,46,330,None,44)
for x in (1024,): 
    I[:,int((x-190)*SS):int((x+190)*SS)]=I[:,int((x-190)*SS):int((x+190)*SS)]*.55+np.array(C['krim'])*.45*.92
    for y in (470,930,1330): medalion(I,x,y,104)
    for y in (240,700,1135): bunga(I,x,y,46,'teal','pirus','karat',10); [bunga(I,x+s*110,y+16,30,'jingga','krim','nila',8) for s in (-1,1)]
for x in (0,2048):
    for y in (330,860,1310): medalion(I,x,y,120)
for x in (256,790,1258,1792):
    for y in np.arange(120,h,150): bunga(I,x+rng.uniform(-14,14),y+rng.uniform(-10,10),30,'karat' if int(y)%4 else 'teal','jingga','krim',8,rng.uniform(0,1))
border(I,h); cv2.imwrite('kaftan.png',tenunan(I)[...,::-1])
w,h=1024,640; I=kanvas(w,h,'pirus'); I[:]=I*.55+np.array(C['krim'])*.45
for x in np.arange(0,w,170): sulur(I,x+85,-30,h-60,26,300,None,34)
for y in (200,): jalur(I,y,44,'pasir'); permata(I,y+4,36,'karat',46,'jingga'); jalur(I,y-5,5,'nila'); jalur(I,y+44,5,'nila')
border(I,h,1.25); cv2.imwrite('lengan-kaftan.png',tenunan(I)[...,::-1])
a,b=cv2.imread('kaftan.png'),cv2.imread('lengan-kaftan.png'); W=np.full((768,1024+620,3),60,np.uint8); W[:]=60; W[:768,:1024]=cv2.resize(a,(1024,768),interpolation=cv2.INTER_AREA); W[:384,1030:1030+614]=cv2.resize(b,(614,384),interpolation=cv2.INTER_AREA); cv2.imwrite('corak.png',W)
