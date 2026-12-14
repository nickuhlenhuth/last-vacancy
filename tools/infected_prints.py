"""Printed costume panels. x and y are coordinates on the undeformed rig."""
import numpy as np

INK = '151527'
PAPER = 'ffe6b6'
GOLD = 'faaa37'
RUST = 'c82c2e'
DENIM = '326b91'
SEA = '21bfc1'
PINK = 'ef3971'

# Dark, middle and highlight colors for the two lock textures.
HAIR = {
    'tourist': ('242637', 'd9c6a9', '9aa5aa'),
    'punk': ('280f22', 'ff4620', 'bd182b'),
    'rosie': ('100d1c', '514253', '344561'),
    'jogger': ('230e1b', 'd9652b', 'a33a22'),
}


def tourist(x, y, back, paint, line, disk):
    # A staggered repeat keeps the flowers full-size across the back.
    a = abs(x)
    paint(y > 0, '087c81')
    q = x + .26*y + (17 if back else 0)
    v = y - .17*x
    i, j = q%65 - 32, (v+np.floor(q/65)*24)%60-30
    r = np.hypot(i, j)
    angle = np.arctan2(j, i) + .4*np.floor(q/65)
    # Long split palm fronds behind a five-petal hibiscus.
    b = abs(i+j*.58)
    leaf = (b < 7.6*(1-(j/30)**2)) & (abs(j) < 29)
    paint(leaf, '99c879')
    paint(leaf & ((b < 1.5)|((j-b*.68)%5 < 1.2)), '105548')
    edge = 11 + 6*np.cos(5*angle) + 1.4*np.sin(13*angle)
    paint(r < edge+1.55, '063b49')
    paint(r < edge, 'ffe5ad')
    paint(r < edge-2, 'f96639')
    paint(r < edge*.42, 'b02b21')
    paint(r < 2.6, 'fff0a0')
    paint((a>96)&(y<704+.38*(a-128)), '12434b')
    paint((a>96)&(abs(y-701-.38*(a-128))<1.3), PAPER)
    if not back:
        paint(a<5, '08444e')
        paint(a<3.5, '379fa1')
        paint((abs(x-3)<.45)&(y%4<2), PAPER)
        line([(15,738),(54,740),(51,697),(35,689),(14,697),(15,738)], 1.1, '023a43')


def punk(x,y,back,paint,line,disk):
    a=abs(x)
    paint(y>0, '262233')
    # Deep armholes, diagonal zippers and a ripped-off sleeve binding.
    seam=y-764-.38*(a-102)
    paint((a>75)&(seam<9), '101121')
    paint((a>75)&(abs(seam-6)<1.1), '938797')
    if back:
        paint((a<63)&(abs(y-777+.18*a)<1.3), '978789')
        paint((a<63)&(abs(y-778+.18*a)<.6)&(x%4<2), INK)
    else:
        lapel=22+.19*(y-635)
        paint(a<lapel+6, '070c15')
        paint(a<lapel, '7b3766')
        paint(abs(a-lapel-3)<1.6,'747578')
        paint((abs(a-lapel-3)<1.7)&(y%4<1.6),PAPER)
        for s in [-1,1]:
            line([(40*s,627),(60*s,660)],3,INK)
            line([(40*s,627),(60*s,660)],1,'97959b')
    # Cracked sun and hand-drawn skull insignia. The larger back print
    # stays recognizable when seen through the rain at player distance.
    u=x/(1.52 if back else .95)
    v=(y-(702 if back else 705))/(1.52 if back else .95)
    r=np.hypot(u,v)
    paint(r<28, 'e64836')
    paint((r<27)&(v>4), 'ff9043')
    paint((r<28)&(v%6<1.4), '752548')
    for s in [-1,1]:
        flash=[(s*37,739),(s*25,704),(s*38,709),(s*28,677)]
        if back:
            line([(p*1.47,q) for p,q in flash],3,GOLD)
    for k,c in [(2,INK),(0,PAPER)]:
        paint(((u/(18+k))**2+((v-6)/(15+k))**2<1) |
              ((abs(u)<14+k)&(abs(v+2)<9+k)) |
              ((abs(u)<9+k)&(abs(v+12)<6+k)),c)
    paint(((abs(u)-8)/6)**2+((v-3-.24*abs(u))/5)**2<1,INK)
    paint((abs(u)<3.3)&(v<0)&(v>-7)&(abs(u)<-v*.55), INK)
    paint((abs(u)<8)&(abs(v+15)<4)&((u+1)%5<1.65),INK)


