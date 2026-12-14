"""Nick's facial planes. Landmark units are pixels on the unrolled portrait."""
from nick_mesh import *
import random

# Transverse stations across the brow, orbital rim, ala, lips and angle of jaw.
stations=[0,12,23,34,44,54,70,87,104,120,135,147,155,159]
# y below eye, width, 14 depths measured forward from the ears, occipital depth
rows=[
 (-220,.42,[73,73,73,73,72,72,71,70,67,62,55,42,27,0],85),
 (-185,.78,[126,126,125,125,123,122,119,115,110,101,89,68,47,0],152),
 (-146,.93,[160,160,159,157,155,153,149,144,133,121,106,80,55,0],190),
 (-105,.98,[174,174,173,172,170,167,164,156,145,131,109,82,55,0],207),
 (-70,1,  [178,178,177,176,175,174,170,162,150,134,109,82,54,0],213),
 (-45,1,  [179,180,181,181,180,179,176,168,157,136,113,82,55,0],214),
 (-30,1,  [179,181,183,184,184,182,177,170,156,137,112,85,55,0],213),
 (-18,1,  [178,179,180,180,177,175,170,164,152,135,113,85,54,0],210),
 (-10,1,  [177,176,170,165,163,164,165,161,150,134,114,87,55,0],207),
 (0,1,    [179,175,165,158,158,163,166,162,152,136,116,89,55,0],204),
 (10,1,   [183,175,164,160,162,165,166,163,156,140,117,89,55,0],199),
 (22,1,   [189,179,168,166,166,166,166,167,161,146,122,92,55,0],192),
 (38,1,   [197,186,173,169,168,168,169,169,164,148,121,90,55,0],183),
 (56,1,   [207,199,178,171,166,165,165,164,157,142,116,88,53,0],180),
 (70,.996,[217,212,191,179,166,163,162,159,152,137,113,85,51,0],173),
 (79,.99, [219,214,198,183,167,161,159,155,148,132,109,82,48,0],168),
 (85,.986,[216,209,194,181,167,162,158,154,146,129,106,79,46,0],163),
 (91,.98, [207,197,184,176,166,162,157,152,144,126,104,76,43,0],88),
 (99,.97, [186,181,177,172,167,162,157,150,140,122,101,73,43,0],59),
 (106,.96,[178,177,175,172,169,165,157,149,138,121,99,71,43,0],40),
 (120,.95,[181,182,179,175,169,165,157,148,135,118,96,71,41,0],18),
 (133,.94,[185,186,181,175,168,163,155,144,132,115,94,69,39,0],4),
 (142,.93,[188,187,182,175,167,162,154,142,129,112,91,68,38,1],0),
 (149,.925,[182,181,178,172,165,161,152,140,126,109,89,67,40,4],0),
 (157,.92,[186,186,180,174,166,160,151,138,124,108,88,66,41,8],0),
 (168,.91,[183,181,176,171,164,159,150,137,122,106,86,66,41,12],0),
 (183,.89,[174,174,172,169,165,159,149,134,118,104,87,69,43,20],0),
 (201,.855,[178,178,176,173,168,160,146,134,117,104,90,72,53,34],0),
 (220,.775,[181,181,178,174,168,159,146,135,121,108,96,81,65,50],0),
 (237,.655,[179,178,176,171,165,158,148,137,126,114,104,92,78,68],0),
 (251,.50,[171,171,169,166,161,155,146,138,128,119,110,101,93,86],0),
 (262,.30,[155,155,154,152,150,147,142,137,130,124,119,114,109,106],0),
 (265,.14,[140,140,139,138,137,135,132,130,128,126,123,120,118,117],0)
]

eye_height=1700
hinge=(0,eye_height-40,16)

def local(x,y,z):
    return V((x*.479,eye_height-y*.449,16+z*.461))

