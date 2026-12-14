"""Pose the painted wrist, sleeve and fingers from Nick's packed source. Blender 5.3."""
from pathlib import Path
from math import exp, pi
from mathutils import Vector as V, Matrix, Quaternion
import bpy, bmesh, sys, datetime, shutil
import numpy as np

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
from nick_fingers import section, closed
from viewmodel import bake, xyz

out = base.parent / 'pulp/models/grips'
# All measurements in the same local millimetre frame as the painted finger lofts.
axes = Matrix.Rotation(pi,3,'Y') @ Matrix.Rotation(-pi/2,3,'X') @ Matrix.Rotation(-.49,3,'Y') @ Matrix.Rotation(-pi/2,3,'X')

def ease(t):
    t = max(0,min(1,t))
    return t*t*(3-2*t)

def sleeve(body):
    wrist = body.find_armature().data.bones['RightHand'].head_local.copy()
    bm = bmesh.new()
    bm.from_mesh(body.data)
    groups = bm.verts.layers.deform.active
    ids = {g.index for g in body.vertex_groups if g.name.startswith(('RightHand','RightForeArm','RightArm'))}
    def keep(v):
        return (v.co-wrist).length < .316 and sum(w for k,w in v[groups].items() if k in ids) > .67
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not keep(v)],context='VERTS')
    # Each baked wrist is driven by local shape keys, not the body armature.
    bm.verts.layers.deform.remove(groups)
    for v in bm.verts: v.co = axes @ (v.co-wrist)*1000
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.verts.index_update()
    mesh = bpy.data.meshes.new('Wrist')
    bm.to_mesh(mesh)
    bm.free()
    # Only carry the two UV sets used by the foreground shader.
    while len(mesh.uv_layers)>2: mesh.uv_layers.remove(mesh.uv_layers[-1])
    for attr in list(mesh.attributes):
        if attr.name in ('custom_normal','Coverage','Side blend'): mesh.attributes.remove(attr)
    return mesh

def curve_keys(d, pose):
    y = (47,26,6,-12)[d]
    if pose in ('Wide','Narrow'):
        # A shallow cradle with the pads returning around the opposite edge.
        reach = (1.,1.,.92,.77)[d]
        r = 24 if pose=='Narrow' else 28
        path = [(-14,-20),(-5,-24),(6,-23),(16,-20),(r,-15),(r+6,-9),
                (r+9,-1),(r+10,8),(r+10,17),(r+9,24),(r+8,31),
                (r+7,37),(r+5,42),(r+4,45)]
        def coords(k,x,h):
            base = 1-ease(k/4)
            return -h*reach-8+base*5, y-.8*d + (d-1.5)*3.8*base, -61-x
    elif pose=='Ball':
        s = (.81,1,.97,.76)[d]
        path = [(14,-47),(16,-57),(16,-66),(13,-76),(9,-84),(2,-90),
                (-6,-94),(-14,-96),(-23,-97),(-31,-96),(-38,-93),
                (-45,-89),(-50,-84),(-52,-79)]
        def coords(k,x,z):
            w = ease((k-1)/6)
            return x+(.95-s)*12*w, y+(-3,0,-1,-2)[d]*w, z+(1-s)*48*w
    else:
        # Two articulated extremes preserve the round pads through extension.
        fan = (1,.33,-.31,-1)[d]
        reach = (.95,1,.94,.77)[d]
        if pose=='Uncurl':
            path = [(14,-47),(16,-57),(16,-68),(15,-77),(12,-86),(8,-95),
                    (3,-103),(-2,-109),(-10,-115),(-16,-119),(-24,-122),
                    (-32,-124),(-38,-125),(-42,-124)]
        else:
            path = [(14,-47),(16,-57),(16,-68),(16,-78),(16,-88),(15,-97),
                    (14,-106),(13,-114),(11,-123),(9,-131),(6,-138),
                    (3,-145),(0,-150),(-3,-153)]
        def coords(k,x,z):
            t = ease((k-2)/11)
            return x+fan*10*t, y+fan*(9 if pose=='Uncurl' else 20)*t, z+(1-reach)*max(0,-z-68)
    return np.array([(*coords(k,x,z),a,b) for k,((x,z),(_,_,_,a,b)) in
                     enumerate(zip(path,closed(d),strict=True))])

