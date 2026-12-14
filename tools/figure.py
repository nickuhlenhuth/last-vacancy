"""Infected drawing tools. Millimetres, Y up, face toward +Z. Export metres."""
import math
from math import pi, sin, cos
from pathlib import Path
import bpy
from mathutils import Vector as V

TAU=2*pi

def clamp(t):
    return max(0.,min(1.,t))

def mix(a,b,t):
    t=clamp(t)
    if t<=0:return a
    if t>=1:return b
    result={}
    for bone,amount in ((a,1-t),(b,t)):
        for k,w in ({bone:1} if isinstance(bone,str) else bone).items():
            result[k]=result.get(k,0)+w*amount
    return result

def ramp(x,*keys):
    for (lo,a),(hi,b) in zip(keys,keys[1:]):
        if x<=hi:return mix(a,b,(x-lo)/(hi-lo))
    return keys[-1][1]

def between(knots,t):
    i=max(0,min(len(knots)-2,int(t)))
    t-=i
    a,b,c,d=(knots[max(0,min(j,len(knots)-1))] for j in (i-1,i,i+1,i+2))
    return [y+.5*t*(z-x+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x))) for x,y,z,w in zip(a,b,c,d)]

def xyz(p):
    return (p[0]*.001,-p[2]*.001,p[1]*.001)


def contact(mesh):
    """Short-range contact and exposed edge wear in the undeformed mesh."""
    from mathutils.bvhtree import BVHTree
    mesh.update()
    tree=BVHTree.FromPolygons([v.co.copy() for v in mesh.vertices],
                       [p.vertices[:] for p in mesh.loop_triangles],all_triangles=True)
    rays=14
    dirs=[]
    for i in range(rays):
        a=i*2.39996
        r=math.sqrt((i+.5)/rays)
        dirs.append((r*cos(a),r*sin(a),math.sqrt(1-r*r)))
    ao=[]
    edge=[0.]*len(mesh.vertices)
    for v in mesh.vertices:
        n=v.normal
        u=n.orthogonal().normalized()
        t=n.cross(u)
        p=v.co+.0012*n
        shade=0
        for dx,dy,dz in dirs:
            dist=tree.ray_cast(p,u*dx+t*dy+n*dz,.062)[3]
            if dist is not None:shade+=(1-dist/.062)**1.75
        ao.append(clamp(1-shade/rays))
    for e in mesh.edges:
        a,b=e.vertices
        turn=clamp((1-mesh.vertices[a].normal.dot(mesh.vertices[b].normal))*2)
        edge[a]=max(edge[a],turn)
        edge[b]=max(edge[b],turn)
    return ao,edge

