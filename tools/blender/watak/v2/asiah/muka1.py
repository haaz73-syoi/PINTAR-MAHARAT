import bpy,sys,os,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=sys.argv[1],load_ui=False,use_scripts=False)
W=next(o for o in bpy.data.objects if o.name.startswith('Wajah')); md=W.modifiers[0]; print('U| subsurf',md.levels,md.render_levels)
md.levels=2; dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(W.evaluated_get(dg)); me.transform(W.matrix_world); n=len(me.vertices); P=np.empty(n*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); me.calc_loop_triangles(); F=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',F); F=F.reshape(-1,3)
print('U| muka',P.min(0).round(3),P.max(0).round(3),n)
d={'P':P,'F':F}
for k,o in (('KE',next(o for o in bpy.data.objects if o.name.startswith('Kening'))),)+tuple((('M%d'%i),o) for i,o in enumerate([o for o in bpy.data.objects if o.name.startswith('Mata')])):
    m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m.transform(o.matrix_world); v=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',v); m.calc_loop_triangles(); f=np.empty(len(m.loop_triangles)*3,int); m.loop_triangles.foreach_get('vertices',f); d[k]=v.reshape(-1,3); d['F'+k]=f.reshape(-1,3); print('U|',k,o.name,d[k].min(0).round(4),d[k].max(0).round(4))
np.savez('asas.npz',**d)
b=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(f) for f in F])
for z in (1.605,1.59,1.575,1.56,1.545,1.532,1.52,1.505,1.49,1.4765,1.46,1.447,1.435):
    r=[]
    for x in (0,.0135,.027,.04,.05,.055,.06,.065,.07):
        h=b.ray_cast(Vector((x,-1,z)),Vector((0,1,0)))[0]; r.append(None if h is None else round(h.y,3))
    print('U| z',z,r)
for m in W.data.materials:
    for nd in m.node_tree.nodes: print('U|',nd.type,nd.name,[ (i.name,(tuple(round(x,3) for x in i.default_value) if hasattr(i.default_value,'__len__') else round(i.default_value,3))) for i in nd.inputs if not i.is_linked and hasattr(i,'default_value') and i.type in('RGBA','VALUE')][:5])
