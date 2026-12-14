"""Fit the waitress's Tripo/Mixamo export and bake the three loops for Infected Study.
Measurements are in thousandths of the standing height, X right, Y up, Z forward.
"""
from pathlib import Path
from math import pi, sin, cos, sqrt, exp
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from infected_masks import bake_masks, smooth

folder = Path(__file__).resolve().parents[1] / 'comparisons' / 'tripo'
output = folder / 'waitress-motion'
if '--replace' not in sys.argv and any(output.with_suffix(s).exists() for s in ['.glb', '.blend']):
    raise FileExistsError('Save edits separately, then pass -- --replace to rebuild the motion study')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
assert 'FINISHED' in bpy.ops.import_scene.gltf(filepath=str(folder / 'waitress-rig.glb'))
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
obj = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
mesh = obj.data
obj.name = 'Waitress'
arm.name = 'Motion study'
prefix = 'mixamorig:'

def world(v):
    return Vector((v.y, v.z, v.x)) * 1000

def local(p):
    return Vector((p[2], p[0], p[1])) * .001

def rot(axis, angle):
    return Matrix.Rotation(angle, 3, axis)

# Recompute smooth normals across the repaired contacts and eyelids.
if mesh.has_custom_normals:
    bpy.context.view_layer.objects.active = obj
    bpy.ops.mesh.customdata_custom_splitnormals_clear()

bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.000002)
bm.normal_update()
deform = bm.verts.layers.deform.active
uv = bm.loops.layers.uv.active

def parts(available):
    available = set(available)
    groups = []
    while available:
        queue = [available.pop()]
        for v in queue:
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in available:
                    available.remove(w)
                    queue.append(w)
        groups.append(set(queue))
    return sorted(groups, key=len, reverse=True)

def weights(v, items):
    g = v[deform]
    g.clear()
    for key,val in items:
        if val > .00001:
            g[obj.vertex_groups[prefix+key].index] = val

# The remesh bridges each dangling hand to the closest stocking or skirt.
# A short cut across those pinches releases the hands without losing a
# strip of UVs. Solve a minimum cut on the local triangle adjacency graph,
# discounting inward folds. Anchor the two sides with the measured sections.
def contact_edges():
    from collections import defaultdict, deque
    flow = defaultdict(dict)
    def link(i,j,c):
        flow[i][j] = c
        flow[j][i] = c
    region = {f for f in bm.faces if 175 < world(f.calc_center_median()).y < 470}
    for f in region:
        x,y,z = world(f.calc_center_median())
        if x > 0:
            d = x + .8*z - 139 + 12*smooth(343,312,y)
        else:
            d = -x + .76*z - 169 + 16*smooth(340,374,y)
        if y > 385 or y < 280:
            continue
        if x > 0 and y < 325:
            d = 40 if z>41 or x>169 else -40 if z<4 and x<123 else 0
        if x < 0 and y < 307:
            d = 40 if z>117 or x<-137 and z>58 else -40 if z<54 and x>-115 else 0
        if z < -40 or abs(x) < 65:
            d = -100
        if x>0 and 310 <= y < 385 and z<0 and x<144:
            d = -50
        if abs(d) > 22:
            link('hand' if d>0 else 'leg', f, 1e6)
    for e in bm.edges:
        if len(e.link_faces)!=2 or not all(f in region for f in e.link_faces):
            continue
        crease = e.calc_face_angle_signed(0)
        cost = e.calc_length()*1000*(1-.78*smooth(-.12,-.95,crease))
        link(*e.link_faces,cost)
    while True:
        queue = deque(['hand'])
        prev = {'hand':None}
        while queue and 'leg' not in prev:
            i = queue.popleft()
            for j,c in flow[i].items():
                if c > 1e-6 and j not in prev:
                    prev[j] = i
                    queue.append(j)
        if 'leg' not in prev:
            break
        path = []
        i = 'leg'
        while i != 'hand':
            path.append((prev[i],i))
            i = prev[i]
        push = min(flow[i][j] for i,j in path)
        for i,j in path:
            flow[i][j] -= push
            flow[j][i] += push
    return [e for e in bm.edges if len(e.link_faces)==2 and
            all(f in region for f in e.link_faces) and sum(f in prev for f in e.link_faces)==1]

cuts = contact_edges()
bmesh.ops.split_edges(bm, edges=cuts)

