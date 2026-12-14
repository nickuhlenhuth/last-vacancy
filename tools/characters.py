"""Generate the illustrated clerk and waitress from scratch in Blender 5.3.
Run from the repo root with blender -b --factory-startup --python-exit-code 1 -P tools/characters.py
"""
from math import sin,cos,pi,exp
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from figure import Figure,TAU,V,clamp,mix,ramp
import heads


def body(g):
    w=g.w
    g.bone('hips',None,(0,925,0),(0,1020,0))
    g.bone('spine','hips',(0,1020,0),(0,1130,0))
    g.bone('ribs','spine',(0,1130,0),(0,1220,0))
    g.bone('chest','ribs',(0,1220,0),(0,1426,0))
    g.bone('neck','chest',(0,1426,0),(0,1533,-9))
    hinge=(0,1614 if w else 1621,-15)
    g.bone('upperNeck','neck',(0,1533,-9),hinge)
    g.bone('head','upperNeck',hinge,(0,1780,0))
    def fit(y,a=0):
        return ramp(y,(957,'hips'),(1060,'spine'),(1150,'ribs'),(1260,'chest'))
    def neck(y,a):
        return ramp(y,(1426,'chest'),(1486,'neck'),(1538,'upperNeck'),(1590,'head'))
    def sinew(p,a,t):
        x,y,z=p
        f=(sin(a*6+t)*2+cos(a*11-t*1.2)*1.6)*clamp(t)
        return (x+sin(a)*f,y,z+cos(a)*f),.68+.20*cos(t*.8)
    neck_rings=g.loft('skin',[(1426,0,0,103,93),(1458,0,-3,83,85),(1493,0,-11,69,68),
                  (1536,0,-13,64,62),(1598,0,-21,72,59),(1644,0,-21,74,59)],neck,52,sinew,2,caps=False)
    for s in (-1,1):
        g.line('flesh',lambda t,p:neck(p.y,0),[(28*s,1444,78,1),(45*s,1493,43,7),
            (63*s,1550,16,5),(73*s,1591,4,.1)],ratio=.46)
    def wrinkles(p,a,t):
        x,y,z=p
        v=clamp((y-925)/76)*clamp((1387-y)/203)
        q=sin(.079*y-7*abs(sin(a+.09))+.95*cos(5*a)+.55*sin(a*9)+1.7*sin(a+.021*y))
        depth=(9*q-15*clamp((-q-.58)*3.2))*v
        depth+=clamp((y-962)/160)*(sin(14*a+.009*y)*3+sin(21*a-.02*y)*1.8)
        depth*=clamp((1426-y)/20)
        return (x+depth*sin(a),y,z+depth*cos(a)),1-.72*v*clamp((-.16-q)*1.65)
    torso=[(894,0,0,182,118),(957,0,0,161,104),(1034,0,0,144,105),
           (1110,0,0,149,116),(1170,0,2,169,129),(1223,0,11,188,143),
           (1280,0,7,199,149),(1344,0,0,208,119),(1385,0,-1,206,100),
           (1410,0,0,151,95),(1426,0,0,103,93)] if w else [
           (916,0,0,161,111),(960,0,0,171,112),(995,0,0,192,126),
           (1045,0,0,175,116),(1111,0,1,172,116),(1172,0,0,200,127),
           (1247,0,0,219,140),(1314,0,0,229,135),(1380,0,-4,231,111),
           (1405,0,-4,181,96),(1426,0,0,103,93)]
    # Cut both shirts open. The exposed sternum and the base of the
    # throat share one row of vertices so no band spans the opening.
    low=1193 if w else 1254
    front=165 if w else 148
    start=len(g.faces)
    shirt=g.loft('cloth',torso,fit,52,wrinkles,5,caps=False)
    seam=dict(zip(shirt[-1],neck_rings[0]))
    for i in range(start,len(g.faces)):
        face=g.faces[i]=[seam.get(j,j) for j in g.faces[i]]
        x,z,y=[sum(g.pos[j][k]*250 for j in face) for k in range(3)]
        t=clamp((1435-y)/(1435-low))
        inside=72*(1-t)+t*(0 if w else 23)+6*sin(t*4)
        if z<0 and y>low and abs(x)<inside+13:
            g.slots[i]='skin'
            for j in face:g.tint[j]=.87
    # Trim unused duplicate vertices before drawing the turnback.
    for values in (g.pos,g.weights,g.tint,g.maps):del values[-52:]
    for s in [-1,1]:
        # Rolled fabric with a turnback, topstitching and dark underside.
        prev=None
        for j in range(22):
            t=j/21
            row=[]
            for k in range(9):
                u=k/8
                width=(44+46*sin(t*pi))*(1-t**3)
                if w:width*=1-.40*clamp((t-.44)*8)
                xx=72*(1-t)+t*(0 if w else 23)+width*u+6*sin(4*t)
                yy=1435+(low-1435)*t-18*u*(1-t)+6*s*sin(t*pi)
                if w:yy-=29*u*clamp(1-abs(t-.44)*11)
                else:yy-=60*u*clamp(1-abs(t-.54)*6)
                zz=87+(front+18-87)*t+21*sin(pi*t)+16*sin(u*pi)*sin(pi*t)-14*u
                if t<.3:zz-=7*(1-t/.3)
                zz+=15*(1-t)
                zz+=3*sin(7*u+t*9)
                row.append(g.pt((s*xx,yy,zz),'chest',.71+.23*sin(pi*u)+.08*cos(7*t+u*3)))
            if prev:
                g.join(prev,row,lambda k:'fold' if k==1 else 'linen',False)
                for k in (0,8):
                    a,b=[V(g.pos[q[k]]) for q in (prev,row)]
                    def pt(v,r):return (1000*v.x,1000*v.z,-1000*v.y,r)
                    g.line('ink','chest',[pt(a,1.7),pt(b,1.7)],steps=1)
                if j%2:
                    a,b=[V(g.pos[q[6]]) for q in (prev,row)]
                    g.line('fold','chest',[pt(a,.95),pt(b,.7)],steps=1)
            prev=row

        for j in range(3):
            y=1102+j*58
            z=(129 if w else 133)+6*j
            g.line('fold',lambda t,p:fit(p.y),[(s*26,y-42,z,.5),(s*89,y-17,z-16,6),
                       (s*138,y+14,z-40,10),(s*(175 if w else 192),y+51,z-72,.2)],ratio=.46)
        g.line('fold','chest',[(s*163,1212,91,1),(s*162,1304,95,7),(s*208,1388,50,.3)])

    if w:
        for y,z in [(1171,143),(1123,133),(1078,123)]:
            b=fit(y)
            g.oval('ink',b,(0,y,z),(17,17,7))
            g.oval('gold',b,(0,y,z+4),(14,14,8))
            g.oval('paper',b,(-4,y+4,z+10),(6,6,3))
        dress(g)
    else:
        g.loft('leather',[(905,0,0,178,118),(911,0,0,182,124),(951,0,0,180,122),
                          (958,0,0,171,115)],'hips',36)
        g.panel('gold','hips',[(-35,908,125),(35,908,125),(35,951,125),(-35,951,125)],2)
        g.panel('dark','hips',[(-26,916,127),(26,916,127),(26,942,127),(-26,942,127)])
        for s in (-1,1):
            g.panel('denim','hips',[(s*x,y,109) for x,y in [(83,896),(102,896),(102,963),(83,963)]],2)
        g.bone('tie','chest',(0,1272,158),(0,1105,158))
        g.bone('tieMiddle','tie',(0,1105,158),(0,945,161))
        g.bone('tieTip','tieMiddle',(0,945,161),(0,768,171))
        g.loft('red',[(1232,0,158,16,14),(1268,0,156,38,23),(1284,0,151,30,21)],'chest',12)
        def silk(y,a):
            return ramp(y,(910,'tieTip'),(998,'tieMiddle'),(1060,'tieMiddle'),(1160,'tie'))
        def ripple(p,a,t):
            x,y,z=p
            return (x+9*sin(t),y,z+4*cos(a*4+t*.89)),.77+.23*sin(a*3+t*.8)
        g.loft('red',[(751,7,175,2,2),(828,0,160,52,9),(925,5,154,43,7),
             (1012,-7,162,33,6),(1135,2,165,24,6),(1265,0,166,15,7)],silk,16,ripple,3)


