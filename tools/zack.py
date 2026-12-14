"""Build Zack from a copy of Nick's packed second rig. Blender 5.3."""
from pathlib import Path
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from survivor_skin import open_copy, paint_skin, export, ramp, satchel, smooth, auburn, ginger_blond

body, surface, node = open_copy('Zack')
mesh = body.data
mesh.name = 'Zack • speedway jacket'
mesh.materials[0].name = 'Zack • enamel blue, vermilion and ecru'
points, sleeve = surface[:,:3], surface[:,3]

def pigment(sample,base):
    x,y,z,arm = sample.T
    r,g,b = base.T
    ax = abs(x)
    col = base.copy()
    def ink(mask,rgb):
        m = np.asarray(mask)[:,None]
        col[:] += m * (rgb-col)
    def rgb(a,b,c):
        return np.column_stack((a,b,c))
    # Preserve the value structure, ink, wrinkles and seam relief of the
    # canvas while separating the lining, satchel and its webbing.
    sleeve = arm>.48
    # The back of the collar rises up the nape. Follow the fold down
    # towards the lapels and leave the neck clear under the ears.
    collar = 1595 - 20*ramp(-43,5,z) - 34*ramp(4,49,z)
    opening = 43 + 27*ramp(1482,1562,y)
    radius = np.hypot(x,np.minimum(z+6,0))
    outer = (y>968) & (y<collar) & ((y<1445)|(radius>opening))
    # The forearm also drives exposed skin under the slanted cuff. Keep
    # the hand paint shared by both thumb UVs clear of the navy trim.
    thumb = (ax>430) & (y<978) & (z>22)
    outer &= ~((ax>375)&(y<1000)&((arm<.55)|thumb))
    coat = (y>932) & (ax<205) & (y<1000)
    outer |= coat & (r-b>.07)
    tee = (ax<79)&(z>38)&(y<1524)&(y>946)&((b>.61*r)|(ax<22))
    fabric = outer & ~tee
    jeans = (y>168)&(y<978)&(ax<275)&~outer
    ink(jeans, rgb(.54*r,.87*g,1.16*b+.032))
    k = r*.77+g*.23
    ink(fabric, rgb(.14*k+.04*g,1.23*k,1.37*k+.025))
    shade = np.clip(.27+k*1.7,0,1.1)[:,None]
    cream = shade * [.99,.90,.71]
    scarlet = shade * [1,.28,.085]
    midnight = shade * [.035,.079,.14]
    ink(fabric & (y>collar-8),midnight)
    # Fitted ecru shoulders and twin race stripes wrapping both arms.
    along = (1418-y)*.91+(ax-197)*.414
    panel = y-(1352+.21*ax)
    bib = fabric & ~sleeve & ((z<0)|(ax>110))
    yoke = bib & (panel>0) & (y<1458)
    ink(yoke, cream)
    ink(bib & (abs(panel+11)<5),scarlet)
    armcloth = outer & sleeve
    ink(armcloth & (along<54) & (y<1458), cream)
    ink(armcloth & (along>92) & (along<158),midnight)
    ink(armcloth & (along>96) & (along<134),scarlet)
    ink(armcloth & (along>141) & (along<153),cream)
    # Rib-knit waist and cuffs with a thin orange welt.
    cuff = (y-959)*.845-(ax-414)*.534
    ink(sleeve & (cuff>0) & (cuff<58),midnight)
    band = np.where(sleeve,cuff,y-941)
    hem = fabric & (band<48)
    ink(hem,midnight)
    ink(hem & (abs(band-27)<5),scarlet)
    ink(hem & (abs(band-15)<3),cream)
    # A winged lightning patch on the back, repeated at lapel scale.
    def badge(cx,cy,size,zone):
        u,v = (x-cx)/size,(y-cy)/size
        radius = np.hypot(u,v)
        for j in range(3):
            bar = v-.16*abs(u)+j*.25
            ink(zone & (abs(u)>.62) & (abs(u)<1.67-.23*j) & (abs(bar)<.083),cream)
        ink(zone & (radius<.90), midnight)
        ink(zone & (radius<.815), cream)
        ink(zone & (radius<.743), scarlet)
        ink(zone & (radius<.64), midnight)
        upper = (u>-.45+.62*v) & (u<.23+.41*v) & (v>-.12) & (v<.72)
        lower = (u<.44+.98*v) & (u>-.12+.24*v) & (v<.105) & (v>-.76)
        ink(zone & (upper|lower), cream)
    badge(6,1234,89,(z<-55)&~sleeve)
    badge(120,1302,31,(z>29)&~sleeve)
    # Work in the bind pose so the auburn locks and whiskers follow
    # the original ink. Keep dark roots, warm tips and a deeper beard.
    if y.max()>1535:
        tone = .72*r + .28*g
        def honey(t, strength):
            # Warm the highlights on the waves and keep the roots auburn.
            warm = auburn(t)
            tips = ginger_blond(t)*[1.,1.16,1.08]
            amount = strength*ramp(.045,.29,t)
            return warm + amount[:,None]*(tips-warm)
        locks = ramp(.265,.118,r-g)*ramp(.67,.43,r)
        crown = ramp(1701,1718,y)
        temple = ramp(59,72,ax)*ramp(1621,1650,y)*ramp(64,34,z)
        nape = ramp(-16,-48,z)*ramp(1588,1620,y)
        hair = np.maximum(crown,np.maximum(temple,nape))
        hair *= np.maximum(locks,ramp(1725,1736,y))
        # Soften the strongest highlights to preserve the ink on each wave.
        value = tone*(.63+.42*ramp(1674,1754,y))
        value *= 1-.24*ramp(.13,.46,value)
        ink(hair, honey(value,.55))
        # Trace the beard from the sideburn to the tip of the chin.
        cheek = 1595 + .010*(x+4)**2
        jaw = ramp(1538,1549,y)*ramp(16,39,z)*ramp(cheek+10,cheek-2,y)
        moustache = ramp(1619,1607,y)*ramp(1593,1601,y)*ramp(40,21,ax)*ramp(87,101,z)
        lips = ramp(31,18,abs(x+3))*ramp(12,5,abs(y-1590))
        beard = np.maximum(jaw,moustache)*(1-lips)*locks
        # Slightly denser roots below the mouth. Keep the warm tips
        # and fade back to the original colour along the moustache.
        fullness = ramp(1602,1574,y)
        ink((.89+.06*fullness)*beard, honey(tone*(.49-.025*fullness),.24))
        # Follow the asymmetry of the original brows and avoid the lashes.
        u = abs(x+5)
        arch = np.where(x>0,1669.5,1667.8)+.14*(u-17)
        brow = ramp(9,17,u)*ramp(60,52,u)*ramp(6,2,abs(y-arch))*ramp(58,76,z)
        ink(brow*ramp(.44,.17,r), honey(.071+.52*tone,.28))
        # The left socket shares the right iris UVs. Reconstruct both in
        # the same frame, preserving the upper lid and a dark pupil.
        dx = u-32.1
        dy = np.where(x>0,y-1662.6,(y-1661.07)/.95)
        radius = np.hypot(dx,dy)
        iris = ramp(5.9,4.9,radius)*ramp(3.1,1.1,dy)*ramp(68,81,z)
        value = (.25-.023*dy+.28*tone)*ramp(1.5,2.8,radius)*ramp(5.25,4.3,radius)
        glint = .78*ramp(1.5,.46,np.hypot(dx+.96,dy-.6))
        ink(iris, rgb(.013+.95*value+glint,.014+.97*value+glint,.016+.99*value+glint))
    # Preserve the original leather, stitching and hardware across every
    # paint pass, including the yoke, arm stripes and the winged badge.
    leather = satchel(sample)
    col[leather] = base[leather]
    return np.clip(col,0,1)

