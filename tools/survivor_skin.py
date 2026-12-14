"""Bind-pose painting and export for costumes based on the packed Nick-v2 rig."""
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
def open_copy(name):
    """Archive the previous variant first. Never write to the base character."""
    out = models / name.lower()
    history = models / (out.name+'-history') / datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    for ext in ('.blend','.glb'):
        old = out.with_suffix(ext)
        if old.exists():
            if '--replace' not in sys.argv:
                raise FileExistsError(f'Use --replace to archive the current {name} before rebuilding')
            history.mkdir(exist_ok=True,parents=True)
            copy2(old,history/old.name)

    bpy.ops.wm.open_mainfile(filepath=str(models/'nick-v2.blend'))
    bpy.context.preferences.filepaths.save_version = 0
    body = bpy.data.objects['Nick-v2']
    arm = body.parent
    body.name, arm.name = name, name+' Rig'
    mesh = body.data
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
    node = material.node_tree.nodes['Image Texture']
    width, height = node.image.size[:]
    assert width == height == 2048
    surface = np.column_stack((points,sleeve))

    return body, surface, node

def bind_atlas(mesh,surface,width):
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
    atlas = np.zeros((width*width,4),np.float32)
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
    atlas = atlas.reshape(width,width,4)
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

# Both palettes take the same scalar brush values for hair, brows and beard.
def ginger_blond(t):
    return np.column_stack((.057+2.86*t, .024+1.62*t, .010+.79*t+.55*t*t))

def auburn(t):
    return np.column_stack((.035+2.21*t, .013+1.12*t, .007+.46*t+.40*t*t))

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

def paint_skin(body, surface, node, pigment, label=None):
    width, height = node.image.size[:]
    atlas = bind_atlas(body.data, surface, width)
    pixels = np.empty(width*height*4,np.float32)
    node.image.pixels.foreach_get(pixels)
    for block,paint in zip(np.array_split(atlas,32),np.array_split(pixels.reshape(-1,4),32)):
        paint[:,:3] = pigment(block,paint[:,:3])
    tex = bpy.data.images.new(label or body.name+' uniform',width,height,alpha=False)
    tex.pixels.foreach_set(pixels)
    tex.update()
    tex.pack()
    node.image = tex

def export(body):
    out = models / body.name.lower()
    mesh, arm, scene = body.data, body.parent, bpy.context.scene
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
