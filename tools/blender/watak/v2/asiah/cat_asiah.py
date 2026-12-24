import sys,os; sys.path.insert(0,os.getcwd())
import time; t0=time.time()
from poles import *
cat=lambda *a:print('U|','%.0fs'%(time.time()-t0),*a,flush=True)
d=np.load('padu.npz'); B,FB,F,NB,AO,lab,UV,J,W=[d[k] for k in ('B','FB','F','NB','AO','lab','UV','J','W')]; nm=d['nm'].tolist(); HEAD=nm.index('head'); c_=np.load('cat.npz'); U,V0,V1,R=[float(c_[q]) for q in ('U','V0','V1','R')]
srgb=lambda h:np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
TUD,JUB=srgb('6f6a72'),srgb('2a2b3b')
FB=FB[np.argsort(AO[FB].mean(1),kind='stable')]   # bahagian tersembunyi dahulu, yang nampak memiliki teksel
w0,inv=kimpal(np.load('lama.npz')['B']); UV,FB,sr,nk_=asing_uv(B,UV,FB,2048); B,NB,AO,lab,J,W,inv=[a[sr] for a in (B,NB,AO,lab,J,W,inv)]; CV=d['CV'][sr]; LIP=d['LIP'][sr]; cat('UV bertindih dipisahkan',nk_); G=B[w0]; Fw=inv[F]; Fw=Fw[(Fw[:,0]!=Fw[:,1])&(Fw[:,1]!=Fw[:,2])&(Fw[:,2]!=Fw[:,0])]; LP=lapis(Fw,len(G))
# medan licin 0..1 bagi sempadan tudung/jubah
f=np.ones(len(G))
tk=f>.5
E=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]); jh=np.full(len(G),.06)
lengan=(abs(G[:,0])>.24)&(G[:,2]<1.36)&tk
def kain(P,N,ao,jub,jh,bawah,lengan_,cv=None,lip=None):
    """warna kain (sRGB 0..1) dan ketinggian halus (m) pada titik P; jub 0 tudung, 1 jubah"""
    n=len(P); q=P.copy(); th=np.arctan2(P[:,0],-P[:,1]); 
    serat=bising(P,(.0032,.0032,.030),1); lung=bising(P,(.022,.022,.0034),2); halus=bising(P,(.0026,.0026,.0026),3); besar=bising(P,(.11,.11,.20),4); sed=bising(P,(.030,.030,.055),5)
    r1=1-np.abs(bising(P+.02*np.stack([besar,sed,besar],1)*.3,(.050,.050,.115),6)); r2=1-np.abs(bising(P,(.085,.085,.030),7)); kedut=np.clip(r1,0,1)**2*.65+np.clip(r2,0,1)**3*.35*lengan_
    s=jub>.5
    C=np.where(s[:,None],JUB,TUD).astype(float)
    a=np.where(s,.030,.016)*serat+np.where(s,.008,.010)*lung+.016*halus+.012*besar
    bintik=np.clip(halus*.6+lung*.7-1.35,0,2)*np.where(s,.006,.008)      # benang cerah (melange)
    ter=np.clip(ao,0,1)**np.where(s,1.05,1.15); ter=.46+.54*ter; punc=.03*(kedut-.45)
    C=C*(1+a+punc)[:,None]*ter[:,None]+bintik[:,None]*ter[:,None]
    C*=(1+.05*N[:,2])[:,None]
    if cv is not None: C*=(1+.05*np.tanh(cv[:,0]/.0016)+.07*np.tanh(cv[:,1]/.0065))[:,None]*np.exp(np.where(s,.75,1.0)*lip)[:,None]
    # kelim: lipatan 14 mm, jahitan, tepi sedikit cerah
    dk=np.where(s,bawah,jh); jl=np.exp(-((dk-.017)/.0016)**2); tp=np.exp(-(dk/.004)**2); C*=(1-.20*jl+.08*tp*(ao>.4))[:,None]
    C=np.where(((~s)|True)[:,None],C,C)
    C+= (np.array([.010,.004,-.006])*besar[:,None])*.5
    h=.00012*serat+.00005*lung+.0006*kedut-.0007*jl
    return np.clip(C,0,1),h
