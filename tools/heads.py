"""Sculpted faces for the painted clerk and waitress. No face plates.
Coordinates here are relative to the bridge of the nose in millimetres.
"""
from math import sin, cos, pi, exp
import random
from figure import TAU, clamp, mix, V, between


def build(g):
    w=g.w
    eye=1686 if w else 1693
    scale=.92 if w else 1
    def at(x,y,z):return (x*scale,eye+y*scale,z*scale)
    def draw(mat,b,points,**kw):
        g.line(mat,b,[(*at(x,y,z),r*scale) for x,y,z,r in points],**kw)
    def bone(name,p,q,parent='head'):return g.bone(name,parent,at(*p),at(*q))
    bone('jaw',(0,-49,5),(0,-117,118))
    bone('faceFrame',(0,-141,0),(0,92,0))
    bone('fringe',(0,96,92),(0,13,126))
    bone('nape',(0,57,-81),(0,-95,-115))
    for s,L in [(-1,'R'),(1,'L')]:
        bone('locks'+L,(s*88,72,54),(s*113,-62,38))
        for b in ('eye','upperLid','lowerLid'):
            bone(b+L,(s*42,2,91),(s*42,22,91))

    # Contour rings. Each row has a different brow, bridge, socket, zygoma,
    # cheek hollow and jaw profile. Leave the lips articulated across the hinge.
    sections=[
        (-140,42,55,113,110,104,96,83,67),(-137,54,42,124,122,117,103,81,57),
        (-127,61,37,135,129,119,97,71,58),(-116,69,31,129,126,115,94,66,50),
        (-108,74,23,128,126,115,99,64,44),(-99,78,13,125,122,112,96,66,40),
        (-84,81,3,114,112,109,97,73,45),(-72,83,-9,128,124,118,101,75,47),
        (-62,85,-35,133,129,119,99,81,56),(-52,86,-60,130,125,117,98,85,62),
        (-45,88,-80,137,129,118,103,93,65),(-37,91,-95,151,139,122,108,101,73),
        (-28,94,-102,147,132,115,109,112,87),(-19,97,-110,138,114,106,105,115,91),
        (-11,98,-118,133,109,95,100,107,82),(-3,101,-121,129,103,83,82,91,73),
        (8,101,-125,122,102,82,77,88,74),(17,102,-125,119,112,105,104,104,77),
        (25,103,-124,119,123,129,129,121,84),(33,104,-120,116,121,126,130,123,85),
        (47,106,-113,113,117,119,118,110,79),(70,104,-108,107,108,106,103,97,72),
        (94,97,-97,94,94,92,88,80,63),(119,78,-73,68,67,66,62,54,42),
        (133,52,-45,39,39,38,37,34,26),(141,15,-14,12,12,12,11,10,9)]
    rows=[]
    for r in range(len(sections)*2-1):
        y,rx,back,*depth=between(sections,r/2)
        row=[]
        for j in range(-7,8):
            k=abs(j);s=-1 if j<0 else 1
            f=[0,.14,.27,.46,.68,.84,.96,1][k]
            z=depth[k] if k<=5 else (depth[-1]*.5+10 if k==6 else max(2,back+3))
            # The corner of the mouth belongs to the cheek surface.
            # The iris-to-jaw contour runs uninterrupted into the chin.
            corner_mask=clamp(1-abs(y+84)/46)
            if k==3:
                f+=.103*corner_mask
                z-=8*corner_mask
            if k==4:z-=4*corner_mask
            lift=clamp(1-abs(y-7)/45)*f*24
            corner=clamp(1-abs(y+86)/44)*clamp(f*2)*9
            blend=clamp((-y-62)/46)
            q=blend*blend*(3-2*blend)*clamp((z+6)/88)
            p=at(s*f*rx*(1-.08*clamp((-y-35)/70) if w else 1),
                  y+lift+corner+clamp((-y-83)/54)*f*21,z)
            shadow=.64 if (-13<y<22 and k in (2,3,4)) or (-91<y<-35 and k==4) else 1
            row.append(g.pt(p,mix('head','jaw',q),shadow))
        for j in range(1,16):
            a=pi*j/16
            row.append(g.pt(at(rx*cos(a),y+clamp((-y-83)/54)*21,max(2,back+3)+min(-5,back)*sin(a)),
                            'head',.73))
        if rows:
            def mat(i):
                if 1<=i<=14:return 'face'
                return 'hair' if y>47 else 'skin'
            for i in range(len(row)):
                if 8<r<=16 and 5<=i<=10:continue
                g.face([rows[-1][i-1],rows[-1][i],row[i],row[i-1]],mat(i))
        rows.append(row)
    g.face(rows[0][::-1],'skin');g.face(rows[-1],'hair')

    # Omit the central quads between lips. Pull their boundary back
    # through the teeth into the cheeks, palate, floor and pharynx.
    loop=rows[8][4:11]+[rows[r][10] for r in range(9,16)]+rows[16][4:11][::-1]+[rows[r][4] for r in range(15,8,-1)]
    prev=loop
    for k,t in enumerate((.09,.24,.52,.82,1)):
        ring=[]
        for ix in loop:
            x,nz,y=[1000*c for c in g.pos[ix]]
            d=(y-eye)/scale
            p=(x*(1-.39*t*t),eye+scale*(d+(-81-d)*t*t*.72),-nz*(1-t)+43*t)
            ring.append(g.pt(p,g.weights[ix],1-.72*t))
        g.join(prev,ring,['lip','gum','lip','throat','throat'][k])
        prev=ring
    g.face(prev,'throat')
    # The lips roll shut around the teeth. Outer edges stay anchored to the face.
    for lower in [False,True]:
        parent='jaw' if lower else 'head'
        name=bone('bottomLip' if lower else 'topLip',(0,-107 if lower else -57,74),
                  (0,-107 if lower else -57,140),parent)
        rim=rows[8 if lower else 16][4:11]
        layers=[rim]
        for i,(dy,z) in enumerate([(0,136),(2,140),(4,139),(5,136),(4,130)]):
            span=[]
            for j in range(-3,4):
                u=(0,.31,.64,1)[abs(j)]*(-1 if j<0 else 1)
                y=(-107+dy+12*u*u if lower else -60-dy-10*u*u)+1.2*cos(u*8)
                b=mix(parent,name,min(1,(i+1)*.54)*(1-u*u*.31))
                span.append(g.pt(at(u*46,y,z-26*u*u),b,.74+.2*cos(u*7)))
            g.join(rim,span,'lip' if i else 'flesh',False,lower)
            layers.append(span)
            rim=span
        # Stitch each lip into the deforming rim with the same corner
        # vertices as the cheek. No free-standing line across the mouth.
        for col,end in ((4,0),(10,-1)):
            seam=[r[end] for r in layers]
            indices=range(8,13) if lower else range(16,11,-1)
            edge=[rows[r][col] for r in indices]
            for j in range(4):
                g.face([seam[j+1],seam[j+2],edge[j+1],edge[j]],'lip')
            g.face([seam[0],seam[1],seam[2]],'lip')
    g.oval('tongue','jaw',at(0,-106,92),(32*scale,11*scale,28*scale),24,10)
    draw('gum','jaw',[(0,-96,78,.1),(0,-95,96,1.5),(0,-100,114,.1)])
    for s in (-1,1):
        def side(mat,b,path,**kw):draw(mat,b,[(s*x,y,z,r) for x,y,z,r in path],**kw)
        L='L' if s>0 else 'R'
        # Broken snarl. Irregular gums, chipped enamel and dark interdental gaps.
        for lower in (0,1):
            b='jaw' if lower else 'head'
            by=-105 if lower else -61
            curve=1 if lower else -1
            side('gum',b,[(0,by+curve*4,126,3),(24,by+curve*4,122,4),(40,by+curve*9,107,2)])
            for k,x in enumerate((5.6,16.7,27,36,43)):
                size=(5.3,5.05,4.7,4.1,3.1)[k]
                h=(9 if lower else 13)+(3 if k==2 else 0)-k*.63+1.5*sin(2*k+s*3+lower)
                y=by+curve*(3+6*(x/46)**2)
                z=127-26*(x/46)**2
                ids=[]
                for j,(d,r) in enumerate(((0,.83),(.46,1),(.98,.71))):
                    line=[g.pt(at(s*(x+u*size*r+sin(x)*d*1.1),y+curve*(h*d+u*d*1.4),
                                      z+v*3.8-u*size*x*.021),b,.76+.23*d)
                          for u,v in [(-1,.4),(-.63,1),(.64,1),(1,.35),(.72,-1),(-.72,-1)]]
                    if j:g.join(ids,line,'enamel',reverse=(curve*s<0))
                    ids=line
                g.face(ids,'enamel')
        # Eyelids, narrow ivory eyes recessed into deep angular socket shapes.
        for name,y,z,rx,ry,b in [('ink',4,100,33,22,'head'),('iris',4,109,15.8,12,'eye'+L)]:
            g.oval(name,b,at(s*42,y,z),(rx*scale,ry*scale,(10 if name=='ink' else 6)*scale),20,10,s*.36)
        for top in [-1,1]:
            lid=('upperLid' if top>0 else 'lowerLid')+L
            prev=None
            for k in range(6):
                ring=[]
                for j in range(17):
                    u=(j-8)/8
                    a=(.45+.14*k)*(1-.45*u*u)
                    x=42+u*26
                    y=4+u*10+top*24*sin(a)
                    z=91+28*cos(a)-u*u*8
                    ring.append(g.pt(at(s*x,y,z),lid,.56+.35*k/5))
                if prev:g.join(prev,ring,'ink' if k==1 else 'lid',False)
                prev=ring
        side('ink','upperLid'+L,[(18,-1,111,1),(31,8,115,4.4),(47,16,116,4),(66,18,108,.2)])
        side('dark','lowerLid'+L,[(19,-5,112,.1),(36,-6,114,2.8),(53,-2,114,3),(64,9,108,.3)])
        side('crease','head',[(6,20,127,.4),(21,19,135,5),(47,32,135,6),(79,48,111,.25)])
        side('ink','head',[(11,15,127,.3),(29,18,134,3),(51,30,134,4),(72,39,118,.2)])
        side('tendon','head',[(16,27,132,.5),(31,34,132,2.6),(59,46,125,.1)])
        side('crease','head',[(22,-10,109,.1),(36,-17,112,2),(55,-14,118,2),(78,1,101,.1)])
        side('crease','head',[(12,20,130,1.8),(18,42,125,1),(37,58,113,.2)])
        side('ink','head',[(71,-25,113,.2),(60,-31,116,1.6),(48,-36,111,2),(45,-48,105,.2)])
        side('crease','head',[(19,-33,132,.2),(26,-40,126,2),(43,-58,108,2.9),(51,-83,98,.1)])
        side('tendon','head',[(23,-36,131,.3),(34,-48,118,2),(44,-62,108,.1)])
        side('flesh','head',[(8,-42,142,.4),(15,-39,137,6),(20,-34,130,.3)])
        side('ink','head',[(3,-44,139,.2),(12,-42,140,3.2),(20,-39,131,.4)])
        for j in range(4):
            side('crease','head',[(49+j*4,-20+j,116,.25),(57+j*4,-13+j,118,1),(63+j*4,-5+j,111,.1)])
        g.oval('skin','head',at(100*s,-20,5),(17,36,14),14,8,-.18*s)
        g.oval('lid','head',at(104*s,-20,17),(8,23,4),12,7,-.18*s)
    for j in range(3):
        draw('crease','head',[(-31,53+j*7,118-j*3,.1),(-9,49+j*7,119-j*3,1.1),
                              (8,51+j*6,117-j*2,.6),(27,49+j*8,119-j*3,.1)])
    hair(g,at,draw)


