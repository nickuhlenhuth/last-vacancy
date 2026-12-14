"""Fit Nick's two-view Tripo surface to the five survivor loops. Blender 5.3.
See docs/nick.md. The source master and the original survivor stay untouched.
"""
from pathlib import Path
from math import atan2, cos, sin, pi, sqrt, tau
import sys
import bpy, bmesh
from mathutils import Quaternion as Q, Vector as V, Matrix as M

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
from nick_motion import cycle, q
from infected_masks import bake_masks, smooth

dest = root / 'pulp/models/nick-v2'
if '--replace' not in sys.argv and any(dest.with_suffix(e).exists() for e in ('.blend','.glb')):
    raise FileExistsError('Back up hand edits before using --replace')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(root/'comparisons/tripo/nick-v2-tripo.glb'))
body, = [o for o in scene.objects if o.type=='MESH']
mesh = body.data
assert len(mesh.polygons) == 1223526
body.name = 'Nick-v2'
bpy.context.view_layer.objects.active = body
if mesh.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
# Work in millimetres with +Y up and +Z forward. Face the study camera.
basis = Q((1,0,0),pi/2)
def point(v):
    return V((v.x,v.z,-v.y))*1000
def local(v):
    return V((v[0],-v[2],v[1]))*.001

def align_left_eye(mesh):
    """Move the Tripo UV seam from the left iris into the eyelid shadow."""
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import barycentric_transform

    # Trace the low-contrast boundary just outside the lashes, in rest mm.
    # Match face centres so a UV cut never crosses a triangle.
    rim = [(21,1667), (14,1666), (14,1660), (19,1653),
           (36,1654), (43,1664), (42,1668)]
    edges = list(zip(rim, rim[1:] + rim[:1]))

    # The right eye occupies one continuous patch of the original atlas.
    # Project its paint in the frontal plane, retaining each socket's depth.
    uv = mesh.uv_layers[0].data
    plane, paint, patch = [], [], []
    for face in mesh.polygons:
        x, y, z = point(face.center)
        if z < 70 or abs(y - 1660) > 16:
            continue
        if -61 < x < -12 and all(.55 < uv[i].uv.x < .60 for i in face.loop_indices):
            for i in face.loop_indices:
                p = point(mesh.vertices[mesh.loops[i].vertex_index].co)
                plane.append(V((p.x, p.y, 0)))
                paint.append(uv[i].uv.to_3d())
        elif all((b-a)*(y-h) >= (k-h)*(x-a) for (a,h),(b,k) in edges):
            patch.append(face)
    assert patch and plane, 'Missing eye geometry'
    triangles = [(i,i+1,i+2) for i in range(0,len(plane),3)]
    tree = BVHTree.FromPolygons(plane, triangles, all_triangles=True)
    # Mirror about the bridge (x = -5), matching the slightly taller left
    # lid at y = 1662 to the intact lid at y = 1660.5.
    for face in patch:
        for i in face.loop_indices:
            x, y, _ = point(mesh.vertices[mesh.loops[i].vertex_index].co)
            sample = V((-10 - x, 1660.5 + .95 * (y - 1662), 0))
            _, _, triangle, distance = tree.find_nearest(sample)
            assert distance < .01, 'Left eye fell outside the intact paint'
            j = 3 * triangle
            uv[i].uv = barycentric_transform(sample, *plane[j:j+3], *paint[j:j+3]).xy
    print('Remapped left eye',len(patch),'triangles')

def align_thumbs(mesh):
    """Replace the brown streak across both thumb ridges with adjacent hand paint."""
    uv = mesh.uv_layers[0].data

    def ridge(p):
        # Rest millimetres, mirrored at the torso. Follow the thumb from
        # the cuff to the nail, including its forward sweep toward the pad.
        x, y = abs(p.x) - 460, p.y - 975
        along = .8*x - .6*y
        return along, p.z - 48 - .4*along, .6*x + .8*y

    sides = set()
    for face in mesh.polygons:
        p = point(face.center)
        along, across, height = ridge(p)
        if not (-2 < along < 97 and -3 < height < 13):
            continue
        # Follow the cuff opening and narrow the strip past the thumb web.
        if along < 4.5 and (p.z < 34 or height > 2.85):
            continue
        edge = max(-20, min(-12 if along > 75 else -10, .5*(along-25) - 20))
        if not edge < across < 15:
            continue
        sides.add(p.x > 0)
        for i in face.loop_indices:
            t, a, _ = ridge(point(mesh.vertices[mesh.loops[i].vertex_index].co))
            # One continuous strip on the left hand in the original 2K
            # atlas. Fit the wrist shadow and crosswise knuckle crease.
            wrist = max(0, 1 - t/15)
            crease = max(0, 1 - abs(t-65)/16)
            u = 1041 + .05*t - .44*a + 6*wrist + 8*crease
            v = 1050 - .70*t - .03*a + 19*min(1,wrist)
            uv[i].uv = (u/2048, 1 - v/2048)
    assert len(sides) == 2, 'Missing thumb geometry'