N_=2048; id_,ba=raster(UV*N_,FB,N_,N_); ada=id_>=0; cat('raster',ada.mean().round(3)); t=FB[id_[ada]]; w=ba[ada].astype(float)
I=lambda a:(a[t]*(w if a.ndim==1 else w[...,None])).sum(1)
P=I(B); Nn=I(NB); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True); ao=I(AO); jb=I(f[inv]); jj=I(jh[inv]); lg=I(lengan[inv].astype(float))
zk=B[:,2].min(); 
# tepi bawah jubah dan hujung lengan
q=lab[w0]==2; hl=np.zeros(len(G),bool); e2=E[(q[E[:,0]]!=q[E[:,1]])]; cuff=G[e2].mean(1)
def bawah(P):
    a=P[:,2]-zk-.002; kn=np.where(P[:,0]>0,1,-1); return a
bw=bawah(P)
# hujung lengan: titik lengan yang paling hampir dengan tangan sepanjang tulang lengan
for s_ in (1,-1):
    a0=np.array([.276*s_,.008,1.342]); a1=np.array([.380*s_,.008,1.094]); ax=(a1-a0)/np.linalg.norm(a1-a0); Gq=G[lengan&(G[:,0]*s_>0)]; k=(P[:,0]*s_>0)&(lg>.5)&(ao>.33); s=(P-a0)@ax
    # aras hujung lengan sebagai fungsi sudut keliling lengan
    y=np.cross(ax,[0,1.,0]); y/=np.linalg.norm(y); x=np.cross(y,ax); ang=np.arctan2((Gq-a0)@y,(Gq-a0)@x); sg=(Gq-a0)@ax; bn=np.linspace(-np.pi,np.pi,25); hj=np.array([sg[abs((ang-c+np.pi)%(2*np.pi)-np.pi)<.22].max() if (abs((ang-c+np.pi)%(2*np.pi)-np.pi)<.22).any() else np.nan for c in bn]); X=np.stack([np.cos(j*bn) for j in range(4)]+[np.sin(j*bn) for j in range(1,4)],1); o=~np.isnan(hj); co=np.linalg.lstsq(X[o],hj[o],rcond=None)[0]; an=np.arctan2((P[k]-a0)@y,(P[k]-a0)@x); Xp=np.stack([np.cos(j*an) for j in range(4)]+[np.sin(j*an) for j in range(1,4)],1); bw[k]=np.maximum(Xp@co-s[k],0)
