import numpy as np,io
from glb import G
from PIL import Image
g=G('lama.glb'); p=g.j['meshes'][0]['primitives'][0]; at=p['attributes']; print({k:g.a(v).dtype for k,v in at.items()}, [n.get('name') for n in g.j['nodes']][:40]); print('anim',[(a['name'],len(a['channels'])) for a in g.j['animations']],'mat',g.j['materials'],g.j['nodes'][[i for i,n in enumerate(g.j['nodes']) if 'mesh' in n][0]])
P=g.a(at['POSITION']); UV=g.a(at['TEXCOORD_0']); J=g.a(at['JOINTS_0']); W=g.a(at['WEIGHTS_0']).astype(float); F=g.a(p['indices']).reshape(-1,3); W/=W.sum(1,keepdims=True)
im=Image.open(io.BytesIO(g.img(0))).convert('RGB'); im.save('tekstur-lama.png'); T=np.asarray(im).astype(float)/255; H,Wd=T.shape[:2]
B=np.stack([P[:,0],-P[:,2],P[:,1]],1)  # ruang Blender
c=T[np.clip((UV[:,1]*H).astype(int),0,H-1),np.clip((UV[:,0]*Wd).astype(int),0,Wd-1)]
kulit=(c[:,0]-c[:,2]>.13)&(c[:,0]>.30); muka=kulit&(B[:,2]>1.7)&(B[:,1]<0); print('kulit',muka.sum(),'x',B[muka,0].min(),B[muka,0].max(),'z',B[muka,2].min(),B[muka,2].max(),'y',B[muka,1].min(),B[muka,1].max())
nm=[g.j['nodes'][k]['name'] for k in g.j['skins'][0]['joints']]
s=(B[:,2]>1.6); w=np.zeros(len(nm)); np.add.at(w,J[s],W[s]); print('berat kepala',[(nm[k],round(w[k])) for k in np.argsort(-w)[:6]]); m=muka; w=np.zeros(len(nm)); np.add.at(w,J[m],W[m]); print('berat muka',[(nm[k],round(w[k])) for k in np.argsort(-w)[:4]])
C=np.array([0,1.852]); d=B[:,[0,2]]-C; th=np.arctan2(d[:,1],d[:,0]); r=np.hypot(d[:,0],d[:,1])
for a in np.arange(-180,180,20):
    q=muka&(abs((np.degrees(th)-a+180)%360-180)<8); print(a,q.sum(),'r95 %.4f'%np.percentile(r[q],96), 'y tepi %.3f'%B[q][np.argsort(-r[q])[:6],1].mean())
for z in (1.97,1.94,1.90,1.872,1.85,1.822,1.794,1.77,1.75):
    q=(abs(B[:,2]-z)<.006)&(B[:,1]<0); print('z',z,[ (x, round(B[q&(abs(abs(B[:,0])-x)<.006),1].min(),3) if (q&(abs(abs(B[:,0])-x)<.006)).any() else None) for x in (0,.02,.04,.06,.075,.09)])
np.savez('lama.npz',B=B,UV=UV,J=J,W=W,F=F,c=c,kulit=kulit)