mesh.transform(M.Rotation(-pi/2,4,'Z') @ M.Scale(1.81,4))
bm=bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000003)
bm.to_mesh(mesh)
bm.free()
# Keep the fine eyelid, lip, fingertip and nail contours from the master.
protect = body.vertex_groups.new(name='Detail')
face, fingers = [], []
for v in mesh.vertices:
    x,y,z=point(v.co)
    if y>1537 and z>20: face.append(v.index)
    elif abs(x)>360 and y<963: fingers.append(v.index)
protect.add(face, .94, 'REPLACE')
protect.add(fingers, .8, 'REPLACE')
mod=body.modifiers.new('Runtime density','DECIMATE')
mod.ratio=94000/len(mesh.polygons)
mod.vertex_group=protect.name
mod.invert_vertex_group=True
mod.vertex_group_factor=.002
bpy.ops.object.modifier_apply(modifier=mod.name)
body.vertex_groups.remove(body.vertex_groups["Detail"])
for poly in mesh.polygons: poly.use_smooth=True
mesh.update()
print('Runtime',len(mesh.vertices),len(mesh.polygons),'triangles',flush=True)
align_left_eye(mesh)
align_thumbs(mesh)
bake_masks(mesh)
for k in ('front','back'):
    image=bpy.data.images.load(str(root/'art/nick'/('nick-'+k+'.png')))
    image.use_fake_user=True
    image.pack()
arm=bpy.data.objects.new('Nick-v2 Rig',bpy.data.armatures.new('Survivor'))
scene.collection.objects.link(arm)
body.parent=arm
body.modifiers.new('Deform','ARMATURE').object=arm
bpy.context.view_layer.objects.active=arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bones=arm.data.edit_bones
rest={}
def chain(parent,names,pts,s=1):
    pts=[V((s*x,y,z)) for x,y,z in pts]
    for name,start,end in zip(names,pts,pts[1:]):
        b=bones.new(name)
        b.head,b.tail=local(start),local(end)
        if parent: b.parent=bones[parent]
        rest[name]=start
        parent=name

chain(None,['Hips','Spine','Spine1','Spine2','Neck','Head'],
      [(0,947,-7),(0,1050,-14),(0,1195,-19),(0,1330,-24),(0,1508,-31),(0,1606,-14),(0,1785,-12)])
chain('Spine1',['Satchel'],[(-158,1150,-115),(-195,984,-105)])
sides=[('Right','R',-1),('Left','L',1)]
digits=['Thumb','Index','Middle','Ring','Pinky']
# Measured cross sections of the actual spread fingers. Each row locates
# the metacarpal joint, two knuckles and the distal pad.
paths={}
for side,label,s in sides:
    chain('Hips',[side+k for k in ('UpLeg','Leg','Foot','ToeBase','Toe_End')],
          [(105,947,-7),(135,528,-7),(163,100,-65),(189,41,93),(195,37,144),(196,37,153)],s)
    chain('Spine2',[side+k for k in ('Shoulder','Arm','ForeArm','Hand')],
          [(48,1448,-26),(197,1418,-32),(293,1175,-20),(421,954,29),(460,861,30)],s)
    paths[side]=[
        [(462,944,51),(497,929,78),(519,915,91),(544,910,85)],
        [(518,868,31),(528,843,37),(533,828,40),(534,815,40)] if s>0 else
        [(499,868,31),(512,843,37),(517,825,40),(520,810,40)],
        [(486,866,29),(493,833,34),(498,812,38),(501,791,38)] if s>0 else
        [(473,866,29),(482,833,34),(486,812,38),(490,791,38)],
        [(456,864,29),(459,832,34),(462,812,38),(465,791,38)] if s>0 else
        [(446,864,29),(452,832,34),(455,812,38),(458,791,38)],
        [(428,862,29),(422,841,34),(420,824,37),(420,807,37)],
    ]
    for digit,path in zip(digits,paths[side]):
        x,y,z=path[-1]
        chain(side+'Hand',[side+'Hand'+digit+str(i) for i in range(1,5)],path+[(x,y-4,z)],s)
bpy.ops.object.mode_set(mode='OBJECT')
groups={k:body.vertex_groups.new(name=k) for k in rest}

def mix(a,b,u):
    out={k:w*(1-u) for k,w in a.items()}
    for k,w in b.items(): out[k]=out.get(k,0)+w*u
    return out

def ramp(t,*knots):
    for (x,k),(y,j) in zip(knots,knots[1:]):
        if t<=y: return mix({k:1},{j:1},smooth(x,y,t))
    return {knots[-1][1]:1}