def section_table(pose):
    return [[section(curve_keys(d,pose),j/5) for j in range(66)] for d in range(4)]

# Shoulder-facing end of the support pose, in the wrist illustration frame.
# Retain the original length from the jacket seam to the elbow.
WRIST = V((-54,-22,45))
SLEEVE = V((-.70,-.515,.505)).normalized()
TURN = V((-277,77,91)).rotation_difference(SLEEVE)

# Both sections turn around the same fold below the painted nail.
def thumb_turn(source, direction, roll):
    return Quaternion(V(direction),roll) @ V(source).rotation_difference(V(direction))

# Roll only the support thumb. The nail is drawn in the original scan's
# coordinates, so its bed must turn with the skin onto the outside face.
ROOT = thumb_turn((35,0,-7),(.23,.32,-.92),-.64)
TIP = thumb_turn((34,5,-11),(.115,.065,-.99),-.82)

def support_thumb(x,y,z,width):
    v = V((-z-61,-x-21,53-y))
    u = ease((v.x+18)/36)
    joint = V((-width-13.7,4,-24))
    return joint + ROOT.slerp(TIP,u) @ v

def seam(x,y,z):
    return z-.38*y-.173*x

def support_width(narrow):
    return 21.70 if narrow else 25.46

def cradle(p, narrow):
    x,y,z = p
    # Reflect the source hand and roll it upward. Bend the palm below the
    # knuckles, with a rigid cross-section through the leather cuff.
    q = V((-z-61,-x-8,16-y))
    offset = seam(x,y,z)
    back = q-V((-61,-8,16))
    sleeve = WRIST + TURN @ (back*.87 + back.project(V((-277,77,91)))*.13)
    q.y -= 8*ease((z+68)/28)
    # Bring the heel of the hand up around the thumb pad, including the
    # soft web above the first knuckle. Avoid a crease through the palm.
    q.x -= 8*ease((y-8)/28)*ease((35-x)/32)
    q.z -= 3*ease((y-14)/31)
    # Let the heel turn up into the cuff while the thumb web keeps its depth.
    cuff = ease((offset+66)/66)
    sleeve.y -= 38*(1-ease((offset+31)/28))*(1-ease((q.z+20)/49))
    q = q.lerp(sleeve,cuff)
    # Keep the web attached to the palm and turn the pad back inwards.
    # Include the raised print panels in the contact surface.
    width = support_width(narrow)
    w = ease((3-x)/12)*ease((y-9)/31)*ease((-z-10)/32)
    if w: q = q.lerp(support_thumb(x,y,z,width),w)
    # Blend the base of the thumb into the broad thenar pad.
    mound = ease((-q.x-width)/15)*exp(-((q.z+18)/21)**2-((q.y+2)/17)**2)
    q.x -= 8.3*mound
    q.y -= 3.5*mound
    # Keep the whole distal pad on the side as it passes the bottom edge.
    # Switching a few of its vertices to the palm plane folds the skin.
    thumb_pad = w >= .99
    if offset < -14 and q.x < 24 and (q.y > -4 or thumb_pad):
        if not thumb_pad and q.x > -width + q.y:
            q.y = min(q.y,-1.2)
        else:
            # Ease the fleshy pad onto the contact plane over the last 2 mm.
            distance = max(0,-width-q.x)
            if distance < 2:
                q.x = -width - distance*distance*(1-distance*.25)
    return q

