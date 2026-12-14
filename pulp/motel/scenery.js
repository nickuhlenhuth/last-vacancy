import * as T from 'three'
import { batch, print } from '../geometry.js'
import { bay, rooms, wings, east, west, spans, deck, curb, flights, lockedOffset, roofLip } from './layout.js'
import { swingAngle } from './model.js'
import { stairSign, postcard, marquee } from './art.js'

const ink = '#0b1728', steel = '#47657c', rust = '#b5402e', gold = '#ffb336', mint = '#5affdc'
const pi = Math.PI

// Preserve the hand-painted wall and window around both sizes of doorway.
function facade(group, tex, open, tint) {
  function panel(l,r,b,t) {
    const { geometry } = print(group,r-l,t-b,(l+r)/2,(t+b)/2,0,0,tex,tint)
    const { uv } = geometry.attributes
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, .5+(l+(r-l)*uv.getX(i))/bay, (b+(t-b)*uv.getY(i))/2.84)
    }
  }
  const left=open ? -2.02 : lockedOffset-.516, right=open ? -.34 : lockedOffset+.516
  panel(-bay/2,left,0,2.84)
  panel(right,bay/2,0,2.84)
  panel(left,right,open ? 2.32 : 2.19,2.84)
}

export function motel(scene, g, light, assets, kit, plan, placard, glow) {
  const { box } = g
  const tiles = batch(scene, 4)
  kit.signs = new Map()
  kit.doors = new Map()
  const cards = [0,1,2,3].map(postcard)
  for (const { x,y,z,yaw,kind,number,floor } of rooms) {
    const group = new T.Group()
    group.position.set(x,y,z)
    group.rotation.y = yaw
    scene.add(group)
    g.place(x,y,z,yaw)
    light.place(x,y,z,yaw)
    tiles.place(x,y,z,yaw)
    const open = kind !== undefined, dim = !open && number%3 === 0
    facade(group, assets.room, open, dim ? '#7094ba' : '#ffe9cf')
    const a = open ? -1.18 : lockedOffset
    if (open) {
      group.add(kit.suite.clone())
      const variant = (number + floor + (x<0 ? 1 : 0))%4
      box(-1.35,1.89,-4.085,1.38,1.06,.07,ink)
      print(group,1.31,.99,-1.35,1.89,-4.046,0,cards[variant])
      glow(group,-.32,1.25,-3.45,1.5,'#ff8a26',.42)
      // A mint header reads across the lot even at a shallow angle.
      box(a,2.543,.081,1.75,.36,.18,ink)
      const stocked = placard(number+'  ★', '#103236', mint)
      const empty = placard(''+number, '#121a26', '#a8adab')
      const sign = print(group,1.61,.30,a,2.55,.178,0,stocked)
      const halo = glow(group,a,2.34,.28,2.05,mint,.32)
      kit.signs.set(number, on => {
        halo.visible = on
        sign.material.uniforms.tex.value = on ? stocked : empty
      })
      for (let j=0; j<3; j++) {
        const v=.37+j*.32
        for (const s of [-1,1])
          light.box(a+s*.155,.016,v,.35,.008,.067,mint,0,-s*.42)
      }
    } else {
      // Only the leaf swings. The collision boundary at the threshold
      // stays in place even while a group is stepping out.
      const leaf=kit.door.clone()
      leaf.position.set(a-.512,0,.012)
      group.add(leaf)
      print(leaf,.40,.17,.512,1.90,.072,0,placard(''+number))
      kit.doors.set(number, t=>{leaf.rotation.y=swingAngle(t)})
      box(0,1.41,-4.16,bay,2.84,.10,'#163347')
      box(0,.45,-4.08,bay,.9,.085,'#623222')
      box(0,.92,-4.08,bay,.06,.12,ink)
      box(0,-.05,-2.08,bay,.1,4.16,'#342735')
      box(0,2.77,-2.08,bay,.1,4.16,ink)
      for(const k of [-1,1]) {
        box(k*2.29,1.41,-2.08,.07,2.82,4.16,'#234257')
        box(a+k*.55,1.095,-.125,.068,2.19,.26,ink)
      }
      box(a,2.21,.025,1.12,.064,.16,ink)
      box(a,.014,-.09,1.02,.028,.21,'#aa6837')
      box(a,2.52,.085,1.11,.161,.156,ink)
      light.box(a,2.52,.176,1.007,.093,.032,'#fff2a3')
      glow(group,a,2.46,.28,2.42,'#ff7d18',dim ? .13 : .44)
      for (const k of [-1,1]) box(a+k*.535,1.088,.057,.047,2.22,.105,'#392f2a')
    }
    for (const k of [-1,1]) {
      box(.78+k*1.165,1.515,.044,.039,1.46,.107,ink)
      box(.78,1.513+k*.723,.066,2.378,.054,.165,ink)
    }
    box(.78,1.512,.082,.062,1.446,.153,steel)
    // Inset bands of terrazzo and the low gold curb.
    tiles.box(0,-.045,1.15,bay,.09,2.3,'#405c70')
    box(0,.003,2.12,bay-.04,.005,.054,gold)

  }
  g.place()
  light.place()
  tiles.place()
  for (const {x,side,edge,stair} of wings) {
    const middle = (x+edge)/2
    for (const y of [deck,deck+3]) {
      box(middle,y-.165,0,2.31,.15,27.9,steel)
      box(edge,y-.131,0,.092,.19,27.91,rust)
      light.box(edge-.051*side,y-.154,0,.014,.037,27.91,'#ff6536')
    }
    box(edge,.037,0,.067,.085,27.9,gold)
    box(x+side*2.12,5.99,0,4.27,.23,27.93,ink)
    box(edge,roofLip-.25,0,.18,.46,27.9,'#344956')
    box(edge,roofLip-.034,0,.23,.068,27.94,rust)
    for (const { foot, dir, landing, end } of flights) {
      const flight = kit.stairs.clone()
      flight.position.set(stair,0,foot)
      flight.rotation.y = dir < 0 ? 0 : pi
      scene.add(flight)
      print(scene,1.38,.45,stair-.995*side,1.96,(landing+end)/2,-side*pi/2,stairSign(side*dir))
      print(scene,1.37,.43,stair,2.11,end+dir*.028,dir < 0 ? pi : 0,placard('UPSTAIRS',ink,gold))
      // Lit newels face the gap between the two flights.
      for (const s of [-1,1]) {
        const px = stair+s*.92
        box(px,.62,foot,.135,1.24,.135,ink)
        light.box(px,1.16,foot,.146,.25,.146,mint)
        glow(scene,px,1.17,foot-dir*.074,.71,mint,.54)
      }
      light.box(stair,.17,foot-dir*.017,1.67,.035,.023,mint)
      const sign = print(scene,1.72,.46,stair,3.52,end-dir*.08,flight.rotation.y,placard('BALCONY',ink,mint))
      sign.name = 'Landing'
      box(stair,3.52,end-dir*.041,1.78,.52,.042,ink)
    }
  }
  for (const [x,z] of plan.pillars) {
    box(x,2.97,z,.15,5.94,.15,rust)
    for (const y of [curb,deck]) {
      box(x,y+.28,z,.182,.56,.18,ink)
      box(x,y+.54,z,.19,.047,.196,gold)
      light.box(x,y+2.37,z,.16,.093,.16,'#ffd697')
    }
  }
  const width = east.edge-west.edge, mid = (east.edge+west.edge)/2
  for (const [a,b] of spans) {
    const z=(a+b)/2
    tiles.box(mid,deck-.105,z,width,.21,b-a,steel)
    for (const k of [a,b]) {
      box(mid,deck-.112,k,width,.19,.093,rust)
      light.box(mid,deck-.125,k,width,.045,.105,k<0 ? mint : '#ff9036')
      box(mid,deck+.003,k+Math.sign(z-k)*.19,width,.006,.059,gold)
    }
    for (let i=0; i<4; i++) {
      const x=mid+(i-1.5)*4.82
      box(x,deck-.24,z,1.42,.09,.38,ink)
      light.box(x,deck-.292,z,1.27,.025,.31,'#ffc269')
      glow(scene,x,deck-.37,z,2.36,'#ff8941',.28)
    }
  }
  for (const {x,z,w,d} of plan.rails) {
    const n=Math.ceil((w+d)/.245)
    for (let i=0;i<n;i++) {
      const t=i/n-.5, s=i%6 ? .032 : .057
      box(x+t*w,deck+.46,z+t*d,s,.92,s,ink)
    }
    box(x,deck+.93,z,w||.088,.082,d||.088,ink)
    box(x,deck+.973,z,w||.085,.019,d||.085,'#c36845')
    box(x,deck+.123,z,w||.048,.047,d||.048,ink)
  }
  tiles.finish()
  box(.2,3.33,-9.557,4.27,.95,.055,ink)
  print(scene,5.25,1.185,.2,3.33,-9.52,0,marquee()).material.side = T.FrontSide
  glow(scene,.2,3.31,-9.47,4.5,mint,.17)
  // Fill gaps beside the office and the rear gate left by the wider wings.
  for (const [a,b,z] of [[west.x,-9.2,11.39],[8.54,east.x,11.39],[west.x,-11,-13.16],[10,east.x,-13.16]]) {
    box((a+b)/2,1.42,z,b-a,2.84,.16,'#264456')
    for(let x=a;x<b;x+=.26) box(x,1.42,z,.043,2.78,.223,ink)
    light.box((a+b)/2,2.55,z,b-a,.071,.246,'#ff792b')
  }
}
