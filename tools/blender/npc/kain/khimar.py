"""Khimar labuh sampai lutut dan purdah, dua kain dalam satu simulasi. khimar.py out badan.npz h [awal.npz] kunci=nilai"""
import sys,time; from jahit import *
t0=time.time(); nama,bf,h=sys.argv[1],sys.argv[2],float(sys.argv[3]); awal=[a for a in sys.argv[4:] if '=' not in a]; K=dict(S=1.14,W=1.26,PW=.175,PL=.44,fr=260)
for a in sys.argv[4:]:
    if '=' in a: k,v=a.split('='); K[k]=float(v)
d=np.load(bf); M=Medan(d['sd'])
# tepi depan khimar: dahi -> pelipis -> pipi (separuh kanan, dicerminkan)
q=np.array([[0,-.20,1.580],[.030,-.19,1.578],[.056,-.17,1.568],[.076,-.13,1.546],[.080,-.115,1.515],[.074,-.125,1.470],[.064,-.135,1.425]])
q=M.rapat(garis(q,60),.0115,60,True); q=garis(nd.gaussian_filter1d(q,4,axis=0,mode='nearest'),200); q[0,0]=0; Lq=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))])
def tepi(s): a=min(abs(s),Lq[-1]); r=np.array([np.interp(a,Lq,q[:,k]) for k in range(3)]); r[0]*=np.sign(s) or 1; return r
nu=2*int(round(K['S']/h))+1; nv=int(round(K['W']/h))+1; s=(np.arange(nu)-nu//2)*h; v=np.arange(nv)*h; S,V=np.meshgrid(s,v,indexing='ij')
vm=K['W']-(K['W']-.52)*(abs(s)/K['S'])**3; V=V/K['W']*vm[:,None]; pola=np.stack([S,V],2); rv=np.repeat(vm[:,None]/(nv-1),nv,1)
J=Pakaian()
def besar(P,nu,nv):
    P=P.copy(); bad=np.isnan(P[...,0]); ix=nd.distance_transform_edt(bad,return_distances=False,return_indices=True); P=P[tuple(ix)]; a,b=np.meshgrid(np.linspace(0,P.shape[0]-1,nu),np.linspace(0,P.shape[1]-1,nv),indexing='ij'); return np.stack([nd.map_coordinates(P[...,k],[a,b],order=3,mode='nearest') for k in range(3)],2)
A=np.load(awal[0]) if awal else None
X=np.stack([S,-.150+V,0*S+1.690],2) if A is None else besar(A['X'],nu,nv)
c=J.tambah(X,h,rv,pola=pola,lentur=5e-5)
# purdah: tergantung dari batang hidung, bawah mata
pw=int(round(K['PW']/h)); pn=2*pw+1; KP=K.get('kembang',1.30); pm=int(round(K['PL']/h))+1; e=np.array([[0,-.22,1.517],[.03,-.19,1.512],[.055,-.15,1.510],[.075,-.10,1.513],[.086,-.05,1.520],[.092,.0,1.530]]); e=garis(np.concatenate([e[:0:-1]*[-1,1,1],e]),400); e=M.rapat(e,.0045,60,True); e=nd.gaussian_filter1d(e,10,axis=0,mode='nearest'); L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(e,axis=0),axis=1))]); L-=L[-1]/2
ps=(np.arange(pn)-pw)*h/KP; at=np.stack([np.interp(ps,L,e[:,k]) for k in range(3)],1); rad=at*[1,1,0]-[0,-.03,0]; rad/=np.linalg.norm(rad,axis=1,keepdims=True); pv=np.arange(pm)*h
P=at[:,None]+rad[:,None]*np.minimum(pv*.9,.055)[None,:,None]-np.array([0,0,1])*np.sqrt(np.clip(pv**2-np.minimum(pv*.9,.055)**2,0,None))[None,:,None]
if A is not None: P=besar(A['XP'],pn,pm)
p=J.tambah(P,h,h,lentur=5e-5)
for i in range(pn): J.pegang(J.id(p,i,0),0,99,[.05],[at[i]])
for i in range(nu):
    if abs(s[i])<=Lq[-1]:
        g=tepi(s[i]); k=min(1,abs(s[i])/.10)
        if A is None: J.pegang(J.id(c,i,0),0,99,[.5,1.0],[g+[np.sign(s[i])*.10*k,.02*k-.02*(1-k),.05*(1-k)+.02],g])
        else: J.pegang(J.id(c,i,0),0,99,[.05],[g])
if A is None:
    for ss,pt in ((.30,(.058,-.185,1.345)),(.36,(.058,-.19,1.29)),(.52,(.062,-.21,1.14)),(.70,(.080,-.22,.97))):
        for sg in (-1,1):
            i=int(np.argmin(abs(s-sg*ss))); J.pegang(J.id(c,i,0),.2,2.3,[1.2,1.8],[np.array(pt)*[sg*2.2,1.25,1]+[0,0,.05],np.array(pt)*[sg,1,1]])
R,Vv=J.lari('_'+nama,M,int(K['fr']),sub=int(K.get('sub',20)),every=int(K['fr']),thick=.0065 if h>.008 else .0045,skin=.005 if h>.008 else .004)
Xc,Xp=J.ambil(R[-1],c),J.ambil(R[-1],p); print('dalam badan',int((M(R[-1])<0).sum()),'z min',np.nanmin(Xc[...,2]).round(2),round(time.time()-t0,1),'s')
# jalur dahi (anak tudung): mengikut kepala, tepi bawah di atas kening
a_=np.radians(np.linspace(-105,105,91)); w=np.clip((abs(np.degrees(a_))-40)/24,0,1); w=w*w*(3-2*w); z0=1.557-.062*w; z1=1.628
Xa=np.stack([np.stack([.10*np.sin(a_),-.03-.13*np.cos(a_),z0+t*(z1-z0)],1) for t in np.linspace(0,1,16)],1); Xa=M.rapat(Xa,.0034,60,True); Xa=nd.gaussian_filter1d(Xa,1.5,axis=0,mode='nearest')
np.savez(nama,X=Xc,XP=Xp,XA=Xa,h=h)
