"""Fit a named wardrobe look to copies of the packed base rigs.
Blender 5.3. Run with -- followed by the look name. See docs/infected-bases.md.
"""
import bpy, bmesh, sys
import numpy as np
from math import sin, cos, pi, sqrt, exp, radians
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'tools'))
import infected_fabric as fabric
import infected_hair
import infected_trim
from infected_masks import bake_masks, smooth

args = sys.argv[sys.argv.index('--')+1:]
look = args[0]
assert look in ('garage','varsity','tourist','punk','rosie','jogger')
girl = look in ('varsity','rosie','jogger')
trousers = look in ('garage','punk','rosie')
hem = 365 if look=='tourist' else 454
sock_top = {'jogger':178,'varsity':254}.get(look,0)
pitch, origin = fabric.layout(look)
sex = 'female' if girl else 'male'
folder = root/'comparisons/tripo'
dest = folder/(look+'-motion')
if '--replace' not in args and any(dest.with_suffix(ext).exists() for ext in ['.blend','.glb']):
    raise FileExistsError('Preserve hand edits before running with --replace')
bpy.ops.wm.open_mainfile(filepath=str(folder/(sex+'-motion.blend')))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
obj,=[o for o in scene.objects if o.type=='MESH']
arm=obj.parent
mesh=obj.data
obj.name=look.title()
for target in (arm,mesh.shape_keys):
    for track in target.animation_data.nla_tracks:
        track.mute=True
scene.frame_set(0)
obj.active_shape_key_index=0
def xyz(v):
    return Vector((v.y,v.z,v.x))*1000
def local(v):
    return Vector((v[2],v[0],v[1]))*.001
def dot(p,q):
    return sum(a*b for a,b in zip(p,q))
def gauss(x):
    return exp(-x*x)
def mix(a,b,t):
    return a*(1-t)+b*t

# Cut the fitted parts along exact garment lines. Interpolation keeps skin,
# all four face shapes and both UV layers in register.
def sleeve(x,y,z):
    if look=='punk': return y-764-.38*(abs(x)-102)
    if look=='rosie': return y-717-.38*(abs(x)-111)
    if look=='jogger': return y-558-.3*(abs(x)-197)
    return y - (704 if girl else 696) - .38*(abs(x)-(111 if girl else 128))
def neckline(x,y,z):
    rear=smooth(0 if girl else 5,-32 if girl else -27,z)
    front = (789 if girl else 780)+1.12*abs(x)
    if look in ('tourist','punk'): front=792+.95*abs(x)
    if look=='jogger': front=805+.69*abs(x)
    if look=='rosie': front=795+.98*abs(x)
    return min(856,mix(front,836,rear)+max(0,abs(x)-39)*1.06)-y
def shirt(x,y,z):
    if look=='jogger' and abs(x)>120:
        return sleeve(x,y,z)
    return min(y-589,neckline(x,y,z),max(sleeve(x,y,z),(81 if girl else 91)-abs(x)))
def legs(x,y,z):
    if abs(x)>140: return -10
    if not trousers: return min(589-y,max(y-hem,min(sock_top-y,y-50)))
    return min(589-y,y-52)

bm=bmesh.new()
bm.from_mesh(mesh)
def cut(test, level=0):
    sig={v:test(*xyz(v.co))-level for v in bm.verts}
    crosses=[(e,e.verts[0],sig[e.verts[0]]/(sig[e.verts[0]]-sig[e.verts[1]]))
             for e in bm.edges if sig[e.verts[0]]*sig[e.verts[1]]<0]
    segments={}
    for e,v,t in crosses:
        faces=list(e.link_faces)
        new=v if t<.025 else e.other_vert(v) if t>.975 else bmesh.utils.edge_split(e,v,t)[1]
        for face in faces:
            segments.setdefault(face,[]).append(new)
    for face,line in segments.items():
        if len(line)==2 and line[0]!=line[1] and not bm.edges.get(line):
            bmesh.utils.face_split(face,*line)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
cut(shirt)
cut(legs)
bm.to_mesh(mesh)
bm.free()
mesh.update()
print('Seams',len(mesh.vertices),flush=True)

