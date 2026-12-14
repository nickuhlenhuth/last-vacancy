"""Transfer head contours and register the original illustrated portrait in bind space."""
from pathlib import Path
from math import exp
import bpy
import bmesh
import numpy as np
from mathutils import Vector as V, Euler
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
# Correspondences from a calibrated orthographic view of the *original* mesh
# to the portrait (full 1536 x 1024 sheet). Order is hairline, brows, eyes,
# nose, lips, jaw and ears. The silhouette fades back to Tripo's side views.
anchors = [
    (191, 231, 406, 191), (240, 181, 447, 149), (307, 203, 513, 174),
    (392, 232, 590, 194), (450, 225, 644, 185), (506, 277, 696, 232),
    (183, 308, 393, 269), (214, 299, 429, 264), (276, 326, 486, 289),
    (333, 344, 540, 305), (376, 340, 577, 302), (454, 360, 649, 324),
    (201, 338, 415, 304), (228, 342, 441, 305), (270, 350, 484, 316),
    (339, 365, 545, 328), (373, 374, 573, 329), (413, 383, 618, 342),
    (304, 341, 514, 301), (286, 433, 487, 397), (254, 442, 460, 402),
    (323, 448, 535, 410), (288, 456, 495, 416),
    (217, 501, 441, 463), (282, 509, 491, 466), (349, 522, 549, 476),
    (284, 540, 495, 493), (276, 607, 491, 557),
    (164, 392, 375, 359), (159, 506, 365, 451), (184, 582, 401, 522),
    (290, 640, 496, 582), (424, 582, 623, 530), (490, 474, 679, 429),
    (506, 388, 699, 343), (476, 338, 671, 302),
]
def warp(samples):
    # Thin plate spline, evaluated once at authoring time, independent of camera.
    a = np.array(anchors, dtype=float)
    src = (a[:,:2]-320)/240
    points = (samples-320)/240
    def radial(q):
        r2 = ((q[:,None,:]-src[None,:,:])**2).sum(axis=2)
        return r2*np.log(r2+1e-14)
    poly = np.c_[np.ones(len(src)),src]
    mat = np.block([[radial(src)+.002*np.eye(len(src)),poly],[poly.T,np.zeros((3,3))]])
    fit = np.linalg.solve(mat,np.vstack((a[:,2:],np.zeros((3,2)))))
    return np.c_[radial(points),np.ones(len(points)),points] @ fit

R = Euler((-.30, .70, 0),'ZYX').to_matrix()
def camera(p):
    x,y,z = R @ (V((p.x,p.z,-p.y))-V((0,1.675,.065)))
    return (320+2500*x,400-2500*y,1000*z)
def ramp(a,b,x):
    t = max(0.,min(1.,(x-a)/(b-a)))
    return t*t*(3-2*t)

def shape_left_eye(mesh):
    # Nick's anatomical left is on the right of the portrait. The original
    # surface dips inward at the iris. Follow the convex section of the other
    # eye, tapering to zero before the brow, tear duct and cheek. Work along
    # the portrait axis after baking so the lid line and gaze stay registered.
    axis=R.transposed() @ V((0,0,1))
    forward=V((axis.x,-axis.z,axis.y))
    for vertex in mesh.vertices:
        if vertex.co.z < 1.58: continue
        x,y,depth=camera(vertex.co)
        if depth < 84 or abs(x-373)>56 or abs(y-374)>40: continue
        dx,dy=(x-373)*.4,(y-374)*.4
        u=.978*dx+.21*dy
        v=.978*dy-.21*dx
        radius2=((u+1.)/10.1)**2+((v-1.)/4.55)**2
        lift=5.2*exp(-radius2)*ramp(18.,12.,abs(u))*ramp(10.,6.,abs(v))
        vertex.co+=forward*(lift*.001)
    mesh.update()

def reference_bvh(transform):
    # Use only the head and the near hand of the original scan.
    names=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(root/'comparisons/tripo/nick-tripo.glb'))
    new=set(bpy.data.objects)-names
    high=next(o for o in new if o.type=='MESH')
    data=high.data
    assert len(data.polygons)==1506910
    pts=np.empty(len(data.vertices)*3,np.float32)
    ids=np.empty(len(data.loops),np.int32)
    data.vertices.foreach_get('co',pts)
    data.loops.foreach_get('vertex_index',ids)
    pts=pts.reshape(-1,3)
    ids=ids.reshape(-1,3)
    world=pts @ np.array(transform@high.matrix_world)[:3,:3].T+np.array(transform@high.matrix_world)[:3,3]
    near=(world[:,2]>1.50) | ((world[:,0]<-.18)&(world[:,2]<1.08)&(world[:,2]>.72))
    ids=ids[near[ids].all(axis=1)]
    idx,tri=np.unique(ids.flatten(),return_inverse=True)
    verts=(np.c_[pts[idx],np.ones(len(idx))] @ np.array(transform@high.matrix_world).T)[:,:3]
    bvh=BVHTree.FromPolygons(verts.tolist(),tri.reshape(-1,3).tolist(),all_triangles=True)
    for o in new:
        bpy.data.objects.remove(o,do_unlink=True)
    bpy.data.meshes.remove(data)
    return bvh

