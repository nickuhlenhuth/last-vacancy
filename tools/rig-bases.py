"""Build one modular infected prototype from its original, unrigged Tripo GLB.
Use Blender 5.3 with -- male or -- female. See docs/infected-bases.md.
"""
from math import atan2, cos, exp, pi, sin, sqrt
from pathlib import Path
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from infected_masks import bake_masks, smooth

root = Path(__file__).resolve().parents[1]
folder = root / 'comparisons/tripo'
args = sys.argv[sys.argv.index('--')+1:]
actor = args[0]
assert actor in ('male', 'female')
female = actor == 'female'
dest = folder / (actor + '-motion')
if '--replace' not in args and any(dest.with_suffix(s).exists() for s in ['.blend', '.glb']):
    raise FileExistsError('Save hand edits separately before rebuilding with --replace')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(folder / (actor + '-tripo.glb')))
obj, = [o for o in scene.objects if o.type == 'MESH']
obj.name = actor.title() + 'Base'
mesh = obj.data
assert len(mesh.polygons) == (974002 if female else 1004060)
bpy.context.view_layer.objects.active = obj
if mesh.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()

# Preserve the original packed map and UV seams. Restore the welded surface
# before reduction so open chart boundaries cannot pull apart as the body bends.
def edit_mesh():
    bm = bmesh.new()
    bm.from_mesh(mesh)
    return bm

def finish(bm):
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

bm = edit_mesh()
bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.000002)
finish(bm)
mod = obj.modifiers.new('Runtime density', 'DECIMATE')
mod.ratio = 44000 / len(mesh.polygons)
bpy.ops.object.modifier_apply(modifier=mod.name)

# Work in thousandths of height, model-right, up, forward. Keep Tripo's
# native +X facing direction and unit height for the existing study and game.
basis = Matrix(((0,0,1),(1,0,0),(0,1,0)))
def world(v):
    return basis.transposed() @ v * 1000

def local(v):
    return basis @ Vector(v) * .001

bm = edit_mesh()
def detail(v):
    x,y,z = world(v.co)
    return abs(x) < 37 and 855 < y < 941 and z > 19
edges = [e for e in bm.edges if all(detail(v) for v in e.verts)]
bmesh.ops.subdivide_edges(bm, edges=edges, cuts=2, use_grid_fill=True)
bmesh.ops.triangulate(bm, faces=list(bm.faces))
finish(bm)
for face in mesh.polygons:
    face.use_smooth = True
mesh.update()
bake_masks(mesh)
print(obj.name, len(mesh.vertices), 'vertices', len(mesh.polygons), 'triangles', flush=True)

# Both variants follow the existing Mixamo joint names. Pivots come from
# cross-sections of these two specific A-poses, independent of the costume.
prefix = 'mixamorig:'
arm = bpy.data.objects.new(actor.title()+' infected', bpy.data.armatures.new('Infected'))
scene.collection.objects.link(arm)
obj.parent = arm
obj.modifiers.new('Deform', 'ARMATURE').object = arm
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bones = arm.data.edit_bones
rest = {}
def chain(parent, names, points, sign=1):
    points = [Vector((sign*x,y,z)) for x,y,z in points]
    for name, a, b in zip(names, points, points[1:]):
        joint = bones.new(prefix+name)
        joint.head, joint.tail = local(a), local(b)
        if parent:
            joint.parent = bones[prefix+parent]
        rest[name] = a
        parent = name

sides = [('Left',1), ('Right',-1)]
digits = ['Thumb','Index','Middle','Ring','Pinky']
depth = -14 if female else -3
hand_z = -37 if female else -17
arm_x = 91 if female else 102
elbow_x = 143 if female else 155
chain(None, ['Hips','Spine','Spine1','Spine2','Neck','Head'],
      [(0,522,depth),(0,598,depth),(0,674,depth),(0,738,depth),
       (0,813,depth-4),(0,883,depth+3),(0,985,depth+3)])