class Figure:
    def __init__(self,waitress):
        self.w=waitress
        self.name='waitress' if waitress else 'clerk'
        self.pos=[];self.faces=[];self.slots=[];self.weights=[];self.tint=[];self.maps=[]
        self.palette=dict(
            skin='cfb59b' if waitress else 'c99e82', face='cfb59b' if waitress else 'c99e82',
            flesh='ac7562', tendon='e9c9a7', lid='764a40', crease='44252a',
            lip='61322e', gum='843d37', tongue='aa5a50', iris='fff4d9', enamel='e8ce9f',
            ink='120f18', dark='261c23', throat='1e0e17', gold='ae7943',
            hair='542e25' if waitress else '352929', lock='864732' if waitress else '59403a',
            glint='cf885c' if waitress else 'b78d72', ribbon='af322c',
            cloth='557f79' if waitress else 'c4af95', fold='2a4546' if waitress else '5b4540',
            linen='e1caab', paper='ffebc5', denim='3d3b44', tights='604f56',
            leather='493634', sole='29252b', lace='b79571', rubber='e3cfad',
            red='992924', wine='601f24', stain='78312e')
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version=0
        self.arm=bpy.data.armatures.new(self.name+' / pose')
        self.rig=bpy.data.objects.new(self.name.title()+'Rig',self.arm)
        bpy.context.collection.objects.link(self.rig)
        bpy.context.view_layer.objects.active=self.rig
        bpy.ops.object.mode_set(mode='EDIT')

    def bone(self,name,parent,head,tail):
        bone=self.arm.edit_bones.new(name)
        bone.head=xyz(head);bone.tail=xyz(tail)
        if parent:bone.parent=self.arm.edit_bones[parent]
        return name

    def pt(self,p,bone,shade=1.,uv=None):
        self.pos.append(xyz(p))
        self.weights.append({bone:1} if isinstance(bone,str) else bone)
        self.tint.append(shade)
        self.maps.append(uv or ((p[0]+.48*p[2])*.003,(p[1]-.35*p[2])*.003))
        return len(self.pos)-1

    def face(self,ids,mat):
        self.faces.append(ids);self.slots.append(mat)

    def join(self,lo,hi,mat,closed=True,reverse=False):
        assert len(lo)==len(hi)
        for i in range(0 if closed else 1,len(lo)):
            q=[lo[i-1],lo[i],hi[i],hi[i-1]]
            self.face(q[::-1] if reverse else q,mat(i) if callable(mat) else mat)

    def loft(self,mat,rows,bone,n=28,warp=None,steps=1,caps=True):
        """Horizontal rings (height, centre x, centre z, width and depth radii)."""
        end=(len(rows)-1)*steps
        rings=[]
        for i in range(end+1):
            t=i/steps
            y,x,z,rx,rz=between(rows,t)
            row=[]
            for j in range(n):
                a=TAU*j/n
                p=(x+rx*sin(a),y,z+rz*cos(a))
                w=bone(y,a) if callable(bone) else bone
                if warp:p,shade=warp(p,a,t)
                else:shade=1
                row.append(self.pt(p,w,shade))
            if rings:self.join(rings[-1],row,mat)
            rings.append(row)
        if caps:
            self.face(rings[0][::-1],mat);self.face(rings[-1],mat)
        return rings

    def oval(self,mat,b,p,s,n=12,rows=7,tilt=0):
        def deform(q,a,t):
            x,y,z=V(q)-V(p)
            return (p[0]+x*cos(tilt)-y*sin(tilt),p[1]+x*sin(tilt)+y*cos(tilt),p[2]+z),1
        self.loft(mat,[(p[1]+s[1]*sin(k),p[0],p[2],s[0]*cos(k),s[2]*cos(k))
                       for k in [-1.48+2.96*i/(rows-1) for i in range(rows)]],b,n,deform)

    def line(self,mat,b,keys,ratio=1,steps=3,n=6,out=(0,0,1),stripe=None):
        """Parallel-transported tapered brush stroke or lock with a raised streak."""
        total=(len(keys)-1)*steps
        pts=[between(keys,i/steps) for i in range(total+1)]
        last=None
        normal=V(out)
        for i,sample in enumerate(pts):
            p=V(sample[:3]);r=max(.09,sample[3])
            d=(V(pts[min(total,i+1)][:3])-V(pts[max(0,i-1)][:3])).normalized()
            tangent=normal.cross(d)
            if tangent.length<.00001:tangent=d.orthogonal()
            tangent.normalize()
            normal=d.cross(tangent).normalized()
            wt=b(i/total,p) if callable(b) else b
            row=[self.pt(p+r*(cos(a)*tangent+sin(a)*normal*ratio),wt,
                         .91+.09*sin(a),(j/n,i/total))
                 for j in range(n) for a in (TAU*j/n,)]
            if last:
                def color(j):
                    if stripe and j==n//4 and .085<i/total<.9:return stripe
                    return mat
                self.join(last,row,color)
            else:self.face(row[::-1],mat)
            last=row
        self.face(last,mat)

    def panel(self,mat,b,points,edge=0):
        ids=[self.pt(p,b(p) if callable(b) else b) for p in points]
        self.face(ids,mat)
        if edge:
            for a,c in zip(points,points[1:]+points[:1]):
                self.line('ink',(lambda t,p:b(p)) if callable(b) else b,[(*a,edge),(*c,edge)],steps=1,n=5)

    def export(self):
        bpy.ops.object.mode_set(mode='OBJECT')
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.pos,[],self.faces)
        obj=bpy.data.objects.new(self.name.title(),mesh)
        bpy.context.collection.objects.link(obj)
        names=list(dict.fromkeys(self.slots))
        for m in names:
            material=bpy.data.materials.new(m)
            h=self.palette[m]
            col=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1.,)
            material.diffuse_color=col
            material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=col
            material.roughness=.83
            mesh.materials.append(material)
        uv=mesh.uv_layers.new(name='Draw')
        paint=mesh.color_attributes.new(name='Wash',type='BYTE_COLOR',domain='CORNER')
        for p,m in zip(mesh.polygons,self.slots):
            p.material_index=names.index(m)
            p.use_smooth=m not in ('ink','paper','enamel','gold','sole') and len(p.vertices)<=4
        ao,edge=contact(mesh)
        for p in mesh.polygons:
            for j in p.loop_indices:
                i=mesh.loops[j].vertex_index
                v=clamp(self.tint[i])
                paint.data[j].color=(ao[i],edge[i]*ao[i],v,1)
                uv.data[j].uv=self.maps[i]
        mesh.color_attributes.active_color=paint
        groups={j.name:obj.vertex_groups.new(name=j.name) for j in self.arm.bones}
        for i,weights in enumerate(self.weights):
            assert len(weights)<=4 and abs(sum(weights.values())-1)<1e-5, weights
            for name,amount in weights.items():
                if amount>0:groups[name].add([i],amount,'REPLACE')
        obj.parent=self.rig
        obj.modifiers.new('Infected','ARMATURE').object=self.rig
        self.rig.display_type='WIRE'
        obj.select_set(True)
        bpy.context.view_layer.update()
        print(self.name,len(self.pos),'vertices',len(mesh.loop_triangles),'triangles',len(groups),'bones')
        path=str(Path(__file__).resolve().parents[1]/'pulp'/'models'/self.name)
        bpy.ops.wm.save_as_mainfile(filepath=path+'.blend')
        bpy.ops.export_scene.gltf(filepath=path+'.glb',export_format='GLB',export_vertex_color='ACTIVE',export_animations=False)