def weights(p):
    x,y,z=p
    s='Left' if x>0 else 'Right'
    x=abs(x)
    if y<990 and x<300:
        return ramp(y,(130,s+'Foot'),(231,s+'Leg'),(425,s+'Leg'),(622,s+'UpLeg'),
                (805,s+'UpLeg'),(978,'Hips'))
    if y<972 and x>320:
        hand=s+'Hand'
        palm=ramp(y,(924,hand),(981,s+'ForeArm'))
        thumb=smooth(448,489,x)*smooth(44,71,z)*smooth(872,914,y)
        if thumb:
            return mix(palm,ramp(x,(460,hand+'Thumb1'),(498,hand+'Thumb2'),(524,hand+'Thumb3')),thumb)
        if y<873:
            def distance(i):
                a,b,c,d=paths[s][i]
                t=smooth(a[1],d[1],y)
                return abs(x-a[0]-(d[0]-a[0])*t)
            i=min(range(1,5),key=distance)
            digit=hand+digits[i]
            _,k,m,_=paths[s][i]
            return ramp(y,(m[1]-7,digit+'3'),(m[1]+6,digit+'2'),(k[1]-4,digit+'2'),
                (k[1]+7,digit+'1'),(852,digit+'1'),(873,hand))
        return palm
    throat=smooth(5,85,z)
    trunk=ramp(y,(987,'Hips'),(1080,'Spine'),(1202,'Spine1'),(1350,'Spine2'),
                (1495,'Spine2'),(1544-23*throat,'Neck'),(1608-65*throat,'Head'))
    if s=='Right' and 975<y<1180:
        bag=smooth(120,200,x)*smooth(-6,-92,z)*smooth(975,1009,y)*smooth(1180,1106,y)
        trunk=mix(trunk,{'Satchel':1},bag)
    if y>1525: return trunk
    # Trace the armpit boundary between the strap, the bag and the sleeve.
    seam=193+max(0,1220-y)*.46-smooth(1230,1480,y)*64
    spread=3+smooth(1208,1412,y)*64
    u=smooth(seam-spread,seam+spread,x)*smooth(1530,1440,y)
    if u==0: return trunk
    sleeve=ramp(y,(1085,s+'ForeArm'),(1260,s+'Arm'),(1390,s+'Arm'),(1502,s+'Shoulder'))
    return mix(trunk,sleeve,u)

points=[point(v.co) for v in mesh.vertices]
weights_at=[weights(p) for p in points]
adj=[[] for p in points]
for e in mesh.edges:
    i,j=e.vertices
    adj[i].append(j)
    adj[j].append(i)
# Diffuse along edges to smooth joint transitions without jumping from
# finger to finger or from the shirt to the underside of the sleeve.
for it in range(5):
    new=weights_at.copy()
    for i,neighbors in enumerate(adj):
        if not neighbors or (it>1 and points[i].y<948): continue
        avg={}
        for j in neighbors:
            for k,w in weights_at[j].items(): avg[k]=avg.get(k,0)+w/len(neighbors)
        new[i]=mix(weights_at[i],avg,.5)
    weights_at=new
for i,d in enumerate(weights_at):
    keep=sorted(d.items(),key=lambda a:-a[1])[:4]
    total=sum(w for k,w in keep)
    for k,w in keep:
        if w>0: groups[k].add([i],w/total,'REPLACE')
print('Skin bound',len(rest),'bones',flush=True)

rig={b.name:b for b in arm.pose.bones}
frame={k:basis.inverted() @ b.bone.matrix_local.to_quaternion() for k,b in rig.items()}
def rotate(name,delta):
    bone=rig[name]
    local_q=frame[name].inverted() @ delta @ frame[name]
    if local_q.dot(bone.rotation_quaternion)<0: local_q.negate()
    bone.rotation_quaternion=local_q
down=V((0,-1,0))
soles={}
for side,_,s in sides:
    soles[side]=[p-rest[side+'Foot'] for p in points if p.y<135 and p.x*s>0]

def legs(side,label,s,hip,offset,target,idle):
    a,b,c=[rest[side+k] for k in ('UpLeg','Leg','Foot')]
    femur,shin=b-a,c-b
    joint=rest['Hips']+offset+hip @ (a-rest['Hips'])
    foot,angle,lift=target
    if idle:
        foot,angle,lift=c.copy(),Q(),0
    else:
        toe=rest[side+'ToeBase']-c
        angle=angle @ Q((0,1,0),-atan2(toe.x,toe.z))
        foot.z-=42
    foot.y=lift-min((angle @ v).y for v in soles[side])
    delta=foot-joint
    d=min(delta.length,femur.length+shin.length-.2)
    axis=delta.normalized()
    pole=V((s*.13,0,1))
    pole=(pole-axis*pole.dot(axis)).normalized()
    along=(femur.length_squared-shin.length_squared+d*d)/(2*d)
    thigh=axis*along+pole*sqrt(max(0,femur.length_squared-along*along))
    qa=femur.rotation_difference(thigh)
    qb=shin.rotation_difference(axis*d-thigh)
    rotate(side+'UpLeg',hip.inverted() @ qa)
    rotate(side+'Leg',qa.inverted() @ qb)
    rotate(side+'Foot',qb.inverted() @ angle)

