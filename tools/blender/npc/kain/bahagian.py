"""Bahagian badan wanita (bahu sudah dikecilkan) daripada fail pemilik -> bahagian.npz, untuk simulasi pakaian."""
import importlib.util, os, re, sys, bpy, numpy as np
from mathutils import Vector
SRC,OUT=sys.argv[1:3]
sp=importlib.util.spec_from_file_location('t',os.path.join(os.environ['NPC'],'tudung.py')); T=importlib.util.module_from_spec(sp); sp.loader.exec_module(T)
bpy.ops.wm.open_mainfile(filepath=SRC,load_ui=False,use_scripts=False); T.kecilkan(); d={}
for o in bpy.data.objects:
    if o.type=='MESH' and re.match(r"Abaya$|Jubah|Kolar|Lengan|Wajah|Kopiah|Tangan|Manset|Seluar|Kasut|Beg|Mata|Kening",o.name):
        me=T.flat(o,heavy=False); me.calc_loop_triangles(); v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); f=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',f)
        d['V|'+o.name]=v.reshape(-1,3); d['F|'+o.name]=f.reshape(-1,3); print('L|',o.name,len(v)//3,v.reshape(-1,3).min(0).round(3),v.reshape(-1,3).max(0).round(3))
for k in ("Bingkai","Bingkai.001","Bingkai.002"):
    o=bpy.data.objects[k]; s=o.data.splines[0]; d['B|'+k]=np.array([o.matrix_world@Vector(p.co[:3]) for p in (s.bezier_points if len(s.bezier_points) else s.points)])
np.savez(OUT,**d)
