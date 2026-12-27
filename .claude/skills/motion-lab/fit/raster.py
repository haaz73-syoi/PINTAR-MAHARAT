"""Orthographic GL body renderer with explicit camera, color and visible-surface passes."""
import sys,os,json
from pathlib import Path as P
HERE=P(__file__).resolve().parent
sys.path[:0]=[str(HERE/'lib'),str(HERE/'rig')]
import numpy as np, cv2,moderngl as gl
from rig_glb import GLB,load
from skeleton import fk,skin
from PIL import Image
from io import BytesIO
def readbase(name,h=1.75):
 g=GLB(HERE/f'models/{name}.glb')
 prim=g.j['meshes'][0]['primitives'][0]
 attrs=prim['attributes']; tex=g.j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index'];im=g.j['textures'][tex]['source']
 v=g.acc(attrs['POSITION']).astype(float)
 v[:,1]-=v[:,1].min();v*=h/v[:,1].max()
 return {'vertices':v,'normals':g.acc(attrs['NORMAL']),'faces':g.acc(prim['indices']).reshape(-1,3),'uv':g.acc(attrs['TEXCOORD_0']),'albedo':np.array(Image.open(BytesIO(g.image(im))).convert('RGB'))}
def readrig(name):
 p=HERE/'rig'/name
 if (p/'rig.npz').exists():path=p/'rig.npz'
 else:path=P(name)
 rig=load(path)
 rig['albedo']=np.array(Image.open(path.with_name('albedo.png')).convert('RGB'));return rig
def axes(yaw=0,pitch=0):
 a,b=np.radians([yaw,pitch]);s,c=np.sin(a),np.cos(a);h,l=np.sin(b),np.cos(b)
 return np.array([[c,0,-s],[-s*h,l,-c*h],[s*l,h,c*l]])
def normals(v,f):
 n=np.zeros_like(v);tri=v[f]
 area=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
 for i in range(3):np.add.at(n,f[:,i],area)
 return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-10)
