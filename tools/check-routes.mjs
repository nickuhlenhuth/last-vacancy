import assert from 'node:assert/strict'
import { Vector3 as V } from 'three'
import { navigation } from '../pulp/navigation.js'
import { advance } from '../pulp/traversal.js'
import { cars, counterWall, floorPlan, deck, openRooms, wings } from '../pulp/motel/layout.js'

const plan = floorPlan()
const nav = navigation([...cars,counterWall,[-7.08,-6.7,.34,.26]],[],plan)
function local([x,z,,,angle],u,v) {
  const c=Math.cos(angle), s=Math.sin(angle)
  return new V(x+c*u+s*v,0,z-s*u+c*v)
}
function check(start,dx,dz,kind) {
  nav.constrain(start)
  const motion=nav.traverse(start,dx,dz)
  assert.equal(motion?.kind,kind,'Takeoff at '+start.toArray())
  if (!motion) return
  const actor={traversal:motion}
  const body=start.clone()
  for (let i=0;i<100 && actor.traversal;i++) {
    const prev=body.clone()
    advance(actor,body,1/45)
    assert(body.distanceTo(prev)<.3,'Discontinuous movement')
  }
  assert(!actor.traversal && body.equals(motion.to))
  nav.constrain(body)
  assert(body.distanceTo(motion.to)<.002,'Landing displaced on next tick')
  return body
}
for (const car of cars) {
  const [x,z,h,d,,roof]=car
  for (const sign of [-1,1]) {
    for (const side of [false,true]) {
      const p=side ? local(car,sign*(h+.31),0) : local(car,0,sign*(d+.31))
      const top=check(p,x-p.x,z-p.z,'climb')
      assert(Math.abs(top.y-(side ? roof : .94))<.01)
      check(p,p.x-x,p.z-z,undefined)
    }
    const p=local(car,sign*(h-.01),0).setY(roof)
    const fall=nav.walkOff(p,.07*(p.x-x),.07*(p.z-z),.25)
    assert(fall.kind==='drop' && fall.from.y===roof+.25 && fall.to.y===0)
  }
}
for (const {edge,side,stair} of wings) {
  const x=edge+side*.36
  assert.equal(check(new V(x,deck,0),-side,0,'vault').y,0)
  const tread=check(new V(x,deck,3),-side,0,'vault')
  assert(tread.y>0 && tread.y<deck)
  check(new V(stair-side*.55,tread.y,3),-side,0,'vault')
  check(new V(x,deck,0),side,0,undefined)
  check(new V(x,0,0),-side,0,undefined)
}
check(new V(0,deck,-10),0,1,'vault')
check(new V(0,deck,10.55),0,1,undefined)
check(new V(0,0,0),0,1,undefined)
for (const [x,z,h,,,top,y,kind] of plan.solids) {
  if (kind!=='bed') continue
  const side=Math.sign(x)
  assert.equal(check(new V(x-side*(h+.32),y,z),side,0,'climb').y,top)
}
for (const sign of [1,-1]) {
  const p=local(counterWall,0,sign*.76)
  check(p,counterWall[0]-p.x,counterWall[1]-p.z,'vault')
}

// Drive the same guide, collision and crossing code as the infected. Include
// both directions between raised surfaces and approaches from across the lot.
const targets=[...cars.map(([x,z,,,,y])=>new V(x,y,z)),new V(0,0,0),new V(-12,deck,0),
  new V(6,0,3),new V(10,deck,-2),new V(0,deck,9.8),new V(0,deck,-11),
  ...openRooms.map(r=>new V(r.x+r.side*2.15,r.y,r.door))]
const starts=[...targets,...Array.from({length:48},(_,i)=>new V(-8+3*(i%6),0,3*Math.floor(i/6)-12))]
const actions=new Set()
for (const target of targets) for (const start of starts) {
  const body=start.clone(), actor={body}
  nav.constrain(body)
  for (let i=0;i<930 && (actor.traversal || body.distanceTo(target)>.43);i++) {
    if (actor.traversal) advance(actor,body,.05)
    else {
      const y=body.y
      nav.chase(actor,.063,target)
      if (actor.traversal) actions.add(actor.traversal.kind)
      assert(Math.abs(y-body.y)<.15,'Changed levels without a crossing')
    }
  }
  assert(body.distanceTo(target)<.44,'Stuck en route from '+start.toArray()+' to '+target.toArray())
}
assert.deepEqual(actions,new Set(['vault','drop','climb']))
console.log('Surface checks and '+starts.length*targets.length+' pursuit routes passed')
