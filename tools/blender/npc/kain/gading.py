"""Tudung gading: bingkai muka, dililit sekali di leher, dua hujung jatuh di depan. gading.py out badan.npz kunci=nilai"""
import sys,os,time; t0=time.time(); nama,bf=sys.argv[1:3]; awal=[a for a in sys.argv[3:] if '=' not in a]; ex=[a for a in sys.argv[3:] if '=' in a]
os.environ['BADAN']=bf; sys.argv=['x',nama,'W=.62','kanan=.20','silang=.2','ekor=.2']
import lilit as Q; from jahit import *
K=dict(h=.0085,W=.47,kanan=.50,lilit=.50,ekor=.46,fr=360)
for a in ex: k,v=a.split('='); K[k]=float(v)
h=K['h']; half=Q.half; sd=np.load(bf)['sd']
k_=1 if not awal else .93
if True:
    x_,y_,z_=grid_axes(); q=np.sqrt((x_[:,None,None]/(.056*k_))**2+((y_[None,:,None]+.135)/(.085*k_))**2+((z_[None,None]-1.505)/(.066*k_))**2); sd=np.minimum(sd,((q-1)*.056).astype(np.float32))
M=Medan(sd); nr=int((half+K['kanan'])/h); nl=int((half+K['lilit']+K['ekor'])/h); nu,nv=nr+nl+1,int(K['W']/h)+1; s=(np.arange(nu)-nr)*h; v=np.arange(nv)*h
if awal:   # peringkat halus: sambung dari kain kasar
    A=np.load(awal[0]); P0=A['X']; h0=float(A['h']); ai=(s/h0+int(A['nr'])); aj=v/h0; a,b=np.meshgrid(np.clip(ai,0,P0.shape[0]-1),np.clip(aj,0,P0.shape[1]-1),indexing='ij'); X=np.stack([nd.map_coordinates(P0[...,k],[a,b],order=3,mode='nearest') for k in range(3)],2)
    J=Pakaian(); J.tambah(X,h*K.get('lebih',1.012),h*K.get('lebih',1.012),lentur=3e-5,tebal=.004)
    for i in range(nu):
        g=Q.tepi(s[i]) if abs(s[i])<=half+.018 else None
        if g is not None: J.pegang(J.id(0,i,0),0,99,[.08],[g])
    for d in (.10,.30,.40,.58): i=nr+int((half+d*K['lilit']/.50)/h); [J.pegang(J.id(0,i,j),0,99,[.05],[X[i,j]]) for j in range(4,nv-1,int(.12/h))]
    R,V=J.lari('_'+nama,M,int(K.get('fr2',50)),sub=30,every=int(K.get('fr2',50)),thick=.0036,skin=.0030); X=J.ambil(R[-1],0); print('halus: dalam badan',int((M(X)<0).sum()),round(time.time()-t0,1),'s'); np.savez(nama,X=X,h=h,nr=nr,half=half); sys.exit()
X=np.stack(np.broadcast_arrays(s[:,None],-.125+v[None],1.690+0*v[None]),2).astype(float); J=Pakaian(); J.tambah(X,h,h,lentur=4e-5)
for i in range(nu):
    g=Q.tepi(s[i]) if abs(s[i])<=half+.03 else None
    if g is not None: sg=np.sign(s[i]); k=min(1,abs(s[i])/.10); J.pegang(J.id(0,i,0),0,99,[.45,.95],[g+np.array([sg*.09*k,.03*k-.012*(1-k),.05*(1-k)+.015]),g])
ii=[i for i in range(nu) if abs(s[i])<=half-.01]; T2=Q.soft(np.array([Q.dalam_tepi(s[i],2*h) for i in ii]),2,False)
for i,g in zip(ii,T2): k=min(1,abs(s[i])/.10); J.pegang(J.id(0,i,2),0,99,[.45,.95],[g+np.array([np.sign(s[i])*.09*k,.035*k,.05*(1-k)+.02]),g])
# leher: jarak dari paksi, supaya lilitan berada tepat di luar badan
def leher(sud,z,g):   # sud: 0 = depan, + = ke kanan badan (x negatif)
    a=np.radians(sud); d=np.array([-np.sin(a),-np.cos(a),0]); r=np.arange(.03,.30,.001); q=np.array([0,-.030,z])+d*r[:,None]; f=M(q); return q[np.nonzero(f<g)[0][-1]+1] if (f<g).any() else q[0]
st=[(.10,45,1.0),(.20,95,1.6),(.30,150,2.1),(.40,-150,2.6),(.50,-95,3.0),(.58,-38,3.3)]   # jarak selepas dagu, sudut akhir, masa mula
R0=.34
for n,(d,sud,tm) in enumerate(st):
    i=nr+int((half+d*K['lilit']/.50)/h); akhir=sud if sud>0 else 360+sud
    for m,j in enumerate(range(2,nv-1,max(1,int(.095/h)))):
        f=j/(nv-1); z=1.408-.085*f; g=.010+.007*(n>=3)+.004*(m%2); T=[];Pt=[]; a0=20
        for q,a in enumerate(np.arange(a0,akhir,40)): T.append(1.05+.30*q+.03*n); rr=R0; b=np.radians(a); naik=np.clip((a-60)/60,0,1); Pt.append(np.array([-np.sin(b)*rr,-.03-np.cos(b)*rr,z-.075+.115*naik]))
        T.append(T[-1]+.55); Pt.append(leher(sud,z,g)); J.pegang(J.id(0,i,j),1.0,99,T,Pt)
i=nu-1
for j in (0,nv//2,nv-1):
    T=[];Pt=[]
    for q,a in enumerate(np.arange(10,325,40)): b=np.radians(a); T.append(1.0+.30*q); rr=.62-.02*q; Pt.append(np.array([-np.sin(b)*rr,-.03-np.cos(b)*rr,1.30-.15*j/nv+.10*np.clip((a-60)/60,0,1)]))
    T.append(T[-1]+.5); Pt.append(np.array([.050+.05*j/nv,-.25,.98])); J.pegang(J.id(0,i,j),.95,T[-1],T,Pt)
# hujung kanan: jatuh lurus di depan bahu kanan
i=nr-int((half+.16)/h)
for j in range(2,nv-1,int(.075/h)): f=j/(nv-1); J.pegang(J.id(0,i,j),1.0,4.6,[1.6,2.2],[np.array([-.13,-.26,1.36]),np.array([-.062-.052*f,-.172-.010*(j//int(.12/h)%2),1.30])])
R,V=J.lari('_'+nama,M,int(K['fr']),sub=20,every=int(K.get('every',K['fr'])),thick=.0055,skin=.004); X=J.ambil(R[-1],0); print('dalam badan',int((M(X)<0).sum()),round(time.time()-t0,1),'s'); np.savez(nama,X=X,h=h,nr=nr,half=half)