def dress(g):
    # Each pleat follows the nearer thigh. The middle bridges the legs.
    for s,L in [(-1,'R'),(1,'L')]:
        g.bone('hem'+L,'hips',(s*113,935,0),(s*180,580,0))
    def wt(x,y):
        b=mix('hemR','hemL',clamp((x+62)/124))
        return mix('hips',b,clamp((922-y)/209))
    def flare(p,a,t):
        x,y,z=p
        v=clamp((952-y)/410)
        wave=sin(12*a+.7*sin(a*7)+v)
        f=(21*wave+12*cos(18*a-.9)+9*sin(4*a+1))*v
        rag=(12*sin(7*a)+18*sin(17*a)+11*sin(33*a)-34*max(0,cos(a*13+.5))**7)
        return (x+sin(a)*f,y+v**4*rag,z+cos(a)*f),1-(.48+.47*wave)*.79*v
    g.loft('cloth',[(537,0,0,305,201),(594,0,0,276,195),(683,0,0,256,191),
            (772,0,0,231,167),(858,0,0,205,151),(957,0,0,167,116),(1024,0,0,151,109)],
           lambda y,a:wt(195*sin(a),y),112,flare,3,caps=False)
    g.loft('linen',[(949,0,0,173,121),(969,0,0,177,125),(992,0,0,165,119),
                   (1010,0,0,171,121),(1031,0,0,158,115)],lambda y,a:mix('hips','spine',(y-916)/153),42)
    last=None
    for i in range(21):
        t=i/20;row=[]
        for j in range(51):
            u=(j-25)/25
            x=u*(126+66*t)
            y=969-295*t+109*t**3*abs(u)+t**6*(12*sin(31*u)+8*sin(59*u)-38*(1-abs(u))**20)
            z=135+115*t-49*u*u+sin(18*u+t*3)*8+cos(8*t+abs(u)*3)*6
            row.append(g.pt((x,y,z),wt(x,y),.82+.17*cos(10*t+4*abs(u))))
        if last:g.join(last,row,'linen',False,True)
        last=row
    for j in range(3):
        g.line('fold',lambda t,p:wt(p.x,p.y),[(-108,960-41*j,118+24*j,.2),
            (-28,925-47*j,158+19*j,6),(48,925-39*j,162+23*j,3),(141,949-39*j,132+19*j,.1)])
    g.oval('linen','hips',(-161,962,-68),(44,36,45))
    for i in range(2):
        g.line('linen','hips',[(-157,972,-65,25),(-234,946+i*32,-93,41),
                 (-276+i*34,875,-106,32),(-283-i*62,802+i*15,-141,14),(-311-i*43,754+i*15,-174,.4)],
               ratio=.31,n=10,stripe='fold')