def uv(x,y,z):
    # Inverse in-plane roll and parallax. Compress the far temple into the
    # visible half of the artwork and sample beard inside its painted outline.
    d=between(y,150,257)
    u=x*.994+.206*(165-z)+6*d
    if x>=104:
        u=109+.393*(152-z)
    u=clamp_edge(u,-123+25*d+45*d*d,170-35*d-60*d*d)
    v=y-5*d*d-5*between(-x,75,160)*between(y,0,170)
    return art_uv(u,v)

def art_uv(u,v):
    return ((514+.9848*u-.17365*v)/1536,1-(317+.17365*u+.9848*v)/1024)

def whiskers(p):
    # Lay the underside out along its depth so the beard hairs retain
    # their scale as the surface turns under the chin.
    return art_uv(10+1.52*abs(p.x),189+.84*p.z-.006*p.x*p.x)

def clamp_edge(x,l,r):
    if x<l+13:return l+13/(1+(l+13-x)/13)
    if x>r-13:return r-13/(1+(x-r+13)/13)
    return x

def throat(half):
    """Continue the actual mandible and occiput down to the shirt.

    Each half runs from the midpoint of the beard up to the ear, then to
    the nape. Angles on the lower loops distribute the same vertices around
    the throat, letting the under-chin plane fold back before descending.
    """
    right,left=half
    rim=right+left[-2:0:-1]
    prev=[idx for idx,p,a in rim]
    last=[p for idx,p,a in rim]
    # Front height, side rise, rear rise, width, depth at front and back,
    # share of skull motion. The recessed top follows the jaw as it turns.
    sections=[
        (1589,20,39,55,36,-64,.86),
        (1584,17,34,54,35,-65,.78),
        (1575,14,29,54,37,-66,.62),
        (1565,10,22,56,42,-68,.46),
        (1552, 6,16,60,48,-70,.25),
        (1536, 3, 9,67,60,-72,.08),
        (1526, 0, 4,73,66,-74,0),
        (1504, 0, 0,87,71,-78,0),
        (1470, 0, 0,96,79,-83,0),
    ]
    for i in range(-4,len(sections)):
        base,rise,rear,width,front,back,follow=sections[max(0,i)]
        pts=[]
        ids=[]
        for _,edge,a in rim:
            c,s=cos(a),sin(a)
            h=base+rise*(1-abs(c))+rear*max(-c,0)
            z=(front+back)*.5+(front-back)*.5*c
            # Soft tendon from behind the ear to the clavicle.
            tendon=max(0,1-abs(abs(a)-(.54+between(h,1525,1610)*1.12))/.35)
            bulge=2*tendon**2*between(h,1510,1542)
            p=V((s*(width+bulge),h,z+c*bulge))
            if i<0:
                # Put the beard trim on a single curved loop. It dips under
                # the chin and sweeps up toward the sideburns in profile.
                trim=.055+.71*max(0,cos(1.19*a))**1.3
                if abs(a)>1.36:trim=.055+.40*between(abs(a),1.36,2.3)
                t=(.36*trim,trim,lerp(trim,1,.38),lerp(trim,1,.78))[i+4]
                p=edge.lerp(p,t)
                p.y-=sin(pi*t)*max(c,0)**3*2.4
                w=blend('Head','Neck',(1-follow)*t*t)
            else:
                chest=(1-follow)*between(h,1580,1510)
                w={'Head':follow,'Neck':1-follow-chest,'Chest':chest}
            pts.append(p)
            ids.append(vert(p,w))
        for j,(_,_,a) in enumerate(rim):
            angle=(abs(a)+abs(rim[j-1][2]))*.5
            quad=[prev[j-1],ids[j-1],ids[j],prev[j]]
            corners=(last[j-1],pts[j-1],pts[j],last[j])
            if i<=-3 and angle<1.36:
                face(quad,'Portrait',[whiskers(p) for p in corners])
            else:
                # A single chart wraps from the nape around the throat.
                start=rim[j-1][2]
                end=a+tau if a-start < -pi else a
                face(quad,'Skin',[(u*.49,p.y*.008) for u,p in zip((start,start,end,end),corners)])
        prev,last=ids,pts
    face(prev[::-1],'Skin')