C,h=kain(P,Nn,ao,jb,jj,bw,lg,I(CV),I(LIP)); 
T=np.zeros((N_,N_,3),np.float32); T[ada]=C; H=np.zeros((N_,N_),np.float32); H[ada]=h; 
T=isi(T,ada); Image.fromarray((T*255+.5).astype(np.uint8)).save('kain.png'); cat('warna kain')
# peta normal: kecerunan ketinggian dalam ruang teksel
H=isi(H,ada); H=gaussian_filter(H,.8); a,b_,c=[B[FB[:,i]] for i in range(3)]; uv=UV[FB]*N_; d1,d2=uv[:,1]-uv[:,0],uv[:,2]-uv[:,0]; A3=np.linalg.norm(np.cross(b_-a,c-a),axis=1); A2=abs(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]); mm=np.sqrt(A3/np.maximum(A2,1e-6)); S=np.full((N_,N_),.0015,np.float32); ad0=id_>=0; S[ad0]=np.clip(mm,.0006,.006)[id_[ad0]]; S=isi(S,ada)
gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2/S; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2/S; dalam=cv2.erode(ada.astype(np.uint8),np.ones((3,3),np.uint8)); gx=np.clip(gx*dalam,-.9,.9); gy=np.clip(gy*dalam,-.9,.9)
n=np.stack([-gx,gy,np.ones_like(gx)],2); n/=np.linalg.norm(n,axis=2,keepdims=True); n=cv2.resize(n,(1024,1024),interpolation=cv2.INTER_AREA); n/=np.linalg.norm(n,axis=2,keepdims=True); Image.fromarray(((n*.5+.5)*255+.5).astype(np.uint8)).save('kain-n.png'); cat('normal')
# ---- tekstur tudung (helaian sendiri 2048 x 1024)
TP,TF,TUV=d['TP'],d['TF'],d['TUV']; Tw,Th=2048,1024; i7,b7=raster(TUV*[Tw,Th],TF,Tw,Th); a7=i7>=0; tt=TF[i7[a7]]; bb=b7[a7].astype(float); J3=lambda a:(a[tt]*(bb if a.ndim==1 else bb[...,None])).sum(1); Pt=J3(TP); at=J3(d['AT']); tb=J3(d['TB'].astype(float)); us=np.zeros(len(Pt)); 
s_=np.zeros(len(TP)); hb=d['TB']; kb=[TP[hb==q].mean(0) for q in range(0,6)]; ls_=np.r_[0,np.cumsum([np.linalg.norm(kb[q+1]-kb[q]) for q in range(5)])]; naik=np.interp(tb,range(6),ls_); naik=np.where(tb<0,0,np.where(tb>=5,.1,naik))
ck,hk_=kain(Pt,J3(d['NT']),at,np.zeros(len(tt)),np.maximum(naik,.0045),np.full(len(tt),.06),np.zeros(len(tt)),None,1.7*J3(d['TL'])); ck*=np.where(tb<-.5,.45,1.)[:,None]; Tk=np.zeros((Th,Tw,3),np.float32); Tk[a7]=np.clip(ck,0,1); Tk=isi(Tk,a7); Image.fromarray((Tk*255+.5).astype(np.uint8)).save('tudung.png')
# benang tenunan sebenar: arah keliling dan arah tinggi
Hk=np.zeros((Th,Tw),np.float32); Hk[a7]=hk_; Hk=isi(Hk,a7); Hk=gaussian_filter(Hk,.7); gx=(np.roll(Hk,-1,1)-np.roll(Hk,1,1))/2/.0008; gy=(np.roll(Hk,-1,0)-np.roll(Hk,1,0))/2/.0010; n=np.stack([-np.clip(gx,-.6,.6),np.clip(gy,-.6,.6),np.ones_like(gx)],2); n/=np.linalg.norm(n,axis=2,keepdims=True); Image.fromarray(((n*.5+.5)*255+.5).astype(np.uint8)).resize((1024,512),Image.LANCZOS).save('tudung-n.png'); cat('tudung')
# ---- atlas kulit 2048x1024: muka | mata, tangan (belakang, tapak), kelim tudung
AT=np.zeros((1024,2048,3),np.float32); MK=np.asarray(Image.open('muka.png')).astype(np.float32)/255; AT[:,:1024]=MK; AT[:512,1024:1536]=np.asarray(Image.open('mata.png')).astype(np.float32)/255
FP,FF,NF,AF=[d[k] for k in ('FP','FF','NF','AF')]; uvF=np.stack([(FP[:,0]/U+.5)*1024,(1-(FP[:,2]-V0)/(V1-V0))*1024],1)
i2,b2=raster(uvF,FF,1024,1024); a2=i2>=0; ta=(AF[FF[i2[a2]]]*b2[a2]).sum(1); te=np.ones((1024,1024),np.float32); te[a2]=ta; te=gaussian_filter(isi(te,a2),5); te=1-.55*(1-np.clip(te/.90,0,1)); 
# bayang kain pada kulit di tepi bukaan
kr=cKDTree(np.load('muka.npz')['RIM']); pp=(FP[FF[i2[a2]]]*b2[a2][...,None]).sum(1); dr=kr.query(pp)[0]; br=np.ones((1024,1024),np.float32); br[a2]=1-.34*np.exp(-np.maximum(dr-.004,0)/.0065); br=isi(br,a2); AT[:,:1024]*=(te*br)[...,None]
# tangan: dua pandangan (belakang/tapak)
HP,HC,AH=d['HP'],d['HC'],d['AH']; H1F=d['H1F']; HN=normal(HP,H1F); 
if (HN*(HP-HP.mean(0))).sum(1).mean()<0: HN=-HN
SH=512/.235; kul=np.array([.80,.545,.40])
muka_h=HN[H1F].mean(1)[:,1]; tapak=muka_h>0
def uvT(P,tp): x=(P[:,0]+.045)*SH; y=(P[:,2]+.012)*SH; return np.stack([np.where(tp,1024+x+20,1536+x+20),512+y],1)
Hv=[];Hf=[];Hu=[];Hi=[];o=0
for tp in (True,False):
    f_=H1F[tapak==tp]; u_=np.unique(f_); r=np.full(len(HP),-1); r[u_]=np.arange(len(u_))+o; Hi.append(u_); Hf.append(r[f_]); Hu.append(uvT(HP[u_],np.full(len(u_),tp))); o+=len(u_)
