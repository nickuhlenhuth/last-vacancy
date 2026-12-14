"""Build Zack from a copy of Nick's packed second rig. Blender 5.3."""
from pathlib import Path
import sys
from datetime import datetime
from shutil import copy2
import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
from infected_masks import bake_masks, smooth

models = root / 'pulp/models'
out = models / 'zack'
history = models/'zack-history'/datetime.now().strftime('%Y%m%d-%H%M%S')
for ext in ('.blend','.glb'):
    old = out.with_suffix(ext)
    if old.exists():
        if '--replace' not in sys.argv:
            raise FileExistsError('Use --replace to archive the current Zack before rebuilding')
        history.mkdir(exist_ok=True,parents=True)
        copy2(old,history/old.name)

bpy.ops.wm.open_mainfile(filepath=str(models/'nick-v2.blend'))
bpy.context.preferences.filepaths.save_version = 0
body = bpy.data.objects['Nick-v2']
arm = body.parent
body.name, arm.name = 'Zack','Zack Rig'
mesh = body.data
mesh.name = 'Zack • speedway jacket'
scene = bpy.context.scene
for track in arm.animation_data.nla_tracks:
    track.mute = True
scene.frame_set(0)
points = np.array([(v.co.x,v.co.z,-v.co.y) for v in mesh.vertices],np.float32)*1000
# Sample the garment patterns in rest millimetres. Rasterize the original
# UV triangles in batches, with interpolated sleeve weights for the gussets.
arm_groups = {g.index for g in body.vertex_groups if g.name.endswith(('Arm','Shoulder'))}
sleeve = np.array([sum(g.weight for g in v.groups if g.group in arm_groups)
                   for v in mesh.vertices],np.float32)
material = mesh.materials[0]
material.name = 'Zack • enamel blue, vermilion and ecru'
node = material.node_tree.nodes['Image Texture']
width, height = node.image.size[:]
assert width == height == 2048
surface = np.column_stack((points,sleeve))

def bind_atlas():
    count = len(mesh.loops)
    loops = np.empty(count,np.int32)
    mesh.loops.foreach_get('vertex_index',loops)
    coords = np.empty(count*2,np.float32)
    mesh.uv_layers[0].data.foreach_get('uv',coords)
    uv = coords.reshape(-1,3,2)*width - .5
    indices = loops.reshape(-1,3)
    first = np.maximum(0,np.ceil(uv.min(axis=1))).astype(np.int32)
    last = np.minimum(width-1,np.floor(uv.max(axis=1))).astype(np.int32)
    size = np.maximum(last-first+1,0)
    atlas = np.zeros((height*width,4),np.float32)
    for start in range(0,len(uv),1024):
        n = np.prod(size[start:start+1024],axis=1)
        face = start + np.repeat(np.arange(len(n)),n)
        k = np.arange(n.sum()) - np.repeat(n.cumsum()-n,n)
        x = first[face,0]+k%size[face,0]
        y = first[face,1]+k//size[face,0]
        a,b,c = uv[face].transpose(1,0,2)
        p = np.column_stack((x,y))-a
        def cross(f,g): return f[:,0]*g[:,1]-f[:,1]*g[:,0]
        det = cross(b-a,c-a)
        det[abs(det)<1e-8] = np.nan
        u,v = cross(p,c-a)/det, cross(b-a,p)/det
        ok = (u>=0)&(v>=0)&(u+v<=1)
        weights = np.stack((1-u-v,u,v),axis=1)
        atlas[(y*width+x)[ok]] = np.einsum('ij,ijk->ik',weights[ok],surface[indices[face[ok]]])
    atlas = atlas.reshape(height,width,4)
    # Pad UV islands for lower mip levels using the nearest fabric.
    for _ in range(5):
        free = atlas[:,:,1] == 0
        for axis,step in [(0,1),(1,1),(0,-1),(1,-1)]:
            src = np.roll(atlas,step,axis=axis)
            use = free & (src[:,:,1]>0)
            atlas[use] = src[use]
            free[use] = False
    return atlas.reshape(-1,4)

