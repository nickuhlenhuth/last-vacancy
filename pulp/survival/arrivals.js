import { MathUtils, Vector3 } from 'three'
import { rooms, deck, gate, roofLip, wings, spans } from '../motel/layout.js'
import { crossing } from '../traversal.js'

const V = Vector3
// Two end bays face scenery beyond the playable ends of the walks.
const entrances = rooms.filter(r=>r.door > -12.6 && r.door < 10.8).map(r=>{
  const locked = r.kind === undefined
  const at = d => new V(r.x+r.side*d,r.y,r.door)
  return { kind:locked ? 'door' : 'room', room:r.number, floor:r.floor, yaw:r.yaw,
    from:at(locked ? 1.41 : 3.2), to:at(-.84), second:at(2.65) }
})
// Drop through the gap between the stairs or onto one of the bridges.
const roofs = wings.flatMap(({edge,side,yaw})=>[-.48,...spans.map(([a,b])=>(a+b)/2)].map(z=>({
  kind:'roof', yaw,
  from:new V(edge+side*2.8,deck+3,z),
  lip:new V(edge+side*.47,deck+3,z), edge:new V(edge,roofLip,z),
  to:new V(edge-side*1.82,z< -9 || z>8 ? deck : 0,z),
})))
// Land in the strip between the gate and the underside of the rear bridge.
const gates = [-9.35,-5.74,-.35,1.7,4.5,6.2,8.52].map(x=>({
  kind:'gate', yaw:0, from:new V(x,0,gate.z-1.45), lip:new V(x,0,gate.z-.43),
  edge:new V(x,gate.top,gate.z), to:new V(x,0,gate.z+.77),
}))

// Swap floors every wave. A twelve-slot group has nine room arrivals,
// two gate climbers and one roof drop. A full doorway never stalls a wave.
const pattern = ['pair','follow','room','room','gate','door','roof','room','door','gate','room','door']
const floors = [0,0,1,0,0,1,0,0,1,1,1,0]
export function arrivals({ actors, player, ally, run, nav, doors, sound }) {
  const states = [...doors].map(([room,turn])=>{
    const {x,y,door}=rooms.find(r=>r.number===room)
    return {room,turn,open:0,target:0,at:new V(x,y+1.05,door)}
  })
  const probe = new V()
  let pair
  function begin() {
    pair=null
  }
  function clear(p) {
    if (run.team ? run.team.members.some(m => !m.dead && p.distanceTo(m.body)<4.2)
      : p.distanceTo(player)<5.5 || (!ally.state.dead && p.distanceTo(ally.state.body)<3.4)) return false
    return !actors.some(a=>a.hp && p.distanceTo(a.body)<1.5)
  }
  function available(route) {
    if (!clear(route.from) || !clear(route.to)) return false
    // Reject a landing on a cabinet, fence post, car or outside the lot.
    probe.copy(route.to)
    nav.constrain(probe)
    return probe.distanceToSquared(route.to)<.0001
  }
  function choose(i) {
    const k=i%pattern.length, kind=pattern[k], floor=(floors[k]+run.wave-1)%2
    if (kind==='follow' && pair && actors.some(a=>a.hp && a.entry===pair))
      return {...pair,from:pair.second}
    if (kind==='gate' || kind==='roof') {
      const routes=kind==='gate' ? gates : roofs
      const start=Math.floor(Math.random()*routes.length)
      for(let j=0;j<routes.length;j++) {
        const r=routes[(start+j)%routes.length]
        if (available(r)) return r
      }
    }
    const want=kind==='room' ? 'room' : 'door'
    for(let pass=0;pass<3;pass++) {
      const options=entrances.filter(r=>(pass>0 || r.kind===want) && (pass>1 || r.floor===floor))
      const start=Math.floor(Math.random()*options.length)
      for(let j=0;j<options.length;j++) {
        const r=options[(start+j)%options.length]
        if (!available(r)) continue
        if (kind==='pair') pair=r.kind==='door' ? r : null
        return r
      }
    }
  }
  function reset() {
    for(const d of states) {
      d.open=d.target=0
      d.turn(0)
    }
  }
  function cue(kind,at) {
    sound(kind,at)
    run.team?.sendArrival(kind,at)
  }
  function update(dt,authority) {
    for(const d of states) {
      if (authority) {
        // Count living occupants until the last one's back clears the frame.
        // Death, restart and a recycled rig cannot hold a door open.
        d.target=+actors.some(a=>a.hp && a.entry?.room===d.room && (a.delay<.25 || d.open>0))
      }
      if (d.open===d.target) continue
      const shut=d.open===0
      d.open+=MathUtils.clamp(d.target-d.open,-dt/.625,dt/.5)
      d.turn(d.open)
      if (authority && shut && d.open>0) cue('door-open',d.at)
      if (authority && !shut && d.open===0) cue('door-close',d.at)
    }
    if (!authority) return
    for (const a of actors) {
      const m=a.traversal
      if (!a.hp || !a.entry || !m || m.sounded) continue
      // First palm contact on the gate, first foot contact after a roof drop.
      const gate=a.entry.kind==='gate'
      if (m.time < (gate ? m.rise*.26 : m.rise+m.fall)) continue
      m.sounded=true
      cue(gate ? 'gate' : 'roof',gate ? m.edge : m.to)
    }
  }
  function frame() {
    return states.filter(d=>d.open>0).map(d=>[d.room,Math.round(d.open*1000)/1000])
  }
  function read(list=[]) {
    for(const d of states) d.target=list.find(([room])=>room===d.room)?.[1] ?? 0
  }
  return { begin, choose, reset, update, frame, read }
}

// A one-way approach ignores the player boundary only for the assigned
// infected. Once clear, use the normal vault animation and pursuit graph.
export function enter(a,dt) {
  const route=a.entry
  const dest=route.lip ?? route.to
  const speed=route.kind==='door' ? 1.52 : 2.05
  const distance=a.body.distanceTo(dest)
  const step=Math.min(distance,speed*dt)
  if (distance>0) a.body.lerp(dest,step/distance)
  if (step>=distance) {
    if (route.lip) a.traversal=crossing('vault',a.body,route.edge,route.to)
    else a.entry=null
  }
  return step
}