def seat_palm(points, narrow):
    # Shape the inner palm after smoothing, in the same frame as cradle().
    # Fade the displacement into the heel, finger roots and back of the hand.
    width = support_width(narrow)
    for p in points:
        x,y,z = p.x*1000,p.z*1000,-p.y*1000
        # Carry the heel and the finger roots together around the inner curve.
        cup = (ease((z-14)/31)*ease((x+17)/21)*ease((40-x)/23)*
               ease((y+55)/26)*ease((-y-1)/15))
        if cup:
            z -= 2*cup
            y += cup*min(7,(-1-y)*.35)
            p.y,p.z = -.001*z,.001*y
        if x < -width-2 or x > width or abs(z) > 48 or y < -39: continue
        w = ease((width-abs(x))/(width-12))*ease((48-abs(z))/23)*ease((y+39)/23)
        plane = -.75 if narrow else -1.42 + .006*z
        # Preserve a little relief between adjacent skin layers.
        if y < plane:
            y += w*min(.975*(plane-y),10)
        # Leave clearance for the triangles that bridge the inside corner
        # at the web. Keep the pad and palm flat beyond that narrow band.
        if x < 0:
            dx,dy = x+width,y-plane
            push = max(0,min(dx,dy)+2*ease(1-abs(dx-dy)/10))*ease((z+32)/15)
            x -= push
            y -= push
        p.x,p.z = x*.001,y*.001

def shape(mesh, pose, fingers):
    support = pose in ('Wide','Narrow')
    table = section_table(pose)
    points = []
    right = V((-77,-91,277)).rotation_difference(V((217,-150,167)))
    for v in mesh.vertices:
        p = v.co.copy()
        x,y,z = p
        thumb = ease((-x+1)/13) * ease((y-14)/25) * ease((-z-20)/44)
        if v.index in fingers:
            d,j,a = fingers[v.index]
            p = table[d][j](a)
        elif support:
            p = cradle(p, pose=='Narrow')
        elif pose=='Ball':
            p += V((-28,-10,1))*thumb
        elif pose=='Uncurl':
            p += V((-27,-2,9))*thumb
        else:
            p += V((-33,11,24))*thumb
        if support:
            if v.index in fingers:
                p = V((-p.z-61,-p.x-8,16-p.y))
        else:
            if pose=='Ball' and v.index not in fingers:
                c = V((-21,14,-60))
                offset = p-c
                offset.y *= .76
                if offset.length < 28.8:
                    offset.normalize()
                    offset *= 28.8
                    offset.y /= .76
                    p = c+offset
            p = p.lerp(right @ p,ease((z+22)/95))
            # Keep the existing throw silhouette at full extension.
            p += V((217,-150,167)).normalized()*max(0,z-112)*1.22
        points.append(xyz(p)*.001)
    if support:
        # Blend the thumb root into the thenar mound without rounding off
        # the nail, finger creases or the sharp stitched cuff.
        links = [[] for _ in points]
        for e in mesh.edges:
            i,j=e.vertices
            links[i].append(j)
            links[j].append(i)
        blend = {}
        for v in mesh.vertices:
            if v.index in fingers: continue
            x,y,z = v.co
            k = .54*ease((z+75)/28)*ease((-seam(x,y,z)-5)/25)
            if k: blend[v.index]=k
        for _ in range(10):
            updated=points.copy()
            for i,k in blend.items():
                mean=sum((points[j] for j in links[i]),V())/len(links[i])
                updated[i]=points[i].lerp(mean,k)
            points=updated
    return points

