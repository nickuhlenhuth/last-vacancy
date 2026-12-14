"""Last Vacancy • first-person rifle performance. Run with Blender 5.3.
Keep the edited loadout as the master. Only export this independent scene.
"""
from pathlib import Path
from math import sin, cos, pi
from mathutils import Quaternion
import bpy, bmesh, datetime, shutil, sys

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
from viewmodel import start, finish, bake, xyz, materials, block, relief, point, face
from loadout import patch
from charge import node, pose, register, scale

out = base.parent / 'pulp/models/rifle'
heel = xyz((0,-6.01,-8.12))
rest = xyz((0,.010,-.235))/scale

# 70 illustration frames retimed to the slot duration. Camera-relative
# positions keep the arc independent of the field of view of the world.
right = [
    (0,.198,-.207,-.326,.133,.266,-.078),
    (4,.189,-.219,-.345,.094,.311,-.036),
    (9,.184,-.138,-.335,.235,.486,-.32),
    (13,.182,-.079,-.318,.305,.685,-.60),
    (17,.193,-.043,-.293,.329,.811,-.747),
    (21,.199,-.055,-.295,.282,.823,-.691),
    (27,.205,-.057,-.302,.239,.804,-.635),
    (34,.217,-.042,-.304,.262,.853,-.67),
    (40,.213,-.052,-.311,.292,.804,-.656),
    (44,.203,-.066,-.317,.28,.761,-.613),
    (46,.201,-.058,-.312,.301,.761,-.599),
    (48,.219,-.028,-.302,.324,.739,-.523),
    (51,.216,-.048,-.311,.283,.734,-.567),
    (54,.207,-.056,-.302,.303,.714,-.612),
    (58,.188,-.087,-.309,.314,.583,-.424),
    (63,.19,-.176,-.351,.169,.322,-.101),
    (66,.201,-.214,-.334,.104,.235,-.045),
    (70,.198,-.207,-.326,.133,.266,-.078)]
# New artwork first appears low on the left. Move in a shallow crescent
# before easing into the final, much faster upward accent.
arrival = [
    (0,-.18,-.48,-.32,.24,.21,-.06),
    (20,-.18,-.48,-.32,.24,.21,-.06),
    (25,-.181,-.285,-.327,.11,.44,-.054),
    (30,-.145,-.157,-.342,.41,.84,-.128),
    (34,-.111,-.116,-.351,.246,.991,-.23),
    (37,-.08,-.127,-.383,.173,.956,-.415)]
# Free left palm path before the exchange and as the fingers unfold.
reach = [
    (10,-.1,-.17,-.475,.27,.44,-.24),
    (14,-.18,-.238,-.42,.43,.29,-.38),
    (18,-.214,-.405,-.349,.65,.08,-.237)]
reach_local = [
    (8,-3.61,-6.29,-13.8,.035,-.052,.14),
    (55,-2.26,-10.4,-10.8,.213,-.12,.31),
    (57,-3.14,-7.76,-13.8,.08,-.13,.26),
    (59,-.94,-3.37,-13.6,.01,-.018,.037)]

def key(o,t,p,q):
    o.location=p
    o.rotation_quaternion=q
    for path in ('location','rotation_quaternion'):
        o.keyframe_insert(data_path=path,frame=t)
    o.animation_data.action.name='Exchange_'+o.name

def separate(obj):
    # The curved blue silhouette, ribs and enamel heel are eight closed
    # islands on the saved mesh. Preserve the master's UVs and mask layers.
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.index_update()
    pending=set(bm.verts)
    moving=set()
    while pending:
        seed=pending.pop()
        group={seed}
        queue=[seed]
        while queue:
            v=queue.pop()
            for edge in v.link_edges:
                other=edge.other_vert(v)
                if other in pending:
                    pending.remove(other)
                    group.add(other)
                    queue.append(other)
        if min(v.co.y for v in group)>4.45 and min(v.co.z for v in group)<-2:
            moving.update(group)
    assert moving, 'Check the saved blue silhouette'
    piece=obj.copy()
    piece.data=obj.data.copy()
    piece.name=piece.data.name='MagazineArt'
    bpy.context.collection.objects.link(piece)
    ids={v.index for v in moving}
    copy=bm.copy()
    bmesh.ops.delete(copy,geom=[v for v in copy.verts if v.index not in ids], context='VERTS')
    copy.to_mesh(piece.data)
    copy.free()
    bmesh.ops.delete(bm,geom=list(moving),context='VERTS')
    bm.to_mesh(obj.data)
    bm.free()
    return piece

def detail():
    # Continue the twin stripes across both cheeks of the heel. The newly
    # exposed edge has a warm enamel strip within a blue stepped surround.
    start()
    for z in (-8.84,-8.37):
        y=-5.81-.371*(z+8.12)
        patch('Honey',[(z,y),(z+.25,y-.093),(z+.62,y+.52),(z+.37,y+.613)],.921,.033)
    block('Blue',(-.779,-.67,-7.31),(.779,.395,-4.96),.079)
    block('Graphite',(-.725,.37,-7.24),(.725,.52,-4.99),.056)
    block('Honey',(-.536,.483,-7.13),(.536,.656,-5.04),.08)
    for x in (-.84,.84):
        block('Trim',(x-.037,-.49,-7.12),(x+.037,-.32,-5.23),.031)
    cap=finish('EnamelEdge',False)
    bake([cap],36)
    return cap