def arm(g,s,L):
    w=g.w
    shoulder=188 if w else 216
    x0=shoulder*s;x=(242 if w else 281)*s
    a,e,h=('arm'+L,'elbow'+L,'palm'+L)
    g.bone('clavicle'+L,'chest',(s*47,1394,0),(x0,1387,0))
    g.bone(a,'clavicle'+L,(x0,1387,0),(x,1083,5))
    g.bone(e,a,(x,1083,5),(x,787,23))
    g.bone(h,e,(x,787,23),(x,678,34))
    def weight(y,u=0):
        return ramp(y,(751,h),(825,e),(1035,e),(1139,a),(1340,a),(1423,mix('clavicle'+L,a,.6)))
    def anatomy(p,b,t):
        xx,y,z=p
        f=(3*sin(4*b+t*.47)+1.2*cos(7*b))*clamp((1100-y)/97)
        return (xx+f*sin(b),y,z+f*cos(b)),.87+.12*sin(b*5+.25*t)
    k=.89 if w else 1
    g.loft('skin',[(y,cx,z,rx*k,rz*k) for y,cx,z,rx,rz in [
        (766,x,25,27,25),(800,x,23,34,31),(844,x-s*5,20,36,36),
        (925,x,18,50,54),(986,x+s*3,12,64,65),(1045,x,9,56,61),
        (1083,x,1,50,53),(1146,x-s*7,3,54,62),(1220,x-s*23,5,63,65),
        (1313,x0+s*15,2,56,55)]],weight,22,anatomy,2)
    for j in range(3):
        q=(j-1)*15*s
        g.line('flesh' if j!=1 else 'tendon',lambda t,p:weight(p.y),
            [(x+q*1.6,1004,67,.3),(x+q,936,71,2.9),(x+q*.44,852,58,2),(x+q,759,63,.2)],ratio=.7)
    def wrinkle(p,b,t):
        xx,y,z=p
        xx+=s*29*clamp((y-1334)/45)*clamp((175-abs(xx))/42)
        y+=45*clamp((y-1240)/157)
        f=sin(7*b+t)+sin(y*.081+sin(4*b+t)+s*b*2)*2.15
        return (xx+3.2*f*sin(b),y+sin(6*b)*4,z+3.2*f*cos(b)),.74+.28*f
    shirt=[(1240,x-s*25,0,75,76),(1320,x0+s*24,0,93,98),
           (1379,x0+s*5,0,89,96),(1422,x0-s*4,0,53,62),(1427,x0-s*8,0,18,28)] if w else [
           (1014,x,4,84,87),(1075,x,0,91,90),(1128,x-s*7,2,86,92),
           (1176,x-s*8,0,77,81),(1218,x-s*17,0,86,96),(1296,x0+s*21,-5,98,110),
           (1367,x0+s*6,-5,98,107),(1417,x0-s*7,-6,70,72),(1425,x0-s*11,-8,17,22)]
    g.loft('cloth',shirt,weight,32,wrinkle,3)
    y=1231 if w else 1010
    cx=x-s*26 if w else x
    def fray(p,b,t):
        xx,yy,z=p
        return (xx,yy+(5*sin(4*b) if w else 9*sin(b*4)+7*sin(b*7)+max(0,1-t)*18*sin(15*b)),z),.9+.1*cos(b*4)
    width=81 if w else 95
    g.loft('linen' if w else 'cloth',[(y+d,cx,3,r+width,r+width) for d,r in
          ((-6,-16),(0,0),(12,6),(34,4),(55,0),(57,-11))],weight,56,fray,caps=False)
    for j in range(2 if w else 4):
        yy=y+52+j*42
        xx=cx-s*max(0,j-1)*8
        g.line('fold',lambda t,p:weight(p.y),
            [(xx-74*s,yy+28,44,.1),(xx-27*s,yy,88,6),(xx+34*s,yy+17,78,9),(xx+77*s,yy+62,48,.1)],ratio=.46)
    if not w:
        for i in range(5):
            g.line('cloth',lambda t,p:weight(p.y),[(x+s*(67+i*6),1049,58-i*22,15),
               (x+s*(80+i*4),1011,67-i*22,9),(x+s*(92+12*sin(i)),970+17*cos(i*3),68-i*21,.3)],
               ratio=.36,stripe='fold')
    hand(g,s,L,x,h)