# In a palms-out pose the index is the outermost of the four long fingers.
fingers = [
    [(231,520,13),(249,509,24),(262,499,27),(272,488,26)],
    [(242,480,0),(250,461,0),(254,448,0),(256,435,1)],
    [(228,478,0),(234,455,0),(237,440,1),(239,422,2)],
    [(215,478,0),(218,456,0),(220,441,1),(221,424,2)],
    [(202,479,0),(204,462,1),(205,450,1),(205,438,2)],
]
for side, s in sides:
    ankle = -31 if female else -38
    chain('Hips', [side+k for k in ('UpLeg','Leg','Foot','ToeBase','Toe_End')],
          [(55,522,depth),(66,317,-8),(89,55,ankle),(103,19,38),(113,15,69),(114,15,75)], s)
    chain('Spine2', [side+k for k in ('Shoulder','Arm','ForeArm','Hand')],
          [(28,787,depth),(arm_x,784,depth-12),(elbow_x,658,depth-23),
           (213,535,hand_z),(227,478,hand_z)], s)
    for digit,path in zip(digits,fingers):
        tip_x,tip_y,tip_z = path[-1]
        chain(side+'Hand', [side+'Hand'+digit+str(i) for i in range(1,5)],
              [(x,y,z+hand_z) for x,y,z in path+[(tip_x,tip_y-4,tip_z)]], s)
bpy.ops.object.mode_set(mode='OBJECT')
groups = {name:obj.vertex_groups.new(name=prefix+name) for name in rest}

def mix(a,b,t):
    out = {k:w*(1-t) for k,w in a.items()}
    for k,w in b.items():
        out[k] = out.get(k,0)+t*w
    return out

def ramp(v, *knots):
    for (a,k),(b,j) in zip(knots,knots[1:]):
        if v <= b:
            return mix({k:1},{j:1},smooth(a,b,v))
    return {knots[-1][1]:1}

def weights(v):
    x,y,z = world(v.co)
    side = 'Left' if x>0 else 'Right'
    x = abs(x)
    if y < 568 and x < 160:
        if y < 105:
            return ramp(y,(55,side+'Foot'),(100,side+'Leg')) if y>55 else ramp(
                z,(18,side+'Foot'),(50,side+'ToeBase'))
        return ramp(y,(270,side+'Leg'),(360,side+'UpLeg'),(459,side+'UpLeg'),(563,'Hips'))
    if x>160 and y<536:
        hand = side+'Hand'
        thumb = smooth(228,251,x)*smooth(4,17,z-hand_z)*smooth(482,495,y)
        if thumb:
            return mix({hand:1},ramp(x,(234,hand+'Thumb1'),(250,hand+'Thumb2'),
                                      (266,hand+'Thumb3')),thumb)
        if y<484:
            t = smooth(480,428,y)
            i = min(range(1,5),key=lambda k: abs(x-(fingers[k][0][0]*(1-t)+fingers[k][3][0]*t)))
            digit = hand+digits[i]
            base = fingers[i][1][1]
            return ramp(y,(base-17,digit+'3'),(base-7,digit+'2'),
                        (base+6,digit+'1'),(470,digit+'1'),(484,hand))
    trunk = ramp(y,(573,'Hips'),(621,'Spine'),(685,'Spine1'),(751,'Spine2'),
                 (806,'Spine2'),(843,'Neck'),(892-25*smooth(0,39,z),'Head'))
    if y<402 or y>846:
        return trunk
    # Follow the armpit notch up into the shoulder. Ease through the clavicle
    # and spread the change of forearm roll along the length of the radius.
    edge = min(148,arm_x-8 + max(0,719-y)*.215 - smooth(720,816,y)*21)
    width = 1 + 22*smooth(699,755,y)
    blend = smooth(edge-width,edge+width,x)
    if not blend:
        return trunk
    arm_weights = ramp(y,(522,side+'Hand'),(561,side+'ForeArm'),(624,side+'ForeArm'),
                       (693,side+'Arm'),(768,side+'Arm'),(827,side+'Shoulder'))
    return mix(trunk, arm_weights,blend)

