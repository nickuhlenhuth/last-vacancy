"""Last Vacancy • four-light pack and recharge performance. Blender 5.3.

Use the saved artwork for context, leaving both loadout and grip files intact.
The active shot and the support hand are composed with this pass in player.js.
"""
from pathlib import Path
from mathutils import Vector, Quaternion
import bpy, datetime, shutil, sys

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
from viewmodel import start, finish, bake, xyz, materials, block, relief
from loadout import oval

out = base.parent / 'pulp/models/charge'
scale = .0178
register = xyz((-.0035,.066,-.048))/scale
pivot = xyz((0,.66,-12.2))
# Times in 60 Hz frames. The wrist leads the lift, yields to each pulse,
# then absorbs the weight of the return. Positions are in the POV camera.
wrist_keys = [
    (0,.210,-.207,-.326,.136,.28,-.078),
    (6,.192,-.221,-.335,.083,.32,-.018),
    (14,.193,-.157,-.345,.345,.44,-.29),
    (20,.180,-.125,-.343,.51,.54,-.405),
    (27,.170,-.135,-.335,.445,.55,-.33),
    (38,.157,-.140,-.329,.422,.54,-.28),
    (48,.167,-.141,-.339,.457,.567,-.329),
    (53,.169,-.155,-.343,.409,.58,-.407),
    (59,.154,-.115,-.341,.52,.565,-.433),
    (62,.149,-.09,-.327,.58,.525,-.397),
    (66,.153,-.118,-.331,.49,.524,-.32),
    (71,.195,-.196,-.35,.195,.367,-.155),
    (76,.215,-.215,-.331,.107,.258,-.038),
    (81,.210,-.207,-.326,.136,.28,-.078)]
# Pose in camera space while the left wrist is free. Keep the pack's
# angular changes separate from the path of the right wrist.
display_keys = [
    (19,-.009,-.148,-.486,.23,.38,-.24),
    (24,-.085,-.087,-.408,.15,.54,-.41),
    (30,-.097,.016,-.332,.305,.69,-.235),
    (34,-.085,.033,-.308,.275,.60,-.075),
    (37,-.083,.022,-.312,.215,.515,-.045),
    (42,-.072,.026,-.30,.21,.452,.063),
    (45,-.073,.033,-.294,.248,.39,.113),
    (48,-.079,.017,-.31,.295,.404,.14),
    (52,-.093,-.043,-.382,.38,.46,.065),
    (55,-.077,-.105,-.463,.42,.51,-.145)]
# Keep the last arc under the prop in the wrist frame, even on narrow screens.
local_keys = [(0,0),(7,0),(11,-1.62),(15,-5.25),(58,-4.98),(61,-1.06),(62,0),(81,0)]

def pose(row):
    frame,x,y,z,a,b,c=row
    rot=Quaternion((0,0,1),b) @ Quaternion((1,0,0),a) @ Quaternion((0,-1,0),c)
    return frame,xyz((x,y,z))/scale,rot

def node(name,parent=None):
    o=bpy.data.objects.new(name,None)
    o.empty_display_size=.62
    bpy.context.collection.objects.link(o)
    o.parent=parent
    o.rotation_mode='QUATERNION'
    return o

def key(o,t,p,q):
    o.location=p
    o.rotation_quaternion=q
    for path in ['location','rotation_quaternion']:
        o.keyframe_insert(data_path=path,frame=t)
    o.animation_data.action.name='Charge_'+o.name

def plate(material,x,y,z,w,h,depth,cut,bevel):
    path=[(-w+cut,-h),(w-cut,-h),(w,-h+cut),(w,h-cut),
          (w-cut,h),(-w+cut,h),(-w,h-cut),(-w,-h+cut)]
    relief(material,2,[(a+x,b+y) for a,b in path],z,z+depth,bevel)