def ramp(a,b,t):
    t = np.clip((t-a)/(b-a),0,1)
    return t*t*(3-2*t)

def satchel(sample):
    """Trace the raised leather and both adjusters on Nick's right side."""
    x,y,z,arm = sample.T
    right = -x
    def strip(coord, rows):
        # Each station gives rest height and the two edges of the strap.
        h,lo,hi = np.array(rows).T
        return ((y>=h[0]) & (y<=h[-1]) &
                (coord>=np.interp(y,h,lo)) & (coord<=np.interp(y,h,hi)))

    # The wide shoulder pad passes under the lapel, then narrows
    # immediately below the two metal frames.
    front = strip(right, [
        (1320,151,182),(1326,147,188),(1342,142,189),(1358,140,185),
        (1395,133,181),(1443,127,172),(1447,136,171),(1480,126,167),
        (1500,124,169),(1526,130,174)])
    front &= z >= np.interp(y,[1320,1360,1420,1470,1500],[48,53,45,25,-16])
    rear = strip(right, [
        (1130,97,126),(1180,100,130),(1240,107,139),(1300,113,147),
        (1336,114,150),(1340,111,160),(1353,109,163),(1371,113,160),
        (1378,117,154),(1420,120,159),(1470,124,171),(1500,128,177),
        (1526,131,177)])
    pad = np.where(z>-15,front,rear)

    # Follow the surface around the ribs to the bag. A width in X alone
    # would spill onto the jacket on the far side of this turn.
    angle = np.degrees(np.arctan2(right-30,z+15))
    side = strip(angle, [
        (1084,86,94),(1120,82,92),(1160,76,88),(1200,69,82),
        (1240,62,77),(1280,56,72),(1300,53,69),(1323,51,66)])
    pouch = strip(angle, [
        (965,99,141),(980,92,149),(1055,90,150),(1095,88,153),
        (1130,89,154),(1142,91,153),(1146,93,109)])
    return (right>90) & (arm<.86) & (pad | side | pouch)

