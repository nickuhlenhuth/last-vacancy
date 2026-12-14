import * as T from 'three'
import { play } from '../../src/audio.js'
import { u } from '../render.js'
import { deck, flights, stairAt, wings } from '../motel/layout.js'

export const waveSize = wave => 6 + (wave - 1) * 3

const types = {
  limp: [0.74, 0.82, 0.86],
  stalk: [1.09, 1, 1],
  rush: [1.47, 1.34, 1.54],
}
const approaches = wings.map(({ stair, side, edge }) => ({
  stair, side, edge,
  landings: flights.map(f => new T.Vector3(stair, deck, (f.landing + f.end) / 2)),
}))

// At the stair entrance, let one follower take the open flight if the
// shorter one is busy. Keep that route until the landing or a target change.
function flank(a, target, actors) {
  const { x, y, z } = a.body
  if (target.y < deck || y >= deck) return
  const wing = approaches.find(w => (target.x - w.edge) * w.side >= 0)
  if (!wing || Math.abs(x - wing.stair) > 1.6) return
  const { landings, stair } = wing
  if (a.via && landings.includes(a.via)) return a.via
  if (y > 0 || z < flights[0].foot || z > flights[1].foot) return
  const busy = i => actors.some(other => {
    if (!other.hp || other === a) return false
    const p = other.body
    return other.via === landings[i] || (p.y > 0 && p.y < deck &&
      Math.abs(p.x - stair) < .95 && stairAt(p.x,p.z) === flights[i])
  })
  const near = target.z < (landings[0].z + landings[1].z) / 2 ? 0 : 1
  if (busy(near) && !busy(1-near)) return landings[1-near]
}

export function waves({ run, g, player, actors, nav, ally, hurt }) {
  let remaining, next, cursor
  let lastStep
  function crowdSound(type, pan, voice) {
    if (type === 'step') {
      if (g.clock - lastStep < 0.1) return
      lastStep = g.clock
    }
    play(type, pan, voice)
  }
  function park(a) {
    a.entry = a.traversal = null
    a.hp = 0
    a.root.visible = false
    u.shadowPositions.value[a.id].set(100, 0, 100)
    a.died = -Infinity
  }
  function reset() {
    for (const a of actors) park(a)
    cursor = 0
    run.arrivals.reset()
    lastStep = -1
  }
  function spawn() {
    // Only reuse a rig once its fall has retired from Rapier.
    let a
    for (let n = 0; n < actors.length; n++) {
      const actor = actors[cursor++ % actors.length]
      if (!actor.hp && g.clock - actor.died > 3.64) {
        a = actor
        break
      }
    }
    if (!a) return false
    const { wave, total } = run
    const i = total - remaining
    const first = wave === 1
    const route = run.arrivals.choose(i)
    if (!route) return false
    a.reset(wave)
    a.life = (a.life || 0) + 1
    a.via = null
    a.root.visible = true
    a.body.copy(route.from)
    a.entry = route.kind === 'room' ? null : route
    a.root.rotation.y = route.yaw
    const roll = first ? [0.96, 0.54, 0.84, 0.12, 0.5, 0.9][i] : Math.random()
    a.gait = roll < Math.min(0.57, 0.11 + wave * 0.06) ? 'rush' : roll > 0.78 ? 'limp' : 'stalk'
    const [speed, temper, strideScale] = types[a.gait]
    a.strideScale = strideScale
    a.speed = speed * (1 + Math.min(0.83, (wave - 1) * 0.068)) * (0.95 + 0.025 * (a.id % 5))
    a.temper = temper + Math.min(0.48, (wave - 1) * 0.037)
    a.delay = route.kind === 'door' ? (i % 12 === 1 ? .51 : .35) : .34 + Math.random() * .46
    a.step = (a.id * 2.31 + wave) % (Math.PI * 2)
    a.preferAlly = (a.id + i + wave) % 3 === 0 || a.id % 4 === 1
    a.victim = player
    a.tick(0, player, false)
    remaining--
    return true
  }
  function begin() {
    for (const a of actors) park(a)
    run.wave++
    run.phase = 'horde'
    run.unhurt = true
    run.total = run.left = remaining = waveSize(run.wave)
    run.arrivals.begin()
    const count = run.wave === 1 ? 4 : Math.min(3 + run.wave, 8)
    for (let i = 0; i < count; i++) spawn()
    next = run.wave === 1 ? 3.4 : 1.4
    play('thunder')
  }
  function tick(dt) {
    if (remaining && (next -= dt) <= 0 && spawn()) next = Math.max(0.38, 1.55 - 0.125 * run.wave)
    const bot = ally.state
    for (const a of actors) {
      if (!a.hp) continue
      if (run.team) {
        const target = run.team.target(a)
        if (!target) break
        a.victim = target.body
      } else {
        const close =
          a.body.distanceTo(bot.body) < a.body.distanceTo(player) * (a.preferAlly ? 1.2 : 0.61)
        if (!a.swing) a.victim = bot.hp && (!g.hp || close) ? bot.body : player
      }
      const victim = a.victim
      a.via = flank(a, victim, actors)
      a.tick(dt, victim, true, nav, crowdSound, damage => {
        if (!nav.clear(a.body, victim)) return
        if (run.team) run.team.harm(victim, damage)
        else if (victim === player) hurt(damage)
        else ally.hurt(damage)
      })
      if (!run.team && !g.hp && !bot.hp) break
    }
  }
  return { reset, begin, tick }
}