def head():
    begin()
    prev=None
    mandible=[]
    for y,width,depth,back in rows:
        pts=[]
        for j in range(-13,14):
            x=stations[abs(j)]*width*(-1 if j<0 else 1)
            z=depth[abs(j)]
            chin=between(y,183,237)*between(abs(x),159,69)
            z+=10*chin
            dy=between(y,130,239)*between(abs(j),6,13)*(34-26*between(y,237,265)**2)
            pts.append((x,y-dy,z))
        # Stop the cranial rings below the ears. From here the jaw is open
        # underneath until the neck joins its entire lower perimeter.
        for j in range(1,24) if y<=85 else ():
            a=j*pi/24
            x=159*width*cos(a)
            pts.append((x,y,-back*sin(a)))
        ids=[vert(local(*p),'Head') for p in pts]
        if y>=85:mandible.append(list(zip(ids,[local(*p) for p in pts])))
        if prev:
            for j in range(1 if y>85 else 0,len(ids)):
                idx=[prev[j-1],ids[j-1],ids[j],prev[j]]
                if 0<j<27:
                    # Borrow the visible temple for the occluded side.
                    def project(p):
                        x,h,z=p
                        if j<=4 and y<=183:
                            return uv(max(104,abs(x)),h,z)
                        if j<=4 or (j<=8 and y>200):
                            # Keep the foreshortened jaw on the painted cheek
                            # as the side turns under and narrows toward the chin.
                            return art_uv(.76*abs(x)+.36*(148-z)+6,.88*h+6)
                        return uv(*p)
                    tex=[project(p) for p in (last[j-1],pts[j-1],pts[j],last[j])]
                    face(idx,'Portrait',tex)
                else:
                    face(idx,'Hair' if y<25 else 'Skin')
        else:face(ids,'Hair')
        prev,last=ids,pts
    def half(s):
        path=[(*mandible[-1][13+s*j],s*j*.016) for j in range(14)]
        for row in mandible[-2::-1]:
            idx,p=row[13+s*13]
            # Parameterize by distance along the jaw. The jaw angle and
            # the vertical section under the ear both need edge loops.
            path.append((idx,p,s*(.21+(74-p.z)*.018+(p.y-1584)*.0046)))
        start=abs(path[-1][2])
        for j in range(1,13):
            idx,p=mandible[0][(26+j) if s>0 else -j]
            path.append((idx,p,s*lerp(start,pi,j/12)))
        return path
    throat([half(1),half(-1)])
    # Ears turn forward. A raised helix encloses a stepped, dark concha.
    for s in (-1,1):
        prev=None
        for r,d,m in [(0.7,-10,'Skin'),(1,0,'Blush'),(.96,7,'Skin'),(.79,11,'Skin'),
                      (.70,8,'Blush'),(.57,4,'Blush'),(.45,4,'Crease'),(.1,3,'Deep')]:
            ids=[]
            for j in range(24):
                a=j*pi/12
                x=r*cos(a)*(25+7*sin(a))+10*sin(a)*r
                ids.append(vert(local(s*(163+.74*x+.77*d),39-62*r*sin(a),11-.71*x+.68*d),'Head'))
            if prev:bridge(prev,ids,m,flip=s<0)
            else:face(ids[::-s],'Blush')
            prev=ids
        face(ids[::s],'Crease')
        tube('Skin','Head',[local(s*x,y,z) for x,y,z in
             [(157,68,31),(170,43,18),(170,27,18),(177,10,12),(181,4,6)]],
             lambda t:.22+1.6*sin(pi*t),steps=3)
    finish('Likeness')
    hair()

