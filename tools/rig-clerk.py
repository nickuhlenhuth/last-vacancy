"""Build the motion proof from the unedited Tripo rig. Distances in the study frame
are thousandths of the original height. +X points screen right and +Z forward."""
from pathlib import Path
from math import pi, sin, cos, sqrt, exp
import bpy
import bmesh
from mathutils import Matrix, Vector

folder = Path(__file__).resolve().parents[1] / 'comparisons' / 'tripo'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.import_scene.gltf(filepath=str(folder / 'clerk-rig.glb'))
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
obj = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
mesh = obj.data
obj.name = 'Clerk'
arm.name = 'Motion study'
prefix = 'mixamorig:'
def world(v):
    return Vector((v.y, v.z, v.x)) * 1000
def local(p):
    return Vector((p[2], p[0], p[1])) * .001
def smooth(a, b, x):
    t = min(1, max(0, (x-a)/(b-a)))
    return t*t*(3-2*t)
def rot(axis, angle):
    return Matrix.Rotation(angle, 3, axis)
# Undo the tilt and slight yaw of this particular head. The face coordinates
# have their origin below the nose, with y measured down the face.
axes = rot('Y', -.08) @ rot('X', -.12) @ rot('Z', .48)
center = Vector((16, 800, 180))
def face(q):
    p = axes.transposed() @ (q-center)
    return Vector((p.x, -p.y, p.z))
def delta(x, y, z):
    return local(axes @ Vector((x, -y, z)))

for name in ['Tie', 'TieEnd']:
    obj.vertex_groups.new(name=prefix+name)
bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.000002)
def components(inside):
    available = {v for v in bm.verts if inside(world(v.co))}
    parts = []
    while available:
        part = {available.pop()}
        queue = list(part)
        while queue:
            v = queue.pop()
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in available:
                    available.remove(w)
                    part.add(w)
                    queue.append(w)
        parts.append(part)
    return sorted(parts, key=len, reverse=True)

# The AI generated only three long digits on the anatomical right. Use its
# ring finger as a donor so the extra digit carries actual knuckles, nail and UVs.
tips = components(lambda q: q.y < 281 and q.x < -152 and q.z > 5)
ring = next(c for c in tips if len(c) > 40 and min(world(v.co).z for v in c) < 18
            and min(world(v.co).y for v in c) > 220)
for _ in range(12):
    for v in list(ring):
        for e in v.link_edges:
            w = e.other_vert(v)
            x,y,z = world(w.co)
            if x < -180 and y < 323 and 11 < z < 53 and y > 278:
                ring.add(w)
faces = {f for v in ring for f in v.link_faces if all(w in ring for w in f.verts)}
copy = bmesh.ops.duplicate(bm, geom=list(faces))['geom']
new = [v for v in copy if isinstance(v, bmesh.types.BMVert)]
for v in new:
    x, y, z = world(v.co)
    k = smooth(284, 316, y)
    v.co = local((-216 + .81*(x+216) + 11*k, 283 + (y-280)*.91,
                  18 + (z-42)*.79 + 17*k))
deform = bm.verts.layers.deform.active
def weights(v, items):
    group = v[deform]
    group.clear()
    for name, weight in items:
        if weight > .00001:
            group[obj.vertex_groups[prefix + name].index] = weight
for v in new:
    y = world(v.co).y
    a, b, c = smooth(296, 321, y), smooth(259, 275, y), smooth(241, 258, y)
    weights(v, [('RightHand', a), ('RightHandPinky1', b-a),
                ('RightHandPinky2', c-b), ('RightHandPinky3', 1-c)])

# The necktie is joined only at the knot. Follow connected faces from its tip,
# leaving the shirt and the thigh behind it untouched.
tie = components(lambda q: 360 < q.y < 665 and q.z > -36 and abs(q.x-55) < 66)[0]
assert 475 < len(tie) < 580
for v in tie:
    y = world(v.co).y
    a = smooth(587, 662, y)
    b = smooth(484, 553, y)
    weights(v, [('Spine2', a), ('Tie', b-a), ('TieEnd', 1-b)])

