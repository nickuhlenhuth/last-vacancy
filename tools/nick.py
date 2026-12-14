"""Build the offline survivor study. Run with Blender 5.3 from the repo root."""
import sys, random
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from nick_mesh import *
from nick_head import head, hinge
from nick_motion import animate

rng=random.Random(918)
rig=initialize()
joint('Pelvis',None,(0,947,0),(0,1060,0))
joint('Spine','Pelvis',(0,1060,0),(0,1280,0))
joint('Chest','Spine',(0,1280,0),(0,1510,0))
joint('Neck','Chest',(0,1510,0),hinge)
joint('Head','Neck',hinge,(0,1800,16))
joint('Satchel','Chest',(-146,1450,-94),(-127,1150,-203))
joint('Tag','Chest',(0,1434,138),(0,1386,143))
for s,side in [(-1,'R'),(1,'L')]:
    joint('Clavicle'+side,'Chest',(s*60,1480,0),(s*211,1480,0))
    joint('Arm'+side,'Clavicle'+side,(s*211,1480,0),(s*253,1192,-28))
    joint('Forearm'+side,'Arm'+side,(s*253,1192,-28),(s*268,929,18))
    joint('Hand'+side,'Forearm'+side,(s*268,929,18),(s*270,829,34))
    joint('Fingers'+side,'Hand'+side,(s*273,849,34),(s*254,781,40))
    joint('Thumb'+side,'Hand'+side,(s*256,885,58),(s*230,829,80))
    joint('Thigh'+side,'Pelvis',(s*90,947,0),(s*90,520,0))
    joint('Calf'+side,'Thigh'+side,(s*90,520,0),(s*90,99,0))
    joint('Foot'+side,'Calf'+side,(s*90,99,0),(s*90,31,146))
    joint('Toe'+side,'Foot'+side,(s*90,31,146),(s*90,31,205))
bpy.ops.object.mode_set(mode='OBJECT')

def torso(x,y,z):
    if y<1160:return blend('Pelvis','Spine',between(y,980,1160))
    if y<1350:return blend('Spine','Chest',between(y,1160,1350))
    return blend('Chest','Clavicle'+('L' if x>0 else 'R'),between(abs(x),120,215)*between(y,1360,1470))

def stroke(at,w,mat,coords,r,d=1,stitch=False):
    path=[at(y,a,d) for y,a in coords]
    if stitch:dashes(mat,w,path,r)
    else:tube(mat,w,path,r,5,cap=False)

def slash(at,w,y,a,dy,da,width,mat='Ink',depth=1.4,bow=0):
    # Tapered planar ink marks following the local surface and its weights.
    rows=[]
    for i in range(10):
        t=i/9
        s=sin(t*pi)
        v=y+dy*t+s*bow
        u=a+da*t
        size=width*(.01+s**.76)*(1.43-.96*t)
        rows.append([at(v-size,u,depth),at(v+size,u,depth)])
    patch(mat,w,rows,da<0)

def band(at,w,m,y1,y2,d=1.6,n=36):
    rings(m,w,[[at(y,tau*i/n,h) for i in range(n)]
        for y,h in [(y1,-1),(y1+.6,d),(y2-.6,d),(y2,-1)]],False)

def layers():
    begin()
    def ribs(y,a):
        return 2.3*sin(7*a+y*.012)+2*sin(11*a-y*.01)+between(y,1209,1010)*2*sin(18*a+y*.044)
    tee=loft('Ivory',torso,[(974,0,1,162,103),(995,0,0,168,109),(1010,0,1,165,111),
        (1020,0,0,160,103),(1037,0,6,163,106),(1055,0,3,156,99),(1075,0,7,158,102),
        (1093,0,1,155,102),(1110,0,3,155,105),(1145,0,3,155,102),(1220,0,0,165,103),
        (1320,0,3,180,114),(1390,0,5,191,118),(1448,0,3,189,113),(1495,0,0,161,100),
        (1520,0,0,117,87),(1535,0,1,85,77)],64,.88,ribs)
    for y,a,dy,da,r,b in [(1017,-.61,2,.94,3,-6),(1024,.39,6,-.42,4,3),(1048,.56,39,-.76,9,-8),
         (1085,-.6,19,.91,5,6),(1124,.54,38,-.61,6,-9),(1286,.49,120,-.56,4,-17),
         (1410,-.56,44,.49,5,-8),(1490,-.44,-27,.84,3,-6)]:
        slash(tee,torso,y,a,dy,da,r,'Stone',2,b)
        slash(tee,torso,y+3,a,dy*.81,da*.8,1.25,'Deep',2.9,b)
    for i,mat in [(0,'Stone'),(4,'Ivory'),(12,'Ivory')]:
        path=[]
        for j in range(49):
            a=j*tau/48
            path.append(tee(1521-17*cos(a)+i,a,3))
        tube(mat,torso,path,5.2 if i else 1.25)
    # Pendant and curb chain, carried by the chest.
    for s in (-1,1):
        chain=[(s*79,1555,19),(s*78,1539,61),(s*66,1514,93),(s*46,1488,114),
               (s*28,1464,125),(0,1434,136)]
        tube('Deep',torso,chain,2.65,6,3)
        dashes('Silver',torso,[p+V((0,0,2.1)) for p in spline(chain,3)],.95,4)
    tube('Deep','Tag',[(0,1435,136),(1,1387,144)],7.1,8,axis=(1,0,0),ratio=.55)
    tube('Silver','Tag',[(0,1431,139),(1,1390,147)],5.25,8,axis=(1,0,0),ratio=.43)
    oval('Deep','Tag',(0,1425,142),1.6,2.3,1.3)
    finish('Jersey and chain')

