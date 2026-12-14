import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { Vector3 } from 'three'
import { navigation } from '../pulp/navigation.js'
import { deck, east, west, wings, flights, stairAt, openRooms, floorPlan } from '../pulp/motel/layout.js'

const nav = navigation([], [], floorPlan())
const [gate, office] = flights
const approach = (gate.foot + office.foot)/2
const top = flight => (flight.landing + flight.end)/2
// Attack the same spot from the two sides of the lot. Follow the route
// field all the way to the target, including the turn off each landing.
for (const {stair,side,x} of wings) {
  const target = new Vector3(x-side*1.18,deck,approach)
  const routes = new Set()
  for (const z of [-6,6]) {
    const actor = {body:new Vector3(stair-side*2,0,z)}
    const p = actor.body
    for (let i=0; i<900 && p.distanceTo(target)>.5; i++) {
      const y = p.y
      nav.chase(actor,.05,target)
      assert(Math.abs(p.y-y)<.05)
      if (p.y>.5 && p.y<deck-.5) {
        assert(Math.abs(p.x-stair)<.95)
        routes.add(stairAt(p.x,p.z).dir)
      }
    }
    assert(p.distanceTo(target)<.5)
  }
  assert.deepEqual(routes,new Set([-1,1]))
}
for (const {x,y,door,z,side} of openRooms) {
  const outside = new Vector3(x-side*1.18,y,door)
  const inside = new Vector3(x+side*2.12,y,door)
  assert(nav.direct(outside,inside) && nav.clear(outside,inside))
  outside.z = inside.z = z + side*.78
  assert(!nav.direct(outside,inside) && !nav.clear(outside,inside))
}
for (const z of [-10.8,9.8]) {
  const lot = new Vector3(0,0,z), skyway = new Vector3(0,deck,z)
  assert(!nav.clear(lot,skyway) && !nav.direct(lot,skyway))
}
const corner = new Vector3(east.edge+.105,deck,-9.985)
const graze = corner.clone().add(new Vector3(.05,0,.19))
nav.constrain(graze)
assert(graze.distanceTo(corner) < .21)

