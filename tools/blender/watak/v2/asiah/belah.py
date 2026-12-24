"""Asingkan bahagian: 0 tudung/lain, 1 jubah, 2 kulit. Potongan graf: warna lama + lekuk cekung pada bentuk."""
import numpy as np,scipy.sparse as sp
from scipy.sparse.csgraph import maximum_flow,breadth_first_order,connected_components
L=np.load('lama.npz'); B,F,c,k=[L[x] for x in ('B','F','c','kulit')]; B=B.astype(float)
_,w0,inv=np.unique(np.round(B,6),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); G=B[w0]; Fw=inv[F]; ok=(Fw[:,0]!=Fw[:,1])&(Fw[:,1]!=Fw[:,2])&(Fw[:,2]!=Fw[:,0]); Fw=Fw[ok]; n=len(G); C=np.zeros((n,3)); q=np.zeros(n); np.add.at(C,inv,c); np.add.at(q,inv,1); C/=q[:,None]
N=np.cross(G[Fw[:,1]]-G[Fw[:,0]],G[Fw[:,2]]-G[Fw[:,0]]); NV=np.zeros((n,3)); [np.add.at(NV,Fw[:,i],N) for i in range(3)]; NV/=np.linalg.norm(NV,axis=1,keepdims=True)+1e-12
E=np.concatenate([Fw[:,[0,1]],Fw[:,[1,2]],Fw[:,[2,0]]]); E=np.unique(np.sort(E,1),axis=0); a,b=E.T; d=G[b]-G[a]; ln=np.linalg.norm(d,axis=1)+1e-9
cek=((NV[a]*d).sum(1)-(NV[b]*d).sum(1))/ln   # + = cekung (permukaan mencondong ke arah satu sama lain)
A=sp.coo_matrix((np.ones(2*len(E)),(np.r_[a,b],np.r_[b,a])),(n,n)).tocsr(); LP=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
lum=C.mean(1); sl=lum.copy()
for _ in range(6): sl=.5*sl+.5*(LP@sl)
kul=(C[:,0]-C[:,2]>.13)&(C[:,0]>.30)
def potong(u1,w):
    """u1>0 suka label 1"""
    S=n;T=n+1; cap=np.maximum((w*100),1).astype(np.int32); r=[a,b]; cc=[b,a]; v=[cap,cap]; p=np.nonzero(u1>0)[0]; m=np.nonzero(u1<0)[0]
    r+= [np.full(len(p),S),m]; cc+=[p,np.full(len(m),T)]; v+=[(u1[p]*100).astype(np.int32)+1,(-u1[m]*100).astype(np.int32)+1]
    M=sp.csr_matrix((np.concatenate(v),(np.concatenate(r),np.concatenate(cc))),(n+2,n+2)); f=maximum_flow(M,S,T); R=M-f.flow; R.data[R.data<0]=0; R.eliminate_zeros(); o=breadth_first_order(R,S,return_predecessors=False); l=np.zeros(n+2,bool); l[o]=True; return l[:n]
ck=cek.copy()
cv=np.zeros(n); np.maximum.at(cv,a,cek); np.maximum.at(cv,b,cek); w=8*np.exp(-np.maximum(cek,0)/.11)+.02; print('cekung',np.percentile(cek,[50,90,97,99,99.7]).round(2))
z=G[:,2]; u=np.clip((.30-sl)/.05,-1,1)*.10; u[z<.80]=4; u[(z>1.36)&(abs(G[:,0])<.2)]=-3; dl=(sl>.36)&~kul; u[dl]=-1.; u[z>1.62]=-4; u[kul]=0; u[(abs(G[:,0])>.27)&(z<1.24)]=3
lengan=(abs(G[:,0])>.24)&(z<1.33); 
jub=potong(u,w)
from scipy.spatial import cKDTree
for jr,k_ in ((.045,.06),(.025,.05)):   # halusi: sempadan ditarik ke lekuk cekung sebenar di bawah kelim
    e_=jub[a]!=jub[b]; ds=cKDTree((G[a[e_]]+G[b[e_]])/2).query(G)[0]; print('lekuk pada potongan',cek[e_].mean().round(3),e_.sum()); u3=np.where(jub,3.,-3.); u3[ds<jr]=0; u3[(ds<jr)&(sl<.16)]=.02; jub=potong(u3,ln/.012*(6*np.exp(-np.maximum(cek,0)/k_)+.03))
e_=jub[a]!=jub[b]; print('lekuk pada potongan',cek[e_].mean().round(3),e_.sum())
u2=np.where(kul,.12,-.12); u2[(z>1.17)|(z<.80)|(abs(G[:,0])<.25)]=-6; u2[(z<1.02)&(abs(G[:,0])>.38)&kul]=5; u2[(sl<.24)&~kul]=-1.5; kulit=potong(u2,w)
lab=np.where(kulit,2,np.where(jub,1,0)); print([(i,(lab==i).sum()) for i in range(3)]); 
for i in range(3):
    s=np.nonzero(lab==i)[0]; nc,cl=connected_components(A[s][:,s]); print(i,np.sort(np.bincount(cl))[::-1][:8])
np.savez('label.npz',lab=lab[inv],labw=lab,inv=inv,G=G,Fw=Fw,cek=cek,E=E)
