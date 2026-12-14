import * as T from 'three'
import { u } from '../render.js'
import { play, playZombie, playTeammateStep } from '../../src/audio.js'
import { crossing } from '../traversal.js'

const round = x => Math.round(x * 1000) / 1000
export const xyz = p => [round(p.x), round(p.y), round(p.z)]
export const vector = value => Array.isArray(value) && value.length === 3 &&
  value.every(n => Number.isFinite(n) && Math.abs(n) < 100)

// Include contact and phase on every active packet so a missed takeoff
// cannot leave a late observer watching a standing body float over a rail.
const encode = m => m && [m.kind,xyz(m.from),xyz(m.edge),xyz(m.to),round(m.time)]
function decode(data) {
  if (!Array.isArray(data) || data.length!==5 || !['vault','climb','drop'].includes(data[0]) ||
      !data.slice(1,4).every(vector) || !Number.isFinite(data[4])) return null
  const m = crossing(data[0],...data.slice(1,4).map(v=>new T.Vector3().fromArray(v)))
  m.time = T.MathUtils.clamp(data[4],0,m.duration)
  return m
}

export function pose({ body, hero }) {
  const frame = [xyz(body), round(hero.yaw), round(hero.pitch), hero.slot, round(hero.duck),
    round(hero.sprint), round(hero.height), round(hero.lift)]
  if (hero.traversal) frame.push(encode(hero.traversal))
  return frame
}
export function move(p, frame, footfalls) {
  if (!Array.isArray(frame) || (frame.length !== 8 && frame.length !== 9) || !vector(frame[0]) ||
      !frame.slice(1,8).every(Number.isFinite)) return
  const [position, yaw, pitch, slot, duck, sprint, height, lift] = frame
  const clamp = T.MathUtils.clamp
  p.body.fromArray(position)
  Object.assign(p.hero, { yaw, pitch, traversal:decode(frame[8]), slot: [0,1,2,3,4].includes(slot) ? slot : 3,
    duck:clamp(duck,0,1), sprint:clamp(sprint,0,1), height:clamp(height,0,1), lift:clamp(lift,-4,4) })
  if (Number.isSafeInteger(footfalls) && footfalls > (p.hero.footfalls ?? 0)) {
    p.hero.footfalls = footfalls
    if (p.hero.hp) playTeammateStep(p.body,p.hero.sprint,p.hero.duck)
  }
}

// Ordered world frames can be skipped under backpressure. A spawn number
// distinguishes recycled rigs, including during a single long wave.
export function world({ run, actors, physics }) {
  const { drops, ammoDrops, finds } = run.pickups
  const position = d => d.sprite.visible ? xyz(d.sprite.position) : null
  function frame() {
    return {
      type:'world', wave:run.wave, phase:run.phase, left:run.left, total:run.total,
      wait:round(run.wait), collected:run.collected, doors:run.arrivals.frame(),
      cast:actors.map(a => !a.root.visible ? null : [
        a.life, a.hp, xyz(a.body), round(a.root.rotation.y), round(a.step), round(a.walk),
        round(a.swing), round(a.time), round(a.stun), round(a.flash), a.gait,
        a.strideScale, round(a.delay), round(a.hitSide), encode(a.traversal), a.footfalls, a.calls,
      ]),
      bills:drops.map(position), ammo:ammoDrops.map(position),
      stock:finds.map(f => f.group.visible ? 1 : f.fallback?.visible ? 2 : 0),
    }
  }
  const goals = []
  function read(data) {
    const next = data.wave !== run.wave, clear = data.phase === 'break' && run.phase !== 'break'
    run.wave = data.wave
    run.phase = data.phase
    run.total = data.total
    run.left = data.left
    run.collected = data.collected
    if (next) {
      run.unhurt = true
      play('thunder')
      run.waveBanner()
    }
    if (clear) run.clear()
    run.wait = data.wait
    run.arrivals.read(data.doors)
    run.pickups.sync(data.bills,data.stock,data.ammo)
    actors.forEach((a,i) => {
      const row = data.cast[i]
      if (!row) {
        if (a.root.visible) {
          physics.retire(a)
          a.root.visible = false
          a.hp = 0
          u.shadowPositions.value[i].set(100,0,100)
        }
        return
      }
      const [life,hp,pos,yaw,step,walk,swing,time,stun,flash,gait,strideScale,delay,hitSide,
        traversal,footfalls,calls] = row
      if (!hp) return
      const fresh = !a.root.visible || a.life !== life
      if (fresh) {
        physics.retire(a)
        a.reset(run.wave)
        a.root.visible = true
        a.body.fromArray(pos)
        a.root.rotation.y = yaw
        a.step = step
        a.life = life
        goals[i] = { at:new T.Vector3() }
      }
      const goal = goals[i]
      goal.at.fromArray(pos)
      goal.yaw = yaw
      goal.step = step
      // Monotonic counts survive repeated or skipped snapshots. Never
      // replay a whole backlog of steps after a slow network frame.
      a.gait = gait
      if (footfalls > a.footfalls) playZombie('step',a,goal.at)
      if (calls > a.calls || (calls==null && a.delay>0 && delay<=0)) playZombie('cry',a)
      Object.assign(a, { hp, walk, swing, time, stun, flash, strideScale, delay, hitSide,
        footfalls, calls, traversal:decode(traversal) })
      if (fresh) a.animate()
    })
  }
  function animate(dt) {
    const blend = 1 - Math.exp(-dt * 38)
    for (const a of actors) {
      if (!a.hp) continue
      const goal = goals[a.id]
      a.body.lerp(goal.at, blend)
      const angle = goal.yaw - a.root.rotation.y
      a.root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * blend
      a.step += (goal.step - a.step) * blend
      a.animate()
    }
  }
  return { frame, read, animate }
}
