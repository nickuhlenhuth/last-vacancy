import { MathUtils } from 'three'
import { advance, headroom } from './traversal.js'

const { sin, cos, hypot, max, min, PI } = Math
const { clamp, smoothstep } = MathUtils
const shoveTime = 0.95
export const shoving = (g) => g.shove > shoveTime - 0.36

export function jump(g) {
  if (!g.hp || g.mode !== 'playing' || g.finish || g.height || g.lift || g.traversal) return
  g.jumpRequested = true
}

// A shove makes space even during a reload. Interrupt the lunge immediately,
// then move the cast over several frames through the normal collision solver.
export function shove(g, player, actors, nav, play) {
  if (g.mode !== 'playing' || g.finish || g.shove || g.traversal) return
  g.shove = shoveTime
  g.pushed = []
  for (const a of actors) {
    if (!a.hp) continue
    const x = a.body.x - player.x,
      z = a.body.z - player.z,
      d = hypot(x, z)
    if (d > 1.86 || -x * sin(g.yaw) - z * cos(g.yaw) <= d * 0.52) continue
    if (player.distanceTo(a.body) > 1.86 || !nav.clear(player, a.body, 1)) continue
    a.swing = 0
    a.delay = max(a.delay, 0.36)
    a.stun = 0.36
    a.hitSide = Math.sign(x * cos(g.yaw) - z * sin(g.yaw))
    g.pushed.push({ a, dx: x / d, dz: z / d })
  }
  play('shove')
  if (g.pushed.length) play('hit')
}

export function pushBack(g, dt, nav) {
  const t = shoveTime - g.shove
  g.shove = max(0, g.shove - dt)
  const distance = 1.08 * (smoothstep(t + dt, 0, 0.23) - smoothstep(t, 0, 0.23))
  if (distance > 0)
    for (const { a, dx, dz } of g.pushed) {
      if (!a.hp || a.traversal) continue
      a.body.x += dx * distance
      a.body.z += dz * distance
      nav.constrain(a.body, a)
    }
  g.thrust = smoothstep(t + dt, 0, 0.1) * (1 - smoothstep(t + dt, 0.1, 0.36))
}

export function movePlayer(g, dt, player, keys, stick, nav, play) {
  if (g.shove) pushBack(g, dt, nav)
  const x = g.finish ? 0 : keys.has('KeyD') - keys.has('KeyA') + stick.x
  const f = g.finish ? 0 : keys.has('KeyW') - keys.has('KeyS') - stick.y
  const dx = x*cos(g.yaw) - f*sin(g.yaw), dz = -f*cos(g.yaw) - x*sin(g.yaw)
  if (g.jumpRequested) {
    g.jumpRequested = false
    const moving = hypot(dx,dz) > .1
    g.traversal = !g.toss && !g.finish && nav.traverse(player,
      moving ? dx : -sin(g.yaw), moving ? dz : -cos(g.yaw))
    g.crouched = false
    if (!g.traversal && !headroom(player)) g.lift = 3.8
  }
  if (g.traversal) {
    advance(g,player,dt,play)
    g.duck = MathUtils.damp(g.duck,headroom(player),19,dt)
    g.bob = g.sway = g.land = 0
    g.focus = max(0,g.focus-dt*8)
    g.sprint = max(0,g.sprint-dt*7)
    g.zoom = MathUtils.damp(g.zoom,1,18,dt)
    return
  }
  if (g.lift || g.height) {
    g.height += dt * (g.lift - 7.5 * dt)
    g.lift -= 15 * dt
    if (g.height <= 0) {
      g.height = g.lift = 0
      g.land = 1
      play('step')
    }
  }
  g.land *= Math.exp(-dt * 12)
  const low = g.crouched || keys.has('ControlLeft') || keys.has('ControlRight') || headroom(player) > .1
  const busy = g.reload > 0 || shoving(g)
  const aim = g.slot < 3 && !busy && (keys.has('MouseRight') || keys.has('KeyQ') || keys.has('TouchAim'))
  const sprint = f > 0 && !low && !busy && !aim && !g.cool &&
    (keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.y < -1.65)
  const speed = low ? (aim ? 1.18 : 1.55) : aim ? 1.95 : sprint ? 5.35 : 3.05
  const v = dt * speed * (g.run?.pace ?? 1) / max(1, hypot(x, f))
  const startX = player.x, startZ = player.z
  // Keep the longest sprint frame shorter than the collision radius.
  const steps = max(1, Math.ceil(v * hypot(x, f) / .2))
  for (let i = 0; i < steps; i++) {
    const sx = v*dx/steps, sz = v*dz/steps
    if (player.y > .4 && (sx || sz)) {
      const fall = nav.walkOff(player,sx,sz)
      if (fall) {
        fall.from.y += g.height
        fall.peak += g.height
        g.height = g.lift = 0
        g.traversal = fall
        break
      }
    }
    player.x += sx
    player.z += sz
    nav.constrain(player)
  }
  const dist = hypot(player.x - startX, player.z - startZ)
  const approach = (value, on, duration) => clamp(value + (on ? dt : -dt) / duration, 0, 1)
  g.focus = approach(g.focus, aim, 0.16)
  g.sprint = approach(g.sprint, sprint && dist > 0.0001, 0.19)
  g.duck = approach(g.duck, low && !g.height, 0.18)
  g.duck = max(g.duck,headroom(player))
  g.zoom = 1 + 0.42 * smoothstep(g.focus, 0, 1) - 0.065 * smoothstep(g.sprint, 0, 1)

  const old = g.step
  if (!g.height) g.step += dist * (4.1 - 0.95 * g.sprint)
  if (Math.floor(old / PI) !== Math.floor(g.step / PI)) play('step')
  const amplitude = (0.022 + 0.012 * g.sprint) * (1 - 0.8 * g.focus) * (1 - 0.5 * g.duck)
  g.bob += ((g.step !== old ? amplitude * sin(g.step) : 0) - g.bob) * min(1, dt * 19)
  g.sway += (-0.011 * clamp(x, -1, 1) - g.sway) * min(1, dt * 11)
}
