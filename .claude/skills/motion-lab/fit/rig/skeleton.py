"""Canonical skeleton math shared by the pose solver and GLB exporter.

World and bind coordinates are meters, right handed, +Y up, +Z toward camera.
Positive X is the character's anatomical left in a front-facing bind.
Rotations are local deltas from bind expressed in common bind axes.
Matrices act on column vectors. Identity local rotations reproduce the bind.
"""
from __future__ import annotations
import json
from pathlib import Path
import numpy as np

CONVENTIONS = dict(
    units="meters",
    axes="Right handed. +Y is up, +Z faces the viewer, +X is the character's left.",
    rotations="Local bind-frame delta matrices. Use columns. All identities give rest.",
    root="Absolute Hips position, including height above the floor.",
    skin="Linear blend skinning. Joint i acts as p = pos[i] + G[i] @ (v - joints[i]).",
    fk="G[i] = G[parent] @ rotations[i]; pos[i] = pos[parent] + G[parent] @ (joints[i] - joints[parent])",
)
def humanoid(fingers=False):
    """A strict Mixamo-compatible skeleton without zero-length end bones."""
    items = [("Hips",None),("Spine","Hips"),("Spine1","Spine"),("Spine2","Spine1"),("Neck","Spine2"),("Head","Neck")]
    for side in ("Left","Right"):
        for chain,start in [
            (["Shoulder","Arm","ForeArm","Hand"],"Spine2"),
            (["UpLeg","Leg","Foot","ToeBase"],"Hips")]:
            for joint in chain:
                items.append((side+joint,start))
                start=side+joint
    if fingers:
        for side in ("Left","Right"):
            for name in ("Thumb","Index","Middle","Ring","Pinky"):
                start = side+"Hand"
                for j in range(1,4):
                    bone = side+"Hand"+name+str(j)
                    items.append((bone,start))
                    start=bone
    names = [n for n,p in items]
    ids = {n:i for i,n in enumerate(names)}
    return names,np.asarray([ids[p] if p is not None else -1 for n,p in items],np.int32)

def check_skeleton(joints,parents,names=None):
    joints=np.asarray(joints)
    if joints.shape != (len(parents),3) or not np.isfinite(joints).all():
        raise ValueError("Expected finite joint positions in J x 3")
    if names is not None and (len(names)!=len(parents) or len(names)!=len(set(names))):
        raise ValueError("Expected one unique name per joint")
    for j,p in enumerate(parents):
        if (j==0 and p!=-1) or (j and not 0<=p<j):
            raise ValueError(f"Expected one topologically sorted hierarchy at {j}/{p}")

def fk(joints,parents,rotations,root=None):
    """Return posed joint locations and cumulative deltas, in bind-world axes."""
    check_skeleton(joints,parents)
    R=np.asarray(rotations)
    if R.shape[-3:]!=(len(joints),3,3): raise ValueError(f"Expected (..., {len(joints)}, 3, 3), got {R.shape}")
    j=np.asarray(joints)
    dtype=np.result_type(j,R,np.float32)
    P=np.empty(R.shape[:-1],dtype)
    G=np.empty(R.shape,dtype)
    P[...,0,:]=j[0] if root is None else root
    G[...,0,:,:]=R[...,0,:,:]
    for i,parent in enumerate(parents[1:],1):
        g=G[...,parent,:,:]
        P[...,i,:]=P[...,parent,:]+g@(j[i]-j[parent])
        G[...,i,:,:]=g@R[...,i,:,:]
    return P,G

def skin(vertices,joints,skin_index,skin_weight,positions,global_deltas):
    """Linear blend skinning for a full mesh or subsampled vertex correspondences."""
    P,G=positions,global_deltas
    v=np.asarray(vertices)
    dst=np.zeros(P.shape[:-2]+v.shape,np.result_type(P,G,v))
    t=P-np.einsum('...nij,nj->...ni',G,joints)
    for ids,w in zip(np.asarray(skin_index).T,np.asarray(skin_weight).T):
        active=w>1e-9
        ix=ids[active]
        dst[...,active,:]+=(np.einsum('...nij,nj->...ni',G[...,ix,:,:],v[active])+t[...,ix,:])*w[active,None]
    return dst

def normalize(v,eps=1e-10):
    n=np.linalg.norm(v,axis=-1,keepdims=True)
    return v/np.maximum(n,eps)

def frames(names,parents,joints,tips=None):
    """Global joint edit-bone frames. Local +Y tracks the next joint when possible."""
    check_skeleton(joints,parents,names)
    j=np.asarray(joints,dtype=np.float64)
    names=list(names)
    children=[[] for _ in names]
    for i,p in enumerate(parents):
        if p>=0:children[p].append(i)
    target={"Hips":"Spine","Spine2":"Neck"}
    for side in ("Left","Right"):
        target[side+"Hand"]=side+"HandMiddle1"
    F=np.empty((len(names),3,3))
    T=np.zeros_like(j)
    tips=tips or {}
    for i,n in enumerate(names):
        p=parents[i]
        t=None
        if n in tips:t=np.asarray(tips[n])
        elif target.get(n) in names:t=j[names.index(target[n])]
        elif children[i]:t=j[children[i][0]]
        elif p>=0:
            length=np.linalg.norm(j[i]-j[p])
            if n=="Head":t=j[i]+np.array([0,.19,0])
            elif n.endswith("ToeBase"):t=j[i]+np.array([0,0,.055])
            else:t=j[i]+normalize(j[i]-j[p])*max(.01,min(.083,length*.68))
        if t is None or np.linalg.norm(t-j[i])<1e-5:t=j[i]+np.array([0,.015,0])
        T[i]=t
        y=normalize(t-j[i])
        # Use a stable twist axis even at nearly straight thighs or fingers.
        if n.endswith(("Foot","ToeBase")):reference=np.array([0.,1.,0.])
        elif n=="Hips" or n.startswith("Spine") or n in ("Head","Neck"):reference=np.array([0.,0.,1.])
        elif p>=0:reference=F[p,:,2]
        else:reference=np.array([0.,0.,1.])
        if abs(np.dot(y,reference))>.98:reference=np.eye(3)[np.argmin(abs(y))]
        x=normalize(np.cross(y,reference))
        z=np.cross(x,y)
        F[i]=np.stack([x,y,z],axis=1)
    return F,T

def pack(out,rig,meta=None):
    out=Path(out)
    out.mkdir(exist_ok=True,parents=True)
    check_skeleton(rig["joints"],rig["parents"],rig["names"])
    r={}
    for k,v in rig.items():
        a=np.asarray(v)
        if a.dtype.kind=='f':a=a.astype(np.float32)
        if a.dtype.kind=='O':raise TypeError(k)
        r[k]=a
    np.savez_compressed(out/'rig.npz',**r)
    keys=('names','parents','joints','tips','joint_orient','landmark_names','landmark_bones','landmarks')
    profile={k:r[k].tolist() for k in keys if k in r}
    profile.update(conventions=CONVENTIONS,metadata=meta or {})
    (out/'rig.json').write_text(json.dumps(profile,indent=2),encoding='utf8')

def load(path):
    with np.load(path,allow_pickle=False) as f:
        return {k:f[k] for k in f.files}
