"""Rebuild the four joined fingers of the right hand on the existing Nick rig."""
from math import pi, sin, cos
import numpy as np
import bmesh
from mathutils import Matrix, Vector as V

# Each transverse section is (x, y, z, depth, half width), in the wrist's
# local millimetres. Pair corresponding sections in the two poses so a fold,
# highlight or fingernail always stays on the same patch of skin.
digits = ('Index','Middle','Ring','Pinky')
index_scale = .97

def rest(d):
    y=(47,26,6,-12)[d]
    end=(-28,-40,-40,-33)[d]
    z=(-119,-120,-112,-97)[d]
    w=(index_scale,1,.945,.85)[d]
    z0=(-83,-84,-81,-77)[d]
    return [(x,y+dy+(1.2 if d==0 else .3*d)*np.clip((-h-76)/32,0,1),h,a*w,b*w) for x,dy,h,a,b in [
        (14,0,-48,2,2),(15,0,-58,12.2,11.4),(15,0,-68,13.8,11.5),
        (14,0,(z0-68)*.5,11.5,10.5),(12,0,z0,10.3,9.9),(10,0,.69*z0+.31*z,10,10.1),
        (6,0,.46*z0+.54*z,9,9.1),(0,0,.30*z0+.70*z,8.45,8.65),(-8,0,.22*z0+.78*z,9.3,9.2),
        (end*.47,0,z+4,8.1,8.4),(end*.66,0,z+2,8,8.45),
        (end*.83,0,z+.5,7,7.6),(end*.94,0,z,4.7,5.8),(end,0,z,.4,.6)]]

def closed(d):
    # The index takes a different path but keeps the same proportion to
    # the middle finger as in the relaxed hand. Keep both profiles in sync.
    profile=[(3,4),(12,12.3),(13,11.7),(11.5,10.45),(10.1,10.5),
             (9.6,10.2),(9,9.7),(8.4,9.1),(9.45,10),(9.25,9.6),
             (8.4,8.9),(8.25,8.7),(6.72,7.12),(.55,.65)]
    if d==0:
        roots=[(19,45,-45,3,3),(20,48,-55,11.3,10.4),(22,51,-65,13,10.8)]
        arc=[(21.6,54.7,-73),(20.4,57.5,-84),(18,58.4,-91),(14.4,58.8,-95),
             (10,58.8,-98),(5,58.8,-99),(0,58.8,-99),(-6,58.8,-98),
             (-11,58.8,-96),(-15,58.8,-93),(-17,58.8,-91)]
        return roots+[(x,y,z,a*index_scale,b*index_scale)
                      for (x,y,z),(a,b) in zip(arc,profile[len(roots):],strict=True)]
    y=(0,30,8.5,-11.2)[d]
    s=(0,1,.96,.865)[d]
    dz=(0,0,2.3,4.9)[d]
    # Round the pads into the palm, stagger the knuckles and shorten the little finger.
    arc=[(21,-3,-43),(21,-2,-55),(23.5,-1,-67),(23,0,-78),(18,0,-86),
         (10,0,-91),(0,0,-93),(-11,0,-93),(-21,0,-90),(-27,.2,-85),
         (-30,.4,-79),(-31,.5,-72),(-31,.5,-66),(-30,.4,-62)]
    return [(x,y+dy,z+dz,a*s,b*s) for (x,dy,z),(a,b) in zip(arc,profile,strict=True)]

def curve(keys,t):
    k=max(0,min(len(keys)-2,int(t)))
    a,b,c,d=[keys[max(0,min(len(keys)-1,j))] for j in range(k-1,k+3)]
    u=t-k
    return .5*(2*b+u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a))))

def section(keys,t):
    p=curve(keys,t)
    axis=V((curve(keys,t+.01)[:3]-curve(keys,t-.01)[:3])).normalized()
    dorsal=axis.cross(V((0,1,0))).normalized()
    side=dorsal.cross(axis)
    def point(a):
        # A soft square profile at the joints, rounded pads and flatter nail bed.
        x,y=cos(a),sin(a)
        x*=1+.135*y*y
        y*=1+.13*x*x
        nail=max(0.,1-((t-11)/1.35)**4)*max(0.,1-(a/.76)**4)
        crease=sum(.39*max(0.,1-abs(t-j)*5) for j in (4,8))
        u=(p[3]-crease)*x + .53*nail
        return V(p[:3])+dorsal*u+side*(p[4]*y)
    return point