const dir = '.test/skyway'
mkdirSync(dir, {recursive:true})
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({offline:true, viewport:{width:1440,height:810}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message); console.error(e)})
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  page.on('request',r=>{if(r.url().startsWith('http')) errors.push(r.url())})
  const time=Date.now()
  await page.clock.install({time})
  await page.clock.pauseAt(time+10000)
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href+'#survival-qa')
  await page.waitForSelector('body[data-mode=book]')
  const key=k=>page.keyboard.press(k)
  const frame=(dt=0,target)=>page.evaluate(([dt,target])=>{
    stepRun(dt,target)
    return {...inspectRun(),p:profileLot.player.toArray()}
  },[dt,target])
  async function snap(name,target) {
    if (target) await frame(.08,target)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:95})
  }
  const pos=()=>page.evaluate(()=>profileLot.player.toArray())
  const near=(a,b,tol=.04)=>assert(Math.abs(a-b)<tol, a+' expected near '+b)
  async function walk(x,z,check=true) {
    const [px,y,pz]=await pos()
    await page.keyboard.down('w')
    const state=await frame(Math.hypot(x-px,z-pz)/3.05,[x,y+1.55,z])
    await page.keyboard.up('w')
    if (check) {
      near(state.p[0],x)
      near(state.p[2],z)
    }
    return state
  }
  async function start() {
    await key('t')
    await key('Enter')
    await frame(5)
    // Extend one supply break to walk the complete circuit without using
    // teleports. The same pickups, follower, movement and camera run here.
    await page.evaluate(()=>{
      const {actors,run}=profileLot
      for(const a of actors) { a.hp=0; a.root.visible=false }
      run.phase='break'
      run.wait=150
      run.left=0
    })
    await frame(1.7)
  }
  await key('Enter')
  await key('Enter')
  // Frame the two landings together before the first wave.
  await key('Enter')
  await key('h')
  await walk(1,approach)
  await walk(-3.2,approach)
  await frame(1.2,[east.stair,2.25,approach])
  await snap('approach')
  await start()
  await key('h')
  await snap('court',[0,2,-6])
  await snap('east',[east.stair,2,1.8])
  async function climb(wing,flight,photos=false) {
    const {stair,x,side} = wing
    const z = top(flight)
    near((await walk(stair,approach)).p[1],0)
    if (photos) await snap('climb',[stair,3,z])
    near((await walk(stair,(flight.foot+flight.landing)/2)).p[1],deck/2)
    if (photos) await snap('halfway',[stair,4.18,z])
    near((await walk(stair,z)).p[1],deck)
    if (photos) await snap('top',[x,4.25,z])
    near((await walk(x-side*1.18,z)).p[1],deck)
  }
  async function descend({stair,x,side},flight) {
    const z = top(flight)
    await walk(x-side*1.18,z)
    near((await walk(stair,z)).p[1],deck)
    near((await walk(stair,(flight.foot+flight.landing)/2)).p[1],deck/2)
    near((await walk(stair,approach)).p[1],0)
  }
  await climb(east,office,true)
  const visit=async id=>{
    const room=openRooms.find(r=>r.number===id)
    const {x,y,door,side,kind}=room
    const lane=x-side*1.18
    await walk(lane,door)
    const target=[x+side*2.12,y+1.2,door]
    await snap('door-'+id,target)
    await walk(x+side*.54,door)
    await snap('reward-'+id,[x+side*3.8,y+1.03,door+side*.95])
    const state=await walk(x+side*2.12,door)
    near(state.p[1],y)
    if (kind==='power') assert(state.power>14)
    else if (kind==='shield') {
      assert(state.barrier>11)
      await page.evaluate(()=>profileLot.hurt())
      assert.equal((await frame(.1)).hp,120)
    } else assert(state.owned[kind])
    assert(!state.finds.some(f=>f[1]===target[0] && f[2]===y && f[3]===door))
    if (id===202) {
      await key('h')
      await snap('unlock',[x+side*3.76,y+1.3,door+side*1.85])
      await key('h')
    }
    await walk(lane,door)
    console.log('Collected',id,kind)
  }
  await walk(10.27,.4)
  await snap('balcony',[10.57,4.19,-9])
  near((await walk(13,-.12,false)).p[0],east.x-.31,.06)
  await walk(10.27,-.12)
  await visit(205)
  assert.equal((await frame(1)).barrier,12)
  await walk(10.27,9.8)
  await walk(-1,9.8)
  await snap('office-view',[0,2,-4])
  await walk(-12.12,9.8)
  await visit(212)
  await visit(214)
  await walk(-12.12,-10.8)
  await walk(-3,-10.8)
  await snap('skyway',[6,4,-10.8])
  await snap('overlook',[2.4,1.3,2])
  await walk(10.27,-10.8)
  await visit(202)
  await walk(10.27,.4)
  const follower=await frame(4)
  near(follower.ally.body[1],deck)
  assert.equal(follower.barrier,12)
  assert.equal(follower.power,15)
  await descend(east,office)
  await climb(east,gate)
  await descend(east,gate)
  await walk(10.27,approach)
  await visit(105)
  await visit(103)
  // Pass behind both stair cabinets and around the yellow car.
  await walk(10.27,-10.3)
  await walk(1,-10.3)
  await walk(1,-7.64)
  await walk(-6,-7.64)
  await walk(-6,-10.3)
  await walk(-12.12,-10.3)
  await visit(115)
  await visit(112)
  await walk(-12.12,approach)
  await climb(west,office)
  await descend(west,office)
  await climb(west,gate)
  await page.setViewportSize({width:390,height:844})
  await page.waitForFunction(()=>profileLot.cam.aspect<1,null,{polling:50})
  await key('h')
  await snap('phone',[-12,4,9])
  await page.setViewportSize({width:1440,height:810})
  // After the next refill, a duplicate becomes a timed power.
  await page.evaluate(()=>{
    const {run}=profileLot
    run.wave=3
    run.pickups.restock()
  })
  assert((await frame(.05)).finds.some(([k,x,y])=>k==='power' && x<west.x && y===deck))
  await descend(west,gate)
  await page.evaluate(()=>{profileLot.run.wait=.1})
  const combat=await frame(1.1)
  near(combat.barrier,11,.07)
  near(combat.power,14,.07)
  // No partner to distract the first pack. The wave director handles
  // all spawns and the infected follow their normal pursuit logic.
  async function soloWave() {
    await key('t')
    await key('Enter')
    await frame(4.99)
    // Use the same first room for the scripted walks. A random occupant
    // of 202 or 212 can physically block the route under test.
    await page.evaluate(()=>{
      const random=Math.random
      try {
        Math.random=()=>.375
        stepRun(.01)
      } finally { Math.random=random }
      const {run}=profileLot
      run.ally.dead=true
      run.ally.hp=0
    })
    assert.equal((await frame()).barrier,0)
  }
  // Advance only the opening pack of each wave. The first four packs
  // have one upstairs slot each, and the fifth has two.
  await soloWave()
  const upper = openRooms.filter(r=>r.floor===1)
  const visited = new Set()
  let firstRoom
  for (let wave=1;wave<=5;wave++) {
    if (wave>1) await page.evaluate(room=>{
      const {run,player}=profileLot
      if (room) player.set(room.x,room.y,room.door)
      run.phase='break'
      run.wait=.01
      stepRun(.01)
    },wave===5 ? firstRoom : null)
    const state=await frame()
    assert.equal(state.left,6+3*(wave-1))
    assert.equal(state.live.length,wave+3)
    const upstairs=state.live.filter(a=>a[3][1]===deck)
    assert.equal(upstairs.length,wave===5 ? 2 : 1)
    const rooms=upstairs.map(([,,,[x,,z]])=>{
      const room=upper.find(r=>(x-r.x)*r.side>0 && (x-r.x)*r.side<4 && Math.abs(z-r.door)<.5)
      assert(room,'Upstairs arrival outside a usable room')
      return room
    })
    if (wave===5) {
      assert.equal(new Set(rooms).size,2)
      assert(!rooms.includes(firstRoom),'Spawned at a guarded doorway')
      break
    }
    // Follow the actual rig through its door without advancing the next
    // batch of reinforcements or allowing the partner to interfere.
    const [room]=rooms
    firstRoom ??= room
    visited.add(room.number)
    const exit=await page.evaluate(room=>{
      const {actors,player,nav}=profileLot
      const a=actors.find(a=>a.hp && a.body.y===room.y)
      for(let i=0;i<600 && (a.body.x-room.x)*room.side>0;i++)
        a.tick(1/60,player,true,nav,()=>{},()=>{})
      return a.body.toArray()
    },room)
    assert((exit[0]-room.x)*room.side<=0 && exit[1]===deck && Math.abs(exit[2]-room.door)<.84,
      'Blocked exit from '+room.number)
  }
  assert.deepEqual(visited,new Set(upper.map(r=>r.number)))
  console.log('Upstairs spawns, clear doorways and room exits passed', [...visited])
  await soloWave()
  await climb(east,gate)
  await walk(10.27,-8.155)
  await walk(13.42,-8.155)
  await snap('inside',[9,4.05,-8.155])
  let result
  for(let i=0;i<45;i++){
    result=await frame(1)
    if (result.hp<120) break
  }
  console.log('Horde at upper door',result.hp,result.live.map(a=>a[3]))
  assert(result.hp<120 && result.live.some(a=>a[3][1]>3 && a[3][0]>east.x))
  await snap('pursuit')
  for (const wing of wings) {
    await soloWave()
    if (wing===west) {
      await walk(-3.8,6.45)
      await walk(-8.74,4.72)
      await walk(-8.74,approach)
    }
    await climb(wing,office)
    await walk(wing.x-wing.side*1.18,2.2)
    // Keep the stationary target alive for the slowest climber.
    await page.evaluate(()=>{profileLot.run.barrier=12})
    const ends = new Set()
    for (let i=0; i<35 && ends.size<2; i++) {
      const state = await frame(1)
      for (const [,,,[x,y,z]] of state.live)
        if ((x-wing.edge)*wing.side>0 && y===deck && Math.abs(z)>5) ends.add(Math.sign(z))
      if (!state.hp) break
    }
    const name = wing===east ? 'East' : 'West'
    assert.deepEqual(ends,new Set([-1,1]),name+' balcony needs pursuit from both ends')
    console.log(name,'balcony reached from both ends')
  }
  assert.deepEqual(errors,[])
  console.log('Full balcony circuit, all four staircases, all eight rooms, powers and pursuit passed.')
} finally {
  await browser.close()
}