def coat():
    begin()
    keys=[(933,0,-3,187,124),(942,0,-2,189,125),(970,0,-1,190,125),
          (978,0,-2,188,123),(995,0,-3,196,129),(1025,0,-4,199,131),(1060,0,-2,191,125),
          (1140,0,-3,183,124),(1220,0,-4,187,124),(1300,0,-2,199,132),(1396,0,0,216,140),
          (1440,0,1,220,139),(1470,0,0,216,133),(1500,0,0,206,121),(1525,0,-3,174,102),
          (1542,0,0,123,93),(1550,0,0,97,87)]
    def gap(y):
        return .175+.084*between(y,1340,984)+.63*between(y,1440,1550)**1.45
    def jacket(y,a,d=0):
        i=next((j for j in range(1,len(keys)) if keys[j][0]>=y),len(keys)-1)
        lo,hi=keys[i-1],keys[i]
        v=between(y,lo[0],hi[0])
        _,z,r,b=[lerp(lo[j],hi[j],v) for j in range(1,5)]
        f=between(y,960,1020)*between(y,1545,1440)
        d+=f*(3.5*sin(11*a+.008*y)+3*sin(15*a-.005*y)+3.1*cos(8*a+.011*y))
        return V(((r+d)*signpow(sin(a),.83),y+6*sin(3*a+.6)*between(y,1110,970),
                  z+(b+d)*signpow(cos(a),.83)+8*between(abs(a),.63,.12)))
    ys=[p[0] for p in keys]
    for s in (-1,1):
        def at(y,a,d=0):return jacket(y,s*lerp(gap(y),pi,a/pi),d)
        def strip(m,heights,start,end,d):
            count=max(4,round((end-start)*19))
            patch(m,torso,[[at(y,lerp(start,end,j/count),d) for j in range(count+1)]
                 for y in heights],s<0)
        strip('Tobacco',ys,0,pi,0)
        strip('Deep',ys,0,.6,-10)
        strip('Saddle',ys,0,.16,3)
        strip('Saddle',ys[:3],.16,pi,2)
        strip('Saddle',[1400,1410,1440,1470,1500,1525,1542,1550],.16,pi,1.1)
        for a in (0,.16):
            stroke(at,torso,'Deep',[(y,a) for y in ys],2.2,3)
            stroke(at,torso,'Thread',[(y,a+.025) for y in ys],.85,4.4,True)
        patch('Deep',torso,[[at(y,0,-12),at(y,0,3)] for y in ys],s<0)
        for y in (943,971,1401,1410):
            path=[(y,lerp(.16,pi,j/70)) for j in range(71)]
            stroke(at,torso,'Crease',path,2,2)
            stroke(at,torso,'Thread',[(h+4,a) for h,a in path],.88,3,True)
        for a in (.73,1.64,2.27):
            path=[(y,a+.055*sin(y*.01)) for y in ys[2:-1]]
            stroke(at,torso,'Crease',path,1.9,2.1)
            stroke(at,torso,'Fade',[(y,a+.023) for y,a in path],.83,2.8,True)
        for y in (953,1058,1163,1268,1373):
            p=at(y,.075,5)
            if s<0:stud('Brass',torso,p,(-.15,.015,1),9.3)
            else:tube('Crease',torso,[p+V((0,-9,0)),p+V((0,9,0))],2.4,6)
        # Welt pocket and a heavy lower seam.
        pocket=[(1162,.23),(1153,.28),(1119,.39),(1088,.54),(1067,.76),(1060,.94)]
        for d,r,m in [(3,8,'Deep'),(5,5.8,'Saddle')]:
            stroke(at,torso,m,pocket,r,d)
        stroke(at,torso,'Thread',[(y-5,a) for y,a in pocket],.93,10,True)
        # Ink wedges run along the hanging folds, front and back.
        for y,a,dy,da,r,b in [(1230,.25,137,.12,12,23),(986,.35,173,.25,20,-44),
            (1078,.91,218,.21,33,47),(1196,1.03,178,-.22,28,-35),(1382,.26,-158,.27,14,38),
            (1006,1.57,65,-.36,16,16),(1157,2.45,194,-.58,16,-32),(1056,2.33,219,.66,25,42),
            (997,2.08,19,.68,7,-4),(1001,2.52,99,.49,11,-35),(1318,2.92,63,-.91,10,18),
            (1414,2.5,81,-.55,7,-13)]:
            y+=rng.uniform(-12,12)
            slash(at,torso,y,a,dy,da,r,'Deep',2.8,b)
            slash(at,torso,y+3,a+.044,dy*.89,da*.8,2.1,'Fade',3.2,b)
        # Folded collar, with a dark underside and a double row of topstitching.
        outer=[(47,1440,157),(119,1461,142),(121,1514,119),(100,1555,76),(99,1564,5),(88,1567,-70),(52,1570,-104),(0,1570,-110)]
        inner=[(46,1437,153),(58,1488,135),(69,1521,110),(78,1547,72),(82,1549,5),(76,1547,-50),(44,1544,-83),(0,1544,-91)]
        def edge(t):
            return [V((s*lerp(p[0],q[0],t),lerp(p[1],q[1],t),lerp(p[2],q[2],t))) for p,q in zip(outer,inner)]
        patch('Saddle',torso,[edge(t) for t in (0,.24,.6,1)],s<0)
        tube('Deep',torso,edge(0),3)
        tube('Fade',torso,edge(.085),1.5)
        dashes('Thread',torso,edge(.17),.95)
        tube('Crease',torso,edge(1),3)
    finish('Work jacket')