def paint(d):
    # Continuous ink work around each finger. The crease arcs, side hatching,
    # cuticle and nail highlights are part of the exported color texture.
    row,col=np.mgrid[:256,:768]
    t=np.clip((col-10)/747,0,1)*13
    a=(np.clip((row-8)/239,0,1)*2-1)*pi
    def ease(v):
        k=np.clip(v,0.,1.)
        return k*k*(3-2*k)
    def line(v,width):
        return ease(1.2-abs(v)/width)
    def mix(color,c,w):
        return color+(np.array(c)-color)*w[:,:,None]
    rng=np.random.default_rng(310+d)
    # Filter a few scales of pigment variation in the bake. These marks follow
    # the skinned surface and mip down to broad planes of light at play distance.
    def wash(h,w):
        grid=rng.normal(size=(h+1,w+1))
        u=col*w/768
        v=row*h/256
        i,j=u.astype(int),v.astype(int)
        x,y=ease(u-i),ease(v-j)
        top=grid[j,i]*(1-x)+grid[j,i+1]*x
        bottom=grid[j+1,i]*(1-x)+grid[j+1,i+1]*x
        return top*(1-y)+bottom*y
    n=rng.normal(0,.031,t.shape)
    grain=wash(93,260)
    mottling=wash(24,53)
    tone=wash(6,14)
    pores=ease((-grain-.93)*1.8)
    side=np.cos(a)
    # The backs of the knuckles receive the warm key. The folded pads are
    # in shadow. Carry the same ochre light and dark ink through each joint.
    curl=ease((t-2.)/6.)
    value=.73+.16*side+.13*np.sin(a)+.035*np.cos(1.43*t+.28*np.sin(a*2))
    value*=1.-.345*curl
    value-=.20*ease((abs(a)-.52)/.8)*curl
    value+=.10*line(t-8.85-.22*np.cos(a*2),.55)*ease(side)
    value-=.11*line(t-9.63,.64)
    value+=.08*line(t-11.4,.62)
    value+=n+.026*grain+.036*mottling+.028*tone-.068*pores
    value-=.085*ease((np.abs(a)-.77)*4)*line(np.sin(17*t+9*a+.6*mottling),.35)
    value-=.082*line(t-6,1.7)
    color=np.array([.95,.508,.327])*value[:,:,None]
    color+=np.array([.043,-.013,-.011])*(line(t-8.5,1.7)+line(t-10.9,1.4))[:,:,None]
    # Cast shadow under the folded ends and a broken band of warm reflected
    # light along the pad. Vary it with the length of each digit.
    contact=ease((t-11.26+.24*abs(a)+.04*tone)/1.65)
    color=mix(color,[.14,.062,.058],contact*(.77,.68,.61,.53)[d])
    color+=np.array([.123,.072,.046])*(line(t-9.7-.4*side+.15*mottling,.47)*line(a-.84,.7))[:,:,None]
    # The folds split and taper as they travel around a knuckle. Carry the
    # outer ends onto the side planes visible in the courtyard camera.
    for j in (3.97,7.94):
        u=t-j-.31*a*a+.11*np.sin(3*a+d)+.034*mottling
        for offset,weight,width in [(0,.78,.10),(.31,.62,.071),(-.27,.47,.062)]:
            v=u-offset*(1+.38*np.sin(a*3+d))
            visible=ease((1.45-abs(a+.12*d+offset))/.5)*ease(.87+.25*grain+.16*tone)
            color=mix(color,[.17,.065,.044],visible*weight*line(v,width))
            color+=np.array([.155,.092,.053])*(visible*line(v+.10,.073))[:,:,None]
        for _ in range(11):
            a0=rng.uniform(-1.3,1.3)
            length=rng.uniform(.12,.41)
            pen=t-j-rng.uniform(-.53,.94)+rng.uniform(-.86,.86)*(a-a0)+.018*grain
            color=mix(color,[.18,.062,.045],.56*line(pen,.054)*line(a-a0,length))
        color=mix(color,[.26,.083,.052],.54*line(t-j+.52*np.cos(a),.145)*ease(-side*1.7))

    # Follow the dorsal surface from the curved nail root to the short,
    # flatter free edge. Give each digit a different width, pitch and wear.
    center,length,width,tilt=[
        (11.10,.99,.51,-.05),(11.06,1.02,.527,.035),
        (11.15,.96,.493,-.062),(11.18,.875,.455,-.105),
    ][d]
    x=(t-center)/length
    y=(a+.015+tilt*x+.016*tone)/width
    y*=1.-.075*x+.041*x*x
    root=-1.+.32*y*y+.045*np.sin(3*y+d)
    nick=line(y-(.15,-.47,.37,-.31)[d],.17)
    tip=.975-.114*y*y+.041*y+.031*mottling+.014*grain-.068*nick
    sides=abs(y)-1.+.056*x*x+.02*mottling
    # Smooth the intersections of the three boundaries near the corners.
    def smooth_max(a,b,r):
        return np.maximum(a,b)+np.maximum(r-abs(a-b),0.)**2/(4*r)
    edge=smooth_max(smooth_max(sides,root-x,.32),x-tip,.21)
    cuticle=ease((.07-edge)/.15)
    fold=ease((.6-x)/.98)
    color=mix(color,[.32,.101,.076],.49*line(edge-.03,.4))
    color+=np.array([.147,.092,.055])*(line(edge-.18,.099)*fold*ease(.7+.45*y+.23*grain))[:,:,None]
    # Lift one shoulder of the plate. The narrow ridges run lengthwise.
    ridge=wash(143,21)
    light=.78+.22*np.cos(1.83*y)+.115*np.sin(3.4*y-.42*x)
    light+=.031*ridge+.036*mottling+.38*n+.016*grain
    light-=.18*ease((abs(y)-.55)*2.)+.12*ease((-x-.44)*2.1)
    bed=np.array([.586,.365,.291])*light[:,:,None]
    bed+=np.array([.095,.081,.067])*(line(x-root-.21,.19)*ease((.77-abs(y))*2.6))[:,:,None]
    shine=line(y-(.28,.36,.14,.26)[d]+.096*x,.14)*ease((.94-abs(x+.14))*1.7)
    bed+=np.array([.16,.133,.11])*(shine*ease(.94+.36*ridge))[:,:,None]
    # A chipped sliver of keratin, with warm grime beneath the outer edge.
    lip=tip-x
    worn=np.maximum(.035,(.11,.098,.078,.113)[d]+.021*grain-.034*nick)
    bed=mix(bed,[.793,.642,.474],.74*line(lip-worn,worn)*ease(1.14-.5*abs(y)+.24*grain))
    bed=mix(bed,[.25,.114,.077],.67*line(lip-2*worn,.064)*ease(.56+.48*mottling))
    color+=(bed-color)*cuticle[:,:,None]
    shadow=line(edge-.026,.082)*ease(.85-.28*y+.22*mottling+.11*grain)
    color=mix(color,[.139,.057,.035],.79*shadow)
    # Fine parallel folds and dry skin between the nail and last knuckle.
    for k in range(4):
        arc=x-root+.30+.18*k+.13*np.sin(3*y+2*d+.6*k)+.022*grain
        stroke=ease((1.08-abs(y-.48*np.sin(k+d)))*1.6)*ease(.61+.35*mottling)
        color=mix(color,[.21,.078,.049],.64*line(arc,.052)*stroke)
        color+=np.array([.11,.062,.041])*(line(arc+.064,.054)*stroke)[:,:,None]
    return np.clip(color,0.,1.)

