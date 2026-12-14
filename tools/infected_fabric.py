"""Screen-printed fabric panels for the fitted courtyard costumes.

Coordinates are in thousandths of figure height, measured on the rest pose.
Both shirt panels, leg panels and a palette for the modeled trims share one
1024 x 2048 strip. Keep UV seams away from the screen print.
"""
import numpy as np
import infected_prints as prints

PITCH = 2.85
PANEL = 768
NAVY = '15243a'
BONE = 'ffe4ab'
RED = 'b53225'
GOLD = 'e69b2e'


def rgb(col):
    return np.array(list(bytes.fromhex(col)), dtype=np.float32)


def layout(look):
    # The tracksuit runs all the way down the forearm.
    if look=='jogger': return 2.20, 534
    if look in prints.PATTERNS: return 2.62, 580
    return PITCH, 580


def panel(female, rear, look):
    rng = np.random.default_rng(319 + int(rear))
    v, u = np.indices((PANEL, 1024), dtype=np.float32)
    pitch, origin = layout(look)
    x, y = (u - 512) / pitch, (v - 30) / pitch + origin
    a = abs(x)
    img = np.empty((*u.shape, 3), dtype=np.float32)
    img[:] = rgb(GOLD if female else RED)

    def paint(mask, col):
        img[mask] = rgb(col)

    def line(points, radius, color):
        for (i,j), (k,l) in zip(points, points[1:]):
            t = np.clip(((x-i)*(k-i)+(y-j)*(l-j))/((k-i)**2+(l-j)**2),0,1)
            paint((x-i-t*(k-i))**2 + (y-j-t*(l-j))**2 <= radius**2, color)

    def disk(i,j,r,col):
        paint((x-i)**2 + (y-j)**2 < r*r, col)

    if look in prints.PATTERNS:
        prints.PATTERNS[look](x,y,rear,paint,line,disk)
    else:
        # Broad yoke, narrow piping, two ink colors on a faded cotton ground.
        if female:
            seam = 793 - .24*a
            paint((y>seam) | ((a>63+.15*(y-680)) & (a<91) & (y<736)), NAVY)
            paint((abs(y-seam+3)<1.3) | (abs(y-seam-4)<1.5), BONE)
            # Clipped corners on the varsity numerals. Draw the drop shadow,
            # outline and fill separately so the 13 reads on a moving torso.
            def digits(dx,dy,grow):
                h = y-(714 if rear else 703)-dy
                d = x-dx
                one = ((abs(d+19)<6+grow)&(abs(h)<43+grow)) | (
                    (abs(d+21)<15+grow)&(abs(h+38)<5+grow)) | (
                    (abs(d+28)<7+grow)&(h>21-grow)&(h<43+grow+(d+25)*.65))
                w = abs(d-18)
                block = (w<18+grow)&(abs(h)<43+grow)&(w+abs(h)<54+1.4*grow)
                three = block & ((abs(d-30)<6+grow)|(abs(h)<6+grow)|(abs(h)>31-grow))
                return one|three
            paint(digits(2,-3,3), '913c1b')
            paint(digits(0,0,3), NAVY)
            paint(digits(0,0,1.8), BONE)
            paint(digits(0,0,0), NAVY)
            for s in (-1,1):
                line([(s*6,770),(s*37,771),(s*46,777)],1.5,BONE)
        else:
            if rear:
                paint(y>785-.22*a,NAVY)
                paint((abs(y-785+.22*a)<1.7) & (a<85),BONE)
                # Winged electrical bolt on the back of the garage shirt.
                for n in range(3):
                    strip=(a>19)&(a<65-n*8)&(abs(y-722+n*11-.2*a)<4.8)
                    paint(strip,'621e1b')
                    paint(strip & (y>720-n*11+.2*a),BONE)
                for r,c in [(38,'631b18'),(36,BONE),(33,NAVY),(29,'8c3021'),(26,NAVY)]:
                    disk(0,716,r,c)
                line([(12,745),(-12,711),(10,720),(-12,686)],4.4,RED)
                line([(10,747),(-14,713),(8,722),(-14,688)],3.4,BONE)
            else:
                p = a-.113*(y-710)
                paint((p>43)&(p<67), '68211c')
                paint((p>45)&(p<64), BONE)
                paint((p>48)&(p<51), 'cd5132')
                paint((p>60)&(p<61), '714632')
                paint(y>809-.47*a,NAVY)
                paint(abs(y-809+.47*a)<1.7,BONE)
                paint(abs(x)<6,'78281b')
                paint(abs(x-1)<4, 'ca4835')
                paint((abs(x+2)<.7)&(y%4<2), 'f09869')
                # Embroidered oval with a hand-lettered name.
                for w,c in [(25,NAVY),(23,BONE),(21,RED),(20,BONE)]:
                    paint(((x+35)/w)**2+((y-747-.08*(x+35))/(w*.47))**2<1,c)
                for pts in [[(-48,742),(-41,753),(-40,742)],[(-46,745),(-39,746)],
                            [(-31,748),(-34,749),(-37,745),(-36,743),(-32,743),(-26,747),(-27,749),(-30,746),(-29,743),(-23,745)]]:
                    line(pts,.95,NAVY)
                paint((x>12)&(x<55)&(y>690+.32*abs(x-33))&(y<739), '691c19')
                paint((x>14)&(x<53)&(y>693+.32*abs(x-33))&(y<737), '92291e')
                paint((x>15)&(x<52)&(y>723+.15*abs(x-33))&(y<736), 'd04830')
                paint((x>15)&(x<52)&(abs(y-733)<.68)&(x%4<2.8), BONE)
                disk(33,729,3,NAVY)
                disk(33,730,1.7,BONE)

        # A continuous dark gusset wraps over the top and sides of the sleeve.
        if not female:
            paint((a>=78)&(y>774),NAVY)
            paint((a>=78)&(y>762)&(y<=774),RED)
        # Ribbed neck and rolled sleeves. These use the same cutting lines
        # as the raised lips on the skin, including a tilted upper arm seam.
        neck = (836 if rear else (789 if female else 780) + 1.12*a)-y
        if female:
            paint((neck<15)&(a<48),NAVY)
            paint((abs(neck-8)<1.65)&(a<48), BONE)
        else:
            paint((neck<6)&(a<38)&(y<795),'661819')
            paint(y>803,NAVY)
        cuff = y - (704 if female else 696) - .38*(a-(111 if female else 128))
        arm = a > (83 if female else 92)
        paint(arm & (cuff < (33 if female else 22)),NAVY)
        paint(arm & (abs(cuff-6)<1.3), BONE)
        paint(arm & (abs(cuff-16)<(3.9 if female else 2.3)), BONE if female else 'eb6342')
        if female:
            paint(arm & (abs(cuff-26)<2.4), BONE)

    # Large stress folds, scattered hatch, worn stencil and oxide flecks.
    q = y + .27*x + 1.8*np.sin(x*.092)
    for cy,cx,extent,k in [(609,-30,45,.19),(628,50,24,.21),(665,-66,14,.32),
                           (745,112,24,.19),(774,-108,24,.21),(650,-55,22,.16)]:
        f = q-cy
        r = np.clip(1-abs(x-cx)/extent,0,1)
        img *= (1-k*r*(abs(f)<3*r) + .11*r*(abs(f-4)<1.8*r))[...,None]
    noise = rng.normal(size=x.shape).astype('f')
    hatch = (np.sin((x+.55*y)*3.2) > .64) & (np.sin(.18*x+.14*y)+np.cos(.16*y)>1.14)
    worn = np.sin(.4*x-.15*y)+np.sin(.68*x+.83*y)+noise*1.5
    img *= (1+noise*.047 - .18*hatch - .22*(worn > 3.2) - .15*(a/180)**2)[...,None]
    for i,j in [(-57,769),(37,629),(107,734),(-75,609)]:
        for _ in range(48):
            X,Y=i+rng.normal()*10,j+rng.normal()*13
            r=rng.uniform(.3,2.3)**1.48
            p=int(512+pitch*X)
            t=int(30+pitch*(Y-origin))
            sl=np.s_[max(t-13,0):t+14,max(p-13,0):p+14]
            mask=(x[sl]-X)**2+(y[sl]-Y)**2 < r*r
            img[sl][mask] = .29*img[sl][mask]+.71*rgb('621810')
    return img


