"""Original comic game props. Solid art in the illustration units of the hand study."""
from pathlib import Path
from math import sin, cos, pi
import sys, shutil, datetime
import bpy

base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
import viewmodel as vm
from viewmodel import start, finish, block, relief, cord, stud, rivet, bake, xyz, materials

out = base.parent / 'pulp/models/loadout'

def oval(m,x,y,z,r,h,axis=2,n=24,w=.035):
    u,v,d = [(z,y,x),(x,z,y),(x,y,z)][axis]
    relief(m,axis,[(u+r*cos(2*pi*i/n),v+r*sin(2*pi*i/n)) for i in range(n)],d-h/2,d+h/2,w)

def line(m,points,r):
    cord(m,[(p,None) for p in points],r,10)

def profile(m,path,x,w=.055):
    relief(m,0,path,-x,x,w)

def patch(m,path,x,d=.05):
    for s in [-1,1]:
        relief(m,0,path,x*s,(x+d)*s,min(.018,d*.38))

def studs(x,points):
    for s in [-1,1]:
        for z,y,r in points:
            stud((x*s,y,z),(s,0,0),r,rivet)

def tags(x,z,y,h,skew=.47):
    for a in [z,z+.55]:
        patch('Honey',[(a,y),(a+.35,y),(a+.35+skew,y+h),(a+skew,y+h)],x,.028)

def handle():
    profile('Rubber',[(-2,.68),(.77,.68),(1.45,-4.82),(-1.25,-4.82)],.88,.17)
    profile('Graphite',[(-1.35,-4.62),(1.53,-4.62),(1.55,-5.14),(-1.43,-5.14)],.94,.08)
    block('Honey',(-.9,-4.79,-1.36),(.9,-4.67,1.55))
    studs(.884,[(-.33,-4.09,.19)])

def long_shape():
    handle()
    profile('Blue',[(-4.6,.7),(-4.48,-1.32),(-1.5,-1.35),(-1.56,-1.02),
                    (-4,-.96),(-4.14,.5)],.53)
    profile('Graphite',[(-8,.95),(-7.6,-.21),(-4.35,-.42),(-3.91,.19),
                        (.65,.18),(1.61,.88),(1.29,1.88)],.93,.085)

def shotgun():
    long_shape()
    profile('Cider',[(.1,2.65),(1.67,2.77),(4.5,2.05),(8.52,2.17),(9,-1.95),
                     (8.33,-2.12),(2.28,.32),(.73,.37)],1,.14)
    profile('Leather',[(8.17,2.21),(9.01,2.3),(9.43,-2.12),(8.55,-2.29)],1.09,.08)
    for i in range(6):
        z=8.5+i*.06
        patch('Ink',[(z,1.72-.57*i),(z+.55,1.72-.57*i),(z+.55,1.49-.57*i),(z,1.49-.57*i)],1.075)
    patch('Leather',[(2,1.94),(7.68,1.61),(7.91,-1.15),(4.14,.58),(2.1,.97)],.986)
    tags(1.042,5.85,.47,.94,-.27)
    for sign in (-1,1):
        x=sign*.77
        oval('Nickel',x,2.21,-14.5,.76,18)
        for z,s,m in [(-23.5,.34,'Ink'),(-23.31,.24,'Trim'),(-22.65,.42,'Honey'),(-22.1,.19,'Honey'),
                      (-16.55,.34,'Blue'),(-8.25,.74,'Blue')]:
            oval(m,x,2.21,z,.795,s)
        oval('Ink',x,2.21,-23.72,.61,.145)
    block('Blue',(-.25,2.55,-23.5),(.25,3,-7.19),.046)
    block('Flame',(-.13,2.97,-23.4),(.13,3.28,-22.74),.06)
    # Deep, rounded red scallops and ebonite separators.
    grip=[(-17.4,1.97),(-16.35,-.2),(-15.6,-.51),(-8.28,-.47),(-7.54,1.7)]
    profile('Leather',grip,1.32,.16)
    for i in range(10):
        z=-16.51+.84*i
        profile('Cider',[(z,1.74),(z+.67,1.74),(z+.96,-.39),(z+.23,-.43)],1.43,.105)
    block('Blue',(-1.56,.12,-8.22),(1.56,2.95,1.02),.29)
    block('Nickel',(-1.61,.26,-7.57),(1.61,3.05,.11),.28)
    for i in range(4):
        block('Graphite',(-1.34,3.016,-6.7+i*.46),(1.34,3.115,-6.52+i*.46))
    patch('Leather',[(-6.7,.61),(-5.82,2.59),(-.94,2.54),(-.47,.59)],1.595)
    tags(1.65,-5.61,.62,1.8,.81)
    studs(1.66,[(-1.56,1.53,.42),(-2.46,1.53,.18)])
    block('Ink',(-1.23,2.94,-1.81),(1.23,3.17,-.76))
    for s in (-1,1):
        block('Honey',(s*.82-.24,3.14,-1.48),(s*.82+.24,3.36,-.94))
    return finish('Shotgun',False)