# The left fingertips almost touch the trousers in the generated pose.
# Remove transferred hand weights from leg vertices and vice versa.
for v in bm.verts:
    group = v[deform]
    def limb(key):
        name = obj.vertex_groups[key].name
        if 'Hand' in name or 'ForeArm' in name:
            return 'arm'
        if 'Leg' in name or 'Foot' in name:
            return 'leg'
    regions = {limb(key) for key in group.keys()}
    if {'arm', 'leg'} <= regions:
        keep = limb(max(group.keys(), key=lambda k: group[k]))
        for k in list(group.keys()):
            if limb(k) and limb(k) != keep:
                del group[k]
        total = sum(group.values())
        for k in list(group.keys()):
            group[k] /= total

# Normalize the cut-off between the shirt and sleeves, then diffuse locally
# along edges. This keeps the armpit supple when the arms lift.
torso = [v for v in bm.verts if 572 < world(v.co).y < 771 and 48 < abs(world(v.co).x) < 181 and v not in tie]
for v in torso:
    g = v[deform]
    x,y,z = world(v.co)
    falloff = max(smooth(75,132,abs(x)),smooth(663,750,y))
    for k in g.keys():
        if obj.vertex_groups[k].name.endswith('Arm'):
            g[k] *= falloff
for _ in range(4):
    blend = []
    for v in torso:
        g = v[deform]
        w = {k:.36*g[k] for k in g.keys()}
        for e in v.link_edges:
            n = e.other_vert(v)[deform]
            for k in n.keys():
                w[k] = w.get(k,0) + .64*n[k]/len(v.link_edges)
        pick = sorted(w, key=w.get, reverse=True)[:4]
        total = sum(w[k] for k in pick)
        blend.append((v,[(k,w[k]/total) for k in pick]))
    for v,items in blend:
        g = v[deform]
        g.clear()
        for k,amount in items:
            g[k] = amount

# Local subdivisions under the brows and around the mouth retain the texture
# coordinates, and give the folds room to move without cutting across the face.
def flexible(q):
    x,y,z = face(q)
    return (abs(x) < 35 and 3 < y < 34 and z > -24 or
            13 < abs(x+3) < 50 and -53 < y < -25 and z > 11)
edges = [e for e in bm.edges if all(flexible(world(v.co)) for v in e.verts)]
bmesh.ops.subdivide_edges(bm, edges=edges, cuts=2, use_grid_fill=True)
bmesh.ops.triangulate(bm, faces=list(bm.faces))
bm.normal_update()
bm.to_mesh(mesh)
bm.free()
mesh.update()
for p in mesh.polygons:
    p.use_smooth = True

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
bones = arm.data.edit_bones
finger = [(-211,302,26), (-219,269,17), (-208,252,10), (-190,239,-3), (-183,237,-6)]
for i in range(4):
    bone = bones[prefix+'RightHandPinky'+str(i+1)]
    bone.head, bone.tail = local(finger[i]), local(finger[i+1])
for name,parent,top,end in [('Tie','Spine2',(30,663,41),(72,518,16)),
                             ('TieEnd','Tie',(72,518,16),(70,394,0))]:
    bone = bones.new(prefix+name)
    bone.head, bone.tail = local(top), local(end)
    bone.parent = bones[prefix+parent]
bpy.ops.object.mode_set(mode='OBJECT')