# Give the body panels ease at the shoulder. Tuck in the waist and turn
# the hem over at each cut. Preserve the wrist, ankle and head landmarks.
rest=[xyz(v.co) for v in mesh.vertices]
faces=[tuple(f.vertices) for f in mesh.polygons]
normal=[xyz(v.normal).normalized() for v in mesh.vertices]
neighbours=[[] for v in rest]
for e in mesh.edges:
    i,j=e.vertices
    neighbours[i].append(j)
    neighbours[j].append(i)
def region(p):
    if shirt(*p)>0: return 1 if p.z>(-22 if girl else -14) else 2
    if legs(*p)>0: return 3
    return 0
zone=[region(sum((rest[i] for i in tri),Vector())/3) for tri in faces]
# Filter out isolated surface noise and the old tank straps under the shirt.
fit=rest.copy()
for _ in range(4):
    filtered=fit.copy()
    for i,(x,y,z) in enumerate(rest):
        s = shirt(x,y,z)
        l = legs(x,y,z)
        strength = .37*smooth(1,17,s) if s>=0 else .34*smooth(0,20,l) if trousers else 0
        if strength>0 and neighbours[i]:
            filtered[i]=fit[i].lerp(sum((fit[j] for j in neighbours[i]),Vector())/len(neighbours[i]),strength)
    fit=filtered
for i,(x,y,z) in enumerate(rest):
    a=abs(x)
    s,l=shirt(x,y,z),legs(x,y,z)
    d=0
    if s>=-0.1:
        sleeve_end = sleeve(x,y,z)
        arm_w = smooth(76,96,a)
        fold=sin(.22*y+.05*x+sin(z*.07)) + .54*sin(.37*y-.17*z-.08*x)
        d = (4.4+fold*1.7+(5.3+fold)*arm_w)*smooth(0,9,s)
        if look=='punk': d*=1-.60*arm_w
        if look=='jogger':
            d+=smooth(2,25,s)*(3+2*sin(y*.29+.08*x))
            d+=5*gauss((sleeve_end-30)/5)
        d += arm_w*(3.2*gauss((sleeve_end-6)/4)+2*gauss((sleeve_end-(32 if girl else 21))/3))
        d += (2.2*gauss((neckline(x,y,z)-8)/6))*(1-arm_w)
        d += 3.5*gauss((y-611-5*sin(.05*x))/6)
    elif l>=-.1:
        if not trousers:
            d= (2+2.7*gauss((y-hem-10)/5) if y>310 else 1.3+1.6*gauss((y-sock_top+4)/3))*smooth(0,4,l)
            if look=='jogger' and y<180: d+=smooth(48,78,y)*(4+2*sin(.4*y))
        else:
            # Flatten the old shorts opening into a continuous trouser leg.
            d=2.8+smooth(388,338,y)*10+smooth(231,126,y)*5
            d+=smooth(386,360,y)*(2.7*sin(.152*y+.06*z+.07*a)+2.2*sin(.25*y-.09*z-.03*a))
            d+=(7*gauss((y-87+sin(.06*x)*5)/8)+3.5*gauss((y-314+sin(.08*z)*8)/5))
            d*=smooth(52,69,y)
            d*=smooth(0,24,a)
    p = fit[i]+normal[i]*d
    if trousers and girl and l>=0 and 390<y<480:
        # Roll the top of the thigh smoothly across the original shorts cuff.
        v = Vector((a-59,0,z+14)).normalized()
        p = p.lerp(Vector(((1 if x>0 else -1)*(59+v.x*52),y,-14+v.z*58)),.86*gauss((y-453)/15))
    if l>=0 and trousers and 70<y<420:
        # The turned cuff sits over the work shoe. Straight outer seams
        # keep the legs continuous from the thigh to the boot.
        cx = 59+28*smooth(348,122,y)
        z0 = -6-25*smooth(315,119,y)
        v = Vector((a-cx,0,z-z0))
        w = smooth(418,377,y)*smooth(72,95,y)*(.68+.32*gauss((y-368)/23))
        v.normalize()
        target = Vector(((1 if x>0 else -1)*(cx+v.x*(44+sin(.15*y+.08*z)*2)),y,z0+v.z*(51+sin(.13*y+.06*x)*4)))
        p=p.lerp(target,w)
    fit[i]=p
    diff=local(p-rest[i])
    for key in mesh.shape_keys.key_blocks:
        key.data[i].co+=diff
    mesh.vertices[i].co=local(p)
