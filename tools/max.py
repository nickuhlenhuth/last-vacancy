"""Max's jaw, hair and letter jacket on the packed Nick-v2 rig. Blender 5.3."""
from pathlib import Path
import sys
import numpy as np
from math import sqrt

sys.path.insert(0, str(Path(__file__).resolve().parent))
from survivor_skin import open_copy, paint_skin, export, ramp, satchel, smooth

body, surface, node = open_copy('Max')
mesh = body.data
mesh.name = 'Max • letter jacket and chinstrap'
mesh.materials[0].name = 'Max • cardinal wool, cream sleeves, auburn hair'

def mustache(x,y,z,feather):
    # The mouth is 4 mm off the rig centerline. Arch just under the nose,
    # round the corners and keep the two drops vertical into the jaw band.
    u = abs(x+4)
    top = 1607 - 2.3*ramp(8,0,u) - 11*ramp(12,42,u)
    bottom = 1596 - 4*ramp(16,30,u)
    # Blend only the corners. The inner edge widens slightly at the jaw.
    def rounded_min(a,b,radius):
        return np.minimum(a,b)-np.maximum(0,radius-abs(a-b))**2/(4*radius)
    outer = rounded_min(top-y,38.5-u,10)
    inner = rounded_min(bottom-y,28-u-2*ramp(1575,1566,y),6)
    edge = np.minimum(np.minimum(outer,-inner),y-1562)
    edge += .42*np.sin(1.9*u+.47*y)+.24*np.cos(1.1*u-.84*y)
    return ramp(-feather,feather,edge)*ramp(78,88,z)