basis = obj.shape_key_add(name='Basis')
wide = obj.shape_key_add(name='Snarl')
closed = obj.shape_key_add(name='Clench')
lids = [obj.shape_key_add(name='Blink'+side) for side in ['R','L']]
for i, v in enumerate(mesh.vertices):
    x,y,z = face(world(v.co))
    # Hinge below the ears. Keep upper teeth fixed, then ease through the
    # corners and the cheek as the lower teeth and lip roll up or drop.
    if -12 < y < 80 and abs(x) < 68 and -70 < z < 40:
        u = abs(x-2)
        seam = 16 - 2.6*smooth(12, 26, u) + .32*max(0, z-2)
        spread = 1.25 + 12*smooth(14, 34, u) + 7*smooth(-6, -28, z)
        strength = smooth(seam-spread, seam+spread, y)
        strength *= smooth(65, 36, u)*smooth(-62, -19, z)*smooth(73, 52, y)
        strength *= smooth(30, 12, z)
        lip = smooth(28, 18, u)*smooth(37, 23, y)*smooth(-16, 1, z)
        for key, angle in [(wide,.186), (closed,-.175)]:
            dy = (y+23)*(cos(angle)-1) + (z+53)*sin(angle)
            dz = (z+53)*(cos(angle)-1) - (y+23)*sin(angle)
            if key == closed:
                dy -= lip*2.95
                dz += lip*2.8
            depth = smooth(7,-2,z)*smooth(-25,-9,z)*smooth(21,16,u)
            recess = 6*depth*exp(-((y-seam)/2.8)**2) if key == wide else 0
            key.data[i].co += delta(0, dy*strength, dz*strength-recess)
    # The orbital rim and whites are one surface. Roll the upper skin over
    # the bright region and lift the lower rim to a narrow slanted seam.
    for key, cx, cy, half, slope in [(lids[0],-34,-38.3,12,.24),(lids[1],28,-40.2,13,-.19)]:
        dx, dy = x-cx, y-cy-slope*(x-cx)
        if abs(dx) < 19 and abs(dy) < 15 and 10 < z < 38:
            w = smooth(half+5, half-2, abs(dx))*smooth(14,18,z)*smooth(38,30,z)
            w *= smooth(13, 6, abs(dy))
            key.data[i].co += delta(0, (1.5-.012*dx*dx-dy-1.65*max(-1,min(1,dy/4)))*w, w*(2.4-.13*dy-6.4*exp(-(dy/4.4)**2)))
# Tint the back of the mouth, where the remesh baked highlights from the
# lower molars onto the inside of the cheek.
shade = mesh.color_attributes.new(name='Cavity', type='FLOAT_COLOR', domain='POINT')
for i,v in enumerate(mesh.vertices):
    x,y,z = face(world(v.co))
    t = (smooth(11,14,y)*smooth(22,17,y)*smooth(9,-1,z)*smooth(-20,-11,z)
         *smooth(26,20,abs(x-2)))
    shade.data[i].color = (1-.963*t, 1-.988*t, 1-.99*t, 1)
print('Study mesh', len(mesh.vertices), 'vertices', len(mesh.polygons), 'faces')

# Compose rotations in the original pose's coordinate system. Each Mixamo
# bone has a different local roll, so convert before inserting quaternion keys.
rig = {b.name.removeprefix(prefix): b for b in arm.pose.bones}
rest = {k: world(v.bone.head_local) for k,v in rig.items()}
axes3 = Matrix(((0,0,1),(1,0,0),(0,1,0)))
frames = {k: axes3.transposed() @ b.bone.matrix_local.to_3x3() for k,b in rig.items()}
def euler(x=0,y=0,z=0):
    return rot('Y', y) @ rot('X', x) @ rot('Z', z)
def pose(name, rotation):
    basis = frames[name]
    q = (basis.transposed() @ rotation @ basis).to_quaternion()
    b = rig[name]
    if q.dot(b.rotation_quaternion) < 0:
        q.negate()
    b.rotation_quaternion = q
def bone_from_to(a,b):
    return a.rotation_difference(b).to_matrix()