paint_skin(body, surface, node, pigment, 'Zack Speedway')

# Shape the beard, jacket and cuffs on the continuous skinned mesh.
for v in mesh.vertices:
    x,y,z = points[v.index].tolist()
    ax = abs(x)
    if 1538<y<1620 and z>29:
        # Follow the curved jaw from chin to ear in rest millimetres.
        # Leave the lips, throat and collar at their original positions.
        side = min(60,abs(x+4))**2
        jaw = smooth(65,91,z+.010*side)*smooth(29,51,z)
        jaw *= smooth(1585,1559,y-.007*side)*smooth(74,62,abs(x+4))
        jaw *= smooth(1538,1543,y)*max(smooth(49,76,z),smooth(1550,1574,y))
        v.co.z -= .0045*jaw*smooth(49,96,z)
        v.co.y -= .0022*jaw*smooth(39,100,z)
        v.co.x += .0019*jaw*max(-1,min(1,(x+4)/44))
    if 920<y<1160 and ax<199 and z>-124:
        band = smooth(928,965,y)*smooth(1040,979,y)
        fold = smooth(967,1015,y)*smooth(1130,1019,y)
        v.co.x *= 1+.047*fold-.046*band
        v.co.y *= 1+.069*fold-.05*band
    if sleeve[v.index]>.72:
        d = (y-959)*.845-(ax-414)*.534
        roll = smooth(0,38,d)*smooth(122,56,d)
        v.co.y += (v.co.y+.024)*.08*roll
export(body)
