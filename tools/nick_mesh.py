"""Surface and rig tools for the Nick study. Author in mm, +Y up, +Z forward."""
from math import sin, cos, sqrt, pi, tau, copysign
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1]
out = root/'pulp/models/nick'
palette = {
    'Ink':'100e14', 'Deep':'251921', 'Crease':'4e281c', 'Saddle':'99512c', 'Tobacco':'834328',
    'Fade':'c67a41', 'Thread':'ffbd74', 'Gold':'ffb515', 'Ochre':'c57014', 'Ivory':'fff2d6',
    'Stone':'ad8973','Denim':'393139','Cuff':'24212b', 'Selvedge':'64504a', 'Boot':'47312b',
    'Hide':'271f24','Sole':'16151b','Lace':'825538','Canvas':'936238', 'Khaki':'c38e52',
    'Webbing':'684225', 'Brass':'cb9053', 'Silver':'e2deca', 'Skin':'e38653','Blush':'af5031',
    'Nail':'ffab79','Hair':'181216', 'Curl':'2a1c19','Glint':'623a26', 'Portrait':'ffffff',
}
def xyz(p):
    return V((p[0], -p[2], p[1]))*.001

def clamp(t):
    return max(0,min(1,t))

def blend(a,b,t):
    return {a:1-clamp(t),b:clamp(t)}

def between(x,a,b):
    return clamp((x-a)/(b-a))

def lerp(a,b,t):
    return a+(b-a)*t

def signpow(t,e):
    return copysign(abs(t)**e,t)