mesh.update()

# All fittings use barycentric weights from the new surface. Keep the hair
# rigid on the skull, including the tips that overlap the ears and nape.
tree=BVHTree.FromPolygons(fit,faces,all_triangles=True)
group={g.index:g.name for g in obj.vertex_groups}
surface_weights=[{group[g.group]:g.weight for g in v.groups} for v in mesh.vertices]
def sample(p):
    q,_,ix,_=tree.find_nearest(p)
    i,j,k=faces[ix]
    a,b,c=fit[i],fit[j],fit[k]
    n=(b-a).cross(c-a)
    w={}
    for index,e,f in [(i,b,c),(j,c,a),(k,a,b)]:
        fraction=max(0,(e-q).cross(f-q).dot(n)/max(.0000001,n.length_squared))
        for key,v in surface_weights[index].items():
            w[key]=w.get(key,0)+v*fraction
    return w or surface_weights[i]
def front(x,y,offset=0):
    p=tree.ray_cast((x,y,165),(0,0,-1))[0]
    if p is None: raise ValueError((x,y))
    return Vector((x,y,p.z+offset))

palette=[]
def swatch(color):
    if color not in palette: palette.append(color)
    return ((2048+palette.index(color)*16+8)/3072,2010/2048)
# Vertex-order labels become non-deforming selection groups in the packed
# source. Geometry joins the one animated skin for the runtime export.
points,polys,colors,weights,parts=[],[],[],[],[]
part='Hair'
strand_uv={}
head={'mixamorig:Head':1.}
def point(p,c,light=1):
    p=Vector(p)
    points.append(p)
    colors.append((c,light))
    parts.append(part)
    if part=='Camera':
        weights.append({'mixamorig:Spine1':1.})
    else:
        weights.append(head if part=='Hair' else sample(p))
    return len(points)-1
def join(a,b,close=True):
    for i in range(len(a) if close else len(a)-1):
        j=(i+1)%len(a)
        polys.append((a[i],a[j],b[j],b[i]))