lower, right, left = parts(v for v in bm.verts if world(v.co).y < 650)[:3]
assert len(right) == 1067 and len(left) == 980
# Close the two sides of each contact independently. The larger palm patch
# needs an extra ring. Reuse shadowed texels on the same surface for the
# previously hidden contact area instead of stretching the whole UV island.
boundary = [e for e in bm.edges if e.is_boundary]
caps = bmesh.ops.holes_fill(bm,edges=boundary)['faces']
while any(e.is_boundary for e in bm.edges):
    e = next(e for e in bm.edges if e.is_boundary)
    start = e.link_loops[0]
    loop = [start.link_loop_next.vert, start.vert]
    while True:
        nxt = next(edge.other_vert(loop[-1]) for edge in loop[-1].link_edges
                   if edge.is_boundary and edge.other_vert(loop[-1]) != loop[-2])
        if nxt == loop[0]:
            break
        loop.append(nxt)
    caps.append(bm.faces.new(loop))
# An inset prevents triangulation from taking a shortcut through an
# existing face on the concave rim of the left palm. Fair the new surface
# before weight transfer, retaining the boundary's original artwork.
import numpy as np
pic = next(p for p in bpy.data.images if p.packed_file and p.colorspace_settings.name=='sRGB')
texels = np.empty(2048*2048*4, np.float32)
pic.pixels.foreach_get(texels)
texels = np.reshape(texels,(2048,2048,4))

def color(st):
    return texels[int(st.y*2048)%2048,int(st.x*2048)%2048,0]