def in_sleeve(v):
    a=v.co
    return -.19>a.x and .732<a.z<1.053 and (a.x+.287)**2+(a.y+.097)**2<.091**2

def refine(bm,transform):
    bvh=reference_bvh(transform)
    # One cut on the head, a finer pass only around eyes, nose, mouth and chin.
    # Shared border edges remain welded. Interpolate UVs and skin weights first.
    for fine in (False,True):
        region=set()
        for v in bm.verts:
            if in_sleeve(v) and (not fine or v.co.z<.973):
                region.add(v)
            if v.co.z<1.54: continue
            x,y,z=camera(v.co)
            if not fine or (z>72 and 276<y<609 and 170<x<467):
                region.add(v)
        edges=[e for e in bm.edges if all(v in region for v in e.verts)]
        bmesh.ops.subdivide_edges(bm,edges=edges,cuts=1,use_grid_fill=True)
        bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    bm.normal_update()
    count=0
    for v in bm.verts:
        near=in_sleeve(v)
        if v.co.z<=1.54 and not near: continue
        q,n,_,d=bvh.find_nearest(v.co)
        if q is None or d>.005 or n.dot(v.normal)<.15: continue
        # Restrict movement to the surface normal to preserve edge spacing.
        normal=v.normal.copy()
        falloff=ramp(1.053,1.01,v.co.z) if near else ramp(1.54,1.565,v.co.z)
        v.co+=normal*(q-v.co).dot(normal)*falloff*.96
        count+=1
    bm.normal_update()
    # Keep a soft contour across the web and leather ridges after transfer.
    close=[v for v in bm.verts if in_sleeve(v) and v.co.z<1.01]
    for _ in range(3):
        bmesh.ops.smooth_vert(bm,verts=close,factor=.39,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.normal_update()
    print('Conformed' ,count,'vertices to the Tripo master.',len(bm.faces),'triangles')

def unfold(mesh):
    # Flatten the front patch using the 3D edge lengths around the nose, eye
    # sockets and chin. A planar projection compresses steep slopes to a few
    # texels. Rotate each edge's tangent plane to the sheet and solve for UVs
    # that keep the landmarks while matching these unfolded edge vectors.
    coords=np.array([camera(v.co) for v in mesh.vertices])
    mask=(coords[:,2]>20)&(coords[:,1]<700)&(coords[:,1]>40)
    ids=np.flatnonzero(mask)
    cam=coords[ids].copy()
    cam[:,2]*=2.5
    nx=np.array([tuple(R@V((v.normal.x,v.normal.z,-v.normal.y))) for v in mesh.vertices if mask[v.index]])
    nx[:,1]*=-1
    links=np.empty(len(mesh.edges)*2,np.int32)
    mesh.edges.foreach_get('vertices',links)
    links=links.reshape(-1,2)
    index=np.full(len(mask),-1,int)
    index[ids]=np.arange(len(ids))
    i,j=index[links[mask[links].all(axis=1)]].T
    n=(nx[i]+nx[j])*.5
    d=cam[j]-cam[i]
    extra=-d[:,2,None]*n[:,:2]/np.maximum(.7,1+n[:,2,None])
    # Keep fine relief in the sculpt. Accommodate broader changes in slope.
    w=np.clip((n[:,2]+.15)*2,.15,1)
    w*=np.clip(5/np.linalg.norm(d,axis=1).clip(.01),.32,1.8)
    depth=cam[:,2]
    x,y=cam[:,:2].T
    bridge=(np.abs(x-302+.20*(y-350))<84)&(y>296)&(y<460)
    brow=(y<330)&(y>256)
    edge=((depth<207)|(y>576)|(x<190))
    # Screened Poisson solve, with weaker positional anchors on the sides.
    strength=np.where(edge,.004,np.where(bridge,.025,np.where(brow,.08,.052)))
    strength*=np.where(nx[:,2]<.68,.28,1.)
    def scatter(f):
        return np.bincount(i,f,minlength=len(ids))-np.bincount(j,f,minlength=len(ids))
    def matrix(f):
        return strength*f+scatter(w*(f[i]-f[j]))
    def solve(rhs):
        out=np.zeros_like(rhs)
        r=rhs.copy()
        p=r.copy()
        dot=np.sum(r*r)
        for _ in range(135):
            q=matrix(p)
            step=dot/np.sum(p*q)
            out+=step*p
            r-=step*q
            prev=dot
            dot=np.sum(r*r)
            if dot<1e-7:break
            p=r+(dot/prev)*p
        return out
    residual=np.column_stack([solve(-scatter(w*extra[:,k])) for k in range(2)])
    # Retain the front portrait's landmark registration. Restrict the
    # relaxation to the recessed sockets, nose walls and receding edges.
    lever=np.maximum(np.clip((90.-coords[ids,2])/22.,0,1),np.clip((y-564.)/46.,0,1))
    eye=np.clip((y-301.)/31,0,1)*np.clip((444.-y)/29,0,1)
    wall=np.clip((.95-nx[:,2])/.56,0,1)
    lever=np.maximum(lever,eye*(.42+.57*wall))
    coords[ids,:2]+=residual*lever[:,None]
    return coords

def bake_portrait(body):
    mesh=body.data
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=body
    body.select_set(True)
    # Preserve the original tangent map and coordinates. Pack two tiles
    # beside the body, one for the face and another for the back of the head.
    mesh.uv_layers[0].name='Color'
    mesh.uv_layers.new(name='Original')
    bpy.context.tool_settings.use_uv_select_sync=True
    mesh.uv_layers.active_index=0
    def getuv(layer):
        data=mesh.uv_layers[layer].data
        u=np.empty(len(data)*2,np.float32)
        data.foreach_get('uv',u)
        return u.reshape(-1,2)
    original=getuv('Original')
    layout=original.copy()
    layout[:,0]*=2/3
    depth=np.array([camera(v.co)[2] for v in mesh.vertices])
    height=np.array([v.co.z for v in mesh.vertices])
    tags=np.array([0 if min(height[i] for i in f.vertices)<1.53 else
                   1 if min(depth[i] for i in f.vertices)>25 else 2 for f in mesh.polygons])
    for tile in (1,2):
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_mode(type='FACE')
        bpy.ops.mesh.select_all(action='DESELECT')
        bm=bmesh.from_edit_mesh(mesh)
        for f in bm.faces:
            if tags[f.index]==tile:
                f.select_set(True)
        bmesh.update_edit_mesh(mesh)
        bpy.ops.mesh.hide(unselected=True)
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=1.08,island_margin=.002,correct_aspect=False)
        bpy.ops.uv.pack_islands(rotate=True,margin=.006,shape_method='CONVEX')
        bpy.ops.mesh.reveal(select=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        selected=(tags==tile).repeat(3)
        packed=getuv('Color')[selected]
        print('Tile',tile,len(packed)//3, packed.min(0),packed.max(0))
        layout[selected,:]=packed*[.328,.492]+[.670,.004+.5*(tile-1)]
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    mesh.uv_layers['Color'].data.foreach_set('uv',layout.ravel())
    mesh.uv_layers.new(name='Portrait')
    attr=mesh.attributes.new('Coverage','FLOAT','POINT')
    chart=unfold(mesh)
    xy=[]
    # Each nose wall has a second chart oriented along depth. Sampling the
    # front chart here would spread a tiny strip of eyelid across the bridge.
    side_uv=np.zeros((len(mesh.vertices),2),np.float32)
    side_weight=np.zeros(len(mesh.vertices),np.float32)
    weights=np.empty(len(mesh.vertices),np.float32)
    for v in mesh.vertices:
        x,y,z=chart[v.index]
        # Fade across both temples, the underside of the jaw and the hairline.
        mask=(ramp(55,82,z)*ramp(166,198,x)*ramp(495,460,x)*ramp(632,601,y)*
              ramp(1.535,1.563,v.co.z)*ramp(126,220,y))
        # Roll off underneath the brow and nose where the source has no
        # visible artwork. Keep the original side texture under those folds.
        normal=R@V((v.normal.x,v.normal.z,-v.normal.y))
        mask*=ramp(-.34,.04,normal.z)
        # Hide the far side of narrow creases from the portrait.
        x0,y0,d=camera(v.co)
        offset=x0-(304.-.18*(y0-344.))
        row=y0-.19*offset
        side=1 if offset>=0 else -1
        edge=ramp(.56,.92,side*normal.x)
        bridge=ramp(320,354,row)*ramp(430+15*edge,404+12*edge,row)*ramp(70,41,abs(offset))
        slope=ramp(.26,.72,side*normal.x)
        nose=bridge*ramp(95,106,d)*ramp(5,17,abs(offset))*max(slope,.42*ramp(35,20,abs(offset)))
        side_weight[v.index]=nose*.84
        u_side=(416 if side<0 else 598) - side*(d-106)*1.31
        v_side= 353.+(row-350.)*.64 + side*3
        side_uv[v.index]=(u_side/1536.,1-v_side/1024.)
        # Ease detail off the deep walls of the orbit and the nostril fold.
        mask*=1.-bridge*(1.-ramp(-.12,.36,normal.z))*.26
        if v.co.z<1.53: mask=0.
        weights[v.index]=mask
        xy.append((x,y) if mask else (max(155,min(510,x)),max(126,min(648,y))))
    uv=warp(np.array(xy))
    # The concept is lit by a cyan sign outside the jaw. Keep the stage
    # lights and background beyond the rim out of the painted skin.
    right=np.interp(uv[:,1],[150,250,340,416,465,505,533,557,580],[665,679,688,666,648,612,592,556,503])
    left=np.interp(uv[:,1],[140,220,260,310,350,445,493,540,565,580],[438,418,404,390,380,371,391,427,455,490])
    weights*=np.clip((right-uv[:,0])/32,0,1)*np.clip((uv[:,0]-left)/28,0,1)
    attr.data.foreach_set('value',weights)
    uv[:,0]/=1536
    uv[:,1]=1-uv[:,1]/1024
    indices=np.empty(len(mesh.loops),np.int32)
    mesh.loops.foreach_get('vertex_index',indices)
    mesh.uv_layers['Portrait'].data.foreach_set('uv',uv[indices].astype(np.float32).ravel())
    mesh.uv_layers.new(name='Nose walls')
    mesh.uv_layers['Nose walls'].data.foreach_set('uv',side_uv[indices].ravel())
    mesh.attributes.new('Side blend','FLOAT','POINT').data.foreach_set('value',side_weight)
    mesh.uv_layers.active_index=0
    mesh.uv_layers[0].active_render=True
    mesh.update()
    mat=mesh.materials[0]
    old=mat.node_tree
    maps=[n.image for n in old.nodes if n.type=='TEX_IMAGE']
    color=next(m for m in maps if 'basecolor' in m.name)
    normal=next(m for m in maps if 'normal' in m.name)
    portrait=bpy.data.images.load(str(root/'docs/art/survivor-01.png'))
    mat.name='Nick | portrait registration'
    mat.use_fake_user=True
    old.nodes.clear()
    def create(kind,x,y):
        node=old.nodes.new('ShaderNode'+kind)
        node.location=(x,y)
        return node
    def mapped(image,channel,y):
        layer=create('UVMap',-820,y)
        layer.uv_map=channel
        tex=create('TexImage',-600,y)
        tex.image=image
        old.links.new(layer.outputs[0],tex.inputs[0])
        return tex.outputs['Color']
    mix=create('MixRGB',-230,260)
    mask=create('Attribute',-510,490)
    mask.attribute_name='Coverage'
    old.links.new(mask.outputs['Fac'],mix.inputs[0])
    old.links.new(mapped(color,'Original',240),mix.inputs[1])
    old.links.new(mapped(portrait,'Portrait',-100),mix.inputs[2])
    walls=create('MixRGB',30,260)
    side=create('Attribute',-215,510)
    side.attribute_name='Side blend'
    old.links.new(side.outputs['Fac'],walls.inputs[0])
    old.links.new(mix.outputs[0],walls.inputs[1])
    old.links.new(mapped(portrait,'Nose walls',-445),walls.inputs[2])
    emit=create('Emission',260,260)
    old.links.new(walls.outputs[0],emit.inputs[0])
    old.links.new(emit.outputs[0],create('OutputMaterial',480,260).inputs[0])
    target=create('TexImage',10,-60)
    atlas=bpy.data.images.new('Nick | portrait and wardrobe',width=3072,height=2048,alpha=False)
    target.image=atlas
    old.nodes.active=target
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=1
    scene.cycles.device='CPU'
    scene.render.bake.target='IMAGE_TEXTURES'
    bpy.ops.object.bake(type='EMIT',margin=4,margin_type='EXTEND',uv_layer='Color')
    atlas.pack()
    final=bpy.data.materials.new('Nick | painted survivor')
    final.use_nodes=True
    mesh.materials[0]=final
    old=final.node_tree
    shader=old.nodes.get('Principled BSDF')
    old.links.new(mapped(atlas,'Color',250),shader.inputs['Base Color'])
    tangent=create('NormalMap',-270,-150)
    tangent.uv_map='Original'
    tangent.inputs['Strength'].default_value=.52
    old.links.new(mapped(normal,'Original',-150),tangent.inputs['Color'])
    old.links.new(tangent.outputs['Normal'],shader.inputs['Normal'])
    shader.inputs['Roughness'].default_value=.9
    bpy.ops.object.select_all(action='DESELECT')
