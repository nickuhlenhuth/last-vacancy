"""Hair and accessories fixed to the head in the A-pose.
All dimensions use thousandths of base height, +Y up, +Z toward camera.
"""
from math import sin, cos, pi, sqrt
from mathutils import Vector

TAU=2*pi
BRASS='f9b95c'
RED='dc272a'
IVORY='fff3c4'


def style(look,point,join,tube):
    woman=look in ('rosie','jogger')
    punk=look=='punk'
    root={'tourist':'60595b','punk':'2c1720','rosie':'131024','jogger':'59251c'}[look]
    cx=-2 if woman else 0
    cz=-8 if woman else 2

    def lock(path,r,axis,depth=.65):
        tube(path,r,root,depth,axis,10,True)

    def ball(center,size,color,n=12,m=8,tuft=False):
        # Broad planes and a scalloped edge on curl clusters.
        last=None
        for i in range(m+1):
            b=(i/m-.5)*pi*.994
            row=[]
            for j in range(n):
                t=j*TAU/n
                k=1+.09*sin(4*t+b*2)*cos(b) if tuft else 1
                v=Vector((sin(t)*cos(b),sin(b),cos(t)*cos(b)))
                shade=.52+.42*max(0,.73*v.y+.46*v.z-.32*v.x)+.17*sin(3*t+3*b)*cos(b)
                row.append(point(Vector(center)+Vector([k*v[d]*size[d] for d in range(3)]),color,shade))
            if last:
                join(last,row)
            last=row

    def ring(center,rad,u,v,w,c):
        u,v=Vector(u),Vector(v)
        tube([Vector(center)+u*(rad*cos(i*TAU/22))+v*(rad*sin(i*TAU/22))
              for i in range(23)],w,c,1,u.cross(v),7)

    # Build the cap around a lower hairline at the nape. Punk leaves the
    # actual bald sides of the base exposed beside the crest.
    def scalp(t,h):
        bottom=933+29*max(0,cos(t))**2-31*max(0,-cos(t))
        if woman: bottom-=8
        b=(bottom-954)/57
        b=b*(1-h)+1.567*h
        r=cos(b) if b>0 else 1-.17*b*b
        return Vector((cx+sin(t)*r*(53 if woman else 45),
                       954+60*(sin(b) if b>0 else b),
                       cz+cos(t)*r*(68 if woman else 59)))
    last=None
    for i in range(0 if punk else 17):
        row=[point(scalp(j*TAU/48,i/16),root,.66+.12*sin(j*2.3)) for j in range(48)]
        if last: join(last,row)
        last=row

    if look=='tourist':
        # Feathered gray sides, untidy forelock, curls sweeping out at the ears.
        for k in range(23):
            t=.65+k*(TAU-1.30)/22
            s=1 if t<pi else -1
            a=Vector((sin(t),0,cos(t)))
            path=[scalp(t-.46*s,.91),scalp(t-.32*s,.63)+a*9,
                  scalp(t-.14*s,.37)+a*10,scalp(t,.13)+a*7,
                  scalp(t+.2*s,0)+a*(6+6*sin(k*3))+Vector((0,-12-11*sin(k),-5))]
            lock(path,[5,11,13,10,.38],a)
        for k in range(11):
            x=-35+k*7
            f=x*x/1400
            lock([(x,1007-18*f,-18),(x+3,1023-22*f,4),
                  (x-8,1014-22*f,36-5*f),(x-6,992-17*f,60-17*f),
                  (x+2,962-10*f+6*sin(k),60-26*f)],
                 [5,10,12,10,.4],(0,.4,1))
        for s in (-1,1):
            for j in range(4):
                lock([(36*s,970+j*3,24),(45*s,958+j*2,18-j*3),
                      ((48+j)*s,942,-4*j),(49*s,919,-24-j*3),
                      ((43+j*3)*s,899+3*j,-39)],[4,9,8,6,.3],(s,0,0))
            lock([(40*s,946,25),(42*s,920,22),(36*s,897,16)],[6,6,.5],(s,0,0))
            # Amber glasses rest on the hairline, clear of the eye sockets.
            center=Vector((s*25,980,69))
            u=Vector((1,-.06*s,-.26*s))
            v=Vector((0,1,-.10))
            prev=None
            for radius,c in [(.03,'713625'),(.54,'b85822'),(.88,'57212a'),(1,'2d1825')]:
                row=[]
                for i in range(24):
                    t=i*TAU/24
                    p=center+(u*(22*cos(t))+v*(16*sin(t)+3*cos(2*t)))*radius
                    row.append(point(p,c,.9+.1*sin(t)))
                if prev: join(prev,row)
                prev=row
            tube([center+u*(22*cos(t*TAU/24))+v*(16*sin(t*TAU/24)+3*cos(t*TAU/12)) for t in range(25)],
                 2.05,BRASS,1,(0,0,1))
            tube([(47*s,986,57),(55*s,982,24),(55*s,970,-11),(49*s,952,-32)],2.75,'462431')
            tube([center+u*k+v*(.59*k+5)+Vector((0,0,1.3)) for k in (-14,-9,4)],[.4,1.85,.4],IVORY)
        tube([(-6,985,70),(0,987,72),(6,985,70)],2.1,BRASS)

    elif punk:
        # Layered crest running from forehead to nape. Stagger outer tips
        # and point the lower locks down the back of the head.
        for i in range(16):
            t=-1.37+2.97*i/15
            n=Vector((0,cos(t),-sin(t)))
            d=Vector((0,-sin(t),-cos(t)))
            p=Vector((0,953,0))+n*53
            length=29+26*cos(t)+8*sin(i*4.2)
            for j in [-1,1]:
                side=Vector((j,0,0))
                path=[p+side*5,p+n*10+side*12,p+n*length*.69+side*(11+6*sin(i+j))+d*5,
                      p+n*length+side*(7+8*sin(i*2+j))+d*(17+8*cos(i))]
                lock(path,[8,12,8,.24],side,.72)
            lock([p+n*5,p+n*26+d*3,p+n*(length+8)+d*(16+5*sin(i))],
                 [10,8,.32],(1,0,0))
        for i in range(4):
            lock([(0,986,-34),(0,967,-65),(i*4-6,923,-62),(i*4-5,896+4*i,-52)],
                 [11,13,8,.5],(0,0,-1))
        for s in [-1,1]:
            for j in range(8):
                t=-1.18+.35*j
                n=Vector((0,cos(t),-sin(t)))
                d=Vector((0,-sin(t),-cos(t)))
                center=Vector((s*15,952,1))
                lock([center+41*n,center+55*n,center+62*n+9*d,
                      center+67*n+19*d],[6,9,6,.3],(s,0,0))
            ring((s*46,907,3),8.1,(.77,0,.57*s),(0,1,0),1.75,'ffcf7d')
            ball((s*49,922,2),(2.4,2.6,3.1),BRASS,8,5)
        # Thick layered points dipping toward the forehead.
        for k in (-1,0,1):
            lock([(6*k,995,36),(10*k,974,62),(11*k,943+k*6,67)],
                 [6,8,.25],(0,0,1))

    elif look=='rosie':
        # A swept roll above the brow, twists tucked into a high coiled bun.
        for i in range(24):
            t=i*TAU/24
            a=Vector((sin(t),0,cos(t)))
            lock([scalp(t,0),scalp(t+.1,.23)+a*6,scalp(t+.28,.55)+a*7,
                  scalp(t+.45,.82)+a*5,(7,1017,-28)],[3,11,12,9,6],a)
        ball((8,1008,-55),(51,42,45),root,24,15)
        for i in range(16):
            t=i*TAU/16
            v=Vector((sin(t),0,cos(t)))
            def twist(h,k,r):
                return (8+sin(t+k)*r,h,-55+cos(t+k)*r)
            lock([twist(976,-.3,24),twist(995,0,49),twist(1021,.28,50),
                  twist(1044,.67,31),twist(1048,1,8)],[5,11,13,12,5],v)
        for i in range(10):
            x=-37+i*7.4
            lock([(x-8,996,27),(x,996,55-.013*x*x),
                  (x+6,975,68-.014*x*x),(x+3,957,64-.015*x*x),
                  (x-4,958,54-.013*x*x)],[6,12,10,7,2],(0,1,.4))
        for s in (-1,1):
            lock([(s*34,972,34),(s*49,944,31),(s*47,913,30),(s*40,896,27),(s*43,886,32)],
                 [5,8,4,2,.28],(s,0,.5))
        # Folded bandana, polka dots and two tapered tails above the knot.
        def band(t,h,d):
            return (cx+(58+d)*sin(t),954+h+40*cos(t),cz+(72+d+max(0,cos(t))*4)*cos(t))
        prev=None
        for h,d,c in [(-11,4,'64152a'),(-10,9,'b41721'),(0,11,'ec3127'),(10,9,'dd252a'),(12,5,'661422')]:
            row=[point(band(j*TAU/60,h,d),c) for j in range(60)]
            if prev: join(prev,row)
            prev=row
        for i in range(24):
            ball(band(i*TAU/24,3.7*(-1)**i,11),(2.6,2.6,2.6),IVORY,7,5)
        for s in (-1,1):
            path=[(-23,994,62),(-23+s*18,1007,63),(-24+s*36,1012+8*s,43),(-24+s*47,1018+13*s,35)]
            tube(path,[5,12,9,.4],RED,.65,(0,0,1),12)
            tube([(-23,996,69),(-23+s*18,1007,71),(-24+s*40,1013+9*s,44)],[.3,2,.2],'7c1225')
            for j in range(2):
                ball((-23+s*(13+j*11),1009+3*j+2*s,71-j*5),(2.2,2.2,2.2),IVORY,7,4)
        ball((-23,995,70),(11,11,10),'f8382e')

    elif look=='jogger':
        # Rounded outer volume built from overlapping clumps. Vary both
        # phase and size to avoid repeated rows across the silhouette.
        ball((0,978,-18),(72,62,73),'53221c',32,18,True)
        tones=['60231d','853618','682218','ad471d','833221']
        for k,count in enumerate([14,19,19,16,11,5]):
            b=[-.82,-.41,.04,.48,.89,1.31][k]
            for i in range(count):
                t=(i+.47*k+.18*sin(i*43))*TAU/count
                front=max(0,cos(t))
                if k==0 and front>.12 or k==1 and front>.69: continue
                angle=b+.082*sin(i*41+5*k)
                a=Vector((sin(t)*cos(angle),sin(angle),cos(t)*cos(angle)))
                center=Vector((0,974+max(0,-b)*front*38,-19))+a*(69+4*sin(i*3+k))
                r=18+4*sin(k*11+i*8)
                ball(center,(r*1.1,r,r*1.14),tones[(i+2*k)%5],10,7,True)
                # A tapered crescent follows each curl in its own tangent frame.
                u=Vector((cos(t),0,-sin(t)))
                v=a.cross(u)
                path=[]
                for idx,theta in enumerate((0,1.05,2.12,3.3,4.6)):
                    theta+=k*4+i*39
                    scale=[1.06,.78,.56,.42,.15][idx]
                    depth=[.13,.76,.94,1.03,1.04][idx]
                    path.append(center+(u*cos(theta)+v*sin(theta))*r*scale+a*r*depth)
                lock(path,[1.6,5.5,6.4,5,.4],a,.78)
        for s in (-1,1):
            ball((s*51,908,3),(3.5,4,4),BRASS,9,6)
            ring((s*51,894,4),13,(.9,0,-s*.45),(0,1,0),1.8,BRASS)
        # The front edge of the band sits below the curls and above the brow.
        prev=None
        for y,rx,rz,c in [(929,50,62,'232144'),(930,55,66,'198d8a'),(935,58,68,'55e6de'),
                          (942,59,69,'3dd6cb'),(945,60,69,IVORY),(950,61,69,'199eaa'),(952,59,65,'1e1931')]:
            row=[point((cx+rx*sin(j*TAU/56),y-6+7*cos(j*TAU/56),cz+(rz if cos(j*TAU/56)>0 else rz*.53)*cos(j*TAU/56)),c)
                 for j in range(56)]
            if prev: join(prev,row)
            prev=row
