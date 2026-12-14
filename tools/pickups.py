"""Last Vacancy. Rigid roadside supplies, drawn front-on in decimetres."""
import datetime, shutil, sys
from pathlib import Path
import bpy
base = Path(__file__).resolve().parent
sys.path.insert(0, str(base))
import viewmodel as vm
from viewmodel import start, finish, bake, relief, stud, rivet
out = base.parent / 'pulp/models/pickups'

def box(mat,x,y,z,w,h,d,b=.042):
    relief(mat,2,[(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],
           z-d/2,z+d/2,b,1)

def plate(mat,w,h,c,z,d,y=0,b=.04):
    x=w/2
    a=y-h/2
    t=y+h/2
    relief(mat,2,[(-x+c,a),(x-c,a),(x,a+c),(x,t-c),(x-c,t),(-x+c,t),(-x,t-c),(-x,a+c)],z-d/2,z+d/2,b,2)

def paint(mat,path,s,z,d=.04,b=.008):
    # Mirror the reverse plate so the lettering reads from both sides.
    relief(mat,2,[(x*s,y) for x,y in path],s*z,s*(z+d),b,1)

def handle(y,wide,mat):
    for s in [-1,1]:
        box('Ink',s*wide,y,0,.66,.24,.86)
        box('Gold',s*wide,y+.13,0,.46,.22,.64)
    w=wide
    path=[(-w-.16,0),(-w-.16,.78),(-w+.15,1.09),(w-.15,1.09),(w+.16,.78),
          (w+.16,0),(w-.16,0),(w-.16,.6),(w-.32,.76),(-w+.32,.76),(-w+.16,.6),(-w+.16,0)]
    relief('Ink',2,[(x,y+v) for x,v in path],-.23,.23,.055)
    box(mat,0,y+.94,0,w*1.38,.43,.57,.10)
    for i in [-1,1]:
        box('Trim',i*w*.66,y+.94,0,.105,.45,.58)

cross=[(-.39,1.28),(.39,1.28),(.39,.4),(1.22,.4),(1.22,-.39),(.39,-.39),
       (.39,-1.24),(-.39,-1.24),(-.39,-.39),(-1.22,-.39),(-1.22,.4),(-.39,.4)]
bolt=[(-.24,1.1),(.58,1.1),(.10,.19),(.64,.19),(-.52,-1.15),(-.16,-.12),(-.72,-.12)]

def aid():
    start()
    plate('Ink',6.12,4.03,.55,0,2.08,b=.14)
    handle(2,1.26,'Blue')
    for s in [-1,1]:
        plate('Scarlet',6.19,4.15,.59,s*.66,1.16,b=.14)
        # Curved raised lid, cream wings and a bold inset cross on either face.
        plate('Cherry',5.87,3.8,.49,s*1.20,.21,b=.09)
        for j in [-1,1]:
            for y,h,w in [(.23,.43,1.51),(-.24,.27,1.36),(-.59,.13,1.12)]:
                box('Ivory',j*(1.36+w/2),y,1.313*s,w,h,.048,.013)
            x=2.16*j
            box('Ink',x,0,1.35*s,.45,3.97,.20)
            box('Blue',x,0,1.43*s,.29,3.94,.12)
            if s==1: box('Ink',x,0,0,.45,4.23,2.76)
            for y in [-1.46,1.46]:
                box('Ink',x,y,1.46*s,.69,.91,.21,.08)
                box('Gold',x,y,1.58*s,.55,.77,.14,.05)
                box('Trim',x,y+.08,1.67*s,.34,.28,.10)
                box('Ink',x,y-.19,1.66*s,.24,.07,.07,.01)
            for y in [-.75,.79]:
                stud((x,y,s*1.5),(0,0,s),.084,rivet)
        # Ink keyline beneath the luminous enamel emblem.
        paint('Ink',[(x*1.13,y*1.12-.04) for x,y in cross],s,1.28,.095)
        paint('Ivory',cross,s,1.36,.081,.024)
        box('Ink',3.084*s,0,0,.13,1.93,1.65)
        box('Scarlet',3.15*s,0,0,.08,1.79,1.49)
        for w,h in [(.39,1.25),(1.18,.39)]:
            box('Ivory',3.21*s,0,0,.087,h,w,.012)
        box('Blue',0,s*1.83,0,2.98,.29,2.59)
    return finish('FirstAid',False)

two=[(-1.48,1.06),(-.41,1.06),(-.14,.81),(-.14,.07),(-1.08,-.51),(-1.08,-.62),
     (-.12,-.62),(-.12,-1.08),(-1.73,-1.08),(-1.73,-.28),(-.72,.34),(-.72,.58),(-1.24,.58),(-1.24,.30),(-1.76,.30),(-1.76,.76)]
ex=[(.09,1.06),(.78,1.06),(1,.43),(1.31,1.06),(1.96,1.06),(1.33,.02),(1.88,-1.08),
    (1.22,-1.08),(.92,-.43),(.62,-1.08),(-.02,-1.08),(.61,.02)]
def power():
    start()
    plate('Gold',6,3.54,.37,0,2.84,b=.15)
    handle(1.76,1.26,'Petrol')
    for s in [-1,1]:
        box('Ink',2.25*s,1.86,0,.98,.30,1.09)
        box('Scarlet' if s<0 else 'Mint',2.25*s,2.09,0,.76,.26,.84,.07)
        box('Trim',2.25*s,2.27,0,.56,.16,.62)
        box('Ink',s*2.96,0,0,.34,3.08,3.02,.12)
        for i in range(5):
            box('Blue',s*3.16,i*.52-1.06,0,.23,.35,2.82,.068)
        relief('Ivory',0,bolt,s*3.265,s*3.31,.012)
        plate('Ink',4.81,2.86,.38,s*1.42,.14,b=.054)
        for j in [-1,1]:
            for y in [-1.44,1.44]:
                stud((2.53*j,y,s*1.4),(0,0,s),.105,rivet)
            # Diagonal warning stripes and shaped corner shoes.
            for i in range(3):
                x=j*(1.18+.34*i)
                paint('Ink',[(x,1.4),(x+.16,1.4),(x+.37,1.74),(x+.21,1.74)],s,1.406,.026,.003)
        for path in [two,ex]:
            paint('Cherry',[(x+.22*y-.09,y-.11) for x,y in path],s,1.48,.039)
            paint('Ivory' if path==two else 'Gold',[(x+.22*y,y) for x,y in path],s,1.51,.061,.012)
        for i in range(4):
            box('Ink',i*.43-.64,-1.53,1.44*s,.46,.32,.086)
            box('Mint',i*.43-.64,-1.53,1.49*s,.32,.16,.07)
        box('Blue',2.42*s,-1.74,0,1.06,.47,3.04,.11)
    return finish('Double',False)

def cash():
    start()
    # Layered edges, foil bank seal, two diagonal slashes and a raised dollar.
    for i in range(5):
        box('Mint' if i%2==0 else 'Petrol',.04*(i%3),0,(i-2)*.195,5.35,2.86,.195,.018)
    for s in [-1,1]:
        box('Petrol',0,0,.5*s,5.09,2.55,.06,.01)
        box('Mint',0,0,.545*s,4.79,2.24,.05,.01)
        for j in [-1,1]:
            x=j*1.74
            for y in [-.79,.79]:
                box('Petrol',x,y,.59*s,.89,.24,.042,.01)
            paint('Petrol',[(x-.47,0),(x,.45),(x+.47,0),(x,-.45)],s,.575)
    box('Ink',0,0,0,2.00,3.04,1.22,.066)
    box('Gold',0,0,0,1.75,3.08,1.27,.061)
    dollar=[(-.42,.92),(.57,.92),(.57,.53),(-.28,.53),(-.28,.27),(.43,.11),(.62,-.07),(.62,-.69),
            (.37,-.91),(-.63,-.91),(-.63,-.51),(.22,-.51),(.22,-.26),(-.46,-.12),(-.66,.07),(-.66,.71)]
    for s in [-1,1]:
        for y in [-1,1]:
            box('Ink',0,y,.65*s,.22,.45,.04,.008)
        paint('Ink',dollar,s,.633,.065,.012)
    return finish('Dollars',False)

def ammo():
    start()
    # Low cobalt trunk with a rimmed lid, folded grip and wraparound end bands.
    plate('Cobalt',5.94,3.52,.38,0,2.82,b=.14)
    plate('Ink',6.08,.42,.12,0,2.98,1.26)
    plate('Sky',6.16,.52,.15,0,3.06,1.61,b=.075)
    box('Ink',0,1.89,0,3.22,.15,1.37)
    box('Blue',0,2,0,2.42,.22,.58,.08)
    for s in [-1,1]:
        box('Gold',s*1.26,2,0,.38,.27,.85,.065)
        box('Ink',s*2.35,0,0,.68,3.88,3.18,.10)
        box('Blue',s*2.35,0,0,.45,3.94,3.22,.07)
        box('Ink',s*2.965,-.26,0,.13,2.06,2.31)
        box('Cobalt',s*3.04,-.26,0,.09,1.86,2.10)
        for y in [-.72,-.04]:
            relief('Ivory',0,[(-.76,y-.15),(0,y+.14),(.76,y-.15),(.76,y+.22),
                    (0,y+.52),(-.76,y+.22)],s*3.075,s*3.14,.019,1)
        for x in [-2.35,2.35]:
            box('Gold',x,1.11,s*1.64,.57,1.04,.17,.059)
            box('Ink',x,.98,s*1.73,.34,.17,.06)
            stud((x,-1.42,s*1.59),(0,0,s),.116,rivet)
        # The three raised pips echo the loaded-round meter on both faces.
        plate('Ink',3.96,3.23,.39,s*1.52,.16,-.09,.048)
        for x in [-1.07,0,1.07]:
            paint('Ivory',[(x-.37,-.79),(x-.37,.59),(x-.16,1.09),
                           (x+.16,1.09),(x+.37,.59),(x+.37,-.79)],s,1.59,.12,.028)
            box('Gold',x,-1.09,s*1.65,.81,.36,.12,.027)
    return finish('Ammo',False)

if __name__=='__main__':
    vm.palette.update(Scarlet='ee3020',Cherry='da241a',Ivory='fff6cd',Gold='ffb812',Mint='6effc7',
                      Petrol='007468',Cobalt='1758eb',Sky='58caff')
    vm.new_study()
    for name,material in vm.materials.items():
        material.use_nodes=True
        shader=material.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value=tuple((int(vm.palette[name][j:j+2],16)/255)**2.2 for j in (0,2,4))+(1,)
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    for ext in ['.blend','.glb']:
        prev=out.with_suffix(ext)
        if prev.exists():
            archive=out.parent/'pickup-history'/stamp
            archive.mkdir(exist_ok=True,parents=True)
            shutil.copy2(prev,archive/prev.name)
    for i,fn in enumerate([aid,power,cash,ammo]):
        obj=fn()
        bake([obj],32)
        obj.scale=(.1,)*3
        obj.location.x=(i-1)*.84
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend')
    bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',export_animations=False,
                              export_vertex_color='ACTIVE',export_all_vertex_colors=False)