def rifle():
    long_shape()
    for path in [[(.67,2.95),(9.17,2.82),(9.2,1.49),(1.11,1.77)],
                 [(.72,1),(1.18,1.71),(8.92,-.71),(8.6,-1.74)],
                 [(8.13,2.94),(9.74,2.93),(9.89,-1.99),(8.33,-2.15)]]:
        profile('Blue',path,.83,.12)
    block('Rubber',(-1,-2.14,9.43),(1,3.06,10.23),.14)
    block('Lagoon',(-.94,2.13,2.86),(.94,3.22,7.32),.11)
    profile('Nickel',[(-7,.63),(-4.61,-.02),(-5.13,-3.24),(-6.73,-6.26),
                      (-9.55,-5.15),(-7.98,-2.2)],.81,.14)
    for z in (-7.36,-6.78,-6.2):
        patch('Graphite',[(z,-.54),(z+.28,-.61),(z-.24,-2.76),(z-1.53,-5.03),
                          (z-1.8,-4.9),(z-.56,-2.61)],.801)
    profile('Lagoon',[(-9.58,-5.47),(-6.67,-6.55),(-6.21,-5.62),(-9.1,-4.49)],.93,.1)
    oval('Blue',0,2.18,-18.6,.51,11.88)
    oval('Nickel',0,2.18,-24.77,.74,2.9,n=10)
    oval('Ink',0,2.18,-26.21,.48,.16)
    for i in range(3):
        oval('Graphite',0,2.18,-25.72+i*.47,.78,.18,n=10)
    block('Lagoon',(-1.19,.89,-18.4),(1.19,3.26,-7.25),.25)
    for i in range(7):
        z=-17.89+i*1.36
        patch('Ink',[(z,2.23),(z+.36,2.84),(z+1.11,2.84),(z+.78,2.23)],1.157)
        patch('Blue',[(z,1.28),(z+.9,1.28),(z+.9,1.94),(z,1.94)],1.168)
    block('Graphite',(-1.12,.53,-17.23),(1.12,1.17,-7.42),.18)
    # Angular teal frame and raised vertical fins.
    profile('Nickel',[(-8.38,.67),(-7.79,3.35),(-.76,3.35),(2.22,3.02),(2.13,1.08),
                      (.31,.34),(-4.11,.44),(-4.49,-.25),(-7.59,-.18)],1.32,.14)
    patch('Blue',[(-7.91,1.26),(-7.27,3.02),(1.34,2.77),(1.41,1.56),(-.4,.8)],1.302)
    tags(1.36,-6.84,1.37,1.53,.68)
    studs(1.36,[(-3.76,1.93,.29),(.42,1.94,.26)])
    for i in range(4):
        z=-2.91+.44*i
        patch('Ink',[(z,1.22),(z+.19,1.22),(z+.43,2.68),(z+.23,2.68)],1.36)
    block('Blue',(-.84,3.1,-18.61),(.84,3.47,1.44))
    for i in range(28):
        z=-18.59+i*.707
        block('Nickel',(-.87,3.42,z),(.87,3.64,z+.4),.055)
    for s in (-1,1):
        block('Blue',(s*.91-.16,3.56,-3.56),(s*.91+.16,4.94,-1.25),.11)
        block('Mint',(s*.91-.105,4.08,-1.31),(s*.91+.105,4.52,-1.189))
    block('Lagoon',(-1.05,4.75,-3.57),(1.05,5.14,-1.26),.11)
    block('Mint',(-.14,3.57,-18.5),(.14,4.15,-17.91))
    return finish('Rifle',False)

