"""Extract a duplicate of Nick-v2's foreground arms for the offline A/B study."""
from pathlib import Path
from math import pi
import sys
import bpy, bmesh
from mathutils import Matrix as M, Vector as V, Quaternion as Q
from mathutils.bvhtree import BVHTree

models = Path(__file__).resolve().parents[1] / 'pulp/models'
wide = '--shotgun' in sys.argv
paired = wide or '--rifle' in sys.argv
dest = models / ('nick-v2-wide' if wide else 'nick-v2-arms' if paired else 'nick-v2-hand')
if '--replace' not in sys.argv and any(dest.with_suffix(e).exists() for e in ('.blend','.glb')):
    raise FileExistsError('Save any hand edits before using --replace')
bpy.ops.wm.open_mainfile(filepath=str(models / 'nick-v2.blend'))
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
skin = scene.objects['Nick-v2']
arm = skin.parent
arm.animation_data_clear()
for action in list(bpy.data.actions):
    bpy.data.actions.remove(action)
for bone in arm.pose.bones:
    bone.matrix_basis = M.Identity(4)
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
arm.show_in_front = False
# Keep the original rest matrices, UVs, occlusion and weights. Trim the
# off-camera upper sleeve, closing only its cut end on the duplicate.
mesh = skin.data
bm = bmesh.new()
bm.from_mesh(mesh)
def keep(name):
    sides = ('Right','Left') if paired else ('Right',)
    return any(name.startswith(side+'Hand') or name in (side+'Arm',side+'ForeArm') for side in sides)
idx = {g.index for g in skin.vertex_groups if keep(g.name)}
weights = bm.verts.layers.deform.active
drop = [v for v in bm.verts if sum(v[weights].get(g,0) for g in idx)<.7 or v.co.z>1.285]
bmesh.ops.delete(bm,geom=drop,context='VERTS')
# The free camera can see up the cut sleeve. Close it with a flat piece
# of the jacket lining, sampled at a dark texel on its own rim.
cut = bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
    plane_co=(0,0,1.207),plane_no=(0,0,1),clear_outer=True,dist=.00001)
rim=[e for e in bm.edges if e.is_boundary]
uv=bm.loops.layers.uv['UVMap']
mask=bm.loops.layers.uv['ContactMasks']
paint=next(n.image for n in skin.active_material.node_tree.nodes if n.type=='TEX_IMAGE')
def value(st):
    w,h=paint.size
    offset=4*(int(st.y*h)*w+int(st.x*w))
    return sum(paint.pixels[offset:offset+3])
swatch=min((l[uv].uv.copy() for e in rim for l in e.link_loops),key=value)
cap=bmesh.ops.holes_fill(bm,edges=rim)['faces']
for face in cap:
    face.smooth=False
    for loop in face.loops:
        loop[uv].uv=swatch
        loop[mask].uv=(.42,0)
bmesh.ops.triangulate(bm,faces=cap)
assert not any(e.is_boundary for e in bm.edges)
bm.to_mesh(mesh)
bm.free()
mesh.update()
bpy.ops.object.mode_set(mode='EDIT')
for bone in list(arm.data.edit_bones):
    if not keep(bone.name):
        arm.data.edit_bones.remove(bone)
bpy.ops.object.mode_set(mode='OBJECT')
for group in list(skin.vertex_groups):
    if group.name not in arm.data.bones:
        skin.vertex_groups.remove(group)
skin.name = 'Nick-v2 Arms' if paired else 'Nick-v2 Hand'
arm.name = 'Nick-v2 Arm'
rig = arm.pose.bones
# Work in the game's existing carry coordinate system. All distances in mm.
B = Q((1,0,0),pi/2)
def world(v):
    return B.inverted() @ v * 1000
def local(v):
    return B @ (V(v)*.001)
def frame(d,across):
    f = V(d).normalized()
    n = f.cross(V(across)).normalized()
    return M((f,n.cross(f),n)).transposed().to_quaternion()
def register(q,origin,target):
    return M.Translation(local(target)) @ (B @ q @ B.inverted()).to_matrix().to_4x4() @ M.Translation(-local(origin))

# Retarget the game's authored hand silhouettes by joint direction. Preserve
# Nick-v2's original digit lengths, rest axes and weights on both sides.
def gesture(side, flat, held, center, elbow_axis, arcs, roll):
    wrist = rig[side+'Hand']
    fore = rig[side+'ForeArm']
    pivot = world(wrist.head)
    base = world(rig[side+'HandMiddle1'].head)
    turn = held @ flat.inverted()
    pose = register(turn,base,center)
    joint = world(pose @ wrist.head)
    toward = world(fore.head)-pivot
    elbow = (turn @ toward).rotation_difference(V(elbow_axis)) @ turn
    sleeve = register(elbow,pivot,joint)
    for bone in (rig[side+'Arm'],fore,wrist):
        bone.matrix = (pose if bone==wrist else sleeve) @ bone.bone.matrix_local
        bpy.context.view_layer.update()
    for name,arc in arcs.items():
        for i,direction in enumerate(arc,1):
            bone = rig[side+'Hand'+name+str(i)]
            start = bone.rotation_quaternion.copy()
            axis = (bone.tail-bone.head).normalized()
            goal = local(direction).normalized()
            swing = axis.rotation_difference(goal)
            if name == 'Thumb': swing = Q(goal, roll[i-1]) @ swing
            m = bone.matrix.copy()
            bone.matrix = M.Translation(m.translation) @ (swing @ m.to_quaternion()).to_matrix().to_4x4()
            bpy.context.view_layer.update()
            digits.append((bone,start,bone.rotation_quaternion.copy()))
        chain = [rig[side+'Hand'+name+str(i)] for i in range(1,5)]
        print(side,name,[tuple(round(v,1) for v in world(b.head)) for b in chain])
    print(side,'Wrist',joint)