# A few passes along actual surface edges keep adjoining fingers independent
# and soften the sharp changes in the axilla and inner thigh.
adjacent = [[] for v in mesh.vertices]
for e in mesh.edges:
    i,j=e.vertices
    adjacent[i].append(j)
    adjacent[j].append(i)
skin = [weights(v) for v in mesh.vertices]
for step in range(5):
    updated = skin.copy()
    for i,links in enumerate(adjacent):
        if not links or mesh.vertices[i].co.z>.85:
            continue
        average = {}
        for j in links:
            for k,w in skin[j].items():
                average[k]=average.get(k,0)+w/len(links)
        updated[i]=mix(skin[i],average,.45)
    skin=updated
for i,weights_i in enumerate(skin):
    keep = sorted(weights_i.items(),key=lambda item:-item[1])[:4]
    total = sum(w for k,w in keep)
    for k,w in keep:
        if w>0:
            groups[k].add([i],w/total,'REPLACE')

# Refine the painted expression in bind space. Fold the eye whites into the
# sockets at closure and pivot the chin from just beneath the ears.
obj.shape_key_add(name='Basis')
closed,wide,left,right = [obj.shape_key_add(name=k) for k in ('Clench','Snarl','BlinkL','BlinkR')]
tint = mesh.color_attributes.new(name='Print',type='FLOAT_COLOR',domain='POINT')
for i,v in enumerate(mesh.vertices):
    x,y,z = world(v.co)
    u = abs(x)
    dy = y-(878 if female else 887)
    edge = smooth(21,9,u)*smooth(32,44,z)
    if u<35 and -42<dy<16 and z>0:
        jaw = smooth(1.5,-1.5,dy)*smooth(34,15,u)*smooth(0,36,z)*smooth(-45,-25,dy)
        for shape,angle in [(closed,-.044),(wide,.145)]:
            a,b = dy-16,z-depth
            shape.data[i].co += local((0,(a*(cos(angle)-1)-b*sin(angle))*jaw,
                                          (a*sin(angle)+b*(cos(angle)-1))*jaw))
    cx,cy = (21,919.5) if female else (19,924.5)
    dx,dv = u-cx, y-cy-.16*(u-cx)
    eye = smooth(1.2,.52,(dx/7.2)**2+(dv/3.8)**2)*smooth(21,36,z)
    if abs(dx)<15 and abs(dv)<13 and z>15:
        w = smooth(15,8,abs(dx))*smooth(13,5,abs(dv))*smooth(15,35,z)
        key = left if x>0 else right
        key.data[i].co += local((0,(-dv-.9-.013*dx*dx)*w,(1.4-5.1*exp(-(dv/4)**2))*w))
    # Encode eye coverage as a slight warmth, so a standard glTF viewer
    # still shows neutral mouth shadows and the original painted face.
    shade = 1-.99*edge*smooth(2.6,1.1,abs(dy))
    tint.data[i].color = (shade,shade,shade*(1-.2*eye),1)

rig = {b.name.removeprefix(prefix):b for b in arm.pose.bones}
frames = {k:basis.transposed() @ b.bone.matrix_local.to_3x3() for k,b in rig.items()}
turns = {'Hips':Matrix.Identity(3)}
def rot(axis, angle):
    return Matrix.Rotation(angle,3,axis)

def turn(x=0,y=0,z=0):
    return rot('Y',y) @ rot('X',x) @ rot('Z',z)

def pose(name,r,absolute=False):
    b=rig[name]
    parent=turns[b.parent.name.removeprefix(prefix)]
    if absolute:
        r=parent.transposed() @ r
    turns[name]=parent @ r
    frame=frames[name]
    q=(frame.transposed() @ r @ frame).to_quaternion()
    if q.dot(b.rotation_quaternion)<0:
        q.negate()
    b.rotation_quaternion=q