def bag():
    begin()
    def hang(x,y,z):return blend('Satchel','Chest',between(y,1230,1445))
    pack=loft('Canvas',hang,[(1004,-113,-171,80,43),(1014,-114,-173,110,66),(1035,-112,-174,125,74),
        (1075,-109,-177,137,81),(1140,-100,-177,137,87),(1226,-85,-176,134,84),
        (1270,-77,-174,128,79),(1299,-73,-166,118,75),(1320,-70,-155,104,64),
        (1334,-69,-153,71,52)],40,.47)
    for y in (1031,1263,1301):
        stroke(pack,hang,'Deep',[(y,j*pi/24) for j in range(49)],3.2,1.8)
        stroke(pack,hang,'Khaki',[(y+5,j*pi/24) for j in range(49)],1,2.3,True)
    pocket=loft('Webbing',hang,[(1052,-108,-265,78,17),(1067,-108,-267,100,27),
        (1163,-102,-265,103,31),(1170,-101,-262,98,29)],28,.34)
    band(pocket,hang,'Canvas',1127,1165,5)
    # Overhanging flap tucked under twin buckle straps.
    flap=[(-180,1309,-217),(-189,1262,-253),(-201,1200,-270),(-200,1182,-279)]
    def across(t):
        return [(x+237*t,y+7*sin(t*pi),z-11*sin(t*pi)) for x,y,z in flap]
    patch('Khaki',hang,[across(i/10) for i in range(11)],True)
    for k in (1,3):tube('Deep',hang,[across(i/10)[k] for i in range(11)],3)
    for x in (-169,-27):
        strap=[(x,1039,-249),(x,1060,-291),(x,1110,-300),(x,1169,-301),(x,1199,-286),
               (x,1251,-269),(x,1301,-247),(x,1322,-203)]
        tube('Webbing',hang,strap,16,8,axis=(1,0,0),ratio=.24)
        tube('Brass',hang,[(x+dx,1160+dy,-306) for dx,dy in [(-18,15),(18,15),(18,-15),(-18,-15),(-18,15)]],3)
        stud('Brass',hang,(x,1124,-305),(0,0,-1),5)
    strap=[(-204,1144,-119),(-207,1180,-47),(-200,1222,39),(-183,1277,97),(-165,1354,124),
           (-154,1439,123),(-149,1505,104),(-146,1539,61),(-146,1548,-7),
           (-146,1538,-67),(-147,1507,-108),(-142,1420,-139),(-135,1322,-174),(-125,1279,-183)]
    path=spline(strap,3)
    tube('Deep',torso,path,26,8,axis=(1,0,0),ratio=.29)
    tube('Canvas',torso,path,23.5,8,axis=(1,0,0),ratio=.4)
    for s in (-1,1):
        dashes('Thread',torso,[p+V((s*17,7*sin(i*pi/len(path)),7*cos(i*pi/len(path)))) for i,p in enumerate(path)],.9,7)
    tube('Brass',torso,[(-198,1309,129),(-148,1303,136),(-143,1339,140),(-194,1346,134),(-198,1309,129)],4)
    tube('Deep',torso,[(-196,1324,133),(-144,1319,139)],4)
    # Anchor loop on the shoulder and keeper under the pack.
    tube('Webbing',hang,[(-207,1155,-105),(-199,1113,-124),(-171,1071,-142)],18,8,axis=(0,1,0),ratio=.42)
    finish('Canvas sling')

