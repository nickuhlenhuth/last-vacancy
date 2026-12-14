import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { Vector3 } from 'three'
import { arrivals } from '../pulp/survival/arrivals.js'
import { rooms, openRooms, deck, gate } from '../pulp/motel/layout.js'

// Test the full arrival cycle independently of retirements in the rig pool.
function cycle() {
  const actors=[], run={wave:1,team:{members:[]}}, player=new Vector3()
  const nav={constrain() {}}
  const doors=rooms.filter(r=>r.kind===undefined).map(r=>[r.number,()=>{}])
  const sent=[],heard=[]
  run.team.sendArrival=(kind,at)=>sent.push([kind,at.toArray()])
  const sound=(kind,at)=>heard.push([kind,at.toArray()])
  const routes=arrivals({actors,player,run,nav,doors,sound})
  routes.begin()
  const first=routes.choose(0)
  const a={hp:1,entry:first,delay:0,body:first.from}
  actors.push(a)
  const second=routes.choose(1)
  assert.equal(first.room,second.room)
  assert(first.from.distanceTo(second.from)>1)
  routes.update(.5,true)
  assert.deepEqual(routes.frame(),[[first.room,1]])
  a.hp=0
  routes.update(.7,true)
  assert.deepEqual(routes.frame(),[])
  assert.deepEqual(heard.map(([kind])=>kind),['door-open','door-close'])
  assert.deepEqual(heard,sent)
  run.team.members.push({body:first.to})
  const rest=Array.from({length:10},(_,i)=>routes.choose(i+2))
  assert(rest.every(r=>r.to.distanceTo(first.to)>=4.2))
  assert.equal(rest.filter(r=>r.kind==='gate').length,2)
  assert.equal(rest.filter(r=>r.kind==='roof').length,1)
  nav.constrain=p=>{p.y+=1}
  assert.equal(routes.choose(4),undefined,'An obstructed wave must wait for a clear landing')
}
cycle()

