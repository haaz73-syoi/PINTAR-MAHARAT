"""Peringkat kedua: kain yang sama, grid dua kali lebih halus, supaya lipatan kecil terbentuk."""
import sys; nm,src=sys.argv[1:3]; ex=[a for a in sys.argv[3:]]
sys.argv=['x',nm]+[a for a in ex]
from lilit import *
from scipy.ndimage import map_coordinates
d=np.load(src); nu0,nv0,h0=int(d['nu']),int(d['nv']),float(d['h']); P0=d['P'][-1].reshape(nu0,nv0,3).astype(float)
nu2,nv2=nu0*2-1,nv0*2-1; ii,jj=np.meshgrid(np.arange(nu2)/2,np.arange(nv2)/2,indexing='ij')
X=np.stack([map_coordinates(P0[...,k],[ii,jj],order=3,mode='nearest') for k in range(3)],2); X+=np.random.default_rng(5).normal(0,1.5e-4,X.shape)
h2=h0/2; nr2=int(d['nr'])*2; s2=(np.arange(nu2)-nr2)*h2
import lilit; lilit.nv=nv2; ID2=lambda i,j:i*nv2+j
G2=[]
for i in range(nu2):
    g=tepi(s2[i]) if abs(s2[i])<=half+.018 else None
    if g is not None: G2.append((ID2(i,0),0,99,[.08],[g]))
iu2=int(d['iu'])*2
for j in js[int(K.get('pj',1))::int(K.get('pl',2))]: G2.append((ID2(iu2,j*2),0,99,[.05],[X[iu2,j*2]]))
fr=int(K.get('fr',72)); lebih=K.get('lebih',1.012)
write(nm+'.m',X,np.zeros_like(X),nu2,nv2,fr,int(K.get('sub2',22)),12,h2*lebih,K.get('th2',.0038),K.get('sk2',.0032),0,G2,st=1e-7,sh=K.get('sh2',1.5e-5),be=K.get('be2',4e-5))
P,V_=run(nm+'.m',nm+'.k',nu2*nv2,fr,12); np.savez(nm,P=P,V=V_,nu=nu2,nv=nv2,h=h2,nr=nr2,iu=iu2,half=half); print('halus',nu2,nv2,'dalam badan',(field(P[-1])<0).sum())