def fingers(body,arm):
    mesh=body.data
    bm=bmesh.new()
    bm.from_mesh(mesh)
    wrist=arm.data.bones['RightHand'].head_local.copy()
    turn=Matrix.Rotation(pi,3,'Y') @ Matrix.Rotation(-pi/2,3,'X') @ Matrix.Rotation(-.49,3,'Y')
    axes=turn @ Matrix.Rotation(-pi/2,3,'X')
    def xyz(v):return axes@(v.co-wrist)*1000
    # Section across the roots. Follow connectivity from the middle finger to
    # leave the thumb, wrist, palm and the adjacent trouser leg untouched.
    region={v for v in bm.verts if (v.co-wrist).length<.165 and abs(xyz(v).z+68)<9 and abs(xyz(v).x)<45}
    faces={f for v in region for f in v.link_faces}
    geom=faces | {e for f in faces for e in f.edges} | {v for f in faces for v in f.verts}
    plane=axes.transposed()@V((0,0,1))
    cut=bmesh.ops.bisect_plane(bm,geom=list(geom),plane_co=wrist-plane*.068,plane_no=plane,dist=.00001)
    boundary={v for v in cut['geom_cut'] if isinstance(v,bmesh.types.BMVert)}
    queue=[min(region,key=lambda v:(xyz(v)-V((15,23,-75))).length)]
    remove=set(queue)
    while queue:
        v=queue.pop()
        for e in v.link_edges:
            w=e.other_vert(v)
            if w not in remove and w not in boundary:
                remove.add(w)
                queue.append(w)
    assert 4000<len(remove)<5000 and min(xyz(v).y for v in remove)>-42
    bmesh.ops.delete(bm,geom=list(remove),context='VERTS')
    rim=[e for e in bm.edges if e.is_boundary and all(v in boundary for v in e.verts)]
    # Close and round the palm under the four new knuckles.
    end=bmesh.ops.holes_fill(bm,edges=rim,sides=0)['faces']
    assert len(end)==1
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    border=list({v for e in rim for v in e.verts})
    for _ in range(4):
        bmesh.ops.smooth_vert(bm,verts=border,factor=.32,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    # Extend the original atlas by one strip, leaving the portrait at full resolution.
    material=mesh.materials[0]
    atlas=next(n.image for n in material.node_tree.nodes if n.type=='TEX_IMAGE' and 'wardrobe' in n.image.name)
    pixels=np.ones((2304,3072,4),np.float32)
    atlas.pixels.foreach_get(pixels[:2048].ravel())
    color=bm.loops.layers.uv['Color']
    original=bm.loops.layers.uv['Original']
    for face in bm.faces:
        for loop in face.loops:loop[color].uv.y*=2048/2304
    # A custom point attribute holds a wrist-space target for the Carry pose.
    # The rig drives the same vertices in all five non-equipped clips.
    pose=bm.verts.layers.float_vector.new('_CARRY')
    deform=bm.verts.layers.deform.active
    steps,sides=65,28
    for d,name in enumerate(digits):
        base,curl=np.array(rest(d)),np.array(closed(d))
        pixels[2048:,768*d:768*(d+1),:3]=paint(d)
        bones=[body.vertex_groups['RightHand'+s].index for s in ('',name+'1',name+'2',name+'3')]
        rings=[]
        for j in range(steps+1):
            t=13*j/steps
            at,goal=section(base,t),section(curl,t)
            ring=[]
            for k in range(sides):
                a=2*pi*(k/sides-.5)
                v=bm.verts.new(wrist+axes.transposed()@at(a)*.001)
                v[pose]=goal(a)
                part=min(2,sum(t>j for j in (2.7,6.1)))
                w=max(0,min(1,.5+(t-(1.35,4.7,8.1)[part])/2.25))
                if w<1:v[deform][bones[part]]=1-w
                if w>0:v[deform][bones[part+1]]=w
                ring.append(v)
            rings.append(ring)
        def add(corners):
            face=bm.faces.new([rings[j][k%sides] for j,k in corners])
            face.smooth=True
            for loop,(j,k) in zip(face.loops,corners):
                loop[color].uv=((d*768+10+747*j/steps)/3072,(2048+8+239*k/sides)/2304)
                loop[original].uv=(.5,.5)
        for j in range(steps):
            for k in range(sides):
                add([(j,k),(j+1,k),(j+1,k+1),(j,k+1)])
        add([(0,k) for k in range(sides)])
        add([(steps,k) for k in reversed(range(sides))])
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    atlas.scale(3072,2304)
    atlas.pixels.foreach_set(pixels.ravel())
    atlas.update()
    atlas.pack()
    print('Rebuilt fingers',len(mesh.polygons),'triangles')