_context=None
class Body:
 def __init__(self,rig,w,h,aa=1):
  global _context
  if not _context:_context=gl.create_standalone_context()
  c=self.c=_context;self.rig=rig;self.w=w;self.h=h;self.aa=aa
  self.W=w*aa;self.H=h*aa;self.buffers=[]
  self.prog=c.program(vertex_shader="""#version 330
in vec3 pos,normal;
in vec2 tex;
in vec4 ids,weights;
uniform mat4 bones[96];
uniform mat3 cam;
uniform vec3 center;
uniform vec2 extent;
uniform float invDistance;
out vec2 uv;
out vec3 vN;
out vec3 rest;
out vec3 world;
void main(){
 mat4 pose=weights.x*bones[int(ids.x)]+weights.y*bones[int(ids.y)]+weights.z*bones[int(ids.z)]+weights.w*bones[int(ids.w)];
 world=(pose*vec4(pos,1.)).xyz;
 vec3 a=cam*world-center;
 gl_Position=vec4(a.xy*2./extent,-a.z*.14,1.-a.z*invDistance);
 vN=mat3(pose)*normal;
 rest=pos;
 uv=tex;
}""",fragment_shader="""#version 330
uniform sampler2D albedo;
uniform mat3 cam;
uniform float unlit;
in vec2 uv;
in vec3 vN,world,rest;
layout(location=0)out vec4 fragment;
layout(location=1)out vec4 position;
void main(){
 vec3 n=normalize(cam*vN);
 vec3 col=texture(albedo,uv).rgb;
 float lit=clamp(dot(n,normalize(vec3(-.48,.87,.78)))*.58+.42,0.,1.);
 float side=pow(clamp(1.-abs(n.z),0.,1.),3.);
 float fres=side*smoothstep(.0,.86,dot(n,normalize(vec3(.7,.6,-.16))));
 float sheen=pow(max(0.,dot(n,normalize(vec3(-.26,.46,.85)))),24.);
 vec3 rgb=col*mix(vec3(.68,.71,.78),vec3(1.13,1.095,1.05),lit)+vec3(.047,.043,.04)*sheen+vec3(.19,.204,.226)*fres;
 float ao=.81+.19*smoothstep(.0,.035,world.y);
 fragment=vec4(mix(rgb*ao,col,unlit),1.);
 position=vec4(rest,float(gl_PrimitiveID+1));
}""")
  v=rig['vertices'];n=rig['normals'] if 'normals' in rig else normals(v,rig['faces'])
  sk=rig.get('skin_index',np.zeros((len(v),4)))
  ww=rig.get('skin_weight',np.tile([1,0,0,0],(len(v),1)))
  self.interleaved=np.column_stack((v,n,rig['uv'],sk,ww)).astype('f4')
  self.buf=buf=c.buffer(self.interleaved.tobytes(),dynamic=True)
  ib=c.buffer(np.array(rig['faces'],np.int32).tobytes())
  self.buffers+=[buf,ib]
  self.vao=c.vertex_array(self.prog,[(buf,'3f 3f 2f 4f 4f','pos','normal','tex','ids','weights')],index_buffer=ib)
  a=rig['albedo'];self.color=c.texture((a.shape[1],a.shape[0]),3,a[:,:,:3].tobytes());self.color.build_mipmaps()
  self.color.filter=(gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR)
  self.prog['albedo']=0
  self.out=c.texture((self.W,self.H),4)
  self.rpos=c.texture((self.W,self.H),4,dtype='f4')
  self.zbuf=c.depth_renderbuffer((self.W,self.H))
  self.fb=c.framebuffer([self.out,self.rpos],self.zbuf)
  self.buffers.extend([self.vao,self.prog,self.color,self.out,self.rpos,self.zbuf,self.fb])
 def close(self):
  for ob in self.buffers[::-1]:ob.release()
 def update(self,v,n):
  """Pre-skin shape keys, applied to the rest mesh as specified by glTF."""
  self.interleaved[:,:3]=v;self.interleaved[:,3:6]=n
  self.buf.write(self.interleaved.tobytes())
 def render(self,x=0.,y=.88,height=2.25,yaw=0,pitch=0,G=None,joints=None,trans=None,unlit=0.,info=False,distance=None,z=0.):
  c=self.c;c.enable_only(gl.DEPTH_TEST)
  self.fb.use();self.fb.clear(0,0,0,0);self.color.use(0)
  self.prog['center']=(x,y,z)
  self.prog['invDistance']=1./distance if distance else 0.
  self.prog['extent']=(self.w/self.h*height,height)
  self.prog['cam'].write(axes(yaw,pitch).T.astype('f4').tobytes());self.prog['unlit']=unlit
  matrices=np.tile(np.eye(4,dtype='f4'),(96,1,1))
  if G is not None:
   matrices[:len(G),:3,:3]=G
   if trans is None:trans=joints-np.einsum('ijk,ik->ij',G,self.rig['joints'])
   matrices[:len(G),:3,3]=trans
  self.prog['bones'].write(np.ascontiguousarray(matrices.transpose(0,2,1)).tobytes())
  self.vao.render()
  out=np.frombuffer(self.fb.read(components=4),np.uint8).reshape(self.H,self.W,4)[::-1].copy()
  if self.aa>1:out=cv2.resize(out,(self.w,self.h),interpolation=cv2.INTER_AREA)
  if info:
   aux=np.frombuffer(self.fb.read(attachment=1,components=4,dtype='f4'),np.float32).reshape(self.H,self.W,4)[::-1]
   return out,aux
  return out
def studio(rgba,bg=(215,216,218),gradient=0.):
 h,w=rgba.shape[:2]
 light=np.array(bg,dtype=np.float32).reshape(1,1,3)+np.linspace(gradient,-gradient,h).reshape(-1,1,1)
 return np.clip(rgba[:,:,:3]+light*(1.-rgba[:,:,3:4]/255.),0,255).astype(np.uint8)
def write(path,rgb):
 cv2.imwrite(str(path),cv2.cvtColor(rgb,cv2.COLOR_RGB2BGR))
if __name__=='__main__':
 for name in sys.argv[1:]:
  b=Body(readbase(name),960,1080,2)
  views=[]
  for yaw in [0,90,-38,38]:
   out=b.render(yaw=yaw,height=2.46,y=.98)
   views.append(studio(out,gradient=6))
  for i,tag in [(0,'ortho'),(2,'stereo')]:
   panel=np.hstack(views[i:i+2]);panel[:,958:962]=57
   write('ref/'+name+'-'+tag+'.png',panel)
  write('ref/'+name+'-single.png',np.pad(views[0],((0,0),(480,480),(0,0)),mode='edge'))
  write(name+'-proof.png',cv2.resize(np.hstack(views),(1440,405),interpolation=cv2.INTER_AREA))
  b.close()