def arm(s,side):
    begin()
    arm='Arm'+side
    wrist='Forearm'+side
    hand='Hand'+side
    def weights(x,y,z):
        if y<1280:return blend(wrist,arm,between(y,1110-abs(z+28)*.25,1274+abs(z+28)*.25))
        return blend(arm,'Clavicle'+side,between(y,1410,1515)*between(abs(x),232,150))
    def cloth(y,a):
        return (2*sin(a*7+y*.024)+2*cos(a*4+y*.008)+
                between(y,1370,1210)*(4*sin(y*.061+2*sin(a*2))+2.3*cos(a*3+y*.044)))
    keys=[(917,269,20,48,56),(928,268,19,52,57),(969,267,10,51,60),(978,266,10,50,54),
          (992,267,7,58,60),(1018,268,1,58,63),(1041,260,-3,57,62),(1064,259,-8,62,69),
          (1086,261,-11,64,68),(1123,258,-20,66,71),(1147,253,-21,63,67),
          (1162,255,-23,72,71),(1188,252,-28,65,73),(1205,250,-22,69,76),(1231,246,-23,62,71),
          (1254,245,-21,65,72),(1290,242,-17,69,75),(1330,235,-11,67,77),
          (1397,228,-6,70,82),(1440,222,-4,71,86),(1468,213,-3,71,87),
          (1495,203,-4,63,78),(1516,192,-4,47,61),(1529,186,-4,24,38),(1533,183,-5,10,19)]
    at=loft('Tobacco',weights,[(y,x*s,z,r,b) for y,x,z,r,b in keys],36,.93,cloth)
    band(at,weights,'Saddle',921,972,4)
    for y in [928,966]:
        stroke(at,weights,'Deep',[(y,tau*j/36) for j in range(37)],1.72,4.5)
        stroke(at,weights,'Thread',[(y+3,tau*j/36) for j in range(37)],.9,5.4,True)
    stud('Brass',weights,at(946,1.9*s,5),(s,0,-.3),7.4)
    seam=[(y,1.93*s+.12*sin(y*.013)) for y,*r in keys[3:-1]]
    stroke(at,weights,'Crease',seam,2,1.8)
    stroke(at,weights,'Thread',[(y,a+.066) for y,a in seam],.83,2.1,True)
    # Slanted shoulder seam over the sleeve cap.
    for j in (0,6):
        path=[(1435+23*cos(a)+j,s*a) for a in [tau*i/48 for i in range(49)]]
        stroke(at,weights,'Fade' if j else 'Deep',path,1 if j else 1.9,1.8,j>0)
    for k in range(16):
        a=k*pi/8
        y=rng.choice([997,1050,1105,1157,1206,1247,1380])+rng.uniform(-11,11)
        dy=rng.choice([1,-1])*rng.uniform(22,67)
        da=rng.uniform(.6,1.66)
        slash(at,weights,y,a,dy,da,rng.uniform(5,15),'Deep',3,7)
        slash(at,weights,y+6,a,dy*.74,da*.75,1.8,'Fade',4,7)
    if side=='R':
        # Scuffed ochre cloth, wrapped around Nick's right sleeve.
        def wrap(y,a,d=0):return at(y-10*cos(a)+4*sin(2*a),a,6+d+1.7*cos(3*a+y*.1))
        band(wrap,weights,'Gold',1288,1341,1.8)
        for y in (1292,1336):
            stroke(wrap,weights,'Ochre',[(y,j*pi/24) for j in range(49)],2,2.8)
            stroke(wrap,weights,'Deep',[(y,j*pi/24) for j in range(49)],.84,4)
        for i in range(12):
            slash(wrap,weights,1296+32*rng.random(),rng.random()*tau,-7,.19,2,'Crease',3)
        for i in range(7):
            p=wrap(1290,-1.82+.045*i,3)
            tube('Gold',weights,[p,p+V((-5,-9,0)),p+V((-6,-12-17*rng.random(),-5))],1.65)
    finish('Sleeve '+side)
    begin()
    # Palm tilted toward the thigh. Fingertips curve inward in a loose cascade.
    def palm(x,y,z):return (s*(268+x),929+y,18+z)
    loft('Skin',hand,[(y+929,(268+x)*s,18+z,r,b) for y,x,z,r,b in
         [(-100,6,16,11,30),(-89,5,16,19,40),(-73,4,15,21,44),(-51,2,10,25,44),
          (-25,0,5,26,35),(0,0,0,26,33),(31,-2,-5,31,36)]],24,.84)
    def finger(x,y,z):return blend(hand,'Fingers'+side,between(y,868,829))
    def thumb(x,y,z):return blend(hand,'Thumb'+side,between(y,903,864))
    for i,(z,h) in enumerate([(46,73),(25,82),(4,75),(-15,60)]):
        y=-78+i*2
        depth=3+i*3
        p=[palm(5,y+9,z),palm(9,y-12,z+2),palm(8,y-h*.43,z+1),
           palm(-3-i,y-h*.76,z+depth),palm(-20-2*i,y-h*.91,z+depth+2),
           palm(-24-2*i,y-h*.9,z+depth+3)]
        tube('Skin',finger,p,lambda t:(10.6-.5*i)*(1-.18*t)*(.2+.8*between(t,1,.86)),9,3)
        oval('Nail',finger,palm(-14-2*i,y-h*.95-3,z+depth+1),7,2.3,5)
        tube('Blush',finger,[palm(17,y-h*.42-3,z+6),palm(18,y-h*.42,z),palm(17,y-h*.42-1,z-5)],1)
        tube('Blush',finger,[palm(21,-69,z),palm(23,-55,z-3),palm(23,-38,z*.55)],
             lambda t:.1+1.12*sin(pi*t),4,2)
    tube('Skin',thumb,[palm(-8,-23,20),palm(-15,-42,40),palm(-19,-56,57),
                      palm(-25,-73,66),palm(-36,-96,65),palm(-39,-100,63)],
         lambda t:(17-7*t)*(.15+.85*between(t,1,.86)),10,3)
    oval('Nail',thumb,palm(-32,-89,75),6,9,2.3)
    finish('Hand '+side)

