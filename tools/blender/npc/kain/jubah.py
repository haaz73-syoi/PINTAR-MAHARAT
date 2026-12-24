"""Jubah longgar yang dijahit sebagai tiub dari leher ke buku lali dan jatuh sendiri. jubah.py out kunci=nilai ..."""
import sys,time; from jahit import *
t0=time.time(); K=dict(h=.0095,hem=2.3,bawah=.035,ease=1.06,fr=170,lentur=5e-5,skin=.004,belah=0)
for a in sys.argv[2:]:
    k,v=a.split('='); K[k]=v if k=='lapis' else float(v)
B=np.load('bahagian.npz'); g=lambda *n:[(B['V|'+k],B['F|'+k]) for k in n]
X_,Y_,Z_=grid_axes(); zz=Z_[None,None]
jub=g('Jubah • lipatan penuh')[0]; atas=jub[1][jub[0][jub[1]][:,:,2].min(1)>.98]
t=np.clip((zz-.10)/.90,0,1); a=.125+.050*np.sin(np.clip(t,0,1)*np.pi*.62); b=.095+.040*np.sin(np.clip(t,0,1)*np.pi*.62)
form=((X_[:,None,None]/a)**2+((Y_[None,:,None]-.005)/b)**2<1)&(zz>.10)&(zz<1.02)
lap=[]
if 'lapis' in K: XL=np.load(K['lapis'])['X']; FL=muka(XL,True); lap=[(XL.reshape(-1,3),np.concatenate([FL[:,[0,1,2]],FL[:,[0,2,3]]]))]
C=isi(kulit=lap,hull=[[(jub[0],atas)],g('Kolar'),g('Wajah dan leher','Kopiah'),g('Kasut kulit'),g('Kasut kulit.001')],extra=form,tutup=4); M=Medan(jarak(C,1.6)); print('medan',round(time.time()-t0,1))
nu=int(K['hem']/K['h']); th=np.linspace(0,2*np.pi,nu,endpoint=False)+np.pi/2   # jahitan belakang
q=np.stack([.066*np.cos(th),-.030+.064*np.sin(th),0*th+1.402],1); q=M.luar(q,.006); P=[q]; g_=.0075; ds=K['h']
while P[-1][:,2].mean()>K['bawah'] and len(P)<400:
    q=P[-1]; rad=q*[1,1,0]-[0,-.005,0]; rad/=np.linalg.norm(rad,axis=1,keepdims=True); w=np.array([0,0,-1.])+rad*.42*np.clip((q[:,2:]-1.0)/.4,0,1)+rad*.16*np.clip((1.0-q[:,2:])/.3,0,1)
    d=M(q)[:,None]; n=M.arah(q); k=np.clip((.016-d)/.008,0,1)*np.clip(-(w*n).sum(1,keepdims=True)*50,0,1); w=w-n*(w*n).sum(1,keepdims=True)*k; w/=np.linalg.norm(w,axis=1,keepdims=True); q=M.luar(q+w*ds,g_,3); P.append(q)
P=np.stack(P,1); nv=P.shape[1]; L=np.linalg.norm(np.roll(P,-1,0)-P,axis=2).sum(0); s=np.arange(nv)*ds; L=nd.gaussian_filter1d(L,3); dada=int(np.argmax(P[:,:,2].mean(0)<1.16)); keliling=np.maximum.accumulate(L*1.02); flare=L[dada]*K['ease']+(K['hem']-L[dada]*K['ease'])*np.clip((s-s[dada])/(s[-1]-s[dada]),0,1)
keliling=np.where(np.arange(nv)<dada,np.minimum(keliling,flare[dada]),flare); keliling=nd.gaussian_filter1d(keliling,4); print('keliling leher %.2f dada %.2f kelim %.2f'%(keliling[0],keliling[dada],keliling[-1]),nu,nv)
J=Pakaian(); mk=np.ones((nu,nv),bool)
if K['belah']:   # belahan sisi dari peha ke bawah
    ang=(th-np.pi/2)%(2*np.pi)
    for a0 in (np.pi/2,3*np.pi/2): c0=int(np.argmin(abs(ang-a0))); mk[[c0,(c0+1)%nu],int(np.argmax(P[:,:,2].mean(0)<K['belah'])):]=False
J.tambah(P,np.broadcast_to(keliling/nu,(nu,nv)),ds,mk,balut=True,lentur=K['lentur'])
for i in range(nu): J.pegang(J.id(0,i,0),0,99,[.05],[P[i,0]])
R,V=J.lari('_'+sys.argv[1],M,int(K['fr']),sub=16,every=int(K['fr']),skin=K['skin']); X=J.ambil(R[-1],0); print('z min',np.nanmin(X[...,2]).round(3),round(time.time()-t0,1),'s')
# keliman rata: setiap lajur dipotong pada ketinggian yang sama
Y=np.empty_like(X); potong=[]
for i in range(nu):
    z=X[i,:,2]; e=np.argmax(z<K['bawah']) or nv-1; f=e-1+(z[e-1]-K['bawah'])/max(z[e-1]-z[e],1e-6); f=f if f==f else np.nan; potong.append(f); t=np.linspace(0,f,nv); Y[i]=nd.map_coordinates(X[i],[np.repeat(t[:,None],3,1),np.tile(np.arange(3),(nv,1))],order=1) if f==f else np.where(np.arange(nv)[:,None]/(nv-1)*np.nanmean(potong)<(~np.isnan(z)).sum()-1,X[i][np.minimum((np.arange(nv)/(nv-1)*np.nanmean(potong)).astype(int),nv-1)],np.nan)
f=float(np.nanmean(potong)); print('panjang',round(f*ds,2)); np.savez(sys.argv[1],X=Y,ru=np.interp(np.linspace(0,f,nv),np.arange(nv),keliling/nu),ds=ds*f/(nv-1))