# Solve each leg in model space with a forward knee pole. During contact the
# ankle moves straight back at a constant speed for an in-place walk.
def plant(side, offset, stride, lift, angle):
    hip, knee, ankle = [rest[side+part] for part in ['UpLeg','Leg','Foot']]
    a, b = knee-hip, ankle-knee
    goal = ankle+Vector((0,lift,stride))-(hip+offset)
    d = min(goal.length, a.length+b.length-.4)
    axis = goal.normalized()
    pole = Vector((.19 if side == 'Left' else -.19,0,1))
    pole = (pole-axis*axis.dot(pole)).normalized()
    along = (d*d + a.length_squared-b.length_squared)/(2*d)
    upper = axis*along + pole*sqrt(max(0, a.length_squared-along*along))
    lower = axis*d - upper
    r1 = bone_from_to(a, upper)
    r2 = bone_from_to(b, lower)
    pose(side+'UpLeg', r1)
    pose(side+'Leg', r1.transposed() @ r2)
    pose(side+'Foot', r2.transposed() @ euler(angle))

def action(name, n):
    anim = arm.animation_data_create()
    clip = bpy.data.actions.new(name)
    clip.use_fake_user = True
    body = clip.slots.new('OBJECT', arm.name)
    anim.action = clip
    anim.action_slot = body
    keys = mesh.shape_keys
    expression = clip.slots.new('KEY', keys.name)
    facial = keys.animation_data_create()
    facial.action = clip
    facial.action_slot = expression
    walk, leap = name == 'Shamble', name == 'Lunge'
    for t in range(n+1):
        u = t/n
        phi = u*2*pi
        breath = sin(phi)
        shift = sin(phi)
        h = cos(phi)
        # Coil, extend, hold for a beat, then recoil and recover.
        def pulse(a,b,c,d):
            return smooth(a,b,u)*smooth(d,c,u) if leap else 0
        coil = pulse(.01,.24,.24,.39)
        hit = pulse(.235,.415,.47,.88)
        snap = pulse(.28,.425,.445,.60)
        lag = pulse(.30,.49,.53,.91)
        offset = Vector((21*shift,-16-9*cos(phi*2),-5*h)) if walk else Vector((
            5*breath+19*hit,-6+3*breath-52*coil-63*hit,-22*coil+80*hit))
        rig['Hips'].location = frames['Hips'].transposed() @ offset*.001
        spine = (.035*breath + .11*coil + .18*hit) if not walk else .04 + .03*sin(2*phi+.4)
        twist = (-.13*h if walk else .04*breath) + .16*coil-.055*hit
        pose('Spine',euler(spine*.48,twist*.5,-.04*shift))
        pose('Spine1',euler(spine*.34,twist*.3,-.018*shift))
        pose('Spine2',euler(spine*.18,twist*.2,.02*shift))
        pose('Neck',euler(-spine*.52-.06,-twist*.45,-.09*lag))
        pose('Head',euler(-spine*.5+.044*sin(phi*2)-.045-.17*coil+.14*snap,
                          -twist*.65+.048*breath, -.12+.075*sin(phi+.8)-.21*hit))
        pose('Tie',euler(-.17-.18*hit-.28*lag-.055*breath,.05*shift,.06*shift))
        pose('TieEnd',euler(.08*shift-.11*lag,.05*breath,-.08*h))
        for side,s in [('Left',1),('Right',-1)]:
            part = (u+(0 if s==1 else .5))%1
            swing = max(0,(part-.54)/.46)
            step = 1-2*part/.54 if part<=.54 else 2*smooth(0,1,swing)-1
            foot_z = 100*step+(-63-rest[side+'Foot'].z) if walk else 0
            foot_y = (57 if s==1 else 39)*sin(swing*pi)**2 if walk else 0
            plant(side, offset, foot_z, foot_y, (.16*sin(2*pi*swing)*sin(pi*swing)) if walk else 0)
            reach = (1.055 if s==1 else .98)*hit + .15*snap
            pendulum = (.36*s*h if walk else .048*breath*s)
            pose(side+'Shoulder', euler(-.09*reach,-s*.14*reach,s*.035*reach))
            pose(side+'Arm',euler(-.14+pendulum-reach+.36*coil-.135*hit,s*.155*hit,
                                  s*(.083-.018*reach+.12*coil+.024*shift)))
            pose(side+'ForeArm',euler(-.11-.25*reach-.24*coil-.12*max(0,-pendulum),
                                      -s*(.06+.12*reach),0) @ rot("Y", -s*.65*hit))
            pose(side+'Hand',euler(.09-.15*reach+.08*sin(phi+.6*s),-s*.29*hit,s*(.06+.38*reach)))
            # Curl each phalanx in its own palm's frame. Leading fingers
            # open first and spread as the clerk reaches forward.
            curl = .46 + .18*breath - .31*hit
            for digit, name_part in enumerate(['Thumb','Index','Middle','Ring','Pinky']):
                flex = Vector((.8,.35*s,s) if digit == 0 else (.45,.06*s,-s)).normalized()
                lag = .045*sin(2*phi-digit*.45)
                spread = [-.33,-.19,-.032,.09,.23][digit]*hit*(1-curl)
                for segment, limit in enumerate([.58,.66,.38], 1):
                    angle = (curl-.36+lag)*limit*(.42 if digit == 0 else 1)
                    turn = rot(flex, angle) @ rot('X', spread if segment == 1 else 0)
                    pose(side+'Hand'+name_part+str(segment), turn)
        opening = .41+.105*breath+.09*sin(3*phi)+.56*hit
        blink = 1-smooth(.014, .11, abs(u-.75)*n/30) if not leap else 0
        for shape, value in [(closed,1-2*opening), (wide,2*opening-1),
                             (lids[0],blink), (lids[1],blink)]:
            shape.value = max(0,min(1,value))
            shape.keyframe_insert(data_path='value', frame=t)
        for key,b in rig.items():
            b.keyframe_insert(data_path='rotation_quaternion', frame=t,group=key)
        rig['Hips'].keyframe_insert(data_path='location',frame=t, group='Hips')
    anim.action = None
    facial.action = None
    # Pair the shape-key and armature slots so each glTF animation
    # contains both sets of tracks, even when no action is active.
    for owner, slot in [(anim,body), (facial,expression)]:
        track = owner.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name,0,clip)
        strip.action_slot = slot
        track.mute = True
    for shape in [closed,wide,*lids]:
        shape.value = 0

