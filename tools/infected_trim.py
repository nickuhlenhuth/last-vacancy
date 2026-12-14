"""Raised clothing details on the fitted rigs."""
from math import sin,cos,pi
from mathutils import Vector

TAU=2*pi
GOLD='ffbf50'
BRASS='bd7333'
STEEL='bfd2ce'
INK='121122'


def fittings(look,point,join,tube,front,section,polys):
    def snap(x,y,c=GOLD,r=4,offset=2):
        p=front(x,y,offset)
        tube([p,p+Vector((0,0,1.4)),p+Vector((0,0,3.2))],[r,r*.94,r*.58],c,1,(0,1,0),10)

    def ribbon(path,width,col,edge,offset):
        # Sample slowly varying panel positions directly on the fitted shirt.
        prev=None
        for x,y in path:
            row=[point(front(x+t*width,y,offset+d),c)
                 for t,d,c in [(-1,0,INK),(-.86,1,edge),(-.74,2,col),
                                (.74,2,col),(.86,1,edge),(1,0,INK)]]
            if prev: join(prev,row,False)
            prev=row

    if look=='tourist':
        section('Camera straps')
        for s in [-1,1]:
            ribbon([(s*(33+8*sin(i*pi/22)),832-7*i) for i in range(22)],
                   4,'552b20','ba8c52',6)
        section('Camera')
        # A stepped box and concentric lens hood mounted on the mid-spine.
        def body(x,y,z,width,height,depth,color):
            prev=None
            for dz,b,q in [(-depth/2,2,.46),(-depth/2+1,0,.64),(depth/2-1,0,.94),(depth/2,1,1)]:
                w,h=width/2-b,height/2-min(.7,b)
                row=[point((x+i,y+j,z+dz),color,q if j>0 else q*.83)
                     for i,j in [(-w+2,h),(w-2,h),(w,h-1),(w,-h+1),(w-2,-h),(-w+2,-h),(-w,-h+1),(-w,h-1)]]
                if prev: join(prev,row)
                if dz in (-depth/2,depth/2):
                    polys.append(tuple(row))
                prev=row
        body(0,662,86,80,46,30,'241d25')
        body(0,678,87,82,13,33,'d3c79e')
        body(0,642,87,81,6,31,'877769')
        body(-23,686,85,13,6,14,'493941')
        body(24,678,104,16,8,5,INK)
        body(-26,675,104,13,6,5,'c93312')
        for z,r,c in [(101,21,INK),(104,18,STEEL),(106,17,'2d2633'),(112,17,INK),
                      (115,16,'887b67'),(117,14,'242334'),(118,10,'257789'),(119,7,'1b3349')]:
            tube([(0,660,z-3),(0,660,z)],r,c,1,(0,1,0),24)
        tube([(3,665,119),(3,665,120)],2.4,'fdf5ca',1,(0,1,0))
    if look=='punk':
        section('Studs')
        for s in [-1,1]:
            path=[(s*(27+2.1*i),632+i*11) for i in range(17)]
            ribbon(path,6,'262436','777185',3)
            for i,(x,y) in enumerate(path[1::2]):
                snap(x,y,STEEL,3.2,5)
            for i in range(3):
                snap(s*(63+i*8),798-3*i,STEEL,3)
        # Two pins on the right lapel.
        snap(-59,737,'fa472b',8)
        snap(-63,720,'f4c870',6)
        section('Belt studs')
        for s in [-1,1]:
            for x in (18,26,48,56,65):
                snap(s*x,585,STEEL,2.7,6)
    if look=='rosie':
        section('Bib and brass')
        for s in [-1,1]:
            ribbon([(s*(53-.12*i*6),827-6*i) for i in range(17)],10,'437ea0','efb366',2)
            x=44*s
            tube([front(x+u,759+v,7) for u,v in [(-10,6),(10,6),(10,-6),(-10,-6),(-10,6)]],
                 2.15,GOLD)
            snap(x,736,GOLD,5.8,6)
            snap(s*30,710,BRASS,3)
            snap(s*58,604,GOLD,5)
        ribbon([(0,594-i*3) for i in range(6)],66,'376686','ce8f58',2)
        tube([front(x,744,3) for x in range(-51,52,3)],1.6,'a9c3bd')
    if look=='jogger':
        section('Zipper')
        tube([front(0,y,2.3) for y in range(593,810,5)],1.65,'f8b1c6')
        tube([front(0,794,6),front(0,777,9),front(0,770,9)],[4,5,4],GOLD)
        snap(0,789,INK,2.3,8)
        for s in (-1,1):
            tube([front(s*x,632+(x-36)*1.16,2) for x in range(36,59,2)],2.4,'682149')