def jeans():
    begin()
    def seat(x,y,z):
        return blend('Pelvis','Thigh'+('R' if x<0 else 'L'),between(y,961,807)*between(abs(x),18,105))
    at=loft('Denim',seat,[(843,0,-8,104,65),(868,0,-6,154,93),(911,0,-7,180,112),
        (945,0,-9,177,115),(972,0,-8,171,109),(1001,0,-6,167,104),(1037,0,-7,156,96)],40,.83)
    band(at,seat,'Hide',953,989,3)
    tube('Brass',seat,[(-25,959,107),(-25,985,107),(25,985,107),(25,959,107),(-25,959,107)],3.4)
    tube('Deep',seat,[(1,956,106),(1,919,107),(1,883,98),(0,847,71)],3)
    stroke(at,seat,'Selvedge',[(955,.1),(922,.106),(892,.11),(870,.064)],.9,1,True)
    finish('Waist')
    for s,side in [(-1,'R'),(1,'L')]:
        begin()
        def w(x,y,z):
            if y>745:return blend('Thigh'+side,'Pelvis',between(y,804,957))
            return blend('Calf'+side,'Thigh'+side,between(y,441,601))
        keys=[(163,91,-3,60,69),(183,89,-4,68,75),(209,91,4,75,83),(229,89,3,69,74),
              (241,86,1,67,70),(264,88,-5,69,77),(292,90,-14,63,73),
              (355,91,-16,66,81),(403,90,-11,70,84),(446,90,-3,69,77),(471,94,3,73,76),
              (495,91,2,71,75),(518,87,8,73,80),(542,88,5,71,79),(565,90,1,76,81),
              (608,91,-6,75,85),(694,91,-2,83,92),(783,90,-2,92,102),
              (849,89,-4,96,107),(893,88,-6,95,109),(927,84,-6,88,104)]
        def wrinkle(y,a):
            return 2.5*sin(7*a+y*.01)+3*cos(4*a-.023*y)+4*sin(.085*y+2*sin(2*a))*(
                between(y,330,240)+between(abs(y-510),120,30))
        at=loft('Denim',w,[(y,s*x,z,r,b) for y,x,z,r,b in keys],36,.9,wrinkle)
        for a in (s*1.58,-s*1.74):
            points=[(y,a+.092*sin(.01*y)) for y,*_ in keys]
            stroke(at,w,'Ink',points,1.9,2)
            stroke(at,w,'Selvedge',[(y,a+.057) for y,a in points],1.1,2.5,True)
        for k in range(24):
            a=rng.uniform(-pi,pi)
            y=rng.choice([205,253,427,510,553,786,807])+rng.uniform(-20,20)
            dy=rng.choice([-1,1])*rng.uniform(25,68)
            if y>720:dy=-rng.uniform(70,175)
            da=rng.uniform(.76,1.92)
            slash(at,w,y,a,dy,da,rng.uniform(7,23),'Ink',2.8,-4)
            if k%3:
                slash(at,w,y+6,a,dy*.8,da*.73,2.8,'Selvedge',3.2,-3)
        finish('Jeans '+side)
        begin()
        def foot(x,y,z):return blend('Foot'+side,'Toe'+side,between(z,115,171))
        x=90*s
        # Stepped welt and block heel, high quarters, toe box, tongue and ladder lacing.
        loft('Sole',foot,[(0,x,-23,53,54),(6,x,-23,58,57),(25,x,-21,57,58)],24,.5)
        loft('Sole',foot,[(0,x,134,61,77),(8,x,136,66,82),(26,x,133,69,84)],28,.67)
        sole=loft('Hide',foot,[(18,x,66,65,144),(25,x,66,69,149),(35,x,66,68,148),
             (39,x,66,67,145),(42,x,66,64,144)],36,.69)
        stroke(sole,foot,'Lace',[(34,j*tau/60) for j in range(61)],1.5,1)
        stroke(sole,foot,'Khaki',[(39,j*tau/60) for j in range(61)],.83,1.2,True)
        boot=loft('Boot',foot,[(35,x,65,64,144),(51,x,65,64,142),(67,x,65,62,135),
             (81,x,57,60,123),(92,x,35,58,101),(113,x,14,55,84),(135,x,3,54,74),
             (164,x,1,56,72),(192,x,0,58,73),(215,x,0,60,71)],36,.76)
        band(boot,foot,'Hide',155,181,4)
        for i in (-1,1):
            seam=[(46,i*1.97),(75,i*1.88),(89,i*1.58),(99,i*1.26),(119,i*.83),
                  (143,i*.64),(171,i*.58),(198,i*.55)]
            stroke(boot,foot,'Hide',seam,4,1)
            stroke(boot,foot,'Lace',[(y+5,a+.05*i) for y,a in seam],1.1,2.3,True)
        last=None
        for y in (90,106,124,143,162,180):
            pts=[boot(y,i*.46,5) for i in (-1,1)]
            for i,p in enumerate(pts):
                stud('Brass',foot,p,(i-.5,.32,1),5.4)
                if last:
                    tube('Lace',foot,[p,boot(y-8,0,8+i*4),last[1-i]],3,6,3)
            last=pts
        for i in (-1,1):
            tube('Lace',foot,[(x,164,86),(x+29*i,174,97),(x+52*i,153,95),
                              (x+36*i,145,99),(x,163,86),(x+24*i,118,130)],2.7,6,3)
        finish('Laced boot '+side)

head()
layers()
coat()
bag()
arm(-1,'R')
arm(1,'L')
jeans()
bake(4 if '--quick' in sys.argv else 28)
animate(rig)
rig.data.display_type='OCTAHEDRAL'
rig.show_in_front=False
bpy.context.view_layer.objects.active=rig
if '--quick' not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(out)+'.blend',compress=True)
bpy.ops.export_scene.gltf(filepath=str(out)+'.glb',export_format='GLB',
    export_animations=True,export_animation_mode='ACTIONS',export_frame_range=False,
    export_vertex_color='NONE',export_all_vertex_colors=False)
