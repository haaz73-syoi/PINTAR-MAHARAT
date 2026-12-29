"""Read baked morph weights and sample a real skinned vertex stream."""
from pathlib import Path
import numpy as np
from skeleton import fk,skin,normalize,load
from rig_glb import GLB

class Shapes:
    def __init__(self,source):
        if isinstance(source,dict):
            data=source
        elif Path(source).suffix=='.npz':
            data=load(source)
        else:
            g=GLB(source)
            primitive=g.j['meshes'][0]['primitives'][0]
            targets=primitive['targets']
            anim=g.j['animations'][0]
            channel=next(c for c in anim['channels'] if c['target']['path']=='weights')
            weights=g.acc(anim['samplers'][channel['sampler']]['output']).reshape(-1,len(targets))
            values=[np.concatenate([g.acc(t[k]) for k in ('POSITION','NORMAL') if k in t],axis=-1) for t in targets]
            data={'weights':weights,'targets':np.stack(values)}
        self.weights=data['weights']
        self.targets=data['targets']
        if self.weights.shape[1]!=len(self.targets):raise ValueError('Shapes do not match scores')
    def delta(self,t,indices=None):
        src=self.targets if indices is None else self.targets[:,indices]
        return np.tensordot(self.weights[t],src,axes=1)
    def bind(self,s,t,indices=None):
        ids=slice(None) if indices is None else indices
        d=self.delta(t,indices)
        v=s['vertices'][ids]+d[:,:3]
        n=s['normals'][ids]
        if d.shape[-1]>=6:n=normalize(n+d[:,3:6])
        return v,n
    def pose(self,s,m,t,indices=None):
        ids=slice(None) if indices is None else indices
        v,n=self.bind(s,t,indices)
        P,G=fk(s['joints'],s['parents'],m['rotations'][t],m['root'][t])
        I=s['skin_index'][ids];W=s['skin_weight'][ids]
        vertices=skin(v,s['joints'],I,W,P,G)
        normals=np.zeros_like(n)
        for j in range(I.shape[1]):
            normals+=np.einsum('nij,nj->ni',G[I[:,j]],n)*W[:,j,None]
        return vertices,normalize(normals),P,G
if __name__=='__main__':
    import sys
    for f in sys.argv[1:]:
        p=Path('trial')/f
        shape=Shapes(p.with_suffix('.shapes.npz'))
        embedded=Shapes(p.with_suffix('.glb'))
        print(f,'frames',len(shape.weights),'targets',shape.targets.shape)
        assert np.max(abs(shape.weights-embedded.weights))<1e-6
        assert np.max(abs(shape.targets-embedded.targets))<1e-6
        print('NPZ and GLB agree to float precision')
