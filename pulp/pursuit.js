import * as T from 'three'
import { advance } from './traversal.js'
import { enter } from './survival/arrivals.js'
const { abs, atan2, cos, max, min, sin, PI } = Math
const ease = (x) => T.MathUtils.smoothstep(x, 0, 1)
function step(a, play) {
  a.footfalls++
  play('step',a)
}
function stride(a, distance, play) {
  const delta = (distance * 2 * PI) / (a.root.scale.x * (a.stride ?? 1) * (a.strideScale ?? 1))
  a.step += delta
  if (Math.floor(a.step / PI) !== Math.floor((a.step - delta) / PI)) step(a,play)
}
export function pursue(a, dt, player, sim, nav, play, harm) {
  const { id, root, body } = a
  let run = false
  if (sim) {
    const r = body.distanceTo(player)
    a.delay -= dt
    a.flash = max(0, a.flash - dt * 9)
    a.stun = max(0, a.stun - dt)
    if (a.traversal) {
      const error = a.traversal.yaw-root.rotation.y
      root.rotation.y += T.MathUtils.clamp(atan2(sin(error),cos(error)), -dt*10, dt*10)
      advance(a,body,dt,a.entry?.kind==='roof' ? null : ()=>step(a,play))
      if (!a.traversal) a.entry=null
      a.walk = max(0,a.walk-dt*5)
      return
    }
    // Stagger the follow-up growls so long pursuits stay audible.
    if (a.delay <= 0 && (!a.roared || a.delay <= a.nextGrowl)) {
      a.roared = true
      a.nextGrowl = a.delay - 7 - (id*1.7 + a.calls*2.3)%5
      a.calls++
      play('cry',a)
    }
    if (a.entry) {
      const distance = a.delay > 0 ? 0 : enter(a, dt)
      stride(a, distance, play)
      a.walk = T.MathUtils.lerp(a.walk, distance > 0 ? 1 : 0, min(1, dt * 7))
      return
    }
    const close = r <= 1.24 && abs(body.y-player.y)<.72 && nav.clear(body, player)
    const goal = a.swing || a.delay > 0 || close ? player : nav.guide(body, a.via ?? player)
    const yaw = atan2(goal.x-body.x, goal.z-body.z)
    const diff = yaw - root.rotation.y
    const error = atan2(sin(diff), cos(diff))
    if (a.swing > 0) {
      const beat = dt * (a.temper ?? 1)
      a.swing -= beat
      if (a.swing <= 0.79 && a.swing + beat > 0.79 && r < 1.77 && abs(error) < 1.18) harm(a.attackDamage)
    } else if (a.delay <= 0) {
      root.rotation.y += T.MathUtils.clamp(error, -dt * 3.2, dt * 3.2)
      if (!close && abs(error) < 1.62) {
        const surge = a.gait === 'rush' && r < 4 ? 1.38 :
          a.gait === 'limp' ? 1 + .34 * sin(a.step) : 1
        const speed = (a.speed ?? (id ? 1.21 : 1.04)) * surge
        const target = nav.chase(a, dt * speed * (1 - 0.74 * ease(a.stun / 0.31)), player, goal)
        run = target > 0.0001
        stride(a, target, play)
      } else if (!a.stun && close && abs(error) < 0.49) a.swing = 1.25
    }
  }
  a.walk = T.MathUtils.lerp(a.walk, run ? 1 : 0, min(1, dt * 7))
}
