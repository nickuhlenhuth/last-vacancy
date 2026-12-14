"""Last Vacancy's self-service supply trunk. Ten drawing units per metre."""
import sys
import datetime
import shutil
from pathlib import Path
import bpy

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
import viewmodel as vm
from viewmodel import start, finish, bake, block, relief, stud, rivet
out = base.parent / 'pulp/models/counter'

def box(mat, x, y, z, w, h, d, bevel=.055):
    block(mat, (x-w/2,y-h/2,z-d/2), (x+w/2,y+h/2,z+d/2), bevel)

def trunk():
    start()
    box('Ink',0,3.83,0,13.9,6.8,7.5,.27)
    for y in [1.85,3.7,5.55]:
        box('Petrol',0,y,0,14.1,1.8,7.78,.11)
    for y in [.71,6.52,7.7]:
        box('Blue',0,y,0,14.5,.68,8.17,.12)
    box('Ochre',0,7.12,0,14.34,.57,8.04,.06)
    for s in [-1,1]:
        # Recessed side grips and two binding rails with brass feet.
        box('Ink',s*7.05,4.6,0,.26,1.63,3.9)
        box('Trim',s*7.21,5,0,.4,.43,3.45,.13)
        for j in [-1,1]:
            box('Steel',s*7.24,4.64,1.63*j,.34,1.12,.36)
        for x in [-5.42,5.42]:
            box('Steel',x,4,4*s,1.21,7.81,.44,.11)
            for y in [.78,7.31]:
                box('Ochre',x,y,4.12*s,1.55,1.55,.54,.11)
                stud((x,y,4.4*s),(0,0,s),.17,rivet)
            for y in [2.21,5.74]:
                stud((x,y,4.23*s),(0,0,s),.13,rivet)
        # Enamel outage insignia and lightning bolt on both faces.
        box('Ink',0,3.72,3.92*s,5.8,4.55,.23,.11)
        box('Cherry',0,3.72,4.04*s,5.45,4.24,.22,.1)
        relief('Light',2,[(.09,5.49),(1.25,5.49),(.28,4.13),(1.31,4.13),
                         (-.77,1.91),(-.22,3.35),(-1.26,3.35)],s*4.13,s*4.23,.025)
        for j in [-1,1]:
            for y in [2.53,3.71,4.89]:
                box('Steel',j*3.75,y,s*3.9,1.25,.35,.25)
    for x in [-5.42,5.42]:
        box('Steel',x,8.02,0,1.18,.22,8.03)
    return finish('SupplyTrunk',False)

def till():
    start()
    box('Ink',0,8.23,0,8,.4,6)
    box('Cherry',0,8.78,0,7.82,1.08,5.97,.23)
    box('Blue',0,8.75,3,6.88,.85,.21)
    box('Trim',0,8.75,3.18,3.57,.3,.25)
    relief('Petrol',0,[(-2.87,9.1),(2.55,9.1),(2.55,9.58),(.4,10.29),
                      (.18,12.85),(-2.87,12.85)],-3.53,3.53,.26)
    for side in [-1,1]:
        for i in range(4):
            box('Ink',3.51*side,10.29+i*.54,-1.36,.09,.18,1.98,.025)
        for j in range(2):
            box('Ochre',side*3.02,10-j*.21,1.1+j*.72,.34,.33,.62)
    for row in range(3):
        for i in range(9):
            box(['Light','Cherry','Ochre'][i//7 if i<8 else 2],(i-4)*.59,10.24-row*.21,
                .8+row*.61,.51,.4,.53,.086)
    for i in range(9):
        box('Ink',0,9.77+i*.28,-2.88,5.71,.108,.11,.015)
    box('Trim',0,11.57,.28,6.39,2.32,.49,.2)
    box('Ink',0,11.58,.54,6.06,2.07,.32,.16)
    # Five LED segments in a continuous S, split stem and wings.
    for y in [10.98,11.57,12.16]:
        box('Mint',0,y,.716,1.18,.18,.08,.016)
    for s in [-1,1]:
        box('Mint',-.505*s,11.57+.3*s,.716,.18,.53,.08,.016)
        box('Mint',0,11.57+.73*s,.716,.16,.3,.08,.016)
        for i in range(3):
            box('Mint',s*1.83,11.16+.42*i,.716,.7+.28*i,.16,.08,.018)
    return finish('Till',False)

if __name__=='__main__':
    vm.palette.update(Petrol='149099', Cherry='d13d25', Mint='75ffdb')
    vm.new_study()
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    for ext in ['.blend','.glb']:
        old=out.with_suffix(ext)
        if old.exists():
            backup=out.parent/'counter-history'/stamp
            backup.mkdir(exist_ok=True,parents=True)
            shutil.copy2(old,backup/old.name)
    parts=[trunk(),till()]
    bake(parts,32)
    for obj in parts:
        obj.scale=(.1,)*3
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend')
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',export_animations=False,
                              export_vertex_color='ACTIVE',export_all_vertex_colors=False)