def palm_relief(mesh, targets, fingers):
    """Sculpt both support poses in one chart across the thumb pad and wrist."""
    # Measure the skin before Blender folds the armature's layout translation
    # into POSITION. Store millimetres and a soft boundary for the print pass.
    chart = mesh.attributes.new('_PALM','FLOAT_VECTOR','POINT')
    # Project the ink onto the inside of the cupped hand. Fade the folds
    # before they wrap over the heel onto the edge seen by the player.
    outward = V((.12,.957,.265)).normalized()
    for i,point in enumerate(targets[0]):
        if i in fingers: continue
        x,y,z = 1000*V((point.x,point.z,-point.y))
        u = .99*x - .12*y + 22
        v = .96*z - .27*y + 23
        rest = mesh.vertices[i].co
        depth = outward.dot(V((x,y,z)))
        weight = (ease((-seam(*rest)-4)/12)*ease((v+23)/22)*
                  ease((rest.z+68)/17)*ease((19-rest.x)/17)*ease((depth+21)/16)*
                  ease((62-z)/15))
        chart.data[i].vector = (u,v,weight)
        if not weight: continue
        # Round the thenar mound, scoop its curved inner edge and retain
        # a smaller heel on the little-finger side. Lock the contact faces.
        arc = u-9.3+.028*(v-12)**2+.10*(v-12)
        pad = exp(-((u+15+.2*(v-15))/16)**2-((v-15)/19)**2)
        hollow = exp(-(arc/5.5)**2-((v-18)/19)**2)
        heel = exp(-((u-27)/16)**2-((v-39)/15)**2)
        lift = (6.6*pad-1.3*hollow+2.7*heel)*weight*ease((-y-4)/10)
        delta = xyz(outward)*(.001*lift)
        for points in targets:
            points[i] += delta