# A straight planted interval matches the runtime stride. Solve into the
# outward knee plane and rotate the foot about its lowest sole point.
soles = {side:[world(v.co) for v in mesh.vertices if v.co.z<.04 and s*v.co.y>0] for side,s in sides}
def plant(side,s,offset,step,lift,pitch):
    hip,knee,ankle = [rest[side+j] for j in ('UpLeg','Leg','Foot')]
    a,b = knee-hip,ankle-knee
    foot=turn(pitch)
    floor=min((foot @ (v-ankle)).y for v in soles[side])
    target=Vector((ankle.x,lift-floor,ankle.z+step))-(hip+offset)
    d=target.length
    assert abs(a.length-b.length)<d<a.length+b.length, (side,d)
    axis=target.normalized()
    pole=Vector((s*.24,0,1))
    pole=(pole-axis*axis.dot(pole)).normalized()
    along=(d*d+a.length_squared-b.length_squared)/(2*d)
    upper=axis*along+pole*sqrt(max(0,a.length_squared-along*along))
    pose(side+'UpLeg',a.rotation_difference(upper).to_matrix(),True)
    pose(side+'Leg',b.rotation_difference(target-upper).to_matrix(),True)
    pose(side+'Foot',foot,True)

# Rotate first around the long axis, then pitch forward. This turns both
# palms inward on the shamble and down as the hands open at full extension.
def reach(side,s,walk,phase,breath,coil,hit,snap,lag):
    lead = s*(1 if female else -1)
    swing = s*.25*cos(phase) if walk else lead*.052*breath
    extend = hit*(.82-.06*lead)+.12*snap
    pose(side+'Shoulder',turn(-.065*hit,-s*.19*hit,s*(.02*breath+.07*coil)))
    def aim(part,end,angle,spread,roll,yaw=0):
        a=rest[side+end]-rest[side+part]
        offset=atan2(a.x,-a.y)
        correction=rot('X',atan2(a.z,(a.x*a.x+a.y*a.y)**.5)) @ rot('Z',-offset)
        pose(side+part,turn(-angle,s*yaw,s*spread) @ rot('Y',-s*roll) @ correction,True)
    upper=.4+.14*lead+swing+extend-.22*coil
    spread=.21+.04*lead+.11*coil+.105*hit+.02*breath
    aim('Arm','ForeArm',upper,spread,.47+.32*hit,-.14*hit)
    fore=upper+.37+.09*lead+.34*coil-.04*hit
    aim('ForeArm','Hand',fore,spread-.065,1.38+.93*hit,-.06-.14*hit)
    aim('Hand','HandMiddle1',fore-.24+.09*breath+.36*hit,.04,1.68+1.05*hit,-.03-.21*hit)
    curl = .46+.16*breath-.32*hit+.18*lag
    for i,digit in enumerate(digits):
        for j,amount in enumerate((.58,.66,.38),1):
            flex=(curl+.07*sin(phase*2+i*.8))*amount
            r=turn(-flex,0,s*[.13,.14,.02,-.08,-.18][i]*hit*(j==1))
            if i==0:
                r=turn(-.29*flex,-s*.36*flex,-s*.15*flex)
            pose(side+'Hand'+digit+str(j),r)