def artwork():
    # Two horizontal banks, enamel surround, deep rims and curved glass.
    start()
    plate('Flame',0,.68,-8.31,1.44,1.2,.79,.34,.085)
    plate('Honey',0,.68,-7.55,1.36,1.13,.126,.31,.035)
    plate('Graphite',0,.68,-7.46,1.285,1.064,.138,.28,.045)
    block('Lagoon',(-.063,-.295,-7.337),(.063,1.655,-7.299),.016)
    for sign in [-1,1]:
        x=1.437*sign
        for z in [-8.16,-7.94,-7.72]:
            block('Honey',(x-.026,.17,z),(x+.026,1.16,z+.115),.014)
    sockets=[(x,y) for y in (1.18,.18) for x in (-.63,.63)]
    for x,y in sockets:
        oval('Honey',x,y,-7.30,.486,.13,n=24,w=.034)
        oval('Ink',x,y,-7.239,.423,.104,n=24,w=.025)
    # A recessed enamel badge becomes visible on the reverse of the pack.
    block('Graphite',(-1.19,1.66,-15.8),(1.19,1.87,-8.39),.093)
    block('Lagoon',(-1.02,1.83,-15.59),(1.02,1.913,-8.60),.04)
    relief('Honey',1,[(.21,-14.92),(-.84,-11.42),(-.13,-11.53),
                      (-.29,-9.23),(.80,-12.61),(.18,-12.5),(.69,-14.92)],1.89,1.96,.024)
    for z in (-15.34,-9.02):
        for x in (-.76,.76):
            oval('Trim',x,1.925,z,.115,.071,axis=1,n=10,w=.017)
    parts=[finish('Enamel',False)]
    for i,(x,y) in enumerate(sockets):
        start()
        oval('Lens'+str(i),x,y,-7.175,.35,.126,n=24,w=.05)
        oval('Ivory',x-.127,y+.153,-7.108,.064,.026,n=12,w=.008)
        parts.append(finish('ChargeLight'+str(i),False))
    bake(parts,36)
    # A matching meter sits on the blue casing. The centre gap separates pairs.
    start()
    block('Graphite',(-1.318,3.017,-4.85),(1.318,3.148,-2.34),.074)
    for i,x in enumerate((-.902,-.415,.415,.902)):
        block('Ink',(x-.227,3.14,-4.597),(x+.227,3.164,-2.585),.01)
        block('Lens'+str(i),(x-.144,3.159,-4.488),(x+.144,3.194,-2.694),.016)
    meter=finish('Meter',False)
    bake([meter],32)
    # Red spent cell with a thick dark mouth and the motel's twin stripes.
    start()
    oval('Scarlet',0,0,-.1,.439,1.46,n=16,w=.049)
    oval('Honey',0,0,.697,.466,.374,n=20,w=.05)
    oval('Honey',0,0,.891,.50,.099,n=20,w=.025)
    oval('Ink',0,0,.936,.31,.032,n=16,w=.01)
    oval('Ice',0,0,.96,.213,.053,n=16,w=.018)
    for z in (-.41,-.22):
        oval('Ivory',0,0,z,.45,.096,n=16,w=.013)
    oval('Ink',0,0,-.836,.354,.033,n=18,w=.013)
    case=finish('SpentCell',False)
    bake([case],32)
    return parts,meter,case

def build():
    bpy.ops.wm.open_mainfile(filepath=str(out.parent/'loadout.blend'))
    sc=bpy.context.scene
    sc.frame_set(0)
    sc.render.fps=60
    sc.frame_start,sc.frame_end=0,81
    model=bpy.data.objects['Shotgun']
    panel=bpy.data.objects['AccentShotgun']
    for o in list(bpy.data.objects):
        if o not in (model,panel):
            bpy.data.objects.remove(o,do_unlink=True)
    panel.animation_data_clear()
    for m in bpy.data.materials: materials[m.name]=m
    for name,h in [('Ivory','fff7b8'),('Scarlet','fe331a')]+[('Lens'+str(i),'ffb312') for i in range(4)]:
        mat=materials[name]=bpy.data.materials.new(name)
        mat.diffuse_color=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    parts,meter,case=artwork()
    wrist=node('ReloadWrist')
    swing=node('ChargeSwing',wrist)
    for o in [model,meter]:
        o.parent=wrist
        o.location=register
    for o in [panel,*parts]:
        o.parent=swing
        o.location=-pivot
    case.location=xyz((1,1,-19))
    for row in wrist_keys: key(wrist,*pose(row))
    for t,h in local_keys:
        key(swing,t,register+pivot+xyz((0,h,0)),Quaternion())
    for row in display_keys:
        t,p,q=pose(row)
        sc.frame_set(t)
        inv=wrist.rotation_quaternion.inverted()
        key(swing,t,inv @ (p-wrist.location),inv @ q)
    for t,label in [(7,'Release'),(34,'First pair'),(45,'Second pair'),(62,'Catch'),(81,'Ready')]:
        sc.timeline_markers.new(label,frame=t)
    sc.frame_set(0)
    bpy.ops.object.select_all(action='DESELECT')
    for part in [wrist,swing,meter,case,*parts]: part.select_set(True)
    bpy.context.view_layer.objects.active=swing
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
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',use_selection=True,
        export_animations=True,export_frame_range=True,export_force_sampling=True,
        export_vertex_color='ACTIVE',export_all_vertex_colors=False)

if __name__=='__main__': build()