def hand(g,s,L,x,h):
    # A palm fan with separate proximal/distal arcs and an opposing thumb.
    start=len(g.pos)
    joints=len(g.arm.edit_bones)
    g.loft('skin',[(654,x,38,44,20),(680,x,35,57,27),(715,x,25,54,34),
                   (760,x,24,41,34),(792,x,22,37,32)],h,24,steps=2)
    for j in range(4):
        off=(j-1.5)*27*s
        dx=(j-1.5)*11*s
        xx=x+off; y=(666,655,659,672)[j]
        long=(103,118,111,90)[j]
        b=g.bone('talon'+L+str(j),h,(xx,y,36),(xx+dx,y-long*.54,37))
        c=g.bone('curl'+L+str(j),b,(xx+dx,y-long*.54,37),(xx+dx,y-long,14))
        def wt(t,p):return ramp(t,(0,h),(.16,b),(.49,b),(.7,c))
        g.oval('skin',h,(xx,y+7,48),(15,17,15))
        g.line('skin',wt,[(xx,y+17,32,15),(xx,y,34,15),(xx+dx*.69,y-long*.36,39,12),
                 (xx+dx,y-long*.54,37,14),(xx+dx,y-long*.74,28,11),
                 (xx+dx,y-long*.92,14,11),(xx+dx,y-long,8,7)],n=12)
        g.line('tendon',h,[(x+off*.45,760,54,.1),(xx,y+39,58,2.8),(xx,y+7,60,.3)])
        g.line('crease',b,[(xx-9,y-5,46,.1),(xx,y-6,50,1.6),(xx+9,y-3,46,.1)])
        g.line('lid',c,[(xx+dx,y-long*.82,33,7),(xx+dx,y-long*.95,24,8),
                           (xx+dx,y-long-4,18,3)],ratio=.43)
    b=g.bone('thumb'+L,h,(x-s*37,727,15),(x-s*90,639,-24))
    g.line('skin',b,[(x-s*23,737,12,23),(x-s*53,703,5,23),
           (x-s*77,675,-3,17),(x-s*86,650,-19,16),(x-s*81,627,-33,9)],n=12)
    g.line('crease',b,[(x-s*44,733,30,.2),(x-s*66,698,21,2),(x-s*75,677,15,.2)])

    # One physical size on both sides, including all articulation pivots.
    # Scale around the wrist in bind space. Never scale a leading hand.
    wrist=V((x*.001,-.023,.787))
    scale=.71 if g.w else .77
    def resize(v):return wrist+(V(v)-wrist)*scale
    for i in range(start,len(g.pos)):g.pos[i]=tuple(resize(g.pos[i]))
    for b in list(g.arm.edit_bones)[joints:]:
        b.head,b.tail=resize(b.head),resize(b.tail)
    palm=g.arm.edit_bones[h]
    palm.tail=resize(palm.tail)