def hair():
    begin()
    rng=random.Random(774)
    # Fitted fade at the temples, a taller irregular mass above the hairline.
    def at(a,t):
        f=cos(a)
        start=13-145*max(f,0)**.58+111*max(-f,0)+5*sin(a*7)+4*sin(a*13)
        y=lerp(start,-264,sin(t*pi*.5))
        r=sqrt(max(.0001,1-(max(0,-y-66)/200)**2))
        x=(163+20*between(-y,70,150)-27*between(y,45,128))*r*sin(a)
        z=-13+(206+15*between(-y,70,162)-106*max(-f,0)*between(y,-6,121))*r*f
        return local(x,y,z)
    rows=[[at(j*pi/48,t) for j in range(96)] for t in (0,.026,.092,.17,.26,.38,.5,.6,.72,.82,.92,.995)]
    rings('Hair','Head',rows,False)
    # Clusters swept back from an off-centre part. Radius tapers on both ends.
    for row in range(8):
        for j in range(-5,6):
            x=j*30+rng.uniform(-9,9)
            z=161-40*row+rng.uniform(-12,12)
            a=1-(x/184)**2-((z+12)/213)**2
            if a<.075:continue
            y=-66-205*sqrt(a)+rng.uniform(-8,8)
            side=1 if x>-81 else -1
            shift=side*rng.uniform(23,48)
            lift=rng.uniform(16,31)
            pts=[local(x-shift*.43,y+38,z+12),local(x-shift*.35,y-6,z+21),
                 local(x,y-lift,z+12),local(x+shift*.74,y-lift*.73,z-11),
                 local(x+shift,y+19,z-29)]
            rad=rng.uniform(7,10.5)
            tube('Hair' if rng.random()<.67 else 'Curl','Head',pts,
                 lambda t:rad*(.03+sin(t*pi)**.67),n=9,steps=3,axis=(1,0,0))
            for k in range(2):
                path=[p+V((rng.uniform(-4,4),rad*.91,rad*(1.29-.48*i))) for i,p in enumerate(pts)]
                tube('Glint' if k==0 else 'Hair','Head',path,
                     lambda t:.09+.64*sin(pi*t),4,3,cap=False)
    # Short taper at the temples and nape. Remain close to the scalp.
    for k in range(76):
        a=k*tau/76
        s=1 if sin(a)>.01 else -1
        ends=rng.uniform(.24,.39)
        pts=[at(a+s*.18*t,t*ends)+V((sin(a),.2,cos(a)))*sin(t*pi)*3
             for t in (0,.22,.44,.68,1)]
        tube('Curl' if k%4==1 else 'Hair','Head',pts,lambda t:.16+3.2*sin(pi*t),5,2)
    # Tapered sideburns tie the hairline into the inked beard.
    for s in (-1,1):
        for i in range(13):
            z=23+3*i
            x=159-12*(i/13)**2
            pts=[local(s*(x+3),-91,z+8),local(s*(x+2),-20,z+4),
                 local(s*(x-3),36,z),local(s*(x-7),rng.uniform(37,75),z-11)]
            tube('Hair' if i%3 else 'Curl','Head',pts,lambda t:.18+1.42*(1-t),5,2)
    # Brush accents follow the sweep of the forelock instead of the view.
    for i in range(54):
        x=rng.uniform(-138,128)
        side=1 if x>-82 else -1
        ang=rng.uniform(.68,1.44)
        wave=rng.uniform(19,39)
        arr=[]
        for k in range(7):
            t=k/6
            a=ang+t*.45
            x1=x+side*(wave*sin(2.1*t)-11)
            r=sqrt(max(.01,1-(x1/192)**2))
            z1=-12+245*r*cos(a)+rng.uniform(-2,2)
            y1=-72-226*r*sin(a)+rng.uniform(-2,2)
            arr.append(local(x1,y1,z1))
        tube('Glint' if i%3 else 'Curl','Head',arr,lambda t:.03+.59*sin(t*pi),4,cap=False)
    finish('Textured crop')
