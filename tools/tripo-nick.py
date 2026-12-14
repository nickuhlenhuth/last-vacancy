"""Fit the full-body Tripo survivor to the player's locomotion study (Blender 5.3)."""
from pathlib import Path
from math import atan2, cos, sin, pi, sqrt, tau
import sys
import bpy
import bmesh
from mathutils import Quaternion as Q, Vector as V, Matrix as M

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
from nick_motion import cycle, q, smooth
from nick_mesh import between
from nick_detail import refine, bake_portrait, shape_left_eye
from nick_fingers import fingers

dest = root / 'pulp/models/nick-tripo'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.import_scene.gltf(filepath=str(root / 'comparisons/tripo/nick-rig.glb'))
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
body = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
arm.name, body.name = 'Survivor', 'Nick'
mesh = body.data
assert len(mesh.polygons) == 49992
for b in arm.data.bones:
    b.name = b.name.removeprefix('mixamorig:')
for g in body.vertex_groups:
    g.name = g.name.removeprefix('mixamorig:')

# Source is one metre high in a three-quarter stance. Center on the hips.
to_blender = Q((1,0,0),pi/2)
def point(p):
    return to_blender.inverted() @ p * 1000
def xyz(p):
    return to_blender @ V(p) * .001
height = 1.81
origin = arm.data.bones['Hips'].head_local.copy()
origin.z = 0
transform = M.Rotation(-pi/2-.49,4,'Z') @ M.Scale(height,4) @ M.Translation(-origin)
mesh.transform(transform)
arm.data.transform(transform)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
bones = arm.data.edit_bones
bag = bones.new('Satchel')
bag.parent = bones['Spine2']
bag.head = xyz((-55,1260,-212))
bag.tail = xyz((-70,965,-275))
bpy.ops.object.mode_set(mode='OBJECT')
body.vertex_groups.new(name='Satchel')

bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000004)
layer = bm.verts.layers.deform.active
points = {v:point(v.co) for v in bm.verts}
def parts(h):
    remaining = {v for v in bm.verts if points[v].y<h}
    result = []
    while remaining:
        section = {remaining.pop()}
        queue = list(section)
        while queue:
            v = queue.pop()
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in remaining:
                    remaining.remove(w)
                    queue.append(w)
                    section.add(w)
        if len(section)>200:
            result.append(section)
    return sorted(result,key=len,reverse=True)
def write(v,d):
    group = v[layer]
    group.clear()
    keep = sorted(d,key=d.get,reverse=True)[:4]
    total = sum(d[k] for k in keep)
    assert total>0
    for k in keep:
        if d[k]>0:
            group[body.vertex_groups[k].index] = d[k]/total
def read(v):
    return {body.vertex_groups[k].name:w for k,w in v[layer].items()}
def axis_sign(section):
    return 'Right' if sum(points[v].x for v in section)<0 else 'Left'
# Components below the elbows are disjoint. Avoid proximity weights between
# the hanging fingers, cloth, bag and trouser legs. Blend near the armpits.
trunk, first, second = parts(1204)
sleeves = {}
for group in (first,second):
    side = axis_sign(group)
    for v in group:
        sleeves[v] = side
for group in parts(811):
    side = axis_sign(group)
    for v in group:
        # The fingertips hang below the cutoff too. Preserve their imported
        # joint weights so a closed pose can move the distal finger segments.
        if v in sleeves:
            continue
        x,y,z = points[v]
        # Rigid sole and boot, soft transition to the cuff.
        leg = between(y,122,222)
        thigh = between(y,466,634)
        write(v,{side+'Foot':1-leg,side+'Leg':leg-thigh,side+'UpLeg':thigh})
for v,p in points.items():
    x,y,z = p
    if v in sleeves:
        side = sleeves[v]
        if y<925:
            hand = {k:w for k,w in read(v).items() if k.startswith(side+'Hand') or k==side+'ForeArm'}
            write(v,hand or {side+'Hand':1})
        else:
            upper = between(y,1090,1260)
            write(v,{side+'Arm':upper,side+'ForeArm':1-upper})
        continue
    if v in trunk and y<811:
        continue
    if v in trunk and y<1204:
        hip = between(y,806,979)
        back = between(y,977,1160)
        spine = between(y,1120,1230)
        satchel = between(-z,150,221)*between(y,890,949)
        side = between(x,-60,60)
        d={'RightUpLeg':(1-side)*(1-hip),'LeftUpLeg':side*(1-hip),
           'Hips':hip*(1-back),'Spine':back*(1-spine),'Spine1':back*spine}
        write(v,{**{k:w*(1-satchel) for k,w in d.items()},'Satchel':satchel})
    elif 1204<=y<1505:
        d = read(v)
        satchel = between(-z,149,221)*(1-between(y,1240,1360))
        for k in list(d):
            if k.endswith(('Arm','Leg')) or 'Hand' in k:
                d[k] *= between(abs(x),118,218)*between(z,-155,-73)
        d['Spine1'] = d.get('Spine1',0)+max(0,1-sum(d.values()))
        write(v,{**{k:w*(1-satchel) for k,w in d.items()},'Satchel':satchel})
# Local diffusion follows edges, never across the negative space of the pose.
soft = [v for v,p in points.items() if 790<p.y<1515 and not (v in sleeves and p.y<1040)]
for _ in range(6):
    update = []
    for v in soft:
        out = {k:.30*w for k,w in read(v).items()}
        for edge in v.link_edges:
            for k,w in read(edge.other_vert(v)).items():
                out[k]=out.get(k,0)+.70*w/len(v.link_edges)
        update.append((v,out))
    for v,d in update:
        write(v,d)
