import sys,os; sys.path.insert(0,os.getcwd())
import time; t0=time.time()
from poles import *
import tangan
cat=lambda *a:print('U|','%.0fs'%(time.time()-t0),*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
L=np.load('lama.npz'); b=np.load('badan.npz'); m=np.load('muka.npz'); lb=np.load('label.npz'); c_=np.load('cat.npz'); mu=np.load('m.npz')
B,F,UV,J,W=b['B'].astype(float),b['F'],L['UV'].astype(float),L['J'].astype(int),L['W'].astype(float); lab=lb['lab'].copy()
g=GLB('lama.glb'); nm=[g.j['nodes'][k]['name'] for k in g.j['skins'][0]['joints']]; HEAD=nm.index('head'); CHEST=nm.index('chest')
# takuk pelik di hujung belakang tudung ikut warna tudung
# lipatan cermin di tengah dada dilicinkan
w0,inv=kimpal(L['B']); G=B[w0]; Fw=inv[F]; Fw=Fw[(Fw[:,0]!=Fw[:,1])&(Fw[:,1]!=Fw[:,2])&(Fw[:,2]!=Fw[:,0])]; LP=lapis(Fw,len(G)); lw=lab[w0]
wt=(1-sm(.006,.030,abs(G[:,0])))*(lw==0)*(G[:,1]<0)*sm(1.02,1.08,G[:,2])*(1-sm(1.66,1.70,G[:,2]))*.8
for _ in range(14): G+=(LP@G-G)*wt[:,None]
# takuk di hujung tudung dizip rapat (belakang dan depan)
for bel,z0,z1,S_ in ((-1,1.06,1.135,.06),):
    k=(lw==0)&(G[:,1]*bel>0)&(abs(G[:,0])<S_)&(G[:,2]>z0)&(G[:,2]<z1); zz=np.linspace(z0,z1,40); gp=np.array([ (abs(G[k&(abs(G[:,2]-z)<.005),0]).min() if (k&(abs(G[:,2]-z)<.005)).any() else np.nan) for z in zz]); gp=np.where(np.isnan(gp),0,gp); gp=np.where(gp<.004,0,gp); gp=gaussian_filter(np.maximum(gp,0),1.2); g_=np.interp(G[k,2],zz,gp); x=abs(G[k,0]); g_=g_+(.004*(g_>.001) if bel<0 else .005*sm(z1,z1-.012,G[k,2])); G[k,0]=np.sign(G[k,0])*(x-g_)*(S_/(S_-g_)); cat('takuk',bel,(1e3*gp).round(0)[::4])
# serpihan terbalik diratakan
for _ in range(6):
    N3=np.cross(G[Fw[:,1]]-G[Fw[:,0]],G[Fw[:,2]]-G[Fw[:,0]]); N3/=np.linalg.norm(N3,axis=1,keepdims=True)+1e-15; NV=np.zeros_like(G); [np.add.at(NV,Fw[:,i],N3) for i in range(3)]; NV/=np.linalg.norm(NV,axis=1,keepdims=True)+1e-15; X=NV.copy()
    for _k in range(3): X=LP@X
    X/=np.linalg.norm(X,axis=1,keepdims=True)+1e-15; bad=np.zeros(len(G),bool); q=(N3*X[Fw].mean(1)).sum(1)<.05; bad[Fw[q]]=True; bad&=(lw!=2)&(G[:,2]>1.06)&~(abs(G[:,0])<.02)
    nb=bad.sum(); w_=np.maximum(bad*1.,(LP@(bad*1.)>0)*.7)
    for _k in range(8): G+=(LP@G-G)*w_[:,None]
cat('serpihan',q.sum(),nb)
# kain di sekeliling bukaan muka dilicinkan
kr=cKDTree(m['RIM']); dr=kr.query(G)[0]; wt=sm(.004,.012,dr)*(1-sm(.03,.055,dr))*(G[:,2]>1.86)*(lw==0)*.7
for _ in range(10): G+=(LP@G-G)*wt[:,None]
# jalur di bawah kelim tudung ialah kain jubah: titik yang ada bibir kelim betul-betul di atasnya
bt=BVHTree.FromPolygons([tuple(p) for p in G],[tuple(int(i) for i in f) for f in Fw]); Nq=normal(G,Fw)
for pus_ in range(6):
    Ea=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]); ea=Ea[(lw[Ea[:,0]]==1)&(lw[Ea[:,1]]==0)]; ea=np.concatenate([ea,Ea[(lw[Ea[:,1]]==1)&(lw[Ea[:,0]]==0)][:,::-1]]); cal=np.unique(ea[:,1]); cal=cal[(G[cal,2]<1.5)]; tuk=[]
    for i in cal:
        kena=0
        tu=np.array([0,0,1.])-Nq[i]*Nq[i][2]; tu/=np.linalg.norm(tu)+1e-9
        for ou in (.08,.22,.45): d_=tu+Nq[i]*ou; d_/=np.linalg.norm(d_); h=bt.ray_cast(Vector(G[i]+Nq[i]*.0012),Vector(d_),.034); kena+=h[0] is not None
        if kena>=2: tuk.append(i)
    lw[tuk]=1; cat('bawah kelim',pus_,len(cal),len(tuk))