def pigment(sample,base):
    x,y,z,arm = sample.T
    r,g,b = base.T
    ax = abs(x)
    col = base.copy()
    def ink(mask,rgb):
        col[:] += np.asarray(mask)[:,None]*(rgb-col)
    rgb = lambda *c: np.column_stack(c)
    # Register the side panels to the folded armholes, keeping the fingers,
    # exposed wrist, shirt opening and leather strap on their own islands.
    collar = 1595 - 20*ramp(-43,5,z) - 34*ramp(4,49,z)
    opening = 43 + 27*ramp(1482,1562,y)
    radius = np.hypot(x,np.minimum(z+6,0))
    coat = (y>968) & (y<collar) & ((y<1445)|(radius>opening))
    thumb = (ax>430)&(y<978)&(z>22)
    coat &= ~((ax>375)&(y<1000)&((arm<.55)|thumb))
    coat |= (y>932)&(ax<205)&(y<1000)&(r-b>.07)
    tee = (ax<79)&(z>38)&(y<1524)&(y>946)&((b>.61*r)|((ax<22)&(y<1460)))
    fabric = coat & ~tee
    sleeve = fabric & (arm>.50)
    jeans = (y>168)&(y<978)&(ax<275)&~coat
    ink(jeans,rgb(.65*r,.78*g,1.07*b+.02))
    ink(tee,rgb(.19*r,.22*g,.34*b))
    k = .74*r+.26*g
    cloth = np.clip(.065+1.95*k,0,1.17)[:,None]
    bone = cloth * [1.,.845,.62]
    gold = cloth * [1.,.54,.07]
    navy = cloth * [.043,.053,.09]
    red = rgb(1.58*k+.023,.135*k,.165*k+.009)
    ink(fabric,red)
    ink(sleeve,bone)
    # The collar, waistband and both cuffs share ribbing and gold piping.
    cuff = (y-959)*.845-(ax-414)*.534
    hem = np.where(sleeve,cuff,y-941)
    knit = fabric & (hem<58)
    rib = np.where(sleeve,(ax+z)*.86,x)
    ink(knit,navy)
    ink(knit & (abs(hem-29)<12),red)
    ink(knit & (abs(hem-29)<6),bone)
    ink(knit & (abs(hem-49)<2),gold)
    col[knit] *= (1+.085*np.sin(1.36*rib[knit]))[:,None]
    neck = fabric & (y>1442) & (radius<111)
    ink(neck,navy)
    ink(neck & (y>collar-10),red)
    ink(neck & (y>collar-6),bone)
    # Twin sleeve rings and dark armhole welt.
    down = (1418-y)*.91+(ax-197)*.414
    ink(sleeve&(down>86)&(down<163),navy)
    ink(sleeve&(down>92)&(down<157),red)
    ink(sleeve&(abs(down-126)<11),bone)
    ink(sleeve&(abs(down-126)<4),gold)
    ink(fabric&(abs(arm-.5)<.05),navy)
    ink(fabric&(abs(arm-.5)<.017),gold)
    # Varsity block M. Recessed navy edge, gold braid, raised cream felt.
    def letter(cx,cy,size,zone):
        u,v = abs(x-cx)/size,(y-cy)/size
        stems = np.maximum(abs(u-.73)-.165,abs(v)-.96)
        slab = np.maximum(abs(u-.73)-.32,abs(abs(v)-.83)-.14)
        center = np.maximum(abs(v-1.28*u+.17)-.256,np.maximum(u-.69,v-.96))
        d = np.minimum(stems,np.minimum(slab,center))
        ink(zone&(d<.152),navy)
        ink(zone&(d<.096),gold)
        ink(zone&(d<.058),navy)
        ink(zone&(d<.008),bone)
    letter(0,1244,97,(z<-60)&fabric&~sleeve)
    letter(119,1322,35,(z>34)&fabric&~sleeve)
    # A gold star above the back letter, cut out in a second, darker border.
    u,v=x,y-1399
    star=np.hypot(u,v)/(1+.34*np.cos(5*np.arctan2(u,v)))
    ink((z<-55)&(star<29),navy)
    ink((z<-55)&(star<23),gold)
    leather = satchel(sample)
    col[leather] = base[leather]*[1.,1.04,.78]
    if y.max()<1535:
        return np.clip(col,0,1)

    # Zack's warm highlights in a deeper auburn. Keep the naturally darker
    # roots, printed waves, brows and the soft transition at the temples.
    tone = .72*r+.28*g
    def auburn(t):
        return rgb(.035+2.21*t,.013+1.12*t,.007+.46*t+.40*t*t)
    locks = ramp(.265,.118,r-g)*ramp(.67,.43,r)
    temple = ramp(59,72,ax)*ramp(1621,1650,y)*ramp(64,34,z)
    nape = ramp(-16,-48,z)*ramp(1588,1620,y)
    hair = np.maximum(ramp(1701,1718,y),np.maximum(temple,nape))
    hair *= np.maximum(locks,ramp(1725,1736,y))
    # Short, closely clipped grain replaces the long highlights on the quiff.
    grain = np.sin(1.3*x+.8*z+.4*y)*np.cos(1.12*y-.95*z)
    crop = ramp(1680,1724,y)
    value = (.032+.49*tone)*(1-.43*crop) + crop*(.058+.025*grain)
    ink(hair,auburn(value))
    u = abs(x+5)
    arch = np.where(x>0,1669.5,1667.8)+.14*(u-17)
    brow = ramp(9,17,u)*ramp(60,52,u)*ramp(6,2,abs(y-arch))*ramp(58,76,z)
    ink(brow*ramp(.44,.17,r),auburn(.075+.5*tone))
    # Deep hazel, retaining the ink rim and the glint on both shared irises.
    dx = u-32.1
    dy = np.where(x>0,y-1662.6,(y-1661.07)/.95)
    iris = np.hypot(dx,dy)
    iris_color = (.22-.025*dy+.24*tone)*ramp(1.4,2.8,iris)*ramp(5.2,4.2,iris)
    glint = .77*ramp(1.5,.46,np.hypot(dx+.96,dy-.6))
    ink(ramp(5.9,4.9,iris)*ramp(3.1,1.1,dy)*ramp(68,81,z),
        rgb(.017+.87*iris_color+glint,.02+iris_color+glint,.014+.51*iris_color+glint))

    # Repaint the bare planes, including the upper lip. Do not simply
    # brighten the old beard: that leaves the stippled follicles visible.
    jaw = np.interp(z,[10,20,27,37,54,72,90,110],[1647,1642,1620,1602,1589,1580,1571,1565])
    # Feather upwards into the unshaven base well above the old beard
    # line. The temple follows the ear, then bends out under the eye.
    side = ramp(21,34,z)*ramp(1539,1552,y)
    top = 1662 - 29*ramp(47,102,z)
    area = side*ramp(top,top-24,y)*ramp(35,50,ax+np.maximum(z-55,0))
    area = np.maximum(area,ramp(64,90,z)*ramp(1540,1551,y)*ramp(1624,1612,y))
    lip = ramp(36,23,u)*ramp(11,5,abs(y-1590))*ramp(91,104,z)
    nostril = ramp(1606,1613,y)*ramp(28,21,u)*ramp(96,109,z)
    shave = area*(1-lip)*(1-nostril)
    light = .595+.165*ramp(27,90,z)+.09*ramp(1572,1637,y)-.037*ramp(48,69,ax)
    light += .048*ramp(25,50,z)*ramp(85,63,z)*ramp(1597,1622,y)
    light -= .08*ramp(1595,1604,y)*ramp(31,9,u)*ramp(1612,1605,y)
    light -= .10*ramp(14,1,abs(y-1579))*ramp(29,10,u)
    light -= .085*ramp(9,0,abs(y-1590))*ramp(15,1,abs(u-32))
    light += .055*(r-.45)+.016*np.sin(x*.73+.85*y)*np.cos(.89*z)+.008*np.sin(.48*z-.31*y)
    skin = rgb(light, .635*light-.052, .417*light-.064)
    ink(shave,skin)
    # Narrow continuous chinstrap, trimmed to the angular lower edge.
    edge = jaw-y+.7*np.sin(1.1*x+.37*z)
    band = ramp(-1.5,1.5,edge)*ramp(1540,1546,y)*ramp(10,21,z)
    band *= ramp(16,33,z + .48*ax-14)
    whiskers = .023+.56*tone+.018*np.sin(1.31*y+.44*x+.6*z)
    ink(band,auburn(whiskers*.73))
    # Brush outwards over the upper lip, turning down beside the mouth.
    # Match the chinstrap at the join without carrying stubble onto the cheeks.
    sweep = abs(x+4)+.63*(y-1601)*ramp(34,16,abs(x+4))
    grain = .018*np.sin(1.54*sweep+.3*y)+.011*np.cos(2.37*sweep-.2*y)
    hair = .052+.155*tone+grain+.022*ramp(1595,1604,y)
    ink(mustache(x,y,z,1.7)*(1-band),auburn(hair))
    return np.clip(col,0,1)