def pigment(sample,base):
    x,y,z,arm = sample.T
    r,g,b = base.T
    ax = abs(x)
    col = base.copy()
    def ink(mask,rgb):
        m = np.asarray(mask)[:,None]
        col[:] += m * (rgb-col)
    def rgb(a,b,c):
        return np.column_stack((a,b,c))
    # Preserve the value structure, ink, wrinkles and seam relief of the
    # canvas while separating the lining, satchel and its webbing.
    sleeve = arm>.48
    # The back of the collar rises up the nape. Follow the fold down
    # towards the lapels and leave the neck clear under the ears.
    collar = 1595 - 20*ramp(-43,5,z) - 34*ramp(4,49,z)
    opening = 43 + 27*ramp(1482,1562,y)
    radius = np.hypot(x,np.minimum(z+6,0))
    outer = (y>968) & (y<collar) & ((y<1445)|(radius>opening))
    # The forearm also drives exposed skin under the slanted cuff. Keep
    # the hand paint shared by both thumb UVs clear of the navy trim.
    thumb = (ax>430) & (y<978) & (z>22)
    outer &= ~((ax>375)&(y<1000)&((arm<.55)|thumb))
    coat = (y>932) & (ax<205) & (y<1000)
    outer |= coat & (r-b>.07)
    tee = (ax<79)&(z>38)&(y<1524)&(y>946)&((b>.61*r)|(ax<22))
    fabric = outer & ~tee
    jeans = (y>168)&(y<978)&(ax<275)&~outer
    ink(jeans, rgb(.54*r,.87*g,1.16*b+.032))
    k = r*.77+g*.23
    ink(fabric, rgb(.14*k+.04*g,1.23*k,1.37*k+.025))
    shade = np.clip(.27+k*1.7,0,1.1)[:,None]
    cream = shade * [.99,.90,.71]
    scarlet = shade * [1,.28,.085]
    midnight = shade * [.035,.079,.14]
    ink(fabric & (y>collar-8),midnight)
    # Fitted ecru shoulders and twin race stripes wrapping both arms.
    along = (1418-y)*.91+(ax-197)*.414
    panel = y-(1352+.21*ax)
    bib = fabric & ~sleeve & ((z<0)|(ax>110))
    yoke = bib & (panel>0) & (y<1458)
    ink(yoke, cream)
    ink(bib & (abs(panel+11)<5),scarlet)
    armcloth = outer & sleeve
    ink(armcloth & (along<54) & (y<1458), cream)
    ink(armcloth & (along>92) & (along<158),midnight)
    ink(armcloth & (along>96) & (along<134),scarlet)
    ink(armcloth & (along>141) & (along<153),cream)
    # Rib-knit waist and cuffs with a thin orange welt.
    cuff = (y-959)*.845-(ax-414)*.534
    ink(sleeve & (cuff>0) & (cuff<58),midnight)
    band = np.where(sleeve,cuff,y-941)
    hem = fabric & (band<48)
    ink(hem,midnight)
    ink(hem & (abs(band-27)<5),scarlet)
    ink(hem & (abs(band-15)<3),cream)
    # A winged lightning patch on the back, repeated at lapel scale.
    def badge(cx,cy,size,zone):
        u,v = (x-cx)/size,(y-cy)/size
        radius = np.hypot(u,v)
        for j in range(3):
            bar = v-.16*abs(u)+j*.25
            ink(zone & (abs(u)>.62) & (abs(u)<1.67-.23*j) & (abs(bar)<.083),cream)
        ink(zone & (radius<.90), midnight)
        ink(zone & (radius<.815), cream)
        ink(zone & (radius<.743), scarlet)
        ink(zone & (radius<.64), midnight)
        upper = (u>-.45+.62*v) & (u<.23+.41*v) & (v>-.12) & (v<.72)
        lower = (u<.44+.98*v) & (u>-.12+.24*v) & (v<.105) & (v>-.76)
        ink(zone & (upper|lower), cream)
    badge(6,1234,89,(z<-55)&~sleeve)
    badge(120,1302,31,(z>29)&~sleeve)
    # Work in the bind pose so the ginger-blond locks and whiskers follow
    # the original ink. Keep dark roots, warm tips and a deeper beard.
    if y.max()>1535:
        tone = .72*r + .28*g
        def blonde(t):
            return rgb(.057+2.86*t, .024+1.62*t, .010+.79*t+.55*t*t)
        locks = ramp(.265,.118,r-g)*ramp(.67,.43,r)
        crown = ramp(1701,1718,y)
        temple = ramp(59,72,ax)*ramp(1621,1650,y)*ramp(64,34,z)
        nape = ramp(-16,-48,z)*ramp(1588,1620,y)
        hair = np.maximum(crown,np.maximum(temple,nape))
        hair *= np.maximum(locks,ramp(1725,1736,y))
        ink(hair, blonde(tone*(.63+.42*ramp(1674,1754,y))))
        # Trace the beard from the sideburn to the tip of the chin.
        cheek = 1595 + .010*(x+4)**2
        jaw = ramp(1538,1549,y)*ramp(16,39,z)*ramp(cheek+10,cheek-2,y)
        moustache = ramp(1619,1607,y)*ramp(1593,1601,y)*ramp(40,21,ax)*ramp(87,101,z)
        lips = ramp(31,18,abs(x+3))*ramp(12,5,abs(y-1590))
        beard = np.maximum(jaw,moustache)*(1-lips)*locks
        # Slightly denser roots below the mouth. Keep the warm tips
        # and fade back to the original colour along the moustache.
        fullness = ramp(1602,1574,y)
        ink((.89+.06*fullness)*beard, blonde(tone*(.65-.085*fullness)))
        # Follow the asymmetry of the original brows and avoid the lashes.
        u = abs(x+5)
        arch = np.where(x>0,1669.5,1667.8)+.14*(u-17)
        brow = ramp(9,17,u)*ramp(60,52,u)*ramp(6,2,abs(y-arch))*ramp(58,76,z)
        ink(brow*ramp(.44,.17,r), blonde(.071+.52*tone))
        # The left socket shares the right iris UVs. Reconstruct both in
        # the same frame, preserving the upper lid and a dark pupil.
        dx = u-32.1
        dy = np.where(x>0,y-1662.6,(y-1661.07)/.95)
        radius = np.hypot(dx,dy)
        iris = ramp(5.9,4.9,radius)*ramp(3.1,1.1,dy)*ramp(68,81,z)
        value = (.25-.023*dy+.28*tone)*ramp(1.5,2.8,radius)*ramp(5.25,4.3,radius)
        glint = .78*ramp(1.5,.46,np.hypot(dx+.96,dy-.6))
        ink(iris, rgb(.013+.95*value+glint,.014+.97*value+glint,.016+.99*value+glint))
    # Preserve the original leather, stitching and hardware across every
    # paint pass, including the yoke, arm stripes and the winged badge.
    leather = satchel(sample)
    col[leather] = base[leather]
    return np.clip(col,0,1)