lab=lw[inv]
# lipatan yang dilukis pada watak asal dijadikan lipatan sebenar
y=np.load('lipat.npz')['y']; ly=np.log(np.clip(y,.02,1)); E_=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]); E_=E_[lw[E_[:,0]]==lw[E_[:,1]]]; E_=np.concatenate([E_,E_[:,::-1]]); Ls=sp.coo_matrix((np.ones(len(E_)),(E_[:,0],E_[:,1])),(len(G),)*2).tocsr(); dg=np.asarray(Ls.sum(1)).ravel(); Ls=sp.diags(1/np.maximum(dg,1))@Ls; Ls=Ls+sp.diags((dg==0)*1.)
for q in range(3): ly[lw==q]-=np.median(ly[lw==q])
ly=np.clip(ly,-.9,.7)
for _ in range(3): ly=.45*ly+.55*(Ls@ly)
lu=ly.copy()
for _ in range(60): lu=.4*lu+.6*(Ls@lu)
Ea=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]); ea=Ea[lw[Ea[:,0]]!=lw[Ea[:,1]]]; smp=cKDTree(G[ea].mean(1)).query(G)[0]; jauh=sm(.030,.085,dr)*(lw!=2)*sm(.012,.040,smp); pita=(ly-lu)*jauh; LIP=(ly-.35*lu)*jauh
N3=np.cross(G[Fw[:,1]]-G[Fw[:,0]],G[Fw[:,2]]-G[Fw[:,0]]); NV=np.zeros_like(G); [np.add.at(NV,Fw[:,i],N3) for i in range(3)]; NV/=np.linalg.norm(NV,axis=1,keepdims=True)+1e-15
for _ in range(2): NV=.5*NV+.5*(LP@NV)
G+=NV*(np.clip(pita,-.3,.3)*np.where(lw==0,.034,.016))[:,None]; cat('lipatan',np.percentile(pita[lw==0],[2,50,98]).round(3),np.percentile(LIP[lw==1],[2,50,98]).round(3))
Fw_=inv[F]; B=G[inv]; KR=lb['labw'] if False else lab
gl=gelung_sempadan(G,Fw,lw); lk=gl[0]
for bel,S_ in ((1,.045),(-1,.022)):
    k=(abs(lk[:,0])<S_)&(lk[:,1]*bel>0); q=lk[k]; hj=q[q[:,2]<q[:,2].min()+.006].mean(0); hj[0]=0; i0=np.nonzero(k)[0]; c0=int(np.round(np.median((i0-i0[0]+len(lk)//2)%len(lk)-len(lk)//2+i0[0])))%len(lk); lk=np.roll(lk,-((c0+len(lk)//2)%len(lk)),0); k=(abs(lk[:,0])<S_)&(lk[:,1]*bel>0); a_=np.nonzero(k)[0].min(); lk=np.concatenate([lk[:a_],hj[None],lk[np.nonzero(k)[0].max()+1:]]); cat('hujung tudung',bel,hj.round(3))
gl[0]=lk
WWg=np.zeros((len(G),len(nm))); [np.add.at(WWg,(np.arange(len(G)),J[w0,i]),W[w0,i]) for i in range(4)]
# ---- tudung baharu: sehelai kain
import cangkerang
kt_=m['tt']; uu=np.stack([np.cos(kt_),0*kt_,np.sin(kt_)],1); PC,hem,_,_=cangkerang.bina(G,Fw,lw,gl[0],m['RIM'],kt_); TP,TF,TUV,TB,NT=cangkerang.kemas(PC,m['RIM'],uu); s0=np.nonzero(lw==0)[0]; dq,iq=cKDTree(G[s0]).query(TP,k=8); wq=1/(dq+.004); wq/=wq.sum(1,keepdims=True); TW=(WWg[s0][iq]*wq[...,None]).sum(1); TL=(LIP[s0][iq]*wq).sum(1); cat('tudung',len(TF))
# sisa tudung lama: hanya cincin 6 cm di bawah kelim, ditarik ke dalam, jadi sambungan jubah
hc=np.array(gl[0]); hc=np.concatenate([hc,(hc+np.roll(hc,-1,0))/2]); dh=cKDTree(hc).query(G)[0]; NVq=normal(G,Fw); 
for _ in range(4): NVq=.4*NVq+.6*(LP@NVq)
G=np.where((lw==0)[:,None],G-NVq*(.013*sm(.0,.022,dh))[:,None],G); kT=cKDTree(TP[TB>=1]); 
for _ in range(3): dn,jn=kT.query(G); pn=TP[TB>=1][jn]; nn_=NT[TB>=1][jn]; sd=((G-pn)*nn_).sum(1); had=np.where(lw==0,.018*sm(.004,.030,dh)+.0015,.0015); k=(dn<.05)&(sd>-had)&(lw!=2)&((lw==0)|(dh<.05)); G=np.where(k[:,None],G-nn_*(sd+had)[:,None],G); 
buang_t=((lw[Fw_]==0).any(1)&(np.where(lw[Fw_]==0,dh[Fw_],0).max(1)>.060)); B=G[inv]; lw_=lw.copy(); lw_[lw==0]=1; lab=lw_[inv]; lama_t=(lw==0)[inv]
# ---- tangan
d=np.load('tangan-Maryam.npz'); i=[q for q in d if q[0]=='V' and d[q][:,0].mean()>0][0][1:]; HP,HQ,HL=tangan.bina(d['V'+i],d['F'+i],.72); HF=d['F'+i]; HC=d['C'+i]
HP,HF=kecilkan(HP,HF,3400); hk=cKDTree(tangan.bina(d['V'+i],d['F'+i],.72)[0]); HC=HC[hk.query(HP)[1]]; cat('tangan',len(HF))
SK=1.24; rk=hk
def letak_tangan(s):
    k=(lab==2)&(B[:,0]*s>0); q=B[k]; at=q[q[:,2]>q[:,2].max()-.02].mean(0); hj=q[q[:,2]<q[:,2].min()+.03].mean(0); z=hj-at; z/=np.linalg.norm(z); x=np.array([0,-1.,0]); x-=z*(x@z); x/=np.linalg.norm(x); y=np.cross(z,x)*(-s)   # y: ke luar badan? 
    if y[0]*s>0: y=-y      # tapak tangan (+y tangan) ke arah badan
    zc=HP[:,2]; P=HP*SK; P[:,2]-=0; o=at-z*.070*SK*.55; o=at-z*(.052*SK)
    V=o+x*P[:,0:1]+y*P[:,1:2]+z*P[:,2:3]; f=HF if np.linalg.det(np.stack([x,y,z]))>0 else HF[:,::-1]; cat('tangan',s,'at',at.round(3),'hujung lama',hj.round(3),'baharu',V[np.argmax(HP[:,2])].round(3)); 
    # lanjutkan lengan ke dalam lengan baju
    tp=1-sm(.0,.045,HP[:,2]); fa=np.array([.276*s,.008,1.342]); pus=V[HP[:,2]<.012].mean(0); e=(fa-pus)/np.linalg.norm(fa-pus); V=pus+(V-pus)*(1-.22*tp)[:,None]+e*(tp*.030)[:,None]
    tr=cKDTree(q); dd,ii=tr.query(V,k=4); jj=np.nonzero(k)[0][ii]; WW=np.zeros((len(V),len(nm)))
    for a in range(4):
        for b_ in range(4): np.add.at(WW,(np.arange(len(V)),J[jj[:,a],b_]),W[jj[:,a],b_]/4)
    h=nm.index('hand.'+('L' if s>0 else 'R')); t=sm(.045,.085,HP[:,2])[:,None]; H1=np.zeros_like(WW); H1[:,h]=1; WW=WW*(1-t)+H1*t; return V,f,WW
def empat(WW): j=np.argsort(-WW,axis=1)[:,:4]; w=np.take_along_axis(WW,j,1); w/=w.sum(1,keepdims=True); j=np.where(w>0,j,0); return j,w
HV={s:letak_tangan(s) for s in (1,-1)}
buang=(lab==2)[F].all(1)|buang_t; kul_lama=(lab==2)
FB=F[~buang]
sisa=np.zeros(len(B),bool); sisa[FB]=True; sisa&=(lab==2)
for s_ in (1,-1):
    k=sisa&(B[:,0]*s_>0); fa=np.array([.276*s_,.008,1.342]); c0=HV[s_][0][HP[:,2]<.012].mean(0); e=(fa-c0)/np.linalg.norm(fa-c0); B[k]=c0+(B[k]-c0)*.55; B[k]+=e*(.030-((B[k]-c0)@e))[:,None]
# hujung lengan baju: bucu yang dikongsi dengan tangan lama dibawa ke dalam lengan
cat('segi tiga tangan lama dibuang',buang.sum())
# ---- muka dikecilkan
P,FS=m['P'],m['F']; tl=(abs(m['P0'][:,0])>.0605)&(m['P0'][:,1]>-.085); FS=FS[~tl[FS].any(1)]; u_=np.unique(FS); mp=np.full(len(P),-1); mp[u_]=np.arange(len(u_)); fp,ff=P[u_],mp[FS]
# buang bahagian dalam (rongga mulut, belakang mata) yang tidak nampak dari mana-mana arah hadapan
ct=fp[ff].mean(1); nn=np.cross(fp[ff[:,1]]-fp[ff[:,0]],fp[ff[:,2]]-fp[ff[:,0]]); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-15
eyb=[(m[k],m['F'+k]) for k in ('M0','M1')]; vv=[fp]+[a for a,_ in eyb]; oo=np.cumsum([0]+[len(a) for a in vv]); tt=np.concatenate([ff+oo[0],eyb[0][1]+oo[1],eyb[1][1]+oo[2]]); bf=BVHTree.FromPolygons([tuple(p) for p in np.concatenate(vv)],[tuple(int(i) for i in f) for f in tt])
nampak=np.zeros(len(ff),bool)
for az in (-80,-45,-15,15,45,80):
    for el in (-35,0,35):
        a,e=np.radians(az),np.radians(el); D=np.array([np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e)]); k=np.nonzero(~nampak&(nn@D>.02))[0]; vd=Vector(D)
        for q in k:
            if bf.ray_cast(Vector(ct[q]+nn[q]*.00015),vd,.12)[0] is None: nampak[q]=True
E3=np.zeros(len(fp),bool); E3[ff[nampak]]=True; ff=ff[E3[ff].any(1)]; u_=np.unique(ff); mp=np.full(len(fp),-1); mp[u_]=np.arange(len(u_)); fp,ff=fp[u_],mp[ff]; cat('muka nampak',len(ff))
FP,FF=kecilkan(fp,ff,13000); cat('muka',len(ff),'->',len(FF))
eP=[];eF=[]
for k in ('M0','M1'):
    V=m[k]; f=m['F'+k]; q=(V[f][:,:,1].max(1)<(V[:,1].min()+V[:,1].max())/2+.002); f=f[q]; u2=np.unique(f); r=np.full(len(V),-1); r[u2]=np.arange(len(u2)); V2,f2=kecilkan(V[u2],r[f],900); eP.append(V2); eF.append(f2)
KP,KF=m['K'],m['FK_']
# kelim bukaan muka: baris luar duduk tepat atas kain, tepi kain disorok di bawahnya
RIM=m['RIM']; kt_=m['tt']; uu=np.stack([np.cos(kt_),0*kt_,np.sin(kt_)],1); fk=TF[TP[TF][:,:,1].max(1)<0]; bs=BVHTree.FromPolygons([tuple(p) for p in TP],[tuple(int(i) for i in f) for f in fk]); br=[]
def baris(o):
    r=[]
    for p,u in zip(RIM,uu): q=p+u*o; h=bs.ray_cast(Vector((q[0],-1,q[2])),Vector((0,1,0)))[0]; r.append(h.y if h else p[1])
    r=np.array(r); r=np.min([np.roll(r,i) for i in range(-3,4)],0); k=np.exp(-(np.arange(-6,7)/2.6)**2); k/=k.sum(); return np.convolve(np.r_[r[-6:],r,r[:6]],k,'valid')
y0,y1=baris(.0085),baris(.0055); Y=RIM[:,1]
y2=baris(.0110); rows=[(.0100,y2+.0045),(.0104,y2-.0004),(.0096,y2-.0012),(.0070,(y0+y1)/2-.0018),(.0042,np.minimum(y1,Y)-.0022),(.0010,Y-.0022),(-.0018,Y-.0012),(-.0036,Y+.0012),(-.0040,Y+.0047),(-.0024,Y+.012),(.004,Y+.030)]
RP=np.concatenate([np.stack([RIM[:,0]+uu[:,0]*o,y,RIM[:,2]+uu[:,2]*o],1) for o,y in rows]); nt=len(RIM); q=np.array([[i*nt+j,i*nt+(j+1)%nt,(i+1)*nt+(j+1)%nt,(i+1)*nt+j] for i in range(len(rows)-1) for j in range(nt)]); RF=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
dk=cKDTree(RIM).query(TP)[0]; k=(TP[:,1]<-.05); TP[k,1]+=.0050*(1-sm(.0035,.0085,dk[k]))
# ---- bayang lipatan
semua=[(B,FB),(FP,FF),(RP,RF),(TP,TF)]+[(HV[s][0],HV[s][1]) for s in (1,-1)]; o=0; vv=[];tt=[]
for a,f in semua: vv.append(a); tt.append(f+o); o+=len(a)
vv=np.concatenate(vv); tt=np.concatenate(tt); bvh=BVHTree.FromPolygons([tuple(p) for p in vv],[tuple(int(i) for i in f) for f in tt])
NB=normal(B,F); w0,inv=kimpal(L['B']); AO=teduh(B[w0],NB[w0],bvh,36)[inv]; NR=normal(RP,RF); AR=teduh(RP,NR,bvh,36); dk=cKDTree(RIM).query(TP)[0]; kn=np.nonzero((dk<.060)&(TB>=0))[0]; tn=cKDTree(TP); dd_,ii_=tn.query(TP[kn],k=40); wn_=np.exp(-(dd_/.011)**2); NN_=(NT[ii_]*wn_[...,None]).sum(1); NN_/=np.linalg.norm(NN_,axis=1,keepdims=True); tq=(1-sm(.035,.060,dk[kn]))[:,None]; NT=NT.copy(); NT[kn]=NN_*tq+NT[kn]*(1-tq); NT/=np.linalg.norm(NT,axis=1,keepdims=True); AT=teduh(TP,NT,bvh,48); at_=(AT[ii_]*wn_).sum(1)/wn_.sum(1); AT[kn]=at_*tq[:,0]+AT[kn]*(1-tq[:,0]); NF=normal(FP,FF); AF=teduh(FP,NF,bvh,30,.10); NH={s:normal(HV[s][0],HV[s][1]) for s in HV}; AH=teduh(HV[1][0],NH[1],bvh,30,.08); cat('bayang',np.percentile(AO,[2,20,50,90]).round(2))
w0,inv=kimpal(L['B']); Gs=B[w0].copy(); cv=[]
for n_ in (8,40): 
    X=Gs.copy()
    for _ in range(n_): X=.5*X+.5*(LP@X)
    cv.append(((Gs-X)*NB[w0]).sum(1))
CV=np.stack(cv,1)[inv]; cat('lekuk',np.percentile(CV,[5,50,95],0).round(4).tolist())
np.savez('padu.npz',LIP=LIP[inv],TP=TP,TF=TF,TUV=TUV,TB=TB,NT=NT,AT=AT,TW=TW,TL=TL,lama_t=lama_t,CV=CV,B=B,FB=FB,F=F,NB=NB,AO=AO,lab=lab,UV=UV,J=J,W=W,RP=RP,RF=RF,NR=NR,AR=AR,FP=FP,FF=FF,NF=NF,AF=AF,H1=HV[1][0],H1F=HV[1][1],H1W=HV[1][2],H2=HV[-1][0],H2F=HV[-1][1],H2W=HV[-1][2],N1=NH[1],N2=NH[-1],AH=AH,HP=HP,HC=HC,eP0=eP[0],eP1=eP[1],eF0=eF[0],eF1=eF[1],KP=KP,KF=KF,nm=np.array(nm)); cat('siap')