digits=[]
gesture('Right', frame((-.17,-1,0),(-1,.17,0)),frame((.17,-.093,-1),(.025,1,0)),
        (24,28,-66),(.2,-.45,1),{
    'Index':  [(-2,4,-25), (-17,1,2), (-15,0,1)],
    'Middle': [(-18,0,-24), (-24,0,3), (-8,0,20)],
    'Ring':   [(-18,4,-24), (-24,3,-2), (-12,0,18)],
    'Pinky':  [(-16,1,-22), (-19,0,-4), (-17,2,8)],
    'Thumb':  [(-24,13,-29), (6,-1,-24), (1,-5,-26)],
},(.10,.23,.39))

# The second wrist shares the existing SupportRig coordinate frame. Its
# sleeve leaves the frame towards the same off-camera elbow as the game.
support = V((-3.5,58.5,-265) if wide else (-3.5,76,-283))
if paired:
    gesture('Left',frame((.06,-1,0),(1,.06,0)),frame((1,.335,.055),(.055,-.02,-1)),
            support+V((19 if wide else 15,-19,-8)),(-.78,-.60,.46),{
        'Index':  [(17,17,5), (3,26,1), (-9,22,1)],
        'Middle': [(19,23,0), (2,23,0), (-10,21,1)],
        'Ring':   [(22,21,-3), (5,22,-3), (-11,21,-2)],
        'Pinky':  [(24,14,-8), (11,21,-3), (-5,17,-2)],
        'Thumb':  [(29,28,-13), (10,18,-21), (10,7,-22)],
    },(-.10,-.21,-.23))
scene.frame_start,scene.frame_end=0,60
scene.render.fps=60
for f,t in [(0,0),(30,.5),(60,1)]:
    for bone,start,end in digits:
        bone.rotation_quaternion = start.slerp(end,t)
    for bone in rig:
        for prop in ('location','rotation_quaternion'):
            bone.keyframe_insert(data_path=prop,frame=f,group=bone.name)
arm.animation_data.action.name = 'Curl'
scene.frame_set(60)
arm.data.display_type = 'STICK'
# Evaluate a temporary copy of the same rigid artwork used by the viewer.
# Keep its placement in the carry frame from nick/carry.js. It is only a
# collision reference, never exported as part of the hand.
def triangles(obj):
    data = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    data.calc_loop_triangles()
    return [world(obj.matrix_world @ v.co) for v in data.vertices], [tuple(f.vertices) for f in data.loop_triangles]

def proxy():
    original=set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(models/('loadout.glb' if paired else 'viewmodel.glb')))
    ref=scene.objects['Shotgun' if wide else 'Rifle' if paired else 'Sidearm']
    ref.parent=None
    ref.matrix_world = M.Translation(local((-3.5,66,-48))) @ M.Scale(.0178,4)
    bpy.context.view_layer.update()
    points,faces=[],[]
    for obj in [ref]+list(ref.children_recursive):
        if obj.type!='MESH': continue
        vertices,indices=triangles(obj)
        faces.extend(tuple(i+len(points) for i in t) for t in indices)
        points.extend(vertices)
    for obj in set(scene.objects)-original:
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.context.view_layer.update()
    return BVHTree.FromPolygons(points,faces,all_triangles=True)

