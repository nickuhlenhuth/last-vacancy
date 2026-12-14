"""Build the Last Vacancy viewmodel study in Blender. Authoring axes are glTF Y up, +Z toward the eye.
All coordinates are illustration units. The prop is a solid, fictional silhouette with surface relief.
Run with blender -b --factory-startup --python-exit-code 1 -P tools/viewmodel.py
"""
from math import cos, sin, pi, sqrt
from pathlib import Path
import random
import sys

import bmesh
import bpy
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree

out = Path(__file__).resolve().parents[1] / 'pulp' / 'models' / 'viewmodel'
palette = dict(Steel='476173', Blue='2d3f52', Ink='0a0b13', Trim='83929a', Rubber='2d2730',
               Leather='35303a', Graphite='1e202d', Seam='ac8360', Skin='e8834c', Nail='f69662',
               Crease='671e17', Ochre='ffac21', Canvas='a84a1b', Light='ffdfaa')
materials = {}

def new_study():
    """Initialize a fresh build only when a generator runs, never at import."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    random.seed(861)
    materials.clear()
    for name, h in palette.items():
        m = bpy.data.materials.new(name)
        m.diffuse_color = tuple((int(h[i:i+2], 16)/255)**2.2 for i in (0, 2, 4)) + (1,)
        m.metallic = .6 if name in ('Steel','Trim','Blue') else 0
        m.roughness = .47
        materials[name] = m


def xyz(p):
    return V((p[0], -p[2], p[1]))


def bone(name, parent, a, b):
    joint = rig.data.edit_bones.new(name)
    joint.head, joint.tail = xyz(a), xyz(b)
    if parent:
        joint.parent = rig.data.edit_bones[parent]


def blend(a, b, t):
    return {a: 1-t, b: t}


def start():
    global verts, weights, faces, slots, coords, smooth, edges
    verts, weights, faces, slots, coords, smooth, edges = [], [], [], [], [], [], []


def point(p, weight=None):
    weights.append({weight: 1} if isinstance(weight, str) else weight)
    verts.append(xyz(p))
    return len(verts)-1


def face(ids, mat, uv=None, soft=True, edge=0):
    faces.append(ids)
    coords.append(uv)
    slots.append(mat)
    smooth.append(soft)
    edges.append(edge)


def finish(name, skin=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    used = list(dict.fromkeys(slots))
    for m in used:
        mesh.materials.append(materials[m])
    uv = mesh.uv_layers.new(name='Print')
    attr = mesh.attributes.new(name='bevel', type='FLOAT', domain='FACE')
    for i, p in enumerate(mesh.polygons):
        p.material_index = used.index(slots[i])
        p.use_smooth = smooth[i]
        attr.data[i].value = edges[i]
        axis = max(range(3), key=lambda k:abs(p.normal[k]))
        for j, loop in enumerate(p.loop_indices):
            x, z, y = verts[p.vertices[j]]
            uv.data[loop].uv = coords[i][j] if coords[i] else ((-z,y), (x,y), (x,-z))[axis]
    if skin:
        groups = {b.name:obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
        for i, row in enumerate(weights):
            assert abs(sum(row.values())-1) < .0001
            for b, w in row.items():
                if w > 0:
                    groups[b].add([i], w, 'REPLACE')
        obj.parent = rig
        obj.modifiers.new('Skin', 'ARMATURE').object = rig
    return obj


# Extruded graphic silhouettes. Use actual bevel faces as an edge-paint mask.
def relief(mat, axis, path, lo, hi, width=.03, steps=2):
    bm = bmesh.new()
    def loop(depth):
        return [bm.verts.new(((depth,v,u), (u,depth,v), (u,v,depth))[axis]) for u,v in path]
    a, b = loop(lo), loop(hi)
    bm.faces.new(a)
    bm.faces.new(b)
    for i in range(len(path)):
        bm.faces.new([a[i-1],a[i],b[i],b[i-1]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if width:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=width, segments=steps, affect='EDGES',
                        clamp_overlap=True, material=1)
    ids = {v:point(v.co) for v in bm.verts}
    for p in bm.faces:
        face([ids[v] for v in p.verts], mat, soft=False, edge=p.material_index)
    bm.free()


def block(mat, a, b, width=.03):
    x, y, z = a
    X, Y, Z = b
    relief(mat, 2, [(x,y),(X,y),(X,Y),(x,Y)], z, Z, width)


def strip(mat, rows, close=True):
    """rows are circular sections of (position, skin weights, uv) samples, last UV wraps."""
    prev = None
    for row in rows:
        n = len(row)-1
        ring = [point(p,w) for p,w,t in row[:-1]]
        if prev is None:
            if close:
                face(ring[::-1], mat, soft=False)
        else:
            for j in range(n):
                k = (j+1)%n
                face([prev[j],prev[k],ring[k],ring[j]], mat,
                     [old[j][2], old[j+1][2], row[j+1][2], row[j][2]])
        prev, old = ring,row
    if close:
        face(ring, mat, soft=False)


def cord(mat, samples, radius, n=6):
    """Parallel transport the cross-section of a pen stroke or welt."""
    rows = []
    positions = [V(v) for v,w in samples]
    d = 0
    for i, (p,w) in enumerate(samples):
        t = (positions[min(i+1,len(samples)-1)]-positions[max(i-1,0)]).normalized()
        if i == 0:
            u = t.orthogonal().normalized()
        else:
            u = (u-t*u.dot(t)).normalized()
            d += (positions[i]-positions[i-1]).length
        v = t.cross(u)
        r = radius(i/(len(samples)-1)) if callable(radius) else radius
        rows.append([(V(p)+r*(u*cos(j*2*pi/n)+v*sin(j*2*pi/n)), w, (j*2*pi*r/n,d))
                     for j in range(n+1)])
    strip(mat, rows)


def stud(c, axis, r, profile, weight=None):
    axis = V(axis).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    for mat, h, rr, h2, rr2 in profile:
        rows = []
        for y,scale in [(h,rr),(h2,rr2)]:
            rows.append([(V(c)+r*(axis*y+scale*(u*cos(j*pi/16)+v*sin(j*pi/16))),
                          weight, (j*pi*r/16, y*r)) for j in range(33)])
        strip(mat, rows, close=False)


rivet = [('Ink',-.18,1,.08,1),('Trim',.08,1,.17,.88),('Blue',.17,.88,.17,.73),
         ('Ink',.17,.73,.175,.61),('Steel',.175,.61,.24,.52),('Steel',.24,.52,.255,.001)]


# Centre of the inked panel in the illustration. Export its registration point
# with the moving art so the preview never needs model-space coordinates.
case_origin = (.05, 2.96, -4.51)


def prop():
    start()
    # Chamfered silhouette, band of shadow and armor panels.
    profile = [(-.91,1.39),(-.91,2.55),(-.68,2.87),(-.55,2.92),
               (.55,2.92),(.68,2.87),(.91,2.55),(.91,1.39),(.84,1.3),(-.84,1.3)]
    relief('Steel',2,profile,-7.94,1.02,.063,3)
    relief('Blue',2,[(x*1.012,2.1+(y-2.1)*1.01) for x,y in profile],-8.36,-7.97,.053)
    relief('Ink',2,[(x*.95,2.1+(y-2.1)*.96) for x,y in profile],-8.01,-7.9,.02)
    # Recessed crown, ribs, rear plate and orange hazard bars (painted by the shader).
    relief('Ink',1,[(-.53,-5.2),(-.35,-5.42),(.35,-5.42),(.55,-5.21),
                    (.55,-1.17),(-.57,-1.17)],2.86,2.96,.043)
    # Leave the dark inlay exposed, with a thin lip on either side for occlusion.
    for s in (-1,1):
        block('Blue',(s*.458-.055,2.929,-5.2),(s*.458+.055,3.052,-3.69),.028)
    block('Steel',(-.45,2.97,-3.75),(.45,3.09,-.41),.05)
    block('Blue',(-.6,2.875,-8.21),(.6,2.985,-7.45))
    relief('Blue',0,[(-8.09,2.94),(-8.02,3.26),(-7.76,3.26),(-7.52,2.94)],-.19,.19,.042)
    relief('Blue',2,[(-.72,2.89),(-.57,3.4),(-.24,3.4),(-.21,3.13),
                     (.21,3.13),(.24,3.4),(.57,3.4),(.72,2.89)],.16,.71,.051)
    relief('Blue',2,[(x*.91,2.1+(y-2.1)*.95) for x,y in profile],.98,1.114,.045)
    for s in (-1,1):
        stud((s*.91,1.74,.34),(s,0,0),.213,rivet)
        for z,y,h in [(-6.18,2.22,.15),(-5.76,2.05,.12),(-5.58,2.26,.087)]:
            cord('Blue',[((s*.922,y+2*h,z),None),((s*.924,y,z),None),((s*.924,y-.17*h,z),None)],
                 lambda t:.003+h*.38*sin(t*pi*.78)**2)
            cord('Light',[((s*(.922+h*.38),y+.47*h,z),None),((s*(.922+h*.38),y+.05*h,z),None)],h*.19)
        for i in range(7):
            z = -2.17+i*.25
            # Dark ink pockets, each with a thin polished lip.
            relief('Ink',0,[(z,1.345),(z-.083,2.565),(z+.042,2.565),(z+.125,1.345)],s*.89,s*.925,.012)
            relief('Trim',0,[(z+.125,1.375),(z+.042,2.55),(z+.091,2.55),(z+.174,1.375)],s*.902,s*.94,.011)
            cord('Ink',[((s*.919,2.55,z-.023),None),((s*.76,2.78,z-.023),None)],.045)
    slide = finish('Slide',False)
    start()
    relief('Blue',0,[(1.11,.96),(1.48,.96),(1.47,1.54),(1.76,1.93),
                     (1.72,2.27),(1.53,2.46),(1.09,2.46)],-.335,.335,.06)
    for i in range(6):
        z = 1.75-abs(i-2.5)**2*.017
        y = 2.16+(i-2.5)*.089
        block('Trim',(-.292,y,z-.08),(.292,y+.039,z+.035),.015)
    hammer = finish('Hammer',False)
    start()
    relief('Ink',2,[(-.52,.81),(-.58,2.59),(.58,2.59),(.52,.81)],1.098,1.207,.05)
    block('Ink',(-.855,1.15,-8.1),(.855,1.36,1.04))
    rail = [(-8.18,1.21),(-8.18,.78),(-7.82,.51),(-6.45,.51),(-6.3,.39),
            (-2.49,.39),(-2.26,.28),(-.33,.25),(.03,.06),(1.34,.12),(1.42,.36),(1.24,1.21)]
    relief('Blue',0,rail,-.88,.88,.062)
    relief('Ink',0,[(-6.47,.44),(-6.29,.28),(-4.55,.28),(-4.39,.43)],-.67,.67)
    # Keep the solid circular artwork on the stationary silhouette. The
    # rounded blue relief continues behind it during the brief reveal.
    stud((0,2.14,-8.36),(0,0,-1),.61,[
        ('Steel',-1.26,.94,-.095,.94),
        ('Trim',-.095,.94,-.043,1),
        ('Ink',-.043,1,.08,1),
        *rivet[1:4],
        ('Ink',.17,.63,.17,.001),
    ])
    relief('Steel',2,[(-.79,.44),(-.74,1.14),(-.53,1.14),(-.43,.76),
                      (.43,.76),(.53,1.14),(.74,1.14),(.79,.44)],1.09,1.55,.055)
    # One solid inset patterned handle and a curved open silhouette.
    relief('Blue',0,[(-2.16,.64),(.78,.64),(1.47,-4.88),(-1.34,-4.88)],-.79,.79,.12,3)
    relief('Ink',0,[(-1.45,-4.72),(1.48,-4.72),(1.58,-5.08),(-1.38,-5.08)],-.83,.83,.082)
    relief('Blue',0,[(-1.36,-5.01),(1.55,-5.01),(1.59,-5.2),(-1.31,-5.2)],-.84,.84,.043)
    frame = [(-4.72,.46),(-4.4,.16),(-4.27,-.11),(-4.25,-.83),(-4.16,-1.08),
             (-3.91,-1.27),(-1.83,-1.27),(-1.84,-.98),(-3.72,-.98),(-3.91,-.86),
             (-3.97,-.69),(-3.97,-.05),(-3.85,.09),(-3.57,.18),(-1.84,.18),(-1.86,.49)]
    relief('Blue',0,frame,-.46,.46,.077,3)
    for s in (-1,1):
        def side(m,path,a,b,w):
            relief(m,0,path,s*a,s*b,w)
        side('Rubber',[(-2.06,.32),(-1.78,.58),(.43,.58),(.7,.19),(1.34,-4.64),
                       (-1.29,-4.64)],.758,.89,.066)
        side('Blue',[(-3.34,.65),(-3.46,.78),(-3.37,1.06),(-1.63,1.06),
                     (-1.54,.81),(-1.63,.65)],.862,.994,.058)
        side('Steel',[(-2.92,.715),(-2.92,1.09),(-1.81,1.09),(-1.81,.715)],.984,1.084,.033)
        for z,y,r in [(-1.41,.07,.18),(-.53,-4.13,.204)]:
            stud((s*(.91 if y>1 else .89),y,z),(s,0,0),r,rivet)
    return finish('Sidearm',False), slide, hammer


def spline(keys, t):
    i = max(0,min(int(t),len(keys)-2))
    a,b,c,d = keys[max(0,i-1)],keys[i],keys[i+1],keys[min(i+2,len(keys)-1)]
    t -= i
    return [y+.5*t*(z-x+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x))) for x,y,z,w in zip(a,b,c,d)]


def path(keys, weights, wrinkle=None, fixed=False):
    """Ellipse loft with a surface evaluator shared by seams, nails, pen marks and skin."""
    def at(t, angle, lift=0):
        x,y,z,rx,ry = spline(keys,t)
        if fixed:
            tx = V((1,0,0))
            ty = V((0,1,0))
        else:
            delta = V(spline(keys,t+.001)[:3])-V(spline(keys,t-.001)[:3])
            tz = delta.normalized()
            tx = V((0,1,0)).cross(tz).normalized()
            ty = tz.cross(tx)
        if wrinkle:
            lift += wrinkle(t,angle)
        return V((x,y,z))+tx*cos(angle)*(rx+lift)+ty*sin(angle)*(ry+lift), weights(t)
    return at


def cover(at, mat, begin, end, n=28, rate=5, pad=0):
    rows = []
    m = max(2,round((end-begin)*rate))
    distance = 0
    for i in range(m+1):
        t = begin+(end-begin)*i/m
        points = [at(t,j*2*pi/n,pad) for j in range(n+1)]
        if rows:
            distance += sum((points[k][0]-rows[-1][k][0]).length for k in range(n))/n
        circumference = sum((points[k+1][0]-points[k][0]).length for k in range(n))
        rows.append([(p,w,(j*circumference/n,distance)) for j,(p,w) in enumerate(points)])
    strip(mat,rows)


def stroke(at, mat, keys, width, lift=.004, steps=16, taper=True):
    samples = [at(*spline(keys,(len(keys)-1)*j/steps),lift) for j in range(steps+1)]
    cord(mat,samples,(lambda t:width*(.035+sin(pi*t)**.7)) if taper else width)


def welt(at, t, r, mat='Ink', lift=.0, stitch=False):
    stroke(at,mat,[(t,0),(t,2*pi)],r,lift,52,False)
    if stitch:
        for i in range(48):
            stroke(at,'Seam',[(t+.145,(i+.12)*pi/24),(t+.15,(i+.72)*pi/24)],.014,lift+.008,2,False)


def patch(at, t, a, rt, ra, layers, power=1):
    """Conforming concentric inlay. Layers run from outside to inside."""
    def sp(v):
        return (1 if v>=0 else -1)*abs(v)**power
    last = None
    for mat, scale, raise_by in layers:
        row = []
        for j in range(33):
            b = -j*pi/16
            x,y = rt*scale*sp(cos(b)), ra*scale*sp(sin(b))
            p,w = at(t+x,a+y,raise_by)
            row.append((p,w,(x,y)))
        if last:
            strip(mat,[last,row],False)
        last = row


def finger(name, keys, joints):
    thumb = name=='Thumb'
    names = [name+str(i+1) for i in range(3)]
    for i,j in enumerate(joints):
        bone(names[i], names[i-1] if i else 'Wrist', keys[j][:3],
             keys[joints[i+1] if i<2 else -1][:3])
    def weight(t):
        prev = 'Wrist'
        for j,k in zip(joints,names):
            if t<j+.82:
                return blend(prev,k,max(0,(t-j+.82)/1.64))
            prev = k
        return prev
    cut = 3.35 if thumb else 2.24
    outside = 1.05 if thumb else pi-.075
    def wrinkles(t,a):
        w = .012*sin(t*9+1.2*cos(a*2))+.009*cos(16*t-2*a)
        return w*min(1,max(.16,1-(t-cut)*1.3))
    surface = path(keys, weight, wrinkles)

    def at(t, a, lift=0):
        p, skin = surface(t, a, lift)
        if thumb and t > 3.4:
            # Flatten the medial side against the prop and form a broad dorsal
            # nail bed. Skin, creases and nail all use this same contact surface.
            pressure = min(1, (t-3.4)/.68)
            p.x -= pressure * max(0, p.x+.896)*.95
            pad = min(1, max(0, (t-5.3)/.8))
            p.y -= pad*.22*max(0, sin(a)-.75)
        return p, skin
    cover(at,'Skin',cut-.44,len(keys)-1)
    cover(at,'Leather',0,cut,pad=.044)
    welt(at,cut-.018,.052,'Graphite',.045)
    welt(at,cut-.235,.024,'Ink',.043)
    welt(at,cut-.41,.018,'Leather',.046)
    if thumb:
        for j in range(4):
            t = .61+j*.56
            stroke(at,'Ink',[(t+.3,-.66),(t,0),(t+.42,1.4)],.056,.042)
            stroke(at,'Leather',[(t+.18,-.5),(t-.16,.15),(t+.22,1.11)],.058,.061)
            for k in range(3):
                stroke(at,'Graphite',[(t+.12+k*.05,-.11),(t+.39+k*.07,.87)],.015,.048)

    else:
        # Dorsal openings travel with their own MCP joints as the hand flexes.
        # Use the same loft and weights as the padded finger roots.
        patch(at,1.31,pi+.018,.344,.54,
              [(None,1.2,.049),('Graphite',1.06,.073),('Leather',.98,.089),
               ('Ink',.78,.082),('Skin',.67,.065),('Skin',.01,.073)])
        stroke(at,'Graphite',[(.64,pi-.57),(.53,pi),(.69,pi+.62)],.026,.058)

    # Creases and stylus cuts around the joints.
    for k in ([4.02,5.39] if thumb else joints[1:]):
        for j in range(3):
            a = outside+random.uniform(-.33,.33)
            t = k+.15*j
            stroke(at,'Crease',[(t+.15,a-.75+.14*j),(t,a),(t+.09,a+.56-.09*j)],.021 if j==0 else .008)
        for j in range(5):
            a = outside-.89+j*.113
            stroke(at,'Crease',[(k-.19+j*.05,a),(k+.23+j*.03,a+.097)],.01)
    t = len(keys)-(3.79 if thumb else 2.96)
    a = 1.49 if thumb else outside-.12
    patch(at,t,a,1.08 if thumb else .95,.689 if thumb else .626,[(None,1,.006),('Crease',.96,.024),('Crease',.89,.031),
          ('Nail',.82,.055),('Nail',.54,.069),('Nail',.018,.075)],.62)
    stroke(at,'Light',[(t+.5,a+.31),(t+.7,a+.18),(t+.73,a-.22)],.018,.066)
    for j in range(4):
        stroke(at,'Crease',[(t-.92+j*.09,a-.7),(t-.46+j*.12,a-.82)],.008)


wrist = (.35,-2.2,2.98)
arm_end = (2.61,-5.75,10.9)


def make_hand():
    start()
    def palm_weight(t):
        return blend('Wrist','Forearm',max(0,min(1,(t-6.34)/3.7)))
    palm = path([(1.27,-1.9,-1.46,.23,1.33),(1.35,-1.91,-1.02,.456,1.95),
                 (1.38,-1.94,-.35,.577,2.15),(1.29,-1.92,.49,.72,2.18),
                 (.89,-1.87,1.08,1.07,2.15),(.41,-1.72,1.55,1.54,2.115),
                 (.12,-1.67,1.98,1.69,1.96),(.11,-1.78,2.54,1.69,1.87),
                 wrist+(1.52,1.6),(.5,-2.4,3.34,1.48,1.55),(.65,-2.6,3.78,1.45,1.53),
                 (.78,-2.77,4.04,1.38,1.45)], palm_weight,
                lambda t,a:.032*cos(6*a+1.5*t)+.028*sin(5*t+2*sin(a*3)),True)
    cover(palm,'Leather',0,10.6,48)
    # Folded panels and hand stitching that stay attached across the wrist bend.
    for t,a,b in [(3,-1.55,1.35),(5.3,-1.7,.75),(6.3,2.97,4.92),(7.64,.2,3.94)]:
        stroke(palm,'Ink',[(t+.4,a),(t-.07,(a+b)/2),(t+.4,b)],.069)
        stroke(palm,'Graphite',[(t+.6,a),(t+.1,(a+b)/2),(t+.67,b)],.051,.021)
    # The inside of the hand is uninterrupted leather. Draw folds from
    # the thumb web toward the wrist seam. Leave the centre free of cutouts.
    for t,a in [(5.42,1.97), (6.45,2.45), (6.1,3.38)]:
        stroke(palm,'Ink',[(t-.53,a+.38),(t+.32,a+.092),(t+1.13,a-.11)],.052)
        stroke(palm,'Leather',[(t-.32,a+.36),(t+.58,a+.09),(t+1.33,a-.074)],.043,.02)
        for j in range(4):
            stroke(palm,'Graphite',[(t+.36,a+.24+.026*j),(t+1.19+.058*j,a-.036+.044*j)],.01,.009)
    # Dorsal seams run back from the spaces between adjacent fingers.
    for angle in [.435,-.15,-.74]:
        stroke(palm,'Ink',[(.6,angle),(2.44,angle),(4.78,angle-.17)],.035)
    for i in [0,1]:
        a = 1.42+i*1.54
        stroke(palm,'Graphite',[(4.92,a-.18),(6.73,a),(7.85,a+.27)],.04)
        for j in range(10):
            stroke(palm,'Seam',[(5+j*.265,a-.062+j*.039),(5.15+j*.265,a-.04+j*.039)],.014,.015,3,False)
    # Padded wrist band.
    cover(palm,'Graphite',8.01,9.93,48,pad=.105)
    for t in [7.99,9.89]:
        welt(palm,t,.07,'Ink',.104)
        welt(palm,t+.03,.032,'Leather',.17)
    welt(palm,8.25,.017,'Ink',.105,True)
    welt(palm,9.51,.016,'Ink',.109,True)
    for a in (2.92,.15):
        center,w = palm(8.98,a,.117)
        stud(center,(cos(a),sin(a),0),.289,rivet,w)
    finger('Thumb', [(-.24,-1.18,2.34,.66,.85),(-.64,-.98,1.76,.76,.88),
                     (-1.05,-.64,1.22,.69,.79),(-1.35,-.411,.56,.592,.651),
                     (-1.396,-.285,.056,.548,.589),(-1.402,-.245,-.33,.555,.571),
                     (-1.391,-.364,-.72,.568,.514),(-1.38,-.529,-1.155,.553,.48),
                     (-1.364,-.682,-1.538,.508,.453),(-1.317,-.752,-1.81,.381,.388),
                     (-1.285,-.766,-1.983,.19,.211),(-1.27,-.77,-2.02,.032,.034)], [1,4,6])
    finger('Index', [(1.268,-.646,.32,.327,.436),(1.386,-.41,-.623,.532,.558),
                     (1.33,-.33,-1.38,.478,.495),(1.242,-.28,-2.21,.441,.424),
                     (.99,-.31,-2.687,.43,.426),(.64,-.364,-2.94,.408,.421),
                     (.24,-.42,-3,.405,.426),(-.077,-.45,-2.965,.398,.419),
                     (-.291,-.477,-2.878,.354,.378),(-.47,-.49,-2.775,.246,.282),
                     (-.544,-.51,-2.72,.045,.05)], [1,4,6])
    for i,name in enumerate(('Middle','Ring','Little')):
        y = [-1.755,-2.806,-3.777][i]
        d = i*.162
        s = [1,.964,.849][i]
        keys = [(x,y+dy,z+d,rx*s,ry*s) for x,dy,z,rx,ry in [
            (1.27,.22 if i==2 else 0,.24,.34,.372),(1.423,0,-.68,.532,.575),(1.34,.031,-1.563,.531,.544),
            (1.123,.035,-2.12,.493,.513),(.715,.024,-2.376,.501,.53),
            (.21,.005,-2.423,.478,.487),(-.38,-.025,-2.422,.455,.475),
            (-.845,-.026,-2.304,.445,.477),(-1.184,-.019,-1.99,.472,.49),
            (-1.304,.02,-1.6,.459,.472),(-1.302,.036,-1.245,.405,.459),
            (-1.265,.055,-1.018,.3,.328),(-1.229,.065,-.881,.066,.077)]]
        if i==2:
            keys = [(x+.07,yy,z-.29*max(0,k-8)/4,rx,ry) for k,(x,yy,z,rx,ry) in enumerate(keys)]
        finger(name,keys,[1,4,8])
    bpy.ops.object.mode_set(mode='OBJECT')
    return finish('Glove')


def make_arm():
    start()
    at = path([(.41,-2.31,3.24,1.32,1.4),(.64,-2.58,3.81,1.391,1.5),
               (.85,-2.91,4.59,1.421,1.54),(1.37,-3.47,6.03,1.59,1.62)],
              lambda t:'Forearm',fixed=True)
    cover(at,'Skin',0,3,36)
    for a in (1.77,2.96,3.13,3.31):
        stroke(at,'Crease',[(1.19,a),(1.59,a+.35),(1.51,a+.67)],.017)
    cloth = path([(.756,-2.9,4.29,1.544,1.682),(.859,-2.994,4.48,1.792,1.851),
                  (.945,-3.11,4.79,1.892,1.932),(1.038,-3.26,5.11,1.863,1.838),
                  (1.21,-3.39,5.43,1.724,1.811),(1.31,-3.55,5.81,2.038,2.212),
                  (1.44,-3.72,6.26,2.124,2.17),(1.6,-3.99,6.58,1.949,1.935),
                  (1.73,-4.21,7.19,2.135,2.201),(2.05,-4.78,8.51,2.21,2.36),
                  arm_end+(2.5,2.69)],lambda t:'Forearm',
                 lambda t,a:.09*sin(6*a-.56*t)+.07*cos(9*a+t*.53)+.073*sin(4*t+2*sin(3*a)),True)
    cover(cloth,'Ochre',0,10,64,6)
    welt(cloth,.1,.034,'Canvas')
    welt(cloth,3.87,.066,'Ink')
    welt(cloth,3.5,.02,'Canvas',.002,True)
    for i in range(14):
        a = i*pi/7
        t = random.choice([3.7,6.97])
        stroke(cloth,'Ink',[(t-1.7,a-.29),(t-.42,a),(t,a+.39),(t+.23,a+.58)],.085)
        stroke(cloth,'Light',[(t-2.05,a-.46),(t-1.33,a-.4),(t-.88,a-.31)],.036)
        for j in range(4):
            stroke(cloth,'Canvas',[(t-.2,a+j*.048),(t+.7+j*.12,a+.45+j*.045)],.017)
    return finish('ForearmCloth')


def bake(objects, rays=24):
    """Bake contact occlusion into red, bevel wear into green. No runtime lights baked."""
    vertices, triangles = [], []
    for obj in objects:
        mesh = obj.data
        triangles.extend([tuple(len(vertices)+j for j in p.vertices) for p in mesh.loop_triangles])
        vertices.extend([p.co.copy() for p in mesh.vertices])
    tree = BVHTree.FromPolygons(vertices,triangles,all_triangles=True)
    directions = []
    for i in range(rays):
        a = 2.39996*i
        r = sqrt((i+.5)/rays)
        directions.append(V((r*cos(a),r*sin(a),sqrt(1-r*r))))
    for obj in objects:
        mesh = obj.data
        ao = []
        for v in mesh.vertices:
            n = v.normal
            u = n.orthogonal().normalized()
            t = n.cross(u)
            p = v.co+.013*n
            total = 0
            for d in directions:
                dist = tree.ray_cast(p,u*d.x+t*d.y+n*d.z,.91)[3]
                if dist is not None:
                    total += (1-dist/.91)**1.35
            ao.append(max(0,1-total/rays))
        layer = mesh.color_attributes.new(name='Contact',type='FLOAT_COLOR',domain='CORNER')
        for p in mesh.polygons:
            edge = mesh.attributes['bevel'].data[p.index].value
            for i in p.loop_indices:
                layer.data[i].color = (ao[mesh.loops[i].vertex_index],edge,0,1)
        mesh.color_attributes.active_color = layer
        print(obj.name,len(mesh.vertices),'verts',len(mesh.loop_triangles),'triangles')


if __name__ == '__main__':
    new_study()
    rig = bpy.data.objects.new('Survivor',bpy.data.armatures.new('Right hand'))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bone('Forearm',None,arm_end,wrist)
    bone('Wrist','Forearm',wrist,(.5,-1.67,.08))
    # Leave edit mode after defining the finger bones and before assigning weights.
    hand = make_hand()
    arm = make_arm()
    shell, slide, hammer = prop()
    bake([hand,arm,shell,slide,hammer], 6 if '--quick' in sys.argv else 36)
    # Keep the three illustrated parts editable and the motion playable in Blender.
    # Both animation tracks share the same timeline. Recoil and brass are layered in the viewer.
    center = xyz((0,1.14,1.31))
    for v in hammer.data.vertices:
        v.co -= center
    hammer.location = center
    for obj in [slide, hammer]:
        obj.parent = shell
    marker = bpy.data.objects.new('CaseFX', None)
    bpy.context.collection.objects.link(marker)
    marker.parent = slide
    marker.location = xyz(case_origin)
    marker.empty_display_size = .15
    shell.parent = rig
    shell.parent_type = 'BONE'
    shell.parent_bone = 'Wrist'
    bpy.context.view_layer.update()
    shell.matrix_world = Matrix.Identity(4)
    scene = bpy.context.scene
    scene.render.fps = 60
    scene.frame_start,scene.frame_end = 0,20
    for f,d,a in [(0,0,.365),(1,0,0),(2,.032,.025),(3,.24,.32),(5,.68,.93),(6,.65,.95),
                  (8,.37,.73),(10,.065,.41),(11,0,.34),(14,0,.365),(20,0,.365)]:
        slide.location = xyz((0,0,d))
        hammer.rotation_euler.x = a
        slide.keyframe_insert(data_path='location',frame=f)
        hammer.keyframe_insert(data_path='rotation_euler',frame=f)
    for obj in (slide,hammer):
        obj.animation_data.action.name = 'Fire_'+obj.name
    scene.frame_set(0)
    bpy.context.view_layer.objects.active = rig
    rig.show_in_front = False
    rig.display_type = 'WIRE'
    rig.data.display_type = 'OCTAHEDRAL'
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend')
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb', export_format='GLB', export_animations=True, export_frame_range=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