def knife():
    handle()
    profile('Leather',[(-2.11,.79),(-1.81,-1.17),(.87,-.89),(.76,.77)],.94,.16)
    profile('Blue',[(-2.87,1.29),(-2.25,.34),(1.75,.36),(2.18,1.47),
                    (1.76,1.58),(1.24,1.12),(-1.61,1.09)],1.04,.09)
    block('Honey',(-.61,.96,-1.89),(.61,1.44,1.34))
    shape=[(-1.81,1.17),(1.31,1.17),(1.22,7.92),(1.78,11.36),
           (-.48,9.63),(-1.47,8.05),(-1.98,5.5)]
    profile('Ice',shape,.22,.105)
    patch('Nickel',[(-.56,1.23),(1.13,1.23),(1.08,7.98),(1.52,10.82),
                    (-.19,8.91),(-.79,7.64),(-1.16,5.43)],.187,.065)
    patch('Blue',[(.22,3.23),(.68,3.57),(.67,7.22),(.21,8.08)],.241,.03)
    for h in [1.63,2.14]:
        patch('Honey',[(-.77,h),(.99,h+.61),(.99,h+.94),(-.81,h+.31)],.25,.029)
    studs(.962,[(-.22,-.13,.22)])
    return finish('Knife',False)

def grenade():
    # Overlapping rows of curved, broken enamel tiles around a dark centre.
    oval('Graphite',0,-1.08,-.91,1.78,4.21,1,28,.59)
    rows=[(-3.54,1.19),(-2.64,1.91),(-1.53,2.16),(-.31,2.16),(.82,1.89),(1.65,1.21)]
    for j,((y,r),(Y,R)) in enumerate(zip(rows,rows[1:])):
        for i in range(10):
            a=i*pi/5
            path=[(1.55*cos(a+t),-.91+1.55*sin(a+t)) for t in [-.283,.283]]
            path.extend([(2.1*cos(a+t),-.91+2.1*sin(a+t)) for t in [.283,0,-.283]])
            start_i=len(vm.verts)
            relief('Honey' if j==3 else 'Lagoon',1,path,y+.039,Y-.039,.067)
            for v in vm.verts[start_i:]:
                k=(r+(R-r)*(v.z-y)/(Y-y))/2.1
                v.x*=k
                v.y=.91+(v.y-.91)*k
    for y,r,h,m in [(1.74,1.25,.42,'Nickel'),(2.17,1,.72,'Flame'),(2.63,.81,.32,'Trim')]:
        oval(m,0,y,-.91,r,h,1,12,.068)
    profile('Blue',[(-1.84,2.92),(.49,2.92),(1.92,1.06),(2.07,-1.39),
                    (1.67,-1.49),(1.46,.89),(.21,2.49),(-1.84,2.49)],.51,.08)
    line('Ice',[(0,2.21+.84*sin(i*pi/18),-2.59+.84*cos(i*pi/18)) for i in range(37)],.122)
    studs(.525,[(-1.17,2.73,.21)])
    return finish('Grenade',False)


if __name__ == '__main__':
    vm.new_study()
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    for ext in ['.blend','.glb']:
        old = out.with_suffix(ext)
        if old.exists():
            backup = old.parent / 'loadout-history' / stamp
            backup.mkdir(parents=True, exist_ok=True)
            shutil.copy2(old, backup / old.name)

    for name, color in [('Lagoon','15919c'),('Cider','bc502e'),('Flame','e6381a'),
                        ('Mint','5de8df'),('Ice','a9c8d0'),('Honey','ffb41a'),('Nickel','506880')]:
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)) + (1,)
        materials[name] = mat

    for name,make,offset in [('Shotgun',shotgun,0),('Rifle',rifle,12),('Knife',knife,24),('Grenade',grenade,32)]:
        start()
        obj=make()
        bake([obj],32)
        obj.location=xyz((offset,0,0))
        obj['socket']='Carry'
        obj['design']='Last Vacancy / illustrated prop'
        print('Finished',name)
    from loadout_motion import animate, save
    animate()
    save(out)
