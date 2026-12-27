"""Self-contained GLB v2 reader, deterministic rig export and animation baking.

Only numpy is needed for writing a clip. Mesh preparation uses Pillow. Skeleton
logic lives in skeleton.py. Geometry buffers and PBR textures are never
rasterized into video. All clips animate one real armature.
"""
from __future__ import annotations
from pathlib import Path
import sys,struct,json,io,copy,base64
import numpy as np
from skeleton import normalize,check_skeleton,frames,load
DT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
SIZE={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4,"MAT4":16}
def q_to_matrix(q):
    x,y,z,w=np.moveaxis(normalize(np.asarray(q,float)),-1,0)
    return np.stack([
      np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],-1),
      np.stack([2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],-1),
      np.stack([2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1)
    ],-2)

def matrix_to_q(r):
    """Orthogonal inputs, output normalized xyzw quaternions without sign continuity."""
    r=np.asarray(r,dtype=np.float64)
    if r.shape[-2:]!=(3,3) or not np.all(np.isfinite(r)):raise ValueError("Invalid rotations")
    flat=r.reshape(-1,3,3)
    x,y,z=flat[:,0,0],flat[:,1,1],flat[:,2,2]
    pick=np.stack([1+x-y-z,1-x+y-z,1-x-y+z,1+x+y+z],axis=-1).argmax(-1)
    q=np.zeros((len(flat),4))
    for i in range(4):
        mask=pick==i
        m=flat[mask]
        if not len(m):continue
        if i==3:
            q[mask,3]=1+m.trace(axis1=1,axis2=2)
            for a in range(3):
                b,c=(a+1)%3,(a+2)%3
                q[mask,a]=m[:,c,b]-m[:,b,c]
        else:
            j,k=(i+1)%3,(i+2)%3
            q[mask,i]=1+m[:,i,i]-m[:,j,j]-m[:,k,k]
            q[mask,j]=m[:,i,j]+m[:,j,i]
            q[mask,k]=m[:,i,k]+m[:,k,i]
            q[mask,3]=m[:,k,j]-m[:,j,k]
    return normalize(q).reshape(r.shape[:-2]+(4,))

def rotation_continuity(q):
    q=normalize(np.array(q,dtype=float,copy=True))
    flips=((q[1:]*q[:-1]).sum(-1)<0)
    q[1:]*=np.where(flips,-1,1).cumprod(axis=0)[...,None]
    return q

def local_transform(n):
    if "matrix" in n:return np.asarray(n["matrix"],float).reshape((4,4)).T
    m=np.eye(4)
    if "rotation" in n:m[:3,:3]=q_to_matrix(n["rotation"])
    if "scale" in n:m[:3,:3]*=np.asarray(n["scale"])[None,:]
    if "translation" in n:m[:3,3]=n["translation"]
    return m