paint_skin(body,surface,node,pigment)
relief = mustache(*surface[:,:3].T,4.5)
for v in mesh.vertices:
    x,y,z,arm = surface[v.index].tolist()
    ax=abs(x)
    # Compress the pompadour radially around the skull. A small amount of
    # the original relief survives at the crown, with a taper above the ears.
    if y>1679:
        dx,dy,dz=x-1.5,y-1681,z-6
        radius=sqrt((dx/76)**2+(dy/97)**2+(dz/107)**2)
        fade=smooth(1679,1726,y)*smooth(.945,1.06,radius)
        scale=1+.92*fade*(1/max(.94,radius)-1)
        v.co.x = .001*(dx*scale+1.5)
        v.co.z = .001*(dy*scale+1681)
        v.co.y = -.001*(dz*scale+6)
        v.co.y -= .009*smooth(-51,-86,z)*smooth(1679,1695,y)*smooth(1744,1705,y)
    # Flatten the volume of the shaved cheeks and give the strap a small
    # raised lip. Taper the adjustment before the mouth and ear lobes.
    if 1541<y<1643 and z>18:
        edge=1565+.010*min(63,abs(x+4))**2
        jaw=smooth(1541,1551,y)*smooth(18,41,z)*smooth(1643,1605,y)
        cheek=smooth(26,52,ax)*smooth(edge-3,edge+8,y)
        ridge=smooth(11,3,abs(y-edge+3))
        v.co.x += .001*jaw*(.55*ridge-1.1*cheek)*max(-1,min(1,(x+4)/45))
        v.co.y -= .0015*ridge*jaw*smooth(44,96,z)
        v.co.z -= .0015*jaw*smooth(edge+2,edge-9,y)
        # Lift the trimmed hair off the upper lip, tapering into the
        # existing chinstrap relief. Keep the lip line and nostrils clear.
        tuft = relief[v.index]*smooth(1566,1576,y)
        v.co.y -= .0019*tuft
        v.co.x += .0009*tuft*(x+4)/33
    # Puff the shoulders, stack the wool above a close ribbed waistband
    # and pinch the cuffs back in before the hand weights begin.
    if 920<y<1190 and ax<202 and z>-122:
        band=smooth(932,955,y)*smooth(1005,990,y)
        fold=smooth(983,1019,y)*smooth(1180,1032,y)
        v.co.x *= 1+.072*fold-.067*band
        v.co.y *= 1+.092*fold-.06*band
    if arm>.55:
        d=(y-959)*.845-(ax-414)*.534
        roll=smooth(0,30,d)*smooth(144,75,d)
        puff=smooth(1180,1400,y)*smooth(.55,.95,arm)
        v.co.y += (v.co.y+.024)*(.15*roll+.104*puff)
        v.co.z += .011*puff
        v.co.x += .009*puff*(1 if x>0 else -1)
# Soften the lighting across the original beard ridge on both cheeks.
# Blend the normals into a continuous cheek plane in the bind pose.
mesh.update()
normals = np.array([v.normal[:] for v in mesh.vertices])
x,y,z = surface[:,:3].T
weight = ramp(26,49,abs(x+4))*ramp(26,46,z)*ramp(1652,1634,y)
weight *= ramp(1578,1603,y)*ramp(104,81,z)
plane = np.column_stack(((x+4)/65,-(z-12)/94,(y-1613)/205))
plane /= np.maximum(.001,np.linalg.norm(plane,axis=1))[:,None]
normals += .88*weight[:,None]*(plane-normals)
normals /= np.maximum(.001,np.linalg.norm(normals,axis=1))[:,None]
mesh.normals_split_custom_set_from_vertices(normals.tolist())
export(body)
