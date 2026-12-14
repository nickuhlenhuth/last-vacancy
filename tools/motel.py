"""Static Skyway Motel kit. Author in metres, +Z toward the lot, +Y up."""
from pathlib import Path
import sys
from datetime import datetime
import shutil
import bpy
from math import cos, sin, pi

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
import viewmodel as vm
from viewmodel import start, finish, relief, cord
out = base.parent / 'pulp/models/motel'


def box(mat, x, y, z, w, h, d, b=0):
    relief(mat, 2, [(x-w/2,y-h/2), (x+w/2,y-h/2), (x+w/2,y+h/2), (x-w/2,y+h/2)],
           z-d/2, z+d/2, b, 1)


def tube(mat, a, b, r):
    cord(mat, [(a,None),(b,None)], r, 10)


def room():
    start()
    # Front plane is just behind the printed motel wall. A continuous jamb
    # wraps the missing door. The window has a different treatment inside.
    box('Deep', 0, -.055, -2.11, 4.65, .11, 4.22)
    box('Teal', 0, 1.405, -4.19, 4.65, 2.81, .10)
    box('Deep', 0, 2.77, -2.10, 4.65, .08, 4.20)
    for s in [-1, 1]:
        box('Teal', s*2.28, 1.405, -2.05, .09, 2.81, 4.10)
        box('Walnut', s*2.22, .47, -2.1, .06, .94, 4.15)
        for y in [.08,.94,2.69]:
            box('Ink', s*2.19, y, -2.10, .085, .085, 4.12)
        box('Brass', s*2.14, .942, -2.08, .017, .024, 4.08)
    box('Walnut', 0,.47,-4.12,4.40,.94,.08)
    for y in [.08,.94,2.69]:
        box('Ink',0,y,-4.065,4.41,.085,.065)
    box('Brass',0,.94,-4.026,4.4,.024,.018)
    for x,w in [(-2.1725,.305),(.9925,2.665)]:
        box('Deep',x,1.405,-.082,w,2.81,.15)
    box('Deep',-1.18,2.565,-.082,1.68,.49,.15)
    for x in [-2.02,-.34]:
        box('Ink',x,1.155,-.072,.112,2.33,.32,.012)
        box('Brass',x,1.16,.087,.082,2.32,.042,.008)
        box('Signal',x,1.99,.112,.047,.57,.015)
    box('Ink',-1.18,2.32,-.072,1.81,.12,.32,.012)
    box('Signal',-1.18,2.296,.103,1.75,.058,.036)
    box('Brass',-1.18,.012,-.03,1.6,.024,.28)
    box('Ink',.81,1.48,-.19,2.31,1.52,.112)
    box('Sea',.81,1.48,-.25,2.17,1.38,.024)
    for j in range(10):
        box('Deep',.81,2.11-j*.137,-.279,2.22,.096,.045)
    for x in [-.22,1.84]:
        for j in range(4):
            box('Velvet',x+.055*j,1.39,-.32,.083,1.75,.10+.065*(j%2),.018)
    box('Brass',.825,2.32,-.29,2.54,.037,.06)
    # Patterned runner, with an uninterrupted lane from the entrance.
    box('Ink',-1.12,.005,-2.015,1.77,.01,3.14)
    box('Velvet',-1.12,.013,-2.015,1.70,.008,3.07)
    for s in [-1,1]:
        box('Brass',-1.12+s*.76,.018,-2.015,.027,.003,2.93)
        for j in range(3):
            box('Brass',-1.12,.018,-2.015+s*(1.27+.085*j),1.47,.003,.022)
    for z in [-2.87,-2.02,-1.17]:
        for w,m,y in [(.48,'Brass',.02),(.41,'Velvet',.022),(.12,'Ivory',.024)]:
            relief(m,1,[(-1.12-w,z),(-1.12,z+w*.72),(-1.12+w,z),(-1.12,z-w*.72)],y-.002,y,0)
    return finish('Suite',False)


def bed():
    start()
    box('Ink',1.00,.15,-2.82,1.56,.30,1.98,.03)
    box('Walnut',1.00,.325,-2.82,1.84,.22,2.24,.034)
    box('Ink',1.00,.85,-3.98,1.99,1.37,.095,.06)
    box('Brass',1.00,1.02,-3.923,1.90,.9,.042,.015)
    for i in range(6):
        box('Velvet',.25+i*.30,1.03,-3.88,.29,.84,.10,.043)
    box('Ivory',1.00,.535,-2.80,1.77,.24,2.14,.09)
    for x in [.57,1.43]:
        box('Ivory',x,.73,-3.475,.78,.218,.55,.096)
        box('Sand',x,.717,-3.472,.799,.026,.56,.012)
    # A striped throw wraps over both edges. Skew the hanging hem.
    box('Sea',1.00,.644,-2.365,1.825,.113,1.47,.045)
    box('Ivory',1.00,.707,-3.04,1.84,.08,.20,.038)
    for s in [-1,1]:
        x=1+s*.891
        relief('Sea',0,[(-3.1,.67),(-1.63,.67),(-1.62,.27),(-1.83,.30),(-1.95,.24),
                        (-2.42,.28),(-2.55,.22),(-2.93,.29),(-3.1,.26)],x-.025,x+.025,.012,1)
        for j in range(5):
            z=-1.75-j*.286
            relief('Deep',0,[(z,.585),(z-.057,.30),(z+.03,.32)],x+.024*s,x+.029*s,0)
    for z,d,m in [(-1.99,.36,'Velvet'),(-1.99,.22,'Brass'),(-1.99,.075,'Ivory')]:
        box(m,1,.714,-1.99,1.87,.027+(1-d)*.014,d,.005)
        for s in [-1,1]:
            box(m,1+s*(.924+(1-d)*.014),.49,z,.025,.46,d,.005)
    return finish('Bed',False)