atlas = bind_atlas()
pixels = np.empty(width*height*4,np.float32)
node.image.pixels.foreach_get(pixels)
for block,paint in zip(np.array_split(atlas,32),np.array_split(pixels.reshape(-1,4),32)):
    paint[:,:3] = pigment(block,paint[:,:3])
tex = bpy.data.images.new('Zack Speedway',width,height,alpha=False)
tex.pixels.foreach_set(pixels)
tex.update()
tex.pack()
node.image = tex
print('Baked the racing panels and crest',flush=True)

# Shape the beard, jacket and cuffs on the continuous skinned mesh.
for v in mesh.vertices:
    x,y,z = points[v.index].tolist()
    ax = abs(x)
    if 1538<y<1620 and z>29:
        # Follow the curved jaw from chin to ear in rest millimetres.
        # Leave the lips, throat and collar at their original positions.
        side = min(60,abs(x+4))**2
        jaw = smooth(65,91,z+.010*side)*smooth(29,51,z)
        jaw *= smooth(1585,1559,y-.007*side)*smooth(74,62,abs(x+4))
        jaw *= smooth(1538,1543,y)*max(smooth(49,76,z),smooth(1550,1574,y))
        v.co.z -= .0045*jaw*smooth(49,96,z)
        v.co.y -= .0022*jaw*smooth(39,100,z)
        v.co.x += .0019*jaw*max(-1,min(1,(x+4)/44))
    if 920<y<1160 and ax<199 and z>-124:
        band = smooth(928,965,y)*smooth(1040,979,y)
        fold = smooth(967,1015,y)*smooth(1130,1019,y)
        v.co.x *= 1+.047*fold-.046*band
        v.co.y *= 1+.069*fold-.05*band
    if sleeve[v.index]>.72:
        d = (y-959)*.845-(ax-414)*.534
        roll = smooth(0,38,d)*smooth(122,56,d)
        v.co.y += (v.co.y+.024)*.08*roll
mesh.update()
mesh.uv_layers.remove(mesh.uv_layers['ContactMasks'])
bake_masks(mesh)
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.ops.file.pack_all()
bpy.ops.export_scene.gltf(filepath=str(out.with_suffix('.glb')),use_selection=True,
    export_animation_mode='ACTIONS',export_force_sampling=True,export_format='GLB',
    export_attributes=True,export_image_format='JPEG',export_jpeg_quality=94,
    export_skins=True,export_all_influences=False)
for track in arm.animation_data.nla_tracks:
    track.mute=track.name!='Walk'
scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(out.with_suffix('.blend')),compress=True)
