import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
class G:
    def __init__(s,f):
        b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.b=bytearray(b[28+n:])
    def acc(s,i):
        a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; t=np.dtype(CT[a['componentType']]); c=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0)
        if st and st!=t.itemsize*c: return np.stack([np.frombuffer(bytes(s.b[o+k*st:o+k*st+t.itemsize*c]),t) for k in range(a['count'])])
        return np.frombuffer(bytes(s.b[o:o+a['count']*c*t.itemsize]),t).reshape(-1,c)
KT={np.dtype(v):k for k,v in CT.items()}
def _tambah(s,a,jenis,target=None,mm=False,norm=False):
    a=np.ascontiguousarray(a); s.b+=b'\0'*(-len(s.b)%4); v=dict(buffer=0,byteOffset=len(s.b),byteLength=a.nbytes); 
    if target: v['target']=target
    s.b+=a.tobytes(); s.j['bufferViews'].append(v); c=dict(bufferView=len(s.j['bufferViews'])-1,componentType=KT[a.dtype],count=len(a),type=jenis)
    if mm: c['min'],c['max']=a.min(0).tolist(),a.max(0).tolist()
    if norm: c['normalized']=True
    s.j['accessors'].append(c); return len(s.j['accessors'])-1
G.tambah=_tambah
def simpan(g,f):
    g.b+=b'\0'*(-len(g.b)%4); g.j['buffers'][0]=dict(byteLength=len(g.b)); t=json.dumps(g.j,separators=(',',':')).encode(); t+=b' '*(-len(t)%4)
    open(f,'wb').write(struct.pack('<III',0x46546C67,2,28+len(t)+len(g.b))+struct.pack('<II',len(t),0x4E4F534A)+t+struct.pack('<II',len(g.b),0x004E4942)+bytes(g.b))