patches, interior = set(), set()
for f in caps:
    center = f.calc_center_median()
    rim = list(f.verts)
    patches.update(rim)
    region = next(part for part in [right,left,lower] if rim[0] in part)
    pick = [l[uv].uv.copy() for v in rim for l in v.link_loops if l.face not in caps]
    sample = sorted(pick,key=color)[len(pick)//2]
    if len(rim)==3:
        faces = [f]
    else:
        bm.faces.remove(f)
        inner = [bm.verts.new(v.co.lerp(center,.42)) for v in rim]
        region.update(inner)
        interior.update(inner)
        faces = [bm.faces.new((rim[i-1],rim[i],inner[i],inner[i-1])) for i in range(len(rim))]
        faces.append(bm.faces.new(inner))
    for poly in faces:
        for l in poly.loops:
            l[uv].uv = sample + Vector(((l.vert.co.z-center.z)*.02,(l.vert.co.x-center.x)*.02))
    bmesh.ops.triangulate(bm,faces=faces)
for zone,iters,strength in [(patches,3,.4),(interior,8,.65)]:
    for _ in range(iters):
        bmesh.ops.smooth_vert(bm,verts=list(zone),factor=strength,use_axis_x=True,use_axis_y=True,use_axis_z=True)
assert all(e.is_manifold for e in bm.edges)

# The automatic right wrist was inside the knee and several joint chains
# extended below their actual fingertips. Locate each joint in the released
# mesh. Root to middle tip measures the same on both sides.
chains = {
    'Right': {
        'Thumb': [(-112,335,104),(-96,307,115),(-94,282,115),(-94,261,113)],
        'Index': [(-125,297,122),(-132,263,127),(-118,238,113),(-109,221,105)],
        'Middle':[(-146,294,103),(-153,256,106),(-141,231,94),(-129,211,84)],
        'Ring':  [(-156,293,80),(-161,258,77),(-151,238,65),(-141,219,56)],
        'Pinky': [(-157,289,60),(-164,262,50),(-163,248,40),(-161,238,37)],
    },
    'Left': {
        'Thumb': [(137,356,36),(113,332,48),(111,306,46),(103,285,45)],
        'Index': [(151,314,51),(149,274,61),(133,250,47),(122,235,36)],
        'Middle':[(167,309,38),(171,271,45),(161,246,32),(146,224,21)],
        'Ring':  [(173,306,21),(179,275,17),(166,253,2),(155,239,-3)],
        'Pinky': [(174,309,1),(181,288,-6),(170,270,-17),(161,260,-23)],
    },
}
wrists = {'Right':(-126,368,81), 'Left':(155,381,18)}
extras = {
    'Ponytail': ('Head',(-28,906,94),(-111,868,42)),
    'LooseCurls': ('Ponytail',(-111,868,42),(-164,746,66)),
    'Ribbon': ('Head',(61,904,139),(145,859,122)),
    'ApronTie': ('Hips',(-98,570,-77),(-191,488,-40)),
    'Hem': ('Hips',(0,569,-163),(0,346,-209)),
}
for name in extras:
    obj.vertex_groups.new(name=prefix+name)

for side,group in [('Left',left),('Right',right)]:
    wrist = wrists[side]
    elbow = 577 if side=='Left' else 561
    for v in group:
        x,y,z = world(v.co)
        w = smooth(wrist[1]+30,wrist[1]-25,y)
        e = smooth(elbow-45,elbow+50,y)
        weights(v,[(side+'Arm',e),(side+'ForeArm',1-e-w),(side+'Hand',w)])
    # Flood each free finger from the tip up to the webbing, then blend
    # through the joints. The thumb separates much higher than the fingers.
    for digit,points in chains[side].items():
        top = points[0][1]
        root = side+'Hand'+digit
        limit = (315 if side=='Left' else 294) if digit=='Thumb' else (286 if side=='Left' else 275)
        tip = local(points[-1])
        cells = parts(v for v in group if world(v.co).y < limit)
        finger = min(cells,key=lambda part:min((v.co-tip).length_squared for v in part))
        for _ in range(6):
            for v in list(finger):
                for edge in v.link_edges:
                    u = edge.other_vert(v)
                    x,y,z = world(u.co)
                    if limit <= y < top+13:
                        dx,dz = x-points[0][0],z-points[0][2]
                        if digit=='Thumb':
                            dx = x-(points[1][0]+smooth(points[1][1],top,y)*(points[0][0]-points[1][0]))
                            dz = z-(points[1][2]+smooth(points[1][1],top,y)*(points[0][2]-points[1][2]))
                        if (dx*dx+dz*dz) < (20 if digit=='Thumb' else 15)**2:
                            finger.add(u)
        for v in finger:
            y = world(v.co).y
            a = smooth(top-12,top+11,y)
            b = smooth(points[1][1]-10,points[1][1]+11,y)
            c = smooth(points[2][1]-8,points[2][1]+8,y)
            weights(v,[(side+'Hand',a),(root+'1',b-a),(root+'2',c-b),(root+'3',1-c)])

def island(fn):
    return parts(v for v in bm.verts if fn(*world(v.co)))[0]

tie = island(lambda x,y,z:445<y<570 and x<-120 and z>-100)
bows = set().union(*[part for part in parts(v for v in bm.verts if world(v.co).x>75 and world(v.co).y>800)
                    if min(world(v.co).z for v in part)>97 and max(world(v.co).x for v in part)>120])
assert len(tie)>140 and len(bows)>150
for v in lower:
    x,y,z = world(v.co)
    side = 'Right' if x<0 else 'Left'
    if y>605:
        # At the sides of the torso some weights were transferred from
        # the elbow. Blend the waist into the original spinal chain.
        if y>635 and abs(x)>105:
            continue
        k = smooth(565,640,y)
        weights(v,[('Hips',1-k),('Spine',k)])
    elif v in tie:
        w = smooth(-119,-177,x)
        weights(v,[('Hips',1-w),('ApronTie',w)])
    else:
        # The rear train and the center of the apron stay shared between
        # both knees. Fade into the ipsilateral thigh beside the front slit.
        ankle = smooth(156,89,y)
        knee = smooth(385,265,y)
        skirt = smooth(-119,-195,z)*smooth(260,322,y)*smooth(552,416,y)
        hip = smooth(427,573,y)
        center = smooth(-51,51,x)
        if skirt>.001 or y>=406:
            w = 1-hip-skirt
            weights(v,[('Hips',hip),('Hem',skirt),('LeftUpLeg',w*center),('RightUpLeg',w*(1-center))])
        else:
            weights(v,[(side+'UpLeg',1-knee),(side+'Leg',knee-ankle),(side+'Foot',ankle)])

# Hair and the cape of the collar meet the shoulder. Keep enough of the
# contact on the torso to avoid pulling the shoulder along with a head turn.
for v in bm.verts:
    x,y,z = world(v.co)
    if y<650:
        continue
    if v in bows:
        w = smooth(75,115,x)
        weights(v,[('Head',1-w),('Ribbon',w)])
        continue
    skull = max(smooth(778,852,y),smooth(111,157,z)*smooth(695,730,y))
    hair = max(smooth(-100,-139,x)*smooth(704,780,y),smooth(835,896,y)*smooth(111,43,z))
    if x < -140 and y>706:
        hair = 1
    skull = max(skull,hair)
    if skull>0:
        tip = hair*smooth(-84,-162,x)*smooth(929,795,y)
        neck = smooth(76,130,z)*smooth(695,756,y)
        weights(v,[('Head',skull-hair),('Ponytail',hair-tip),('LooseCurls',tip),
                   ('Neck',(1-skull)*neck),('Spine2',(1-skull)*(1-neck))])
    elif y<772 and z>112 and x>-45 and x<107:
        w = smooth(675,731,y)*smooth(110,158,z)
        weights(v,[('Spine2',1-w),('Neck',w)])

# Diffuse hard transitions over edges, never across empty space.
def soften(zone, iterations):
    for _ in range(iterations):
        blended = []
        for v in zone:
            g = v[deform]
            w = {k:.43*g[k] for k in g.keys()}
            for edge in v.link_edges:
                other = edge.other_vert(v)[deform]
                for k in other.keys():
                    w[k] = w.get(k,0)+.57*other[k]/len(v.link_edges)
            keys = sorted(w,key=w.get,reverse=True)[:4]
            total = sum(w[k] for k in keys)
            blended.append((v,[(k,w[k]/total) for k in keys]))
        for v,items in blended:
            g = v[deform]
            g.clear()
            for k,val in items:
                g[k] = val

soften([v for v in bm.verts if 265 < world(v.co).y < 885],2)
soften([v for v in bm.verts if 615 < world(v.co).y < 858 or
        v in lower and 310<world(v.co).y<563],5)

# Invert the tilt, yaw and pitch of the standing portrait. The local Y
# coordinate increases down the cheeks from the base of the nose.
axes = rot('Z',.53) @ rot('Y',-.064) @ rot('X',.34)
origin = Vector((39,772,217))

def face(q):
    p = axes.transposed() @ (q-origin)
    return Vector((p.x,-p.y,p.z))

def delta(x,y,z):
    return local(axes @ Vector((x,-y,z)))

def flexible(q):
    x,y,z = face(q)
    return (abs(x)<31 and 2<y<45 and z>-32 or
            10<abs(x)<52 and -51<y<-17 and -28<z<3)

edges = [e for e in bm.edges if all(flexible(world(v.co)) for v in e.verts)]
bmesh.ops.subdivide_edges(bm,edges=edges,cuts=2,use_grid_fill=True)
bmesh.ops.triangulate(bm,faces=list(bm.faces))
# Round the knuckles and cut patches without erasing the nails.
digits = [e for e in bm.edges if all(any("Hand" in obj.vertex_groups[k].name for k in v[deform].keys()) for v in e.verts)
          and max(world(v.co).y for v in e.verts)<390]
bmesh.ops.subdivide_edges(bm,edges=digits,cuts=1,use_grid_fill=True)
bmesh.ops.triangulate(bm,faces=list(bm.faces))
detail = [v for v in bm.verts if 205 < world(v.co).y < 390 and
          any('Hand' in obj.vertex_groups[k].name for k in v[deform].keys())]
bmesh.ops.smooth_vert(bm,verts=detail,factor=.34,use_axis_x=True,use_axis_y=True,use_axis_z=True)
soften(detail,1)
assert all(e.is_manifold for e in bm.edges)
bm.normal_update()
bm.to_mesh(mesh)
bm.free()
mesh.update()
assert not mesh.validate(verbose=True)
for p in mesh.polygons:
    p.use_smooth = True
print('Study mesh',len(mesh.vertices),'vertices',len(mesh.polygons),'triangles')
bake_masks(mesh)

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
bones = arm.data.edit_bones
for side,hand in chains.items():
    bones[prefix+side+'ForeArm'].tail = local(wrists[side])
    palm = bones[prefix+side+'Hand']
    palm.head = local(wrists[side])
    palm.tail = local(hand['Middle'][0])
    for digit,points in hand.items():
        for i in range(4):
            bone = bones[prefix+side+'Hand'+digit+str(i+1)]
            bone.head = local(points[i])
            bone.tail = local(points[i+1]) if i<3 else 2*bone.head-local(points[i-1])
for name,(parent,top,end) in extras.items():
    bone = bones.new(prefix+name)
    bone.head,bone.tail = local(top),local(end)
    bone.parent = bones[prefix+parent]
bpy.ops.object.mode_set(mode='OBJECT')

basis = obj.shape_key_add(name='Basis')
wide = obj.shape_key_add(name='Snarl')
closed = obj.shape_key_add(name='Clench')
lids = [obj.shape_key_add(name='Blink'+s) for s in ['R','L']]
shade = mesh.color_attributes.new(name='Cavity',type='FLOAT_COLOR',domain='POINT')
for i,v in enumerate(mesh.vertices):
    x,y,z = face(world(v.co))
    u = abs(x-1)
    cavity = smooth(16,21,y)*smooth(32,26,y)*smooth(-11,-27,z)*smooth(-52,-36,z)*smooth(21,13,u)
    shade.data[i].color = (1-.94*cavity,1-.98*cavity,1-.98*cavity,1)
    if 0<y<84 and u<63 and -82<z<16:
        # The teeth belong to the same surface as the lips. Rotate the
        # lower arch from beneath the ears and leave the upper arch still.
        seam = 22.8-2.5*smooth(10,20,u)
        spread = 2+12*smooth(12,28,u)+8*smooth(-13,-35,z)
        strength = smooth(seam-spread,seam+spread,y)*smooth(-77,-31,z)
        strength *= smooth(56,28,u)*smooth(81,61,y)
        lip = smooth(24,14,u)*smooth(43,36,y)*smooth(-16,-4,z)
        for shape,angle in [(wide,.165),(closed,-.245)]:
            dy = (y+15)*(cos(angle)-1)+(z+69)*sin(angle)
            dz = (z+69)*(cos(angle)-1)-(y+15)*sin(angle)
            if shape==closed:
                dy -= lip*4
                dz -= lip*2
            shape.data[i].co += delta(0,dy*strength,dz*strength)
    for key,cx,cy,slope in [(lids[0],-28.5,-33.4,.19),(lids[1],31,-33.2,-.12)]:
        dx,dy = x-cx,y-cy-slope*(x-cx)
        if abs(dx)<18 and abs(dy)<14 and -28<z<3:
            w = smooth(17,9,abs(dx))*smooth(14,6,abs(dy))*smooth(-28,-19,z)*smooth(3,-7,z)
            # Roll the orbital rims over the white in a shallow arc.
            fold = 1.7-.016*dx**2-dy-1.9*max(-1,min(1,dy/4))
            key.data[i].co += delta(0,w*fold,w*(2-.16*dy-6.9*exp(-(dy/4.7)**2)))

# Compose rotations in the original pose's coordinate system. Each Mixamo
# bone has a different local roll, so convert before inserting quaternion keys.
rig = {b.name.removeprefix(prefix): b for b in arm.pose.bones}
rest = {k: world(v.bone.head_local) for k,v in rig.items()}
axes3 = Matrix(((0,0,1),(1,0,0),(0,1,0)))
frames = {k: axes3.transposed() @ b.bone.matrix_local.to_3x3() for k,b in rig.items()}
def euler(x=0,y=0,z=0):
    return rot('Y', y) @ rot('X', x) @ rot('Z', z)
turns = {'Hips':Matrix.Identity(3)}
def parent_turn(name):
    return turns[rig[name].parent.name.removeprefix(prefix)]

def pose(name, rotation):
    turns[name] = parent_turn(name) @ rotation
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
soles = {side: [world(v.co) for v in mesh.vertices if v.co.z < .046 and v.co.y*sign > 0]
         for side,sign in [('Left',1),('Right',-1)]}

def plant(side, offset, stride, lift, angle):
    hip, knee, ankle = [rest[side+part] for part in ['UpLeg','Leg','Foot']]
    a, b = knee-hip, ankle-knee
    # The left sneaker is tipped onto its toe in the original. Level
    # the sole and account for the changing toe pivot during transfer.
    angle -= .146 if side=='Left' else .042
    foot = euler(angle)
    lift -= min((foot@(p-ankle)).y for p in soles[side])+ankle.y
    goal = ankle+Vector((0,lift,stride))-(hip+offset)
    d = min(goal.length, a.length+b.length-.4)
    axis = goal.normalized()
    pole = Vector((.2 if side == 'Left' else .14,0,1))
    pole = (pole-axis*axis.dot(pole)).normalized()
    along = (d*d + a.length_squared-b.length_squared)/(2*d)
    upper = axis*along + pole*sqrt(max(0, a.length_squared-along*along))
    lower = axis*d - upper
    r1 = bone_from_to(a, upper)
    r2 = bone_from_to(b, lower)
    pose(side+'UpLeg', r1)
    pose(side+'Leg', r1.transposed() @ r2)
    pose(side+'Foot', r2.transposed() @ foot)

# Splay the thumb away from the palm as the arms arrive. Targets are
# segment directions in the frontal drawing, mirrored for the second hand.
reach_pose = [
    [(-.66,.04,.71),(-.65,-.08,.77),(-.56,-.14,.81)],
    [(-.24,.68,.74),(-.19,.32,.92),(-.12,-.22,.96)],
    [(.14,.81,.55),(.14,.41,.88),(.18,-.21,.95)],
    [(.55,.61,.56),(.51,.28,.86),(.44,.01,.88)],
    [(.78,.11,.53),(.67,-.04,.69),(.51,-.17,.79)],
]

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
                          -twist*.65+.048*breath, -.07+.074*sin(phi+.8)-.18*hit))
        # Stagger the tips of the curls, scarf and apron behind the body.
        trail = sin(phi-.68)
        pose('Ponytail',euler(.052*trail+.10*lag,.071*h,-.055*shift+.07*coil))
        pose('LooseCurls',euler(.088*h-.15*lag,.065*trail,.107*trail+.12*lag))
        pose('Ribbon',euler(.1*trail,.12*h+.19*lag,.13*sin(2*phi-.8)-.15*lag))
        pose('ApronTie',euler(.105*trail-.23*lag,-.08*shift,.11*h+.08*hit))
        pose('Hem',euler(.05*trail+.1*hit,.065*h if walk else .04*shift,-.05*shift))
        for side,s in [('Left',1),('Right',-1)]:
            part = (u+(0 if s==1 else .5))%1
            swing = max(0,(part-.54)/.46)
            step = 1-2*part/.54 if part<=.54 else 2*smooth(0,1,swing)-1
            foot_z = 88*step+(-74-rest[side+'Foot'].z) if walk else 0
            foot_y = (57 if s==1 else 39)*sin(swing*pi)**2 if walk else 0
            plant(side, offset, foot_z, foot_y, (.16*sin(2*pi*swing)*sin(pi*swing)) if walk else 0)
            reach = (1.055 if s==1 else .98)*hit + .15*snap
            pendulum = (.29*s*h if walk else .048*breath*s)
            pose(side+'Shoulder', euler(-.09*reach,-s*.14*reach,s*.035*reach))
            pose(side+'Arm',euler(-.195+pendulum-reach+.18*coil-.095*hit,s*.175*hit,
                                  s*(.138+.022*reach+.11*coil+.022*shift)))
            pose(side+'ForeArm',euler(-.09-.205*reach-.24*coil-.12*max(0,-pendulum),
                                      -s*(.06+.12*reach),0) @ rot("Y", -s*.54*hit))
            pose(side+'Hand',euler(.09-.15*reach+.08*sin(phi+.6*s),-s*.29*hit,s*(.06+.32*reach)))
            # Curl each phalanx in its own palm's frame. Leading fingers
            # open first and spread as the waitress reaches forward.
            curl = .46 + .18*breath - .31*hit
            for digit, name_part in enumerate(['Thumb','Index','Middle','Ring','Pinky']):
                flex = Vector((.8,.35*s,s) if digit == 0 else (.45,.06*s,-s)).normalized()
                delay = .045*sin(2*phi-digit*.45)
                spread = [-.33,-.19,-.032,.09,.23][digit]*hit*(1-curl)
                for segment, limit in enumerate([.58,.66,.38], 1):
                    angle = (curl-.36+delay)*limit*(.42 if digit == 0 else 1)
                    turn = rot(flex, angle) @ rot('X', spread if segment == 1 else 0)
                    joint = side+'Hand'+name_part+str(segment)
                    if hit:
                        dx,dy,dz = reach_pose[digit][segment-1]
                        direction = Vector((s*dx,dy,dz)).normalized()
                        axis = rest[joint[:-1]+str(segment+1)]-rest[joint]
                        adjust = bone_from_to(turn @ axis, parent_turn(joint).transposed() @ direction)
                        turn = Matrix.Identity(3).lerp(adjust,hit) @ turn
                    pose(joint,turn)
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
reference = bpy.data.images.load(str(folder / 'waitress-standing.png'))
reference.use_fake_user = True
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
bpy.ops.export_scene.gltf(filepath=str(folder / 'waitress-motion.glb'),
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
bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'waitress-motion.blend'), compress=True)