def sheet(female, palette, look):
    sheet = np.zeros((2048,1024,3),np.float32)
    for i in [0,1]:
        sheet[PANEL*i:PANEL*(i+1)] = panel(female,i,look)
    y,x = np.indices((440,1024),dtype=np.float32)
    x = (x-512)/2.38
    y = y*1.4
    # Indigo with paired topstitching and a broken twill weave.
    a=abs(x)
    cloth = sheet[1536:1976]
    cloth[:] = rgb('5485a0' if female else '365064')
    if look in prints.PATTERNS:
        def dye(mask,c):
            cloth[mask]=rgb(c)
        prints.bottoms(look,x,y,dye)
    rng = np.random.default_rng(205)
    cloth *= (1+.065*rng.normal(size=x.shape) + .035*np.sin(x*6+y*2.5)
              -.24*(np.sin(.19*y+.29*x)>.95)*(np.cos(.1*x-.2*y)>.3))[...,None]
    if look == "varsity":
        slash = abs(y - 591 + a*.6)
        cloth[(slash<2)&(a>47)] = rgb('1b2633')
        cloth[(abs(slash-4)<.75)&(a>47)&(x%5<3.7)] = rgb('d89c59')
        cloth[y<310] = rgb('edddb8')
        cloth[(y<259)&(y>222)] = rgb(NAVY)
        cloth[(abs(y-246)<4)|(abs(y-231)<3)] = rgb(GOLD)
        cloth[(y>410)&(y<469)] = rgb('7ba2b5')
        cloth[abs(y-469)<2] = rgb('153045')
        cloth[(abs(y-464)<.85)&(x%4<3)] = rgb('f1c685')
    elif look == "garage":
        cloth[(abs(a-86)<1.9)&(y<372)] = rgb('253946')
        cloth[(abs(a-90)<.9)&(y%6<3.5)&(y<372)] = rgb('967951')
    # Lock-local UVs run from root to tip. Broken specular strokes and
    # irregular near-black ink grooves avoid a smooth plastic highlight.
    t,s = np.indices((424,216),dtype=np.float32)
    t/=424
    s/=216
    for i in range(2):
        wave=s+.013*np.sin(7*t+2*i)+.017*np.sin(8*s+9*t)
        shine=t+.04*np.sin(s*27)+.017*np.cos(116*s)
        grain=np.sin(wave*174+.65*np.cos(t*25))
        speck=rng.normal(0,.033,size=t.shape)
        strips=np.sin(56*wave+3*i)+.29*np.sin(113*wave)
        bright=np.exp(-((shine-.32-.11*i)/.11)**2)+.58*np.exp(-((shine-.67)/.066)**2)
        level=.65+strips*.12+grain*.046+speck + bright*.34 - .39*(strips<-.91)
        level-=.22*(grain<-.84)*(np.cos(14*t+70*s)>.13)
        level+=.22*(grain>.58)*(bright>.48)
        level-=.49*t**5
        dark=rgb('42201a' if female else '130e19')
        light=rgb(('ffce70','ffae51')[i] if female else ('795749','604847')[i])
        if look in prints.HAIR:
            tones = prints.HAIR[look]
            dark, light = rgb(tones[0]), rgb(tones[1+i])
        sheet[1544:1968,i*808:i*808+216] = dark+(light-dark)*level[...,None]
    for i,c in enumerate(palette):
        sheet[1976:,i*16:(i+1)*16]=rgb(c)
    return np.clip(sheet/255,0,1)