def tube(path,radii,color,ratio=1,axis=(0,0,1),n=8,hair=False):
    # Catmull-Rom centerline with an elliptic cross-section. The narrow
    # pigment streak stays in the groove as the head rolls.
    path=list(map(Vector,path))
    if type(radii) in (int,float): radii=[radii]*len(path)
    last=None
    prev=None
    N=(3 if look in fabric.prints.PATTERNS else 4) if hair else 1
    colorset=(len(points)//3)%2
    for k in range((len(path)-1)*N+1):
        i=min(k//N,len(path)-2)
        t=k/N-i
        a,b,c,d=path[max(0,i-1)],path[i],path[i+1],path[min(len(path)-1,i+2)]
        m1,m2=(c-a)*.5,(d-b)*.5
        p=b+(c-b)*(3*t*t-2*t**3)+m1*(t**3-2*t*t+t)+m2*(t**3-t*t)
        direction=((c-b)*(6*t-6*t*t)+m1*(3*t*t-4*t+1)+m2*(3*t*t-2*t)).normalized()
        v=direction.cross(Vector(axis) if prev is None else prev)
        if v.length<.0001: v=direction.orthogonal()
        v.normalize()
        u=v.cross(direction).normalized()
        prev=u
        r=mix(radii[i],radii[i+1],t)
        ring=[]
        for j in range(n):
            theta=2*pi*j/n
            off=u*(cos(theta)*ratio)+v*sin(theta)
            level=.68+.32*max(0,off.y+.45*off.z)
            if hair:
                level=[.88,1,.81,.51,.65,.51,.69,.60,.75,.89][j]
                # Place the seam on the underside, away from the highlight.
                t1=k/(N*(len(path)-1))
                strand_uv[len(points)]=(colorset, (j+n//2)%n/n, t1)
                level*=.94+.06*gauss((t1-.42)/.33)
            ring.append(point(p+off*r,color,level))
        if last: join(last,ring)
        else: polys.append(tuple(reversed(ring)))
        last=ring
    polys.append(tuple(last))

def hair():
    base='864526' if girl else '201b23'
    lit=['f3bb61','d98938','ffce78','d99848','efaa50'] if girl else ['574444','3c3236','654c43','50403c','493733']
    cx=-2 if girl else 0
    cz=-9 if girl else 2
    # Shaped hairline from widow's peak over the temples to the occiput.
    def dome(t,f):
        brow=max(0,cos(t))
        back=max(0,-cos(t))
        bottom=916+44*brow**2-26*back+(2*sin(t*11)+2*sin(5*t+.4))
        if girl: bottom-=34*(1-brow**3)
        elev=mix((bottom-956)/60,pi*.5,f)
        z=sin(elev)
        r=cos(elev)
        if elev<0:
            r=1+.08*sin(-3*elev) if girl else 1-.145*(-elev)
            z=elev
        rx=(58 if girl else 46)*r
        rz=(68 if girl else 61)*r
        return Vector((cx+sin(t)*rx,956+(58 if girl else 55)*z,cz+cos(t)*rz))
    ring=None
    for i in range(19):
        row=[]
        for j in range(56):
            t=2*pi*j/56
            p=dome(t,i/18*.995)
            row.append(point(p,base,.64+.28*sin(i/18*pi)+.08*sin(j*3)))
        if ring: join(ring,row)
        ring=row
    polys.append(tuple(ring))
    if girl:
        # An off-center part with a broad fringe and turned-out bob. Each
        # side has a slightly different taper. Keep the chin unobstructed.
        for k in range(21):
            t=.78+k*(2*pi-1.56)/20
            s=1 if t<pi else -1
            low=858+14*sin(k*2.4)+5*cos(t)-s*10
            a=Vector((sin(t),0,cos(t)))
            end=Vector((cx+sin(t+.13)*(69+8*sin(k)-9*s),low,cz+cos(t+.13)*72-11))
            ps=[(-18+sin(t)*13,1013,cz+cos(t)*19),
                dome(t-.29*s,.76)+a*6,dome(t-.17*s,.49)+a*6,
                Vector((cx+sin(t+.03)*63,940+6*sin(k),cz+cos(t+.03)*71)),
                Vector((cx+sin(t+.13)*60,895+7*sin(k),cz+cos(t+.13)*67)),end]
            tube(ps,[6,16,16,14,11,.45],lit[k%5],.55,a,10,True)
            if k%2==0:
                flick=[Vector(p)+a*(7+3*sin(k+i)) for i,p in enumerate(ps)]
                flick[-2]+=Vector((7,2,-4))
                flick[-1]+=Vector((8*s,6*sin(k),-5))
                tube(flick,[.4,3,4.7,5,3,.15],lit[k%5],.46,a,10,True)
        for s in [1,-1]:
            for k in range(5):
                off=k*4
                path=[(-23,1008,21-off),(-17+22*s,1007+off*.45,43-off),
                      (24*s,984+off,61-off*.72),(45*s,952+off,48-off*.45),
                      (48*s,910+off*1.3,41-off*.25),(s*(40+off*.75),880+off,43-off)]
                if s<0:
                    path[1]=(-38,997+off*.53,38-off*.4)
                    path[2]=(-48,968+off,43-off*.8)
                    path[3]=(-54,935+off,32-off*.6)
                tube(path,[4,11,13,10,6,.5],lit[(k+2)%5],.49,(s*.48,.65,.8),10,True)
        for k in range(6):
            t=k/5
            path=[(-25,1009,20-7*k),(-38-k,994+7*t,45-4*k),(-49-6*t,972,44-4*k),
                  (-47-12*t,939,39-4*k),(-53-11*t,908,30-3*k),(-41-26*t,871+12*t,26-6*k)]
            tube(path,[5,11,12,11,6,.3],lit[k%5],.6,(-1,.4,.6),10,True)
        for k in range(4):
            path=[(-26,1003-k*3,34),(-12-k*2,990-k*6,58),(12-k*3,974-k*5,67),
                  (33-k*3,954-k*3,58),(44-k,925+k*2,40)]
            tube(path,[4,9,7,5,.2],lit[k%5],.52,(0,.6,1),10,True)
        # Parted fringe covers the temple all the way to the dark root.
        for k in range(5):
            path=[(-25-k*2,996,34),(-24-k*3,976,55-k*2),(-26-k*4,956,60-3*k),
                  (-32-k*3,934-k*3,53-3*k),(-40-3*k,905-7*k,43-k*3)]
            tube(path,[2,8,7,4,.22],lit[k],.61,(-.4,0,1),10,True)
        tube([(-32,999,32),(-4,994,55),(21,965,63),(33,924,57),(27,905,56)],
             [4,7,6,3,.3],lit[2],.54,(0,.6,1),10,True)
    else:
        # Swept quiff, combed temple locks and a tapered nape.
        for k in range(13):
            t=(k-6)/6
            x=39*t
            v=t*t
            path=[(x,951+7*abs(t)+4*sin(2*k),55-26*v),(x+1,977-11*v,61-30*v),
                  (x-10,1010-26*v+4*sin(k*2),41-11*v),(x-13,1017-26*v+3*sin(k),8),
                  (x-10,1000-24*v,-32+12*v),(x-3,970,-62+28*v),
                  (x,910+13*v,-47+23*v)]
            tube(path,[2,8,11,11,10,8,.45],lit[k%5],.68,(0,.05,1),10,True)
        for s in [-1,1]:
            for k in range(7):
                y=935+7*k
                tube([(s*33,y-8,35),(s*43,y+7,22),(s*46,y,0),(s*42,y-8,-29),(s*24,887+8*k,-43)],
                     [2,7,7.5,6,.4],lit[k%5],.55,(s,0,0),10,True)
            tube([(s*39,956,27),(s*42,931,20),(s*39,908,17),(s*36,896,15)],
                 [6,7,5,2],lit[1],.67,(s,0,0),10,True)
        for k in range(7):
            x=-36+k*10
            tube([(x+6,953,51-.017*x*x),(x+12,982,67-.025*x*x),
                  (x-6,1015-.016*x*x,40),(x-16,1024-.02*x*x,4),(x-14,997,-42+.012*x*x)],
                 [1.2,4.3,4,3,.3],lit[k%5],.72,(0,0,1),10,True)
        for k in range(5):
            x=(k-2)*13
            tube([(x-14,992,50-.02*x*x),(x+4,973,66-.018*x*x),
                  (x+6,960,62-.014*x*x),(x+2,952-4*cos(k),62-.014*x*x)],
                 [2,5,4,.3],lit[k],.53,(0,0,1),10,True)
        tube([(30,997,37),(7,990,65),(-16,973,66),(-22,951,62),(-16,939,62)],
             [5,8,7,4,.4],lit[2],.58,(0,0,1),10,True)

if look in fabric.prints.PATTERNS:
    infected_hair.style(look,point,join,tube)
else:
    hair()
print('Hair',len(points), flush=True)

# Leather belt, turned edges, brass frame buckle and sewn keepers.
part='Belt'
def waist(t,y,lift):
    center=Vector((0,y,-9 if girl else -1))
    ray=Vector((sin(t),0,cos(t)))
    p=tree.ray_cast(center,ray,125)[0]
    return p+lift*ray
def belt():
    prev=None
    for y,r,c in [(576,.5,'21191e'),(576,4,'27171b'),(578,5,'80502b'),(580,5,'32201b'),
                  (589,5,'563427'),(592,5,'986238'),(594,4,'271518'),(594,.2,'241d20')]:
        ring=[point(waist(i*pi/36,y,r),c) for i in range(72)]
        if prev: join(prev,ring)
        prev=ring
    for t in [.46,-.46,1.42,-1.42,2.3,-2.3,pi]:
        prev=None
        for y,r in [(570,0),(575,6),(584,8),(593,7),(599,0)]:
            row=[point(waist(t+a,y,r),'7497a0' if girl else '3b4e59',b) for a,b in
                 [(-.067,.3),(-.055,1),(.035,.8),(.058,.38)]]
            if prev: join(prev,row,False)
            prev=row
    gold='ffcc71'
    tube([front(x,y,9) for x,y in [(-12,577),(12,577),(12,593),(-12,593),(-12,576)]],2.25,gold)
    tube([front(-11,585,10),front(4,585,10)],1.4,gold)
if look not in ('rosie','jogger'):
    belt()
def section(name):
    global part
    part=name
infected_trim.fittings(look,point,join,tube,front,section,polys)
part='Shirt details'
if look in ('garage','tourist'):
    for y in range(612,775,32):
        p=front(0,y,1)
        tube([p,p+Vector((0,0,1.4)),p+Vector((0,0,3.6))],[4.2,3.8,2.7],'fcd196',1,(0,1,0),10)
    for s in [1,-1]:
        prev=None
        # Double-turned pointed collar. The two sides meet under the neck
        # and follow the painted placket down to the first snap.
        for i in range(11):
            t=i/10
            row=[]
            for j in range(8):
                w=j/7
                x=s*mix(6+33*w,39+14*w,t)
                y=mix(782+51*w,758+63*w,t)
                p=front(x,y,5+5*sin(w*pi)+4*t)
                color='561819' if i==10 or j==0 else 'f09d57' if i==9 or j==1 else 'c33221'
                if look=='tourist':
                    color='073642' if i==10 or j==0 else 'a0dba0' if i==9 or j==1 else '258a86'
                row.append(point(p,color,.73+.27*sin(pi*w)))
            if prev: join(prev,row,False)
            prev=row

# Put the unfitted face, skin and shoes in the original 2K portion of
# the material. Use the original shirt's value as one part of the fold
# shading. UV1 is rebaked across ALL the new contacts after joining.
image_node=obj.active_material.node_tree.nodes['Image Texture']
orig=image_node.image
assert tuple(orig.size)==(2048,2048)
pix=np.empty((2048,2048,4),dtype=np.float32)
orig.pixels.foreach_get(pix.ravel())
uv=mesh.uv_layers[0].data
paint=mesh.color_attributes['Print']
oldcolor=[tuple(x.color) for x in paint.data]
mesh.color_attributes.remove(paint)
paint=mesh.color_attributes.new(name='Print',type='FLOAT_COLOR',domain='CORNER')
panels={'Shirt':set(),'Trousers' if trousers else 'Shorts':set(),'Socks':set()}
for f,area in zip(mesh.polygons,zone):
    for loop in f.loop_indices:
        i=mesh.loops[loop].vertex_index
        x,y,z=rest[i]
        u,v=uv[loop].uv
        if area==0:
            uv[loop].uv=(u*2/3,v)
            paint.data[loop].color=oldcolor[i]
            continue
        origValue=float(np.mean(pix[int(v*2048)%2048,int(u*2048)%2048,:3]))
        n=normal[i]
        sun=.54+.46*max(0,dot(n,(-.48,.69,.5)))
        if area in (1,2):
            panels['Shirt'].add(i)
            u=512+(1 if area==1 else -1)*x*pitch
            v=30+(y-origin)*pitch+fabric.PANEL*(area-1)
            value=(.61+.58*origValue)*(.50+.5*sun)
            if area==2: value*=1.12
        else:
            sock=sock_top and y<310
            panels['Socks' if sock else 'Trousers' if trousers else 'Shorts'].add(i)
            lateral=x
            if look in ('punk','rosie','jogger'):
                # Follow the outseam on the outer half of either leg. Keep
                # the knee patch centered and ease toward the seam at the hip.
                mid=59+28*smooth(348,122,y)
                depth=z+6+25*smooth(315,119,y)+(9 if girl else 0)
                delta=abs(x)-mid
                stripe={'punk':92,'rosie':97,'jogger':106}[look]
                target=stripe+4-abs(depth)
                weight=smooth(6,21,delta)*smooth(594,550,y)
                lateral=mix(x,(1 if x>0 else -1)*target,weight)
            u=512+2.38*max(-121,min(121,lateral))
            v=1536+y/1.4
            value=(.64+origValue*.93 if y>(450 if girl else 365) else .47+.64*origValue)*sun
            if trousers: value=mix(value,.85*sun,smooth(55,10,abs(y-(454 if girl else 368))))
            if look=='tourist': value=min(1.0,value*1.16)
        uv[loop].uv=((2048+u)/3072,v/2048)
        q=max(.045,min(1,value))**2
        paint.data[loop].color=(q,q,q,1)
for label,indices in panels.items():
    if indices:
        obj.vertex_groups.new(name='Fit | '+label).add(list(indices),1,'REPLACE')
mesh.uv_layers.remove(mesh.uv_layers[1])
trim=bpy.data.meshes.new('Wardrobe')
trim.from_pydata([local(p) for p in points],[],polys)
trim.update()
# Recalculate outward normals for the closed locks and snaps.
bm=bmesh.new()
bm.from_mesh(trim)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
bmesh.ops.triangulate(bm,faces=list(bm.faces))
bm.to_mesh(trim)
bm.free()
trim.update()
extra=bpy.data.objects.new('Details',trim)
scene.collection.objects.link(extra)
trim.materials.append(obj.active_material)
for f in trim.polygons: f.use_smooth=True
tuv=trim.uv_layers.new(name='UVMap')
tcol=trim.color_attributes.new(name='Print',type='FLOAT_COLOR',domain='CORNER')
seam={l:tuple(f.vertices) for f in trim.polygons for l in f.loop_indices}
for loop in trim.loops:
    color,brightness=colors[loop.vertex_index]
    if loop.vertex_index in strand_uv:
        band,theta,length=strand_uv[loop.vertex_index]
        if theta==0 and any(strand_uv.get(i,(0,0,0))[1]>.7 for i in seam[loop.index]):
            theta=1
        tuv.data[loop.index].uv=((2048+band*808+6+204*theta)/3072,(1550+412*length)/2048)
    else:
        tuv.data[loop.index].uv=swatch(color)
    q=brightness**2
    tcol.data[loop.index].color=(q,q,q,1)
for i,weight in enumerate(weights):
    top=sorted(weight.items(),key=lambda it:-it[1])[:4]
    total=sum(w for _,w in top)
    for k,w in top:
        if w>.00001:
            g=extra.vertex_groups.get(k) or extra.vertex_groups.new(name=k)
            g.add([i],w/total,'REPLACE')
for label in sorted(set(parts)):
    extra.vertex_groups.new(name='Fit | '+label).add([i for i,k in enumerate(parts) if k==label],1,'REPLACE')
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
extra.select_set(True)
bpy.ops.object.join()
mesh=obj.data
mesh.update()
mesh.color_attributes.active_color=mesh.color_attributes['Print']
print('Joined',len(mesh.vertices),len(mesh.polygons),list(mesh.shape_keys.key_blocks.keys()),flush=True)
bake_masks(mesh)
# The extra UV strip belongs to the new garment. No source image files
# are overwritten. Pack the runtime atlas alongside the original drawing.
atlas=np.ones((2048,3072,4),dtype=np.float32)
atlas[:,:2048]=pix
atlas[:,2048:,:3]=fabric.sheet(girl,palette,look)
tex=bpy.data.images.new(look+' panels',width=3072,height=2048,alpha=False)
tex.pixels.foreach_set(atlas.ravel())
tex.update()
tex.pack()
image_node.image=tex
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
arm.select_set(True)
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(dest.with_suffix('.glb')),use_selection=True,
    export_format='GLB',export_image_format='JPEG',export_jpeg_quality=95,
    export_animation_mode='ACTIONS',export_force_sampling=True,
    export_vertex_color='ACTIVE',export_morph=True,export_morph_normal=True,
    export_skins=True,export_all_influences=False)
for target in (arm,mesh.shape_keys):
    for track in target.animation_data.nla_tracks:
        track.mute=track.name=='Idle' or track.name=='Lunge'
scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(dest.with_suffix('.blend')),compress=True)
