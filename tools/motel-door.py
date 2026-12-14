"""One-metre Skyway door. Local origin on the left hinge, +Z faces the lot."""
from pathlib import Path
import sys
import bpy
from math import pi
from datetime import datetime
import shutil

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
import viewmodel as vm
from motel import box, tube

out = base.parent / 'pulp/models/motel-door'
vm.palette.update(Sunset='cc3c1b', Edge='ff7130', Rust='862512', Brass='f4b94f', Gold='a96020')
vm.new_study()
for m in vm.materials.values():
    m.use_nodes = True
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color

vm.start()
box('Rust', .512,1.095,0,1.024,2.18,.052,.009)
for face in [1,-1]:
    # Recessed pairs of panels, a top rail and a worn lower kick plate.
    def trim(mat,x,y,z,w,h,d,b=.002):
        box(mat,x,y,z*face,w,h,d,b)
    trim('Sunset',.512,1.095,.028,1.008,2.167,.012)
    for x,w,y,h in [(.512,.65,1.901,.24),(.337,.292,1.283,.828),
                    (.687,.292,1.283,.828),(.512,.656,.485,.59)]:
        trim('Rust',x,y,.036,w+.054,h+.054,.009)
        trim('Edge',x,y,.042,w+.029,h+.029,.012,.005)
        trim('Rust',x,y,.048,w+.012,h+.012,.012,.004)
        trim('Sunset',x,y,.054,w-.018,h-.018,.014,.006)
    trim('Gold',.512,.077,.038,.893,.087,.015,.004)
    trim('Ink',.905,1.016,.043,.115,.352,.026,.005)
    trim('Gold',.905,1.016,.059,.091,.319,.018,.004)
    tube('Brass',(.905,1.045,.063*face),(.905,1.045,.119*face),.033)
    tube('Brass',(.905,1.045,.11*face),(.905,1.045,.165*face),.063)
    tube('Ink',(.904,.906,.067*face),(.904,.906,.073*face),.014)
    for x in [.1,.925]:
        for y in [.077,2.133]:
            tube('Brass',(x,y,.032*face),(x,y,.052*face),.012)
for y in [.246,1.095,1.945]:
    tube('Brass',(0,y-.103,0),(0,y+.103,0),.026)
    box('Gold',.049,y,-.041,.102,.137,.017,.003)
door=vm.finish('Door',False)
vm.bake([door],32)
# The rigid leaf and both knobs rotate together at the hinge.
door.rotation_euler.z=0
door.keyframe_insert(data_path='rotation_euler',frame=1)
door.rotation_euler.z=pi/2
door.keyframe_insert(data_path='rotation_euler',frame=13)
door.keyframe_insert(data_path='rotation_euler',frame=51)
door.rotation_euler.z=0
door.keyframe_insert(data_path='rotation_euler',frame=66)
bpy.context.scene.frame_end=84
bpy.context.scene.frame_set(1)
stamp=datetime.now().strftime('%Y%m%d-%H%M%S-%f')
for ext in ['.blend','.glb']:
    old=out.with_suffix(ext)
    if old.exists():
        backup=out.parent/'motel-door-history'/stamp
        backup.mkdir(exist_ok=True,parents=True)
        shutil.copy2(old,backup/old.name)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend')
bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',export_animations=False,
                          export_vertex_color='ACTIVE',export_all_vertex_colors=False)