def casing():
    # Lathed outline with a real hollow return. Use one broad cream glint
    # so the warm silhouette survives ink and a fast turn at phone scale.
    start()
    profile=[(.001,-.92),(.17,-.92),(.195,-.897),(.28,-.897),(.334,-.849),
             (.334,-.73),(.264,-.697),(.264,-.632),(.31,-.59),(.295,.51),
             (.237,.695),(.237,.888),(.214,.933),(.164,.933),(.164,.49),(.001,.49)]
    n=16
    rings=[]
    for r,z in profile:
        rings.append([point((r*cos(i*2*pi/n),r*sin(i*2*pi/n),z)) for i in range(n)])
    for j,(a,b) in enumerate(zip(rings,rings[1:])):
        for i in range(n):
            m='Brass'
            if j in (0,3,4,7,11,12) or (j in (8,9,10) and i in (2,10)): m='Glint'
            if j in (1,5,6,13,14): m='Ink'
            face([a[i-1],a[i],b[i],b[i-1]],m,soft=j in (8,9,10),
                 edge=int(j in (3,7,11)),uv=[(i-1,j),(i,j),(i,j+1),(i-1,j+1)])
    face(rings[0][::-1],'Glint',soft=False)
    face(rings[-1],'Ink',soft=False)
    mesh=finish('RifleBrass',False)
    bake([mesh],32)
    mesh.location=xyz((2,2,-10))
    return mesh

def build():
    bpy.ops.wm.open_mainfile(filepath=str(out.parent/'loadout.blend'))
    sc=bpy.context.scene
    sc.frame_set(0)
    sc.render.fps=60
    sc.frame_start,sc.frame_end=0,70
    model=bpy.data.objects['Rifle']
    model.parent=None
    model.rotation_mode='QUATERNION'
    panel=bpy.data.objects['AccentRifle']
    panel.animation_data_clear()
    for o in list(bpy.data.objects):
        if o not in (model,panel): bpy.data.objects.remove(o,do_unlink=True)
    for m in bpy.data.materials: materials[m.name]=m
    for name,h in [('Brass','ffab29'),('Glint','fff3a3')]:
        mat=materials[name]=bpy.data.materials.new(name)
        mat.diffuse_color=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    wrist=node('RifleWrist')
    model.parent=wrist
    model.location=register
    for row in right: key(wrist,*pose(row))
    magazine=node('Magazine',model)
    drop=node('Discard',model)
    free=node('LeftReach',model)
    contact=node('PalmContact',magazine)
    contact.rotation_quaternion=Quaternion((1,0,0),.355)
    contact.location=contact.rotation_quaternion @ xyz((0,-.012,.44))
    launch=node('BrassOrigin',model)
    launch.location=xyz((1.57,2.53,-3.61))
    for part in (separate(model),detail()):
        part.parent=magazine
        part.location=-heel
        duplicate=part.copy()
        duplicate.parent=drop
        bpy.context.collection.objects.link(duplicate)
    casing()
    def relative(o,row):
        t,p,q=pose(row)
        sc.frame_set(t)
        inv=wrist.rotation_quaternion.inverted()
        key(o,t,(inv @ (p-wrist.location))-register,inv @ q)
    for row in arrival: relative(magazine,row)
    for t,x,y,z,angle in [(40,-.52,-4.23,-1.39,.033),(43,0,-2.14,-.51,0),
                          (44,0,-1.76,-.425,0),(46,0,0,0,0),(47,0,0,0,0),(70,0,0,0,0)]:
        key(magazine,t,heel+xyz((x,y,z)),Quaternion((1,0,0),angle))
    for t in (0,3,62,65,70): key(free,t,rest,Quaternion())
    for t,dy in ((6,-1.33),(60,-1.35)):
        key(free,t,rest+xyz((0,dy,0)),Quaternion())
    for row in reach: relative(free,row)
    for row in reach_local:
        t,p,q=pose(row)
        key(free,t,p*scale,q)
    # Contact and hand-off share a transform, including the brief follow-through.
    for t in (21,23,49,51,53):
        sc.frame_set(t)
        key(free,t,magazine.location+magazine.rotation_quaternion @ contact.location+xyz((0,-1.45 if t==53 else 0,0)),
            magazine.rotation_quaternion @ contact.rotation_quaternion)
    # Sample the old silhouette's independent arc back into wrist space.
    key(drop,0,heel,Quaternion())
    sc.frame_set(10)
    q=wrist.rotation_quaternion.copy()
    p=wrist.location + q @ (register+heel)
    for t in range(10,32):
        a=(t-10)/60
        sc.frame_set(t)
        inv=wrist.rotation_quaternion.inverted()
        path=p+xyz((-.51*a,-.43*a-4.9*a*a,.105*a))/scale
        spin=Quaternion((-.47,-.88,.21),a*5.5)
        key(drop,t,(inv @ (path-wrist.location))-register,inv @ spin @ q)
    for t,label in [(3,'Lift'),(10,'Drop'),(21,'Exchange'),(34,'Turn'),(46,'Impact'),
                    (51,'Release'),(62,'Grip'),(70,'Ready')]:
        sc.timeline_markers.new(label,frame=t)
    sc.frame_set(0)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=magazine
    bpy.data.orphans_purge(do_recursive=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    backup=out.parent/'loadout-history'/datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    for ext in ['.blend','.glb']:
        old=out.with_suffix(ext)
        if old.exists():
            backup.mkdir(parents=True,exist_ok=True)
            shutil.copy2(old,backup/old.name)
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend',compress=True)
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',
        export_animations=True,export_frame_range=True,export_force_sampling=True,
        export_vertex_color='ACTIVE',export_all_vertex_colors=False)

if __name__=='__main__': build()
