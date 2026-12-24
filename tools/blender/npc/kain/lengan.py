"""Lengan kaftan lebar sampai bawah siku, tergantung pada lengan. lengan.py out kaftan.npz kunci=nilai"""
import sys,time; from jahit import *
t0=time.time(); K=dict(h=.0095,atas=.60,bawah=.66,panjang=.40,fr=110)
for a in sys.argv[3:]: k,v=a.split('='); K[k]=float(v)
B=np.load('bahagian.npz'); g=lambda *n:[(B['V|'+k],B['F|'+k]) for k in n]; X=np.load(sys.argv[2])['X']; F=muka(X,True); T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); V=np.nan_to_num(X.reshape(-1,3),nan=-9)
at=X[...,2]>1.0; T1=T[(V[T][:,:,2]>.95).all(1)]
C=isi(kulit=g('Lengan','Lengan.001','Manset','Manset.001','Tangan','Tangan.001'),hull=[[(V,T1)]],tutup=5); M=Medan(jarak(C)); J=Pakaian(); R=[]
for sg in (-1,1):
    lv=B['V|Lengan'+('' if sg<0 else '.001')]; zs=np.linspace(1.30,.88,30); cen=np.array([lv[abs(lv[:,2]-z)<.02].mean(0) for z in zs]); cen[:,2]=zs; cen=nd.gaussian_filter1d(cen,2,axis=0,mode='nearest')
    nu=int(K['bawah']/K['h']); nv=int(K['panjang']/K['h'])+1; s=np.arange(nv)*K['h']; kl=K['atas']+(K['bawah']-K['atas'])*(s/s[-1])**.8; th=np.linspace(0,2*np.pi,nu,endpoint=False)
    # lubang lengan: dari pangkal leher (atas) ke ketiak (bawah), melekap di bahu
    Tp,Up=np.array([sg*.074,-.030,1.400]),np.array([sg*.150,-.025,1.200]); m=(Tp+Up)/2; e1=(Tp-Up)/2; r0=m+e1*np.cos(th)[:,None]+np.array([0,.090,0])*np.sin(th)[:,None]*(-1)
    r0=M.rapat(r0,.0045,40); r0=nd.gaussian_filter1d(r0,2,axis=0,mode='wrap'); L=np.linalg.norm(np.roll(r0,-1,0)-r0,axis=1).sum(); print('lubang lengan',round(L,3))
    f=garis(cen,200); ax=(cen[-1]-cen[0])/np.linalg.norm(cen[-1]-cen[0]); q1=np.array([ -ax[2]*sg*0+0,0,1.])-ax*ax[2]; q1/=np.linalg.norm(q1); q2=np.cross(ax,q1); q2=q2 if q2[1]*(-1)>0 else -q2
    c1=cen[0]+ax*K['panjang']*.93; E1=c1+(q1*np.cos(th)[:,None]+q2*np.sin(th)[:,None])*(kl[-1]/2/np.pi); E0=cen[0]+ax*.05+(q1*np.cos(th)[:,None]+q2*np.sin(th)[:,None])*.098
    t=(s/s[-1])[None,:,None]; P=np.where(t<.3,r0[:,None]*(1-t/.3)+E0[:,None]*t/.3,E0[:,None]*(1-(t-.3)/.7)+E1[:,None]*(t-.3)/.7); P[:,1:]=M.luar(P[:,1:],.007)
    kl=np.maximum(kl,L+(K['bawah']-L)*(s/s[-1])**.8)*1.0; k=J.tambah(P,np.broadcast_to(kl/nu,(nu,nv)),K['h'],balut=True,lentur=5e-5); R.append(k)
    for i in range(nu): J.pegang(J.id(k,i,0),0,99,[.05],[P[i,0]])
Q,_=J.lari('_'+sys.argv[1],M,int(K['fr']),sub=18,every=int(K['fr'])); np.savez(sys.argv[1],X=J.ambil(Q[-1],R[0]),XR=J.ambil(Q[-1],R[1])); print(round(time.time()-t0,1),'s')