def arms(side,label,s,pose,name,t):
    # Bring the A-pose down, spreading the rotation from forward-facing
    # palms to inward-facing palms along the whole arm.
    a,b,c=[rest[side+k] for k in ('Arm','ForeArm','Hand')]
    upper=q(0,-s*22) @ (b-a).rotation_difference(down)
    lower=q(0,-s*58) @ (c-b).rotation_difference(down)
    hand=q(0,-s*80) @ (rest[side+'HandMiddle1']-c).rotation_difference(down)
    roll=pose['Arm'+label] @ q(0,0,s*(8 if name=='Idle' else 6))
    rotate(side+'Shoulder',pose['Clavicle'+label])
    rotate(side+'Arm',roll @ upper)
    rotate(side+'ForeArm',upper.inverted() @ pose['Forearm'+label] @ lower)
    rotate(side+'Hand',lower.inverted() @ pose['Hand'+label] @ hand)
    curl=(.42 if name=='Run' else .21 if name=='Creep' else .19)+.02*sin(t*tau)
    for i,digit in enumerate(digits):
        for j in (1,2,3):
            # Pad side is +Z in this rest pose.
            axis=V((-1,0,0)) if i else V((0,-s,s*.5)).normalized()
            rotate(side+'Hand'+digit+str(j),Q(axis,curl*(.62 if not i else .78+i*.095)))

def animate(name,frames):
    action=bpy.data.actions.new(name)
    action.use_fake_user=True
    data=arm.animation_data_create()
    data.action=action
    idle=name=='Idle'
    for f in range(frames+1):
        t=f/frames
        phase=t*tau
        targets={}
        pose,offset=cycle(name,t,targets)
        if idle:
            offset=V((4*sin(phase),1.75*sin(phase)-5,2*cos(phase)))
            pose.update(Pelvis=q(0,1.2,-.6), Spine=q(.8,2,0),
                        Chest=q(.95*sin(phase),1.8*cos(phase),-.75*sin(phase)),
                        Neck=q(-1,-3+2*sin(phase)),Head=q(-1+1.5*cos(phase),-8+10*sin(phase),-1.5*cos(phase)))
        else:
            offset.y-=16
        hip=pose['Pelvis']
        rig['Hips'].location=frame['Hips'].inverted() @ offset*.001
        for key,source in [('Hips','Pelvis'),('Spine','Spine'),('Spine2','Chest'),
                           ('Neck','Neck'),('Head','Head'),('Satchel','Satchel')]:
            rotate(key,pose[source])
        for side,label,s in sides:
            legs(side,label,s,hip,offset,targets[label],idle)
            arms(side,label,s,pose,name,t)
        for bone in rig.values():
            bone.keyframe_insert(data_path='rotation_quaternion',frame=f,group=bone.name)
        rig['Hips'].keyframe_insert(data_path='location',frame=f,group='Hips')
    data.action=None
    track=data.nla_tracks.new()
    track.name=name
    track.strips.new(name,0,action)
    track.mute=True

scene.render.fps=60
for name,length in [('Idle',240),('Walk',64),('Run',44),('Creep',88),('Jump',96)]:
    animate(name,length)
for b in rig.values(): b.matrix_basis=M.Identity(4)
scene.frame_start,scene.frame_end=0,64
scene.frame_set(0)
arm.show_in_front=True
arm.data.display_type='STICK'
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
body.select_set(True)
bpy.ops.file.pack_all()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.region_3d.view_location=(0,0,.92)
        v.region_3d.view_distance=3
        v.region_3d.view_rotation=(.707107,.707107,0,0)
        v.overlay.show_overlays=False
        v.shading.type='SOLID'
        v.shading.color_type='TEXTURE'
        v.shading.light='FLAT'
bpy.ops.export_scene.gltf(filepath=str(dest.with_suffix('.glb')),use_selection=True,
    export_animation_mode='ACTIONS',export_force_sampling=True,export_format='GLB',
    export_attributes=True,export_image_format='AUTO',export_skins=True,export_all_influences=False)
for track in arm.animation_data.nla_tracks:
    track.mute=track.name!='Walk'
scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(dest.with_suffix('.blend')),compress=True)