def hair(g,at,draw):
    w=g.w
    rng=random.Random(399 if w else 51)
    R=rng.uniform
    g.oval('hair','head',at(0,68,-24),(117,98,124),28,14)
    g.oval('hair','head',at(0,-13,-82),(99,111,74),20,10)
    def lock(path,b,i,front=(0,0,1),flat=.55):
        def weights(t,p):return mix('head',b,clamp((t-.15)*1.55))
        draw(('hair','dark','hair','lock','hair')[i%5],weights,path,ratio=flat,n=9,steps=5 if path[1][3]>10 else 3,
             out=front,stripe='glint' if i%4==0 else 'lock')
    # Separate swept clumps, strands crossing the part, and flying ends.
    for s in (-1,1):
        group='locksL' if s==1 else 'locksR'
        for j in range(19):
            u=j/18
            x=s*(10+u*89)
            z=112-61*u*u
            q=R(-15,15)
            if w:
                path=[(x,84-66*u*u,z,10),(x*.77-5,108-23*u,z+9,13),
                      (x*.93-27,145-38*u,z-26,20),(x-49,144-53*u,z-98,9),
                      (x-85,112-68*u,z-157,.3)]
            else:
                path=[(x*.16,86+29*u,105-139*u,12),(s*(42+44*u),126+25*u+q*.82,119-140*u,16),
                      (s*(88+29*u),78+28*u+q,102-185*u,22),
                      (s*(99+49*u+q),21+q*2,54-181*u,13),
                      (s*(149+q*2),-17+q,23-196*u,.2)]
            lock(path,group,j+(s+1))
        for j in range(13):
            u=j/12;d=R(-15,17)
            path=[(s*(78+26*u),64+d,60-167*u,13),
                  (s*(104+14*u),26+d,49-166*u,14),
                  (s*(104+16*u),-6+d,15-161*u,13),
                  (s*(106+23*u+d),-50+2*d,-16-155*u,7),
                  (s*(102+20*u+2*d),-104+d,-49-159*u,.12)]
            lock(path,group if j<7 else 'nape',j)
        for j in range(7):
            a=R(5,39); tip=R(5,63)
            lock([(a*s,111,102,9),(s*(a+15),104,126,8),(s*(a+41),69,128,6),
                  (s*(a+33),tip,126,.2)],'fringe',j)
        for j in range(9):
            v=j/8
            lock([(s*22,152,-32,12),(s*(32+52*v),113,-112,22),(s*(11+81*v),34,-149,24),
                  (s*(21+82*v),-45,-156,18),(s*(13+99*v),-119+R(-19,16),-162,.3)],
                 'nape',j,(0,0,-1))
        # Tapered flyaways break the contour, crossing the larger locks.
        for j in range(43):
            u=R(0,1)
            x=s*R(42,97)
            z=R(-142,66)
            d=R(0,42)
            path=[(x*.48,143-u*54,z,2),(x,144-u*64+d*.6,z+R(12,51),R(3,8)),
                  (s*(109+d),84-u*61,z+R(5,31),R(2,6)),
                  (s*(124+d),46-u*109,z-21,2),(s*R(116,193),19-u*142,z-85,.12)]
            if w:
                path=[(s*88,38,33,3),(s*108,17,31,4),
                      (s*(112+d),-17+34*u,6-42*u,3),(s*(101+d),-44-u*12,-32,2),
                      (s*(128+d),-49-u*61,-69,.13)]
            lock(path,group,j)
    if not w:return
    # The waitress's high swept ponytail and the knotted, split red scarf.
    g.bone('ponytail','head',at(-48,141,-70),at(-162,52,-138))
    g.bone('ribbons','head',at(103,103,46),at(193,81,8))
    for j in range(41):
        a=TAU*j/41
        wave=R(-38,38)
        lock([(-40,136,-88,12),(-142+36*sin(a),177+43*cos(a)+wave*.54,-100+46*sin(a),22),
              (-197+62*sin(a),123+67*cos(a)+wave*.75,-125+68*sin(a),32),
              (-196+63*sin(a)+wave,44+58*cos(a),-159+70*sin(a),27),
              (-220+63*sin(a)+wave,-12+64*cos(a),-151+73*sin(a),19),
              (-174+71*sin(a),-83+wave+91*cos(a),-162+83*sin(a),.3)],
             'ponytail',j,(0,0,1),.7)
    for i in range(4):
        d=i*7
        draw('ribbon' if i!=1 else 'red','head',
             [(-115,7,-18,4),(-108,91+d,63-d,12),(-54,149+d,98-d,11),
              (29,155+d,77-d,10),(98,106+d,56-d,12),(115,12,-27,5)],ratio=.78,stripe='wine')
    g.oval('red','head',at(97,117,61),(24,21,20))
    for j in range(2):
        draw('ribbon','ribbons',[(102,120,63,10),(143,148-56*j,44,20),
             (184,132-63*j,14,15),(203,108-38*j,-29,11),(196+31*j,81-44*j,-70,.25)],
             ratio=.36,n=9,stripe='wine')