def elbow(mesh):
    # Finish the cropped scan at the elbow with a rounded, closed return.
    # The end remains off screen in play but is visible when orbiting.
    bm=bmesh.new()
    bm.from_mesh(mesh)
    axis=V((-77,-91,277)).normalized()
    geom=list(bm.verts)+list(bm.edges)+list(bm.faces)
    bmesh.ops.bisect_plane(bm,geom=geom,dist=.0001,plane_co=axis*249,plane_no=axis,clear_outer=True)
    rim=[e for e in bm.edges if e.is_boundary]
    ring={v for e in rim for v in e.verts}
    mid=sum((v.co for v in ring),V())/len(ring)
    for _ in range(3):
        bmesh.ops.smooth_vert(bm,verts=list(ring),factor=.26,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    for d,r in [(22,1.07),(42,1.045),(57,.94),(71,.75),(81,.51),(87,.26),(89,.09)]:
        batch=bmesh.ops.extrude_edge_only(bm,edges=rim)['geom']
        ring={v for v in batch if isinstance(v,bmesh.types.BMVert)}
        rim=[e for e in batch if isinstance(e,bmesh.types.BMEdge) and all(v in ring for v in e.verts)]
        for v in ring:
            u=v.co-mid
            u -= u.project(axis)
            v.co=mid+axis*d+u.normalized()*60*r
        for f in batch:
            if not isinstance(f,bmesh.types.BMFace): continue
            for layer in bm.loops.layers.uv.values():
                uv=next((l[layer].uv.copy() for l in f.loops if l.vert not in ring),None)
                for l in f.loops: l[layer].uv=uv
    bmesh.ops.holes_fill(bm,edges=rim,sides=0)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert not any(e.is_boundary for e in bm.edges)
    bm.to_mesh(mesh)
    bm.free()

def build(src,name,poses,offset):
    mesh = src.copy()
    mesh.name = name
    if name=='Support': elbow(mesh)
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.x = offset
    # Match the source section and its UV seam, including both end caps.
    f = {}
    for loop in mesh.loops:
        i = loop.vertex_index
        if mesh.attributes['_CARRY'].data[i].vector.z>=0: continue
        u,v = mesh.uv_layers['Color'].data[loop.index].uv
        d = min(3,int(u*4))
        j = round((u*3072-d*768-10)*65/747)
        k = round((v*2304-2048-8)*28/239)
        f[i] = (d,j,2*pi*(k/28-.5))
    assert len(f)==4*66*28
    targets = [shape(mesh,pose,f) for pose in poses]
    if name=='Support':
        palm_relief(mesh,targets,f)
        for points,pose in zip(targets,poses):
            seat_palm(points,pose=='Narrow')
    mesh.attributes.remove(mesh.attributes['_CARRY'])
    rest = mesh.attributes.new('_REST','FLOAT_VECTOR','POINT')
    for v,p in zip(mesh.vertices,targets[0]):
        rest.data[v.index].vector=v.co
        v.co=p
    if name=='Support':
        mesh.flip_normals()
    for poly in mesh.polygons: poly.use_smooth=True
    mesh.update()
    # Contact rays and edge wear in the viewmodel study's illustration scale.
    for v in mesh.vertices:v.co*=56.18
    mesh.update()
    bevel = mesh.attributes.new('bevel','FLOAT','FACE')
    # Smooth the wear field across shared corners to avoid splitting the
    # entire hand into isolated triangles during glTF export.
    normal = [v.normal.copy() for v in mesh.vertices]
    wear = [0.0]*len(normal)
    for p in mesh.polygons:
        n = p.normal
        for i in p.vertices: wear[i]=max(wear[i],min(1,(1-n.dot(normal[i]))*3))
    bake([obj],24)
    contact = mesh.color_attributes['Contact'].data
    for loop in mesh.loops:
        contact[loop.index].color[1] = wear[loop.vertex_index]
    for v in mesh.vertices:v.co/=56.18
    mesh.update()
    obj.shape_key_add(name=poses[0])
    for pose,points in zip(poses[1:],targets[1:]):
        key=obj.shape_key_add(name=pose,from_mix=False)
        for pt,p in zip(key.data,points):pt.co=p
    return obj

def rig_support(obj):
    # The palm and fingers stay registered. A second bone can swing the
    # sleeve independently, with the blend confined to the wrist.
    data = bpy.data.armatures.new('SupportArm')
    rig = bpy.data.objects.new('SupportRig',data)
    bpy.context.collection.objects.link(rig)
    rig.location = obj.location.copy()
    obj.location = (0,0,0)
    obj.parent = rig
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    hand = data.edit_bones.new('SupportPalm')
    hand.head = xyz(WRIST)*.001
    hand.tail = xyz((0,-.022,0))
    arm = data.edit_bones.new('SupportSleeve')
    arm.head = hand.head
    arm.tail = hand.head+xyz(SLEEVE)*.3
    arm.parent = hand
    bpy.ops.object.mode_set(mode='OBJECT')
    data.display_type = 'STICK'
    groups = [obj.vertex_groups.new(name=k) for k in ['SupportPalm','SupportSleeve']]
    for i,pt in enumerate(obj.data.attributes['_REST'].data):
        a = ease((seam(*pt.vector)+31)/41)
        if a<1: groups[0].add([i],1-a,'REPLACE')
        if a>0: groups[1].add([i],a,'REPLACE')
    obj.modifiers.new('Sleeve articulation','ARMATURE').object=rig

if __name__=='__main__':
    bpy.ops.wm.open_mainfile(filepath=str(out.parent/'nick-tripo.blend'))
    body = bpy.data.objects['Nick']
    mat = body.data.materials[0]
    src = sleeve(body)
    for obj in list(bpy.data.objects):bpy.data.objects.remove(obj,do_unlink=True)
    support = build(src,'Support',['Wide','Narrow'],-.25)
    throw = build(src,'Throw',['Ball','Uncurl','Spread'],.25)
    for o in (support,throw):
        o.data.materials.clear()
        o.data.materials.append(mat)
        assert not o.data.validate()
    rig_support(support)
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.view_layer.update()
    bpy.context.view_layer.objects.active = throw
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    backup=out.parent/'grip-history'/datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    for ext in ['.blend','.glb']:
        old=out.with_suffix(ext)
        if old.exists():
            backup.mkdir(parents=True,exist_ok=True)
            shutil.copy2(old,backup/old.name)
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend')
    # The runtime reuses Nick's loaded material and atlas.
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',export_animations=False,
        export_attributes=True,export_morph=True,export_morph_normal=True,export_materials='NONE',
        export_texcoords=True,export_vertex_color='ACTIVE')