// Run on an offline #survival-qa page where the clocks are under test control.
export async function checkArrivals(page,snap) {
  const begin = (wave,seed) => page.evaluate(([wave,seed])=>{
    const {run,actors,player}=profileLot
    player.set(0,0,1)
    run.arrivals.reset()
    window.sources=[]
    run.wave=wave-1
    run.phase='break'
    run.wait=.01
    run.barrier=150
    run.ally.dead=true
    run.ally.hp=0
    const random=Math.random
    try {
      Math.random=()=>seed
      stepRun(.01)
    } finally { Math.random=random }
    window.pack=actors.filter(a=>a.hp).sort((a,b)=>a.delay-b.delay)
    return pack.map(a=>({id:a.id,kind:a.entry?.kind ?? 'room',room:a.entry?.room,
      from:a.body.toArray(),to:a.entry?.to.toArray()}))
  },[wave,seed])
  const frame=dt=>page.evaluate(dt=>{
    stepRun(dt)
    return {doors:profileLot.run.arrivals.frame(),live:pack.map(a=>({
      p:a.body.toArray(),entry:a.entry?.kind,vault:a.traversal?.kind
    }))}
  },dt)
  async function observe(name,at,look) {
    await page.evaluate(([at,look])=>{
      const {g,fly,hand,draw}=profileLot
      const {mode,yaw,pitch}=g
      fly.fromArray(at)
      g.mode='frame'
      g.yaw=Math.atan2(at[0]-look[0],at[2]-look[2])
      g.pitch=Math.atan2(look[1]-at[1],Math.hypot(at[0]-look[0],at[2]-look[2]))
      hand.visible=false
      draw()
      Object.assign(g,{mode,yaw,pitch})
    },[at,look])
    await snap(name)
  }
  // Visit both wings and every permanently open upstairs room. Exercise
  // their actual pursuit paths without waiting for another reinforcement.
  const visited=new Set()
  for(const seed of [.1,.34,.51,.82]) {
    const wave=await begin(1,seed)
    assert.equal(wave.length,4)
    for(const {from:[x,y,z]} of wave)
      assert(rooms.some(r=>r.y===y && Math.abs(r.door-z)<.01 && (x-r.x)*r.side>0))
    const upstairs=wave.find(a=>a.kind==='room' && a.from[1]===deck)
    const room=openRooms.find(r=>r.y===deck && Math.abs(r.door-upstairs.from[2])<.01)
    visited.add(room.number)
    const exit=await page.evaluate(({id,r})=>{
      const {actors,player,nav}=profileLot
      const a=actors[id]
      for(let i=0;i<600 && (a.body.x-r.x)*r.side>0;i++)
        a.tick(1/60,player,true,nav,()=>{},()=>{})
      return a.body.toArray()
    },{id:upstairs.id,r:room})
    assert((exit[0]-room.x)*room.side<=0 && exit[1]===deck && Math.abs(exit[2]-room.door)<.84,
      'Blocked exit from '+room.number)
  }
  assert.equal(visited.size,4)
  for (const wave of [1,2]) {
    const pack=await begin(wave,.2)
    const pair=pack.filter(a=>a.kind==='door')
    assert.equal(pair.length,2)
    const r=rooms.find(r=>r.number===pair[0].room)
    assert.equal(r.floor,wave-1)
    const view=name=>observe(name,[r.x-r.side*2.4,r.y+1.36,r.door-.75],[r.x,r.y+1.1,r.door])
    const angle=state=>new Map(state.doors).get(r.number) ?? 0
    const opening=await frame(.36)
    assert(angle(opening)>0 && angle(opening)<1)
    if(wave===1) await view('opening')
    const first=await frame(1.07)
    assert.equal(angle(first),1)
    assert((first.live[0].p[0]-r.x)*r.side<0 && (first.live[pack.indexOf(pair[1])].p[0]-r.x)*r.side>0)
    if(wave===1) await view('first-out')
    // Walk directly at the moving door while it is wide open.
    const blocked=await page.evaluate(r=>{
      const {player,nav}=profileLot
      const p=player.clone().set(r.x-r.side*.5,r.y,r.door)
      for(let i=0;i<90;i++) { p.x+=r.side*.06; nav.constrain(p) }
      return (r.x-p.x)*r.side
    },r)
    assert(blocked>=.309)
    const last=await frame(.98)
    assert.equal(angle(last),1)
    assert((last.live[pack.indexOf(pair[1])].p[0]-r.x)*r.side<0 && last.live[pack.indexOf(pair[1])].entry==='door')
    if(wave===1) await view('last-out')
    const closing=await frame(.65)
    assert(angle(closing)>0 && angle(closing)<1)
    assert.equal(closing.live[pack.indexOf(pair[1])].entry,undefined)
    assert.equal(angle(await frame(.47)),0)
    if(wave===1) {
      const at=[r.x,r.y+1.05,r.door]
      const door=await page.evaluate(at=>window.sources.filter(p=>p.every((v,i)=>v===at[i])),at)
      assert.deepEqual(door,[at,at])
    }
    if(wave===1) await view('closed')
  }
  const wave=await begin(5,.1)
  const g=wave.findIndex(a=>a.kind==='gate'), r=wave.findIndex(a=>a.kind==='roof')
  assert(g>=0 && r>=0)
  assert(wave[g].from[2]<gate.z && wave[r].from[1]>6)
  const [gx]=wave[g].from, [rx,ry,rz]=wave[r].from
  const cueCount=pos=>page.evaluate(pos=>window.sources.filter(p=>
    p.every((v,i)=>Math.abs(v-pos[i])<.001)).length,pos)
  const top=[gx,gate.top,gate.z]
  assert.equal(await cueCount(top),0)
  const climb=await frame(1.51)
  assert.equal(await cueCount(top),1)
  assert.equal(climb.live[g].vault,'vault')
  assert(climb.live[g].p[1]>1 && climb.live[g].p[2]<gate.z)
  await observe('gate-climb',[gx+1.35,1.86,-11.35],[gx,2.12,gate.z])
  const cash=await page.evaluate(i=>{
    const {pickups}=profileLot.run
    pickups.drop(pack[i],1,0)
    const {sprite}=pickups.drops.pop()
    sprite.removeFromParent()
    return sprite.position.toArray()
  },g)
  assert.deepEqual(cash,wave[g].to)
  const drop=await frame(.69)
  assert.equal(await cueCount(wave[r].to),0)
  assert.equal(drop.live[r].vault,'vault')
  assert(drop.live[r].p[1]>deck)
  await observe('roof-drop',[rx-Math.sign(rx)*8,4.2,rz-2.6],[rx-Math.sign(rx)*3,ry,rz])
  const landed=await frame(1.17)
  assert.equal(await cueCount(top),1)
  assert.equal(await cueCount(wave[r].to),1)
  for(const i of [g,r]) {
    assert(!landed.live[i].entry && !landed.live[i].vault)
    assert.equal(landed.live[i].p[1],wave[i].to[1])
    assert(landed.live[i].p[2]>gate.z)
  }
  console.log('Both floors, shared doors, player boundary, gate climb and roof drop passed')
  if (process.argv.includes('--movie')) {
    const fps=24
    let n=0
    await page.setViewportSize({width:960,height:540})
    await page.waitForFunction(()=>profileLot.cam.aspect>1.7)
    async function shot(wave,seed,start,duration,view) {
      await begin(wave,seed)
      await frame(start)
      for(let i=0;i<duration*fps;i++) {
        await observe('arrival-'+n++,...view(i/fps))
        await frame(1/fps)
      }
    }
    await shot(1,.2,0,3.8,()=>[[8.78,1.42,-.10],[11.45,1.2,.87]])
    await shot(5,.1,.25,2.34,t=>[[gx+1.35,1.86,-11.35],[gx,clampY(t),gate.z]])
    function clampY(t) { return 1.32+Math.min(1,Math.max(0,1.7-Math.abs(t-1.42)*2.35)) }
    await shot(5,.1,.92,2.6,t=>[[rx-8,4.2,rz-2.6],
      [rx-3-Math.min(1.8,t*.84),ry-.1-Math.min(4.96,Math.max(0,t-1.03)*5.35),rz]])
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i','.test/skyway/arrival-%d.jpg',
      '-frames:v',String(n),'-c:v','libx264','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart','docs/art/arrivals.mp4'])
  }
}