class GLB:
    def __init__(self,path=None):
        self.j={"asset":{"version":"2.0","generator":"Motion Lab / rig_glb.py"},"accessors":[],"bufferViews":[],"nodes":[],"buffers":[]}
        self.bin=bytearray()
        if path is None:return
        self.path=Path(path)
        raw=self.path.read_bytes()
        if raw[:4]!=b'glTF' or struct.unpack('<I',raw[4:8])[0]!=2:raise ValueError("Expected GLB version 2")
        p=12
        while p+8<=len(raw):
            length,kind=struct.unpack('<I4s',raw[p:p+8])
            chunk=raw[p+8:p+8+length]
            if kind==b'JSON':self.j=json.loads(chunk.decode('utf8').strip('\x00 '))
            if kind==b'BIN\0':self.bin=bytearray(chunk)
            p+=8+length
        if len(self.j.get("buffers",[]))>1:raise ValueError("Multiple backing buffers not supported")

    def write(self,path):
        self.j["buffers"]=[{"byteLength":len(self.bin)}]
        js=json.dumps(self.j,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode('utf8')
        js+=b' '*(-len(js)%4)
        buf=self.bin+b'\0'*(-len(self.bin)%4)
        path=Path(path)
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('wb') as f:
            f.write(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON'))
            f.write(js)
            f.write(struct.pack('<I4s',len(buf),b'BIN\0'))
            f.write(buf)
        return path

    def view(self,i):
        v=self.j['bufferViews'][i]
        p=v.get("byteOffset",0)
        return bytes(self.bin[p:p+v["byteLength"]])

    def acc(self,i):
        a=self.j['accessors'][int(i)]
        if 'sparse' in a:raise ValueError("Sparse accessor unsupported")
        n,k=a["count"],SIZE[a["type"]]
        dt=np.dtype(DT[a["componentType"]])
        if "bufferView" not in a:return np.zeros((n,k),dt)
        v=self.j['bufferViews'][a['bufferView']]
        offset=a.get('byteOffset',0)+v.get('byteOffset',0)
        arr=np.ndarray((n,k),dt,self.bin,offset=offset,strides=(v.get('byteStride',k*dt.itemsize),dt.itemsize)).copy()
        if a.get('normalized',False) and dt.kind in 'iu':
            arr=np.maximum(-1.,arr.astype(np.float64)/np.iinfo(dt).max)
        if a['type']=='MAT4':return arr.reshape(-1,4,4).transpose(0,2,1)
        if a['type']=='SCALAR':return arr[:,0]
        return arr

    def image(self,i):
        im=self.j['images'][i]
        if 'bufferView' in im:return self.view(im['bufferView'])
        uri=im.get('uri','')
        if uri.startswith('data:'):return base64.b64decode(uri.split(',')[1])
        raise ValueError("External image reference not allowed")

    def worlds(self,nodes=None):
        ns=self.j["nodes"] if nodes is None else nodes
        m=np.empty((len(ns),4,4))
        parent=np.full(len(ns),-1,np.int32)
        for i,n in enumerate(ns):
            for c in n.get("children",[]):parent[c]=i
        seen=set()
        def walk(i,x):
            if i in seen:raise ValueError("Cycle in node graph")
            seen.add(i)
            m[i]=x@local_transform(ns[i])
            for c in ns[i].get("children",[]):walk(c,m[i])
        for i in np.flatnonzero(parent<0):walk(i,np.eye(4))
        if len(seen)!=len(ns):raise ValueError("Unreachable nodes")
        return m,parent

    def add_view(self,raw,target=None):
        self.bin+=b'\0'*(-len(self.bin)%4)
        v={"buffer":0,"byteOffset":len(self.bin),"byteLength":len(raw)}
        if target is not None:v['target']=target
        self.bin+=raw
        self.j['bufferViews'].append(v)
        return len(self.j['bufferViews'])-1

    def add(self,arr,kind='VEC3',component=5126,target=None,bounds=False):
        x=np.asarray(arr,dtype=DT[component])
        if kind=='MAT4':x=x.transpose(0,2,1)
        x=x.reshape(-1,SIZE[kind])
        if not len(x) or (x.dtype.kind=='f' and not np.isfinite(x).all()):raise ValueError("Empty or non-finite accessor")
        a={"bufferView":self.add_view(x.tobytes(order='C'),target),"componentType":component,"type":kind,"count":len(x)}
        if bounds:
            a['min']=x.min(0).tolist();a['max']=x.max(0).tolist()
        self.j['accessors'].append(a)
        return len(self.j['accessors'])-1

    def copy_appearance(self,src):
        """Preserve GLB PBR, UV sets, samplers and embedded images. Expand WebP to PNG."""
        for name in ('materials','textures','samplers'):
            if name in src.j:self.j[name]=copy.deepcopy(src.j[name])
        for tex in self.j.get('textures',[]):
            ext=tex.get('extensions',{})
            if 'EXT_texture_webp' in ext:
                tex['source']=ext['EXT_texture_webp']['source']
                del ext['EXT_texture_webp']
            if not ext:tex.pop('extensions',None)
        for i,im in enumerate(src.j.get('images',[])):
            raw=src.image(i)
            mime=im.get('mimeType','')
            if mime not in ('image/jpeg','image/png'):
                from PIL import Image
                p=io.BytesIO();Image.open(io.BytesIO(raw)).save(p,format='PNG');raw=p.getvalue();mime='image/png'
            self.j.setdefault('images',[]).append({'name':f'Texture_{i:02d}','mimeType':mime,'bufferView':self.add_view(raw)})
        for k in ('extensionsUsed','extensionsRequired'):
            names=[n for n in src.j.get(k,[]) if n.startswith('KHR_materials') or n=='KHR_texture_transform']
            if names:self.j[k]=names

def build(rig,appearance=None,character="Character"):
    out=GLB()
    j=out.j
    if appearance is not None:out.copy_appearance(appearance)
    v=np.asarray(rig['vertices'],float)
    f=np.asarray(rig['faces'])
    names=list(map(str,rig['names']))
    parents=np.asarray(rig['parents'],int)
    joints=np.asarray(rig['joints'],float)
    check_skeleton(joints,parents,names)
    if 'joint_orient' in rig:F=np.asarray(rig['joint_orient'],float)
    else:F,_=frames(names,parents,joints)
    area=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    normals=rig.get('normals')
    if normals is None:
        normals=np.zeros_like(v)
        for col in range(3):np.add.at(normals,f[:,col],area)
    normals=normalize(normals)
    low=np.linalg.norm(normals,axis=-1)<.5
    normals[low]=[0,1,0]
    weights=np.maximum(0,np.asarray(rig['skin_weight'],float))
    if np.any(weights.sum(-1)<1e-8):raise ValueError("Empty skin weights")
    weights/=weights.sum(-1,keepdims=True)
    indices=np.asarray(rig['skin_index'])
    if indices.min()<0 or indices.max()>=len(names):raise ValueError("Joint index out of range")
    attr={
        "POSITION":out.add(v,target=34962,bounds=True),
        "NORMAL":out.add(normals,target=34962),
        "JOINTS_0":out.add(indices,'VEC4',5121 if len(names)<=256 else 5123,target=34962),
        "WEIGHTS_0":out.add(weights,'VEC4',target=34962)}
    for key,name,kind in [('uv','TEXCOORD_0','VEC2'),('uv1','TEXCOORD_1','VEC2'),('vertex_color','COLOR_0','VEC4'),('tangents','TANGENT','VEC4')]:
        if key in rig:attr[name]=out.add(rig[key],kind,target=34962)
    mats=np.asarray(rig.get('material',np.full(len(f),-1)),int)
    prims=[]
    for mid in np.unique(mats):
        sub=f[mats==mid]
        pr={"attributes":dict(attr),"indices":out.add(sub.ravel(),'SCALAR',5123 if len(v)<65536 else 5125,target=34963)}
        if 0<=mid<len(j.get('materials',[])):pr['material']=int(mid)
        prims.append(pr)
    j["meshes"]=[{"name":character,"primitives":prims}]
    inv=np.tile(np.eye(4),(len(names),1,1))
    inv[:,:3,:3]=F.transpose(0,2,1)
    inv[:,:3,3]=-np.einsum('nji,nj->ni',F,joints)
    for i,(n,p) in enumerate(zip(names,parents)):
        A=F[p].T if p>=0 else np.eye(3)
        r=A@F[i]
        t=A@(joints[i]-joints[p]) if p>=0 else joints[i]
        joint={'name':n,'translation':t.tolist(),'rotation':matrix_to_q(r).tolist()}
        children=np.flatnonzero(parents==i).tolist()
        if children:joint['children']=children
        j['nodes'].append(joint)
    j['nodes'].append({"name":character,"skin":0,"mesh":0})
    j['skins']=[{"name":character+"Rig","inverseBindMatrices":out.add(inv,'MAT4'),"skeleton":0,"joints":list(range(len(names)))}]
    j['scenes']=[{'nodes':[0,len(names)]}];j['scene']=0
    return out

def animate(glb,rig,motion,name='Action'):
    """Append an action to our exported rig. F x J local deltas in common axes."""
    names=list(map(str,rig['names']))
    J=len(names)
    f=np.asarray(rig['joint_orient'],float)
    p=np.asarray(rig['parents'],int)
    loc=np.asarray(motion['root'],float)
    r=np.asarray(motion['rotations'],float)
    if 'names' in motion and list(map(str,motion['names']))!=names:
        source=list(map(str,motion['names']))
        if not set(source)<=set(names):raise ValueError("Unknown joints "+str(set(source)-set(names)))
        m=np.tile(np.eye(3),(len(loc),J,1,1))
        for i,n in enumerate(source):m[:,names.index(n)]=r[:,i]
        r=m
    if loc.ndim!=2 or loc.shape[1]!=3 or r.shape!=(len(loc),J,3,3):raise ValueError(f"Expected root[T,3], rotations[T,{J},3,3]. Got {loc.shape},{r.shape}")
    if not np.all(np.isfinite(loc)) or not np.all(np.isfinite(r)):raise ValueError("Invalid motion")
    if np.max(np.abs(np.linalg.det(r)-1))>1e-3 or np.max(np.abs(r.transpose(0,1,3,2)@r-np.eye(3)))>1e-3:
        raise ValueError("Expected proper rotation matrices")
    t=np.asarray(motion.get('times',np.arange(len(loc))/float(np.asarray(motion.get('fps',24.)).item())))
    if t.shape!=(len(loc),) or np.any(np.diff(t)<=0) or t[0]<0:raise ValueError("Invalid sample times")
    sk=glb.j["skins"][0]["joints"]
    if [glb.j['nodes'][i]['name'] for i in sk]!=names:raise ValueError("Rig and GLB do not agree")
    A=f[p].transpose(0,2,1);A[0]=np.eye(3)
    q=rotation_continuity(matrix_to_q(A[None]@r@f[None]))
    anim=dict(name=name,channels=[],samplers=[])
    ts=glb.add(t,'SCALAR',bounds=True)
    def channel(i,path,values):
        a=glb.add(values,'VEC4' if path=='rotation' else 'VEC3')
        anim['channels'].append({'sampler':len(anim['samplers']),'target':{'node':sk[i],'path':path}})
        anim['samplers'].append({'input':ts,'output':a,'interpolation':'LINEAR'})
    channel(0,'translation',loc)
    for i in range(J):channel(i,'rotation',q[:,i])
    glb.j.setdefault('animations',[]).append(anim)
    return glb

def export(rigdir,motion,out,name='Action'):
    d=Path(rigdir)
    rig=load(d/'rig.npz')
    glb=GLB(d/'character.glb')
    if not isinstance(motion,dict):motion=load(motion)
    animate(glb,rig,motion,name)
    return glb.write(out)

if __name__=='__main__':
    import argparse
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('rigdir',type=Path,help='Folder containing rig.npz and character.glb')
    ap.add_argument('motion',type=Path,help='NPZ with rotations[T,J,3,3], root[T,3], fps')
    ap.add_argument('output',type=Path,help='Animated GLB output')
    ap.add_argument('--name',default='Action')
    a=ap.parse_args()
    print(export(a.rigdir,a.motion,a.output,a.name))