def light():
    start()
    x,z=-.32,-3.68
    box('Ink',x,.30,z,.65,.60,.66,.04)
    for y in [.19,.44]:
        box('Walnut',x,y,z+.32,.61,.215,.049,.01)
        box('Brass',x,y,z+.36,.14,.026,.045,.007)
    box('Sand',x,.631,z,.71,.076,.71,.017)
    tube('Brass',(x,.663,z),(x,.701,z),.142)
    tube('Ink',(x,.70,z),(x,1.29,z),.033)
    for mat,y,r,Y,R in [('Brass',1.0,.29,1.034,.29),('Lamp',1.034,.287,1.41,.164),
                        ('Brass',1.41,.167,1.435,.167)]:
        vm.strip(mat,[[((x+u*cos(j*pi/8),v,z-u*sin(j*pi/8)),None,(j/16,v))
                       for j in range(17)] for v,u in [(y,r),(Y,R)]])
    return finish('Lamp',False)


def stairs():
    # The first tread starts at z=0. The landing finishes at -7 m.
    start()
    for j in range(18):
        z=-(j+.5)*5.1/18
        y=(j+1)*3.08/18
        box('Deep',0,y-.098,z,1.87,.196,.2825)
        box('Steel',0,y-.022,z,1.89,.048,.303,.007)
        box('Brass',0,y-.020,z+.154,1.84,.043,.024)
    box('Steel',0,2.987,-6.05,1.90,.186,1.90)
    box('Teal',0,1.44,-6.05,1.86,2.88,1.87)
    for s in [-1,1]:
        x=s*.92
        relief('Teal',0,[(0,0),(-5.13,0),(-5.13,3.04),(0,.005)],x-.022,x+.022,0)
        for y in [0,.43,.89]:
            tube('Velvet' if y==.89 else 'Ink',(x,y+.10,0),(x,y+3.18,-5.10),.043 if y!=.43 else .021)
        for j in range(7):
            z=-j*.85
            y=j*3.08/6
            box('Ink',x,y+.52,z,.063,.99,.066)
            box('Brass',x,y+.89,z,.075,.11,.075)
        for j in range(4):
            z=-1.84-j*.84
            box('Deep',x,.29-j*-.224,z,.086,.58+j*.448,.15)
        box('Deep',x,1.48,-6.05,.06,2.53,1.56)
        for j in range(6):
            box('Steel',x*1.05,.56+j*.121,-6.05,.065,.063,1.13)
        box('Brass',x,2.97,-6.05,.087,.11,1.90)
        box('Ink',x,3.55,-6.97,.081,.95,.085)
    for j in range(8):
        box('Ink',-.822+j*.235,3.52,-6.97,.042,.89,.043)
    box('Velvet',0,4.068,-6.97,1.91,.083,.081,.015)
    box('Brass',0,3.17,-6.97,1.9,.048,.06)
    box('Deep',0,1.38,-6.991,1.52,2.64,.051)
    for j in range(8):
        box('Steel',0,.36+j*.151,-7.029,1.04,.073,.066)
    return finish('Stairs',False)


def shield():
    start()
    path=[(0,.32),(.30,.222),(.267,-.072),(.176,-.22),(0,-.344),(-.176,-.22),(-.267,-.072),(-.30,.222)]
    relief('Ink',2,path,-.089,.089,.02)
    for s in [-1,1]:
        for m,k,z in [('Signal',.97,.086),('Deep',.79,.116),('Sea',.67,.146)]:
            relief(m,2,[(k*x,k*y) for x,y in path],s*z,s*(z+.036),.007)
        star=[((.175 if i%2==0 else .075)*sin(i*pi/5),(.175 if i%2==0 else .075)*cos(i*pi/5))
              for i in range(10)]
        relief('Lamp',2,star,s*.18,s*.214,.006)
    return finish('Shield',False)


if __name__=='__main__':
    vm.palette.update(Deep='203649',Teal='327680',Sea='16a9a6',Velvet='c7352b',Walnut='773a2c',
                      Brass='ffac38',Ivory='ffefc6',Sand='c0844c',Lamp='fff399',Signal='54ffe4')
    vm.new_study()
    for m in vm.materials.values():
        m.use_nodes=True
        m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color
    stamp=datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    for ext in ['.blend','.glb']:
        old=out.with_suffix(ext)
        if old.exists():
            backup=out.parent/'motel-history'/stamp
            backup.mkdir(exist_ok=True,parents=True)
            shutil.copy2(old,backup/old.name)
    suite=[room(),bed(),light()]
    flight, power = stairs(),shield()
    for parts in [suite,[flight],[power]]:
        vm.bake(parts,32)
    flight.location=vm.xyz((-3.65,0,2.65))
    power.location=vm.xyz((-1.18,1,-2.05))
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend')
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',export_animations=False,
                              export_vertex_color='ACTIVE',export_all_vertex_colors=False)