scene = bpy.context.scene
scene.render.fps = 30
for name,n in [('Idle',108),('Shamble',46),('Lunge',61)]:
    action(name,n)
for bone in rig.values():
    bone.matrix_basis = Matrix.Identity(4)
scene.frame_start, scene.frame_end = 0, 46
scene.frame_set(0)

# Pack and preview in Blender looking along the source model's +X axis.
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
obj.select_set(True)
bpy.context.view_layer.objects.active = arm
arm.show_in_front = True
arm.data.display_type = 'STICK'
bpy.ops.file.pack_all()
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.region_3d.view_location = (0, 0, .50)
        space.region_3d.view_distance = 1.6
        space.region_3d.view_rotation = (.5,.5,.5,.5)
        space.overlay.show_overlays = False
        space.shading.type = 'SOLID'
        space.shading.color_type = 'TEXTURE'
        space.shading.light = 'FLAT'
bpy.ops.export_scene.gltf(filepath=str(folder / 'clerk-motion.glb'),
                          use_selection=True, export_format='GLB', export_image_format='AUTO',
                          export_animation_mode='ACTIONS', export_force_sampling=True,
                          export_vertex_color='ACTIVE', export_morph=True, export_morph_normal=True,
                          export_skins=True, export_all_influences=False)

# Open on the walk cycle in Blender. Switch the matching pair of NLA
# tracks on the armature and the shape keys to preview another clip.
for target in (arm, mesh.shape_keys):
    for track in target.animation_data.nla_tracks:
        track.mute = track.name != 'Shamble'
scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'clerk-motion.blend'), compress=True)
