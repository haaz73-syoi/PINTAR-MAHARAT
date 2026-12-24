import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.b=b[28+n:]
    def a(s,i):
        A=s.j['accessors'][i]; v=s.j['bufferViews'][A['bufferView']]; t=CT[A['componentType']]; c=NC[A['type']]; o=v.get('byteOffset',0)+A.get('byteOffset',0); st=v.get('byteStride',0); w=np.dtype(t).itemsize*c
        if st and st!=w: r=np.stack([np.frombuffer(s.b,t,c,o+k*st) for k in range(A['count'])])
        else: r=np.frombuffer(s.b,t,A['count']*c,o).reshape(A['count'],c)
        return r.copy()
    def img(s,i):
        v=s.j['bufferViews'][s.j['images'][i]['bufferView']]; return s.b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