def action(name,n):
    clip=bpy.data.actions.new(name)
    clip.use_fake_user=True
    tracks=[]
    for owner,kind in [(arm,'OBJECT'),(mesh.shape_keys,'KEY')]:
        anim=owner.animation_data_create()
        slot=clip.slots.new(kind,owner.name)
        anim.action=clip
        anim.action_slot=slot
        tracks.append((anim,slot))
    walk=name=='Shamble'
    for frame in range(n+1):
        u=frame/n
        phase=2*pi*u
        breath=sin(phase)
        bias=1 if female else -1
        def pulse(a,b,c,d):
            return smooth(a,b,u)*smooth(d,c,u) if name=='Lunge' else 0
        coil=pulse(.01,.22,.24,.39)
        hit=pulse(.235,.403,.47,.84)
        snap=pulse(.29,.415,.44,.62)
        lag=pulse(.36,.53,.56,.91)
        if walk:
            offset=Vector((18*breath,-33-8*cos(2*phase),4*cos(phase)))
        else:
            offset=Vector((5*breath+16*bias*hit,-14+3*breath-42*coil-36*hit,74*hit-29*coil))
        rig['Hips'].location=frames['Hips'].transposed() @ offset*.001
        lean=(.37 if female else .43)+.038*breath+.10*coil+.20*hit+.05*lag
        twist=(-.14*cos(phase) if walk else .067*breath)+bias*(.22*coil-.13*hit)
        pose('Spine',turn(.34*lean,.42*twist,-.04*breath))
        pose('Spine1',turn(.4*lean,.36*twist,.036*bias+.025*breath))
        pose('Spine2',turn(.26*lean,.22*twist,.017*breath))
        pose('Neck',turn(.08+.03*breath,-.25*twist,.029*breath))
        pose('Head',turn(-lean-.044+.034*sin(2*phase)-.07*coil+.085*snap,
                         -.74*twist+.095*sin(phase+.6),bias*(.11+.09*sin(phase+.24)-.17*lag)))
        for side,s in sides:
            part=(u+(0 if s==1 else .5))%1
            swing=max(0,(part-.54)/.46)
            step=1-2*part/.54 if part<=.54 else 2*smooth(0,1,swing)-1
            travel=97 if female else 108
            lift=(56 if s==bias else 37)*sin(swing*pi)**2 if walk else 0
            pitch=.18*sin(2*pi*swing)*sin(pi*swing) if walk else 0
            plant(side,s,offset,travel*step if walk else 0,lift,pitch)
            reach(side,s,walk,phase,breath,coil,hit,snap,lag)
        opening=.44+.09*breath+.055*sin(phase*3)+.54*hit+.06*snap
        blink=1-smooth(.018,.11,abs(u-.74)*n/30) if name=='Idle' else 0
        for key,value in [(closed,1-2*opening),(wide,2*opening-1),(left,blink),(right,blink)]:
            key.value=max(0,min(1,value))
            key.keyframe_insert(data_path='value',frame=frame)
        for k,b in rig.items():
            b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=k)
        rig['Hips'].keyframe_insert(data_path='location',frame=frame,group='Hips')
    for anim,slot in tracks:
        anim.action=None
        track=anim.nla_tracks.new()
        track.name=name
        strip=track.strips.new(name,0,clip)
        strip.action_slot=slot
        track.mute=True
    for key in [closed,wide,left,right]:
        key.value=0

scene.render.fps=30
for name,n in [('Idle',108),('Shamble',44),('Lunge',47)]:
    action(name,n)
for b in rig.values():
    b.matrix_basis=Matrix.Identity(4)
scene.frame_start,scene.frame_end=0,44
scene.frame_set(0)
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
obj.select_set(True)
arm.show_in_front=True
arm.data.display_type='STICK'
for view in ['front','back']:
    ref=bpy.data.images.load(str(root/'art/infected-bases'/(actor+'-'+view+'.png')))
    ref.use_fake_user=True
bpy.ops.file.pack_all()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.region_3d.view_location=(0,0,.50)
        space.region_3d.view_distance=1.65
        space.region_3d.view_rotation=(.5,.5,.5,.5)
        space.overlay.show_overlays=False
        space.shading.type='SOLID'
        space.shading.color_type='TEXTURE'
        space.shading.light='FLAT'
bpy.ops.export_scene.gltf(filepath=str(dest.with_suffix('.glb')),
                          use_selection=True,export_format='GLB',export_image_format='AUTO',
                          export_animation_mode='ACTIONS',export_force_sampling=True,
                          export_vertex_color='ACTIVE',export_morph=True,export_morph_normal=True,
                          export_skins=True,export_all_influences=False)
for target in (arm,mesh.shape_keys):
    for track in target.animation_data.nla_tracks:
        track.mute=track.name!='Shamble'
scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(dest.with_suffix('.blend')),compress=True)