Hi=np.concatenate(Hi); Hf=np.concatenate(Hf); Hu=np.concatenate(Hu); i3,b3=raster(Hu,Hf,2048,1024); a3=i3>=0; tt=Hi[Hf[i3[a3]]]; bb=b3[a3][...,None]; ph=(HP[tt]*bb).sum(1); ch=(HC[tt]*bb).sum(1); nh=(HN[tt]*bb).sum(1); ah=(AH[tt]*bb[...,0]).sum(1); med=np.median(HC,0); rt=np.clip(ch/med,.4,1.8)**(1/2.2); r_=(bising(ph,(.0011,)*3,3)*.018+bising(ph,(.006,.006,.012),5)*.022+bising(ph,(.02,)*3,4)*.02); col=kul*rt*(1+r_)[:,None]*(.52+.48*np.clip(ah,0,1)**.9)[:,None]; tpk=sm(-.1,.35,nh[:,1])[:,None]; col=col*(1+tpk*np.array([.06,.03,.02])); hj=sm(.150,.205,ph[:,2])[:,None]; col=col*(1+hj*np.array([.02,-.05,-.05])); AH_=np.zeros((1024,2048,3),np.float32); AH_[a3]=np.clip(col,0,1)
z=np.zeros((1024,2048),bool); z[512:,1024:]=True; pt=isi(AH_,a3); AT[z]=pt[z]
# kelim tudung: jalur 16 px tinggi di atas mata kanan (1536..2048 x 0..512)
RP,RF,NR,AR=[d[k] for k in ('RP','RF','NR','AR')]; nt=192; pr=len(RP)//nt; Ru=np.stack([1540+np.tile(np.arange(nt)/(nt-1)*500,pr),8+np.repeat(np.arange(pr)*44,nt)],1); Ru2=Ru.copy()
# tutup gelung: ulang lajur pertama
RP2=np.concatenate([RP.reshape(pr,nt,3),RP.reshape(pr,nt,3)[:,:1]],1).reshape(-1,3); ulang=lambda a:np.concatenate([a.reshape(pr,nt,-1),a.reshape(pr,nt,-1)[:,:1]],1).reshape(pr*(nt+1),-1); NR2=ulang(NR); AR2=ulang(AR)[:,0]; Ru=np.stack([1540+np.tile(np.arange(nt+1)/nt*500,pr),8+np.repeat(np.arange(pr)*44,nt+1)],1); m_=nt+1
q=np.array([[i*m_+j,i*m_+j+1,(i+1)*m_+j+1,(i+1)*m_+j] for i in range(pr-1) for j in range(nt)]); RF2=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); n0=np.cross(RP2[RF2[:,1]]-RP2[RF2[:,0]],RP2[RF2[:,2]]-RP2[RF2[:,0]]); 
if (n0*NR2[RF2[:,0]]).sum()<0: RF2=RF2[:,::-1]
i4,b4=raster(Ru,RF2,2048,1024); a4=i4>=0; tt=RF2[i4[a4]]; bb=b4[a4][...,None]; pk=(RP2[tt]*bb).sum(1); nk=(NR2[tt]*bb).sum(1); ak=(AR2[tt]*bb[...,0]).sum(1); ck,_=kain(pk,nk,np.maximum(ak,.0),np.zeros(len(pk)),np.full(len(pk),.05),np.full(len(pk),.05),np.zeros(len(pk))); KK=np.zeros((1024,2048,3),np.float32); KK[a4]=ck; z=np.zeros((1024,2048),bool); z[:512,1536:]=True; pt=isi(KK,a4); AT[z]=pt[z]
AT[500:508,2036:2046]=np.array([.030,.018,.014]); Image.fromarray((np.clip(AT,0,1)*255+.5).astype(np.uint8)).save('kulit.png'); cat('kulit')
# ---- GLB
g=GLB('lama.glb'); tk_=g.imej(Image.open('kain.png'),'kain'); tn=g.imej(Image.open('kain-n.png'),'kain_normal'); ts=g.imej(Image.open('kulit.png'),'kulit')
tt_=g.imej(Image.open('tudung.png'),'tudung'); ttn=g.imej(Image.open('tudung-n.png'),'tudung_normal'); mt_=g.bahan('Tudung',tt_,.9,ttn,True,1.); mk=g.bahan('Watak',tk_,.88,tn,True,1.); ms=g.bahan('Kulit',ts,.58,None,True); mm_=g.bahan('Mata',ts,.22)
# kain dekat muka ikut tulang kepala supaya tidak berpisah dengan muka
WW=np.zeros((len(B),len(nm))); [np.add.at(WW,(np.arange(len(B)),J[:,i]),W[:,i]) for i in range(4)]; dr=kr.query(B)[0]; tkp=(1-sm(.012,.075,dr))*(B[:,2]>1.5)*(lab==0); WW*=(1-tkp)[:,None]; WW[:,HEAD]+=tkp
def empat(WW): j=np.argsort(-WW,axis=1)[:,:4]; w=np.take_along_axis(WW,j,1); w=w/w.sum(1,keepdims=True); return np.where(w>0,j,0),w
j_,w_=empat(WW); u_=np.unique(FB); r=np.full(len(B),-1); r[u_]=np.arange(len(u_)); g.jaring(B[u_],NB[u_],UV[u_],j_[u_],w_[u_],r[FB],mk)
dr=kr.query(TP)[0]; tkp=(1-sm(.012,.075,dr))*(TP[:,2]>1.5); TW=d['TW']*(1-tkp)[:,None]; TW[:,HEAD]+=tkp; tj_,tw_=empat(TW); g.jaring(TP,d['NT'],TUV,tj_,tw_,TF,mt_)
sk=[]; kep=lambda n:(np.tile([HEAD,0,0,0],(n,1)),np.tile([1.,0,0,0],(n,1))); S2=np.array([2048,1024.])
sk.append((FP,NF,uvF/S2,*kep(len(FP)),FF)); sk.append((RP2,NR2,Ru/S2,*kep(len(RP2)),RF2)); KP,KF=d['KP'],d['KF']; nK=normal(KP,KF); sk.append((KP,np.tile([0,-.6,.8],(len(KP),1)),np.tile([2041/2048,504/1024],(len(KP),1)),*kep(len(KP)),KF))
for a,f_,wn,nn in ((d['H1'],d['H1F'],d['H1W'],d['N1']),(d['H2'],d['H2F'],d['H2W'],d['N2'])):
    f2=Hf if (f_[0]==H1F[0]).all() else Hf[:,::-1]; j2,w2=empat(wn); sk.append((a[Hi],nn[Hi],Hu/S2,j2[Hi],w2[Hi],f2))
def gab(L_):
    o=0; q=[[] for _ in range(6)]
    for x in L_: [q[i].append(x[i]) for i in range(5)]; q[5].append(x[5]+o); o+=len(x[0])
    return [np.concatenate(a) for a in q]
g.jaring(*gab(sk),ms); em=[]
for i in (0,1):
    V=d['eP%d'%i]; m_=np.load('muka.npz')['M%d'%i]; c=(m_.min(0)+m_.max(0))/2; n_=V-(m_.max(0)*[.5,0,.5]+m_.min(0)*[.5,1,.5]+[0,(m_[:,0].max()-m_[:,0].min())/2,0]); n_/=np.linalg.norm(n_,axis=1,keepdims=True); em.append((V,n_,np.stack([(1024+256+(V[:,0]-c[0])/R*256)/2048,(256-(V[:,2]-c[2])/R*256)/1024],1),*kep(len(V)),d['eF%d'%i]))
g.jaring(*gab(em),mm_); g.simpan('baru.glb'); cat('GLB',os.path.getsize('baru.glb')//1024,'KB','segi tiga',sum(len(x) for x in (FB,TF,FF,RF2,KF))+2*len(Hf)+len(d['eF0'])*2)