# Reuse the rounded palm volume from nick/hand-fit.js to separate the two
# sides of the skin, then relax against the actual triangles. Diffuse only
# along edges, so adjacent digits don't pull each other out of shape.
def relax(art, points, faces):
    adjacency=[set() for p in points]
    for f in faces:
        for a,b in zip(f, f[1:]+f[:1]):
            adjacency[a].add(b)
            adjacency[b].add(a)
    delta=[V() for p in points]
    active=[i for i,p in enumerate(points) if art.find_nearest(p,37)[0] is not None]
    # Soften the V at the base of the thumb. Apply in posed coordinates
    # and transfer it back into Contact along with the other adjustments.
    base=points
    if paired:
        points=[p.copy() for p in base]
        for i in active:
            x,y,z=points[i]
            web=max(0,1-((x+38)/27)**2-((y-support.y+11)/24)**2-((z-support.z+19)/32)**2)
            points[i]+=V((4,10,0))*web**2
    for step in range(65):
        shift=delta.copy()
        margin=min(1,(step+1)/20)
        for i in active:
            near=adjacency[i]
            avg=sum((delta[j] for j in near),V())/len(near)
            move=.82*avg+.15*delta[i]
            p=points[i]+move
            if p.y>-40 and p.z>-145:
                high = max(0,min(1,(p.y-20)/22))
                w = (21 + 2*high)*min(1,(step+3)/24)
                x=p.x+3.5+9*max(0,1-step/28)
                z=p.z+50+.13*p.y+23*max(0,1-step/30)
                if p.y<42 or z>-32:
                    u=x-max(-.62*w,min(.62*w,x))
                    v=z-max(-1.16*w,min(1.16*w,z))
                    length=(u*u+v*v)**.5
                    if length<.38*w:
                        if length<.001:
                            move.x+=(w if x>=0 else -w)-x
                        else:
                            move+=V((u,0,v))*(.38*w/length-1)
                p=points[i]+move
            elif paired and p.z<-190:
                # Keep the support palm on the underside of its contact
                # patch and preserve the thumb web as the fingers fold.
                u=p.x+3.5
                v=p.y-support.y
                r=min(1,(step+3)/22)
                width=(28 if wide else 24)*r
                if v>-2 and abs(u)<width:
                    if v+2<width-abs(u):
                        move.y-=v+2
                    else:
                        move.x+=(width if u>0 else -width)-u
                p=points[i]+move
            if paired and p.z>-5 and p.y>38 and abs(p.x)<30:
                # The top of the leather cuff is soft at this wrist bend.
                contact=art.ray_cast(V((p.x,20,p.z)),V((0,1,0)),78)[0]
                if contact and contact.y<p.y+2:
                    move.y-=min(p.y+2-contact.y,21)
                move.y-=max(0,points[i].y+move.y-56-0.11*max(0,abs(p.x)-18)**2)
                p=points[i]+move
            q,n,j,d=art.find_nearest(p)
            h=n.dot(p-q)
            if step>30 and h<margin:
                move+=n*min(margin-h,1.5)
            shift[i]=move
        delta=shift
    return [move+(a-b) for move,a,b in zip(delta,points,base)]

def intersections(art,points,faces):
    posed=BVHTree.FromPolygons(points,faces,all_triangles=True)
    hits={i for i,j in posed.overlap(art)}
    if paired:
        bins={}
        for i in hits:
            v=mesh.vertices[faces[i][0]]
            digit=skin.vertex_groups[max(v.groups,key=lambda g:g.weight).group].name
            bins.setdefault(digit,[]).append(points[v.index])
        for digit,locs in sorted(bins.items()):
            print('Contact',digit,len(locs),[(round(min(p[k] for p in locs)),round(max(p[k] for p in locs))) for k in range(3)])
    return len(hits)

art=proxy()
geom,faces=triangles(skin)
d=relax(art,geom,faces)
# Invert each weighted rest-to-pose matrix so Blender and the browser
# apply the same correction BEFORE skinning. Basis retains the original.
skin.shape_key_add(name='Basis')
fit=skin.shape_key_add(name='Contact')
skin.data.shape_keys.name='Pose corrections'
T={g.index:rig[g.name].matrix @ rig[g.name].bone.matrix_local.inverted() for g in skin.vertex_groups}
for i,move in enumerate(d):
    if move.length<.004: continue
    groups=mesh.vertices[i].groups
    m=sum((T[g.group]*g.weight for g in groups), M([[0]*4]*4))
    fit.data[i].co+=m.to_3x3().inverted() @ local(move)
fit.value=1
bpy.context.view_layer.update()
adjusted,_=triangles(skin)
raw=intersections(art,geom,faces)
final=intersections(art,adjusted,faces)
print('Contact — overlapping hand triangles, raw / corrected:',raw,final)
assert final == 0 and max((a+b-c).length for a,b,c in zip(geom,d,adjusted)) < .01
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
skin.select_set(True)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.region_3d.view_location=local((-20,35,-170) if paired else (0,15,-40))
        v.region_3d.view_distance=.95 if paired else .38
        v.region_3d.view_rotation=(.61,.61,0,-.504)
        v.overlay.show_overlays=False
        v.shading.type='SOLID'
        v.shading.color_type='TEXTURE'
        v.shading.light='FLAT'
bpy.ops.file.pack_all()
bpy.ops.export_scene.gltf(filepath=str(dest.with_suffix('.glb')),use_selection=True,
    export_animation_mode='ACTIONS',export_force_sampling=True,export_format='GLB',
    export_morph=True,export_morph_normal=True,export_attributes=True,export_image_format='AUTO',export_skins=True,export_all_influences=False)
# The viewer drives this separately for its bones-only switch. Store the
# equivalent curve for scrubbing the editable copy in Blender.
for f in (0,30,60):
    fit.value=f/60
    fit.keyframe_insert(data_path='value',frame=f)
scene.frame_set(60)
bpy.ops.wm.save_as_mainfile(filepath=str(dest.with_suffix('.blend')),compress=True)