def initialize():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    for name,hexcode in palette.items():
        mat=bpy.data.materials.new(name)
        mat.diffuse_color=tuple((int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        mat.roughness=.77
        if name in ('Silver','Brass'):
            mat.metallic=.66
        mat.use_nodes=True
        tree=mat.node_tree
        bsdf=tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value=mat.diffuse_color
        bsdf.inputs['Roughness'].default_value=mat.roughness
        bsdf.inputs['Metallic'].default_value=mat.metallic
        if name=='Portrait':
            tex=tree.nodes.new('ShaderNodeTexImage')
            tex.location=(-570,270)
            tex.image=bpy.data.images.load(str(root/'docs/art/survivor-01.png'))
            tex.image.pack()
            tree.links.new(tex.outputs[0],tree.nodes['Principled BSDF'].inputs['Base Color'])
    global rig
    rig=bpy.data.objects.new('Nick',bpy.data.armatures.new('Survivor 01'))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    return rig

def joint(name,parent,a,b):
    j=rig.data.edit_bones.new(name)
    j.head,j.tail=xyz(a),xyz(b)
    if parent:
        j.parent=rig.data.edit_bones[parent]

objects=[]
def begin():
    global vertices,weights,faces,mats,uvs,shading
    vertices,weights,faces,mats,uvs,shading=[],[],[],[],[],[]

def vert(v,w):
    vertices.append(xyz(v))
    w=w(*v) if callable(w) else w
    weights.append({w:1} if isinstance(w,str) else w)
    return len(vertices)-1

def face(ids,m,uv=None,soft=True):
    faces.append(ids)
    mats.append(m)
    uvs.append(uv)
    shading.append(soft)

def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    slots=list(dict.fromkeys(mats))
    for m in slots:
        mesh.materials.append(bpy.data.materials[m])
    uv=mesh.uv_layers.new(name='Print')
    for i,p in enumerate(mesh.polygons):
        p.material_index=slots.index(mats[i])
        p.use_smooth=shading[i]
        axis=max(range(3),key=lambda j:abs(p.normal[j]))
        for k,idx in enumerate(p.loop_indices):
            x,z,y=vertices[p.vertices[k]]*8
            uv.data[idx].uv=uvs[i][k] if uvs[i] else ((-z,y),(x,y),(x,-z))[axis]
    groups={}
    for i,row in enumerate(weights):
        assert abs(sum(row.values())-1)<1e-5 and len(row)<=4
        for bone,w in row.items():
            if w<=0:continue
            if bone not in groups:
                assert bone in rig.data.bones,bone
                groups[bone]=obj.vertex_groups.new(name=bone)
            groups[bone].add([i],w,'REPLACE')
    obj.parent=rig
    obj.modifiers.new('Skin','ARMATURE').object=rig
    objects.append(obj)

def bridge(a,b,mat,wrap=True,flip=False,soft=True):
    for j in range(0 if wrap else 1,len(a)):
        f=[a[j-1],a[j],b[j],b[j-1]]
        face(f[::-1] if flip else f,mat,soft=soft)

def rings(m,w,rows,cap=True,soft=True,wrap=True):
    last=None
    for pts in rows:
        ids=[vert(p,w) for p in pts]
        if last:
            bridge(last,ids,m,wrap,soft=soft)
        elif cap:
            face(ids[::-1],m,soft=False)
        last=ids
    if cap:face(last,m,soft=False)

def loft(m,w,keys,n=24,power=1,deform=None,cap=True,soft=True):
    """Horizontal sections. Return the same surface evaluator for paint, piping and seams."""
    def at(y,a,d=0):
        i=next((i for i in range(1,len(keys)) if y<=keys[i][0]),len(keys)-1)
        lo,hi=keys[i-1],keys[i]
        t=between(y,lo[0],hi[0])
        x,z,r,s=[lerp(lo[j],hi[j],t) for j in range(1,5)]
        if deform:
            d+=deform(y,a)
        return V((x+(r+d)*signpow(sin(a),power),y,z+(s+d)*signpow(cos(a),power)))
    rows=[[at(row[0],j*tau/n) for j in range(n)] for row in keys]
    rings(m,w,rows,cap,soft)
    return at

def oval(m,w,c,rx,ry,rz,n=12):
    x,y,z=c
    return loft(m,w,[(y+ry*sin(a),x,z,rx*cos(a),rz*cos(a))
                     for a in (-1.51,-1,-.5,0,.5,1,1.51)],n)

def spline(points,steps=3):
    p=[V(a) for a in points]
    arr=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for j in range(steps):
            t=j/steps
            arr.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return arr+[p[-1]]

def tube(m,w,path,r,n=6,steps=1,axis=None,ratio=1,cap=True):
    p=spline(path,steps) if steps>1 else [V(pt) for pt in path]
    rows=[]
    for i,c in enumerate(p):
        t=(p[min(i+1,len(p)-1)]-p[max(i-1,0)]).normalized()
        if i==0:
            u=V(axis) if axis else t.orthogonal()
        u=(u-u.dot(t)*t).normalized()
        v=t.cross(u)
        rad=r(i/(len(p)-1)) if callable(r) else r
        rows.append([c+rad*(cos(j*tau/n)*u+ratio*sin(j*tau/n)*v) for j in range(n)])
    rings(m,w,rows,cap)

def dashes(m,w,path,r=.68,step=6):
    points=[V(p) for p in path]
    d=0
    for a,b in zip(points,points[1:]):
        length=(b-a).length
        while d<length:
            end=min(d+.58*step,length)
            tube(m,w,[a.lerp(b,d/length),a.lerp(b,end/length)],r,4,cap=False)
            d+=step
        d-=length

def patch(m,w,rows,flip=False):
    last=None
    for pts in rows:
        ids=[vert(p,w) for p in pts]
        if last:bridge(last,ids,m,False,flip)
        last=ids

def stud(m,w,p,axis,r):
    axis=V(axis).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    last=None
    for h,size,mat in [(-.22,1,'Ink'),(.18,1,'Ink'),(.28,.83,m),(.29,.58,m),(.23,.41,'Deep'),(.24,.12,'Deep')]:
        row=[vert(V(p)+r*(h*axis+size*(u*cos(i*pi/8)+v*sin(i*pi/8))),w) for i in range(16)]
        if last:bridge(last,row,mat,soft=False)
        last=row
    face(last,'Ink')

def bake(rays):
    """Cosine-weighted visibility on the assembled bind pose, red AO and green wear."""
    verts,tris=[],[]
    for obj in objects:
        mesh=obj.data
        tris.extend([tuple(len(verts)+j for j in p.vertices) for p in mesh.loop_triangles])
        verts.extend(v.co.copy() for v in mesh.vertices)
    tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
    directions=[]
    for i in range(rays):
        a=2.39996*i
        r=sqrt((i+.5)/rays)
        directions.append((r*cos(a),r*sin(a),sqrt(1-r*r)))
    for obj in objects:
        mesh=obj.data
        ao=[]
        for v in mesh.vertices:
            n=v.normal
            u=n.orthogonal().normalized()
            t=n.cross(u)
            origin=v.co+.0015*n
            total=0
            for dx,dy,dz in directions:
                d=tree.ray_cast(origin,u*dx+t*dy+n*dz,.105)[3]
                if d is not None:total+=(1-d/.105)**1.55
            ao.append(max(.08,1-total/rays))
        # Keep base colors intact in standard glTF viewers. TEXCOORD_1 carries
        # the two scalar masks. Blender inverts V when writing glTF.
        layer=mesh.uv_layers.new(name='ContactMasks',do_init=False)
        mesh.uv_layers.active_index=0
        mesh.uv_layers[0].active_render=True
        for poly in mesh.polygons:
            edge=float(mesh.materials[poly.material_index].name in ('Brass','Silver') and not poly.use_smooth)
            for idx in poly.loop_indices:
                layer.data[idx].uv=(ao[mesh.loops[idx].vertex_index],1-edge)
        print(obj.name,len(mesh.vertices),'vertices',len(mesh.loop_triangles),'triangles',flush=True)