def rosie(x,y,back,paint,line,disk):
    a=abs(x)
    paint(y>0, 'f6e0ab')
    paint(((y+.1*x)%14)<3, 'aa352b')
    seam = y-717-.38*(a-111)
    paint((a>82)&(seam<17), RUST)
    paint((a>82)&(abs(seam-5)<1.8), PAPER)
    # Crossed shoulder straps form a diamond on the back. Cinch the bib
    # below the arms to leave the printed cotton shirt visible at the sides.
    strap = abs(a-abs((y-738)*.53)) if back else abs(a-43-.12*(y-755))
    top = 709 if back else 746
    edge = a-53-.0031*(top-y)**2
    for margin,c in [(3,INK),(1,'6695aa'),(0,DENIM)]:
        paint(((edge<margin)&(y<top+margin)&(a<84)) |
              ((strap<10+margin)&(y>678)&(a<83)),c)
    paint((abs(strap-7.3)<.65)&(y%4<2.6)&(y>top), 'f6b764')
    paint((a<76)&(abs(y-609)<1.3), INK)
    if not back:
        for w,c in [(3,INK),(1.5,'bc9560'),(.65,DENIM)]:
            paint((a<35+w)&(y>656+.4*a-w)&(y<718+w),c)
        paint((a<35)&(abs(y-712)<1.5),INK)
        paint((a<22)&(abs(y-694)<7),'ac362c')
        paint((a<17)&(abs(y-694)<1.5),PAPER)
        for s in [-1,1]:
            disk(30*s,712,2.5,GOLD)


def jogger(x,y,back,paint,line,disk):
    a=abs(x)
    paint(y>0, PINK)
    stripe=y-690-.52*np.minimum(a,86) + .83*np.maximum(a-86,0)
    paint(stripe>0, '48275c')
    paint(stripe>21, SEA)
    paint(stripe>56, 'be2154')
    for d in [-3,13,55]:
        paint(abs(stripe-d)<2.3,PAPER)
    arm=a>105
    paint(arm & (y<684),'d62763')
    paint(arm & (abs(y-678)<7),'542b5c')
    paint(arm & (abs(y-667)<3),PAPER)
    cuff=y-558-.3*(a-197)
    paint((arm & (cuff<24)) | (~arm & (y<610)), '392442')
    paint((arm & (abs(cuff-14)<4)) | (~arm & (abs(y-602)<3)), SEA)
    paint((a<51)&(y>797+.62*a), '33213f')
    if not back:
        paint(a<6,'9a2053')
        paint(a<3.1,'39243d')
        paint((a<1.6)&(y%3<1.55),PAPER)
        for s in [-1,1]:
            line([(s*36,632),(s*58,660)],4,'8e214c')
            line([(s*36,634),(s*58,662)],1.3,PAPER)
        for k in range(3):
            line([(25+10*k,747),(31+10*k,757)],2.3,PAPER)


PATTERNS = {'tourist':tourist, 'punk':punk, 'rosie':rosie, 'jogger':jogger}


def bottoms(look,x,y,paint):
    a=abs(x)
    if look=='tourist':
        paint(y>0,'cd9e62')
        paint((a>64)&(y<518)&(y>409),'a7784d')
        paint((a>64)&(abs(y-495+.32*abs(a-91))<3),'563625')
        paint((a>67)&(abs(y-498+.32*abs(a-91))<1)&(x%6<4),PAPER)
        paint((a>78)&(abs(y-500)<3), '62432a')
        paint(y<386, '8e5830')
        paint(abs(y-384)<1.5, PAPER)
    elif look=='punk':
        paint(y>0, '383446')
        paint(abs(a-92)<5.5,'181422')
        paint(abs(a-92)<4.2,'b82e33')
        # Roughly horizontal abrasions that follow the knees.
        for cx,cy,w in [(-61,343,31),(-64,326,25),(66,318,29),(60,412,18)]:
            r=abs(y-cy-2*np.sin(x*.45)-.21*(x-cx))
            paint((abs(x-cx)+1.7*r<w)&(r<5), 'a4988f')
            paint((abs(x-cx)+1.6*r<w-4)&(r<3), '140f1f')
        paint(y<144, '231c27')
        paint(abs(y-140)<3, '7a5349')
    elif look=='rosie':
        paint(y>0,DENIM)
        paint(abs(a-97)<4.6, '1a394c')
        paint((abs(a-94)<.76)&(y%6<4),'dba552')
        paint((abs(a-50)<25)&(abs(y-582+a*.67)<2), INK)
        d=abs(y-327+.2*x)
        paint((abs(x-60)<26)&(d<30), '203c5c')
        paint(((abs(abs(x-60)-23)<1)&(d<26)&(y%5<3)) |
              ((abs(x-60)<23)&(abs(d-26)<1)&(x%5<3)), 'e6b873')
        paint(y<99,'729aaa')
        paint(abs(y-99)<3, '173047')
    elif look=='jogger':
        paint(y>0,'39264e')
        edge=y-459-.38*np.maximum(a-68,0)
        paint((edge<13)|(a>93), PINK)
        paint((abs(edge-13)<2.1)|(abs(a-94)<2.5),PAPER)
        paint(y>568,'55254b')
        paint((y>571)&(y<580),SEA)
        paint(y<300,SEA)
        paint((y<300)&(y%14<3),'15939e')
        paint((y<300)&(abs(y-171)<6),PINK)
        paint((y<300)&(abs(y-158)<4),PAPER)
        paint((y<300)&(y<97),'472846')