refine(bm,transform)
bm.to_mesh(mesh)
bm.free()
mesh.update()
for poly in mesh.polygons:
    poly.use_smooth = True
bake_portrait(body)
shape_left_eye(mesh)
fingers(body,arm)
bpy.context.view_layer.objects.active = arm

rig = {b.name:b for b in arm.pose.bones}
rest = {name:point(b.bone.head_local) for name,b in rig.items()}
frame = {name:to_blender.inverted() @ b.bone.matrix_local.to_quaternion() for name,b in rig.items()}
for name,p in rest.items():
    if 'Hand' not in name or name.endswith('Hand'):
        print(name,tuple(round(k) for k in p))
down = V((0,-1,0))
def rotate(name,d):
    b=rig[name]
    r=frame[name].inverted() @ d @ frame[name]
    if r.dot(b.rotation_quaternion)<0:
        r.negate()
    b.rotation_quaternion=r
def limb(start,end):
    return (rest[end]-rest[start]).rotation_difference(down)

soles = {}
for group in ('Right','Left'):
    ankle = rest[group+'Foot']
    soles[group] = [point(v.co)-ankle for v in mesh.vertices if v.co.z < .115
                    and (v.co.x<0)==(group=='Right')]
    print('sole',group,len(soles[group]))

def animate(name,frames):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    data = arm.animation_data_create()
    data.action = action
    idle = name=='Idle'
    for f in range(frames+1):
        t = f/frames
        phase = t*tau
        targets = {}
        pose,offset = cycle(name,t,targets)
        if idle:
            offset=V((3*sin(phase), 2*sin(phase)-2,2*cos(phase)))
            for key in ['Pelvis','Spine','Chest','Neck','Head']:
                pose[key]=Q()
            pose['Chest']=q(.86*sin(phase),1.3*cos(phase),-.55*sin(phase))
            pose['Head']=q(-2+1.4*cos(phase),6+4*sin(phase),-1.5*cos(phase))
        else:
            offset.y -= 19
            pose['Head'] = pose['Head'] @ q(-5,35,-6)
            pose['Neck'] = pose['Neck'] @ q(-4,16,-4)
        hip = pose['Pelvis']
        rig['Hips'].location = frame['Hips'].inverted() @ offset*.001
        for key,source in [('Hips','Pelvis'),('Spine','Spine'),('Spine2','Chest'),
                           ('Neck','Neck'),('Head','Head'),('Satchel','Satchel')]:
            rotate(key,pose[source])
        for side,label,s in [('Right','R',-1),('Left','L',1)]:
            a,b,c = [rest[side+suffix] for suffix in ('UpLeg','Leg','Foot')]
            femur,shin=b-a,c-b
            joint=rest['Hips']+offset+hip @ (a-rest['Hips'])
            foot,angle,lift = targets[label]
            if idle:
                foot,angle,lift=c.copy(),Q(),0
            else:
                toe=rest[side+'ToeBase']-c
                angle=angle @ Q((0,1,0),-atan2(toe.x,toe.z))
            foot.y = lift - min((angle @ v).y for v in soles[side])
            delta=foot-joint
            d=min(delta.length,femur.length+shin.length-.2)
            axis=delta.normalized()
            pole=V((s*.16,0,1))
            pole=(pole-axis*pole.dot(axis)).normalized()
            along=(femur.length_squared-shin.length_squared+d*d)/(2*d)
            thigh=axis*along+pole*sqrt(max(0,femur.length_squared-along*along))
            qa=femur.rotation_difference(thigh)
            qb=shin.rotation_difference(axis*d-thigh)
            rotate(side+'UpLeg',hip.inverted() @ qa)
            rotate(side+'Leg',qa.inverted() @ qb)
            rotate(side+'Foot',qb.inverted() @ angle)
            if idle:
                shoulder=q(0,0,s*sin(phase))
                upper=q(1.7*sin(phase+s),0,s*2)
                fore=q(-2-1.7*sin(phase+s))
                wrist=Q()
            else:
                shoulder=pose['Clavicle'+label]
                A=limb(side+'Arm',side+'ForeArm')
                B=limb(side+'ForeArm',side+'Hand')
                upper=pose['Arm'+label] @ A
                fore=A.inverted() @ pose['Forearm'+label] @ B
                wrist=B.inverted() @ pose['Hand'+label] @ B
            rotate(side+'Shoulder',shoulder)
            rotate(side+'Arm',upper)
            rotate(side+'ForeArm',fore)
            rotate(side+'Hand',wrist)
            curl = 0.045 if idle else .44 if name=='Run' else .14
            for digit in ['Thumb','Index','Middle','Ring','Pinky']:
                for j in (1,2,3):
                    axis = V((.32,0,-s)) if digit!='Thumb' else V((1,0,s*.35))
                    rotate(side+'Hand'+digit+str(j),Q(axis,curl*(.47 if digit=='Thumb' else 1)))
        for key,bone in rig.items():
            bone.keyframe_insert(data_path='rotation_quaternion',frame=f,group=key)
        rig['Hips'].keyframe_insert(data_path='location',frame=f,group='Hips')
    data.action=None
    track=data.nla_tracks.new()
    track.name=name
    track.strips.new(name,0,action)
    track.mute=True

scene=bpy.context.scene
scene.render.fps=60
for name,length in [('Idle',240),('Walk',64),('Run',44),('Creep',88),('Jump',96)]:
    animate(name,length)
for b in rig.values():
    b.matrix_basis=M.Identity(4)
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