def leg(g,s,L):
    w=g.w
    x=s*103; leg='leg'+L;knee='knee'+L;foot='boot'+L
    g.bone(leg,'hips',(x,904,0),(x,505,32))
    g.bone(knee,leg,(x,505,32),(x,105,0))
    g.bone(foot,knee,(x,105,0),(x,49,173))
    g.bone('toe'+L,foot,(x,49,119),(x,45,195))
    def weight(y,a=0):
        return ramp(y,(127,foot),(172,knee),(449,knee),(554,leg),(820,leg),(943,'hips'))
    def cut(p,a,t):
        xx,y,z=p
        f=sin(8*a+sin(t))*.8+sin(.062*y+sin(a*3+1.2)+a*2)
        fold=clamp((560-y)/126)+clamp((y-593)/141)
        d=(2 if w else 12)*fold*f
        return (xx+d*sin(a),y+(7 if w else 15)*sin(3*a+t*.34),z+d*cos(a)),1-(.09 if w else .55)*fold*max(-f,0)
    cloth='tights' if w else 'denim'
    radii=[(126,-1,39,39),(184,-4,44,46),(297,-7,67,74),(360,0,71,77),(421,11,63,64),
           (486,29,69,69),(523,28,74,84),(605,21,78,89),(651,18,71,81),(719,11,54,65)] if w else [
           (123,0,82,91),(151,13,88,97),(190,6,78,83),(266,-5,81,83),
           (363,11,89,90),(412,22,79,76),(467,33,88,83),(505,38,95,91),
           (561,22,87,88),(680,10,101,111),(755,2,107,121),(864,0,113,125),(925,-5,91,104)]
    g.loft(cloth,[(y,x+6*s*sin(y*.01),z,rx,rz) for y,z,rx,rz in radii],weight,32,cut,3)
    if not w:
        if s<0:g.loft('denim',[(761,0,0,62,62),(836,0,-7,187,122),(915,0,0,177,118)],'hips',34)
        for k in range(9):
            yy=163+k*69
            zz=(82,79,75,87,95,121,101,120,127)[k]
            g.line('dark',lambda t,p:weight(p.y),
               [(x-69*s,yy-38,zz-37,.2),(x-31*s,yy-17,zz-8,6),
                (x+30*s,yy+12,zz+3,10),(x+64*s,yy+46,zz-32,.1)],ratio=.51)
        g.line('ink',lambda t,p:weight(p.y),[(x+96*s,915,50,.1),(x+100*s,765,29,3),
             (x+98*s,639,31,2),(x+83*s,456,35,3),(x+87*s,151,9,.1)])
    if s<0:
        y=329 if w else 533
        z=78 if w else 133
        for j in (0,1):
            g.panel('skin',knee if w else leg,[(x+dx,y+dy-j*17,z-abs(dx)*.17)
                   for dx,dy in [(-48,-22),(-11,13),(33,29),(19,8),(28,11),(-9,-7),(-24,-8)]],1.8)
    # Lasts have an arched instep, thick outsole, toe cap, welt and paired laces.
    upper='red' if w else 'leather'
    def wt(y,a):return mix(foot,'toe'+L,clamp((cos(a)-.51)*2.28)*clamp((120-y)/65))
    def box(p,a,t):
        xx,y,z=p
        return (x+(xx-x)*(1+.22*abs(cos(a))**2),y,z),.8+.2*clamp(t)
    g.loft('rubber' if w else 'sole',[(3,x,58,73,137),(11,x,58,79,140),(27,x,58,80,139),
                                      (33,x,57,76,135)],wt,32,box)
    g.loft(upper,[(30,x,55,76,135),(48,x,53,76,135),(72,x,46,69,127),
            (88,x,32,64,105),(109,x,15,62,81),(147,x,0,60,60),(165,x,0,53,57)],wt,30,box,2)
    g.loft('rubber' if w else 'leather',[(33,x,140,63,55),(56,x,138,63,53),
            (73,x,130,53,43),(78,x,123,32,29)],'toe'+L,28,steps=2)
    for j in range(5):
        y=86+j*14;z=(149,128,109,90,71)[j]
        for d in [-1,1]:
            g.oval('gold',foot,(x+d*36,y,z-14),(6,6,5),8,5)
            g.line('paper' if w else 'lace',foot,[(x+d*36,y,z-14,3.3),(x,y+11,z+4*d,3),
                                                    (x-d*36,y+11,z-22,3.3)],steps=3)
    for j in range(12):
        z=-52+j*19
        d=(z-58)/140
        width=(1-d*d)**.5*79*(1+.22*d*d)
        g.line('ink',wt(11,TAU/4),[(x+s*width,10,z,2),(x+s*width,21,z+1,1)],steps=1)


for waitress in (False,True):
    actor=Figure(waitress)
    body(actor)
    heads.build(actor)
    for side,suffix in [(-1,'R'),(1,'L')]:
        arm(actor,side,suffix)
        leg(actor,side,suffix)
    actor.export()
