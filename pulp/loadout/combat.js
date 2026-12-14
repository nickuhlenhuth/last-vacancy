import * as T from 'three'
import { duration, release, departure, tumble, spinBy } from './toss.js'
import { pulseFrames } from './charge.js'
import { cellTime } from './firing.js'
import { exchangeFrames } from './rifle.js'
import { brassAudio, exchangeAudio } from './rifle-sounds.js'
import { slots } from './kit.js'
import { reserves } from './ammo.js'
import { shoving } from '../movement.js'
import { play } from '../../src/audio.js'
import { impact, star } from '../../src/paint.js'

const V = T.Vector3
const { PI, sin, cos, max, min } = Math
const shotgunRange = 10
const patternHeight = .76
// A dense core makes close hits reliable. The outer ring can catch neighbors.
const pattern = [[0,0], [.29,0], [-.29,0], [0,.29], [0,-.29]]
for (let n = 0; n < 8; n++) pattern.push([cos(n * PI / 4), sin(n * PI / 4)])

function shotgunDamage(hit) {
  const d = hit.distance
  const cap = d < 3.5 ? 5 : d < 5.5 ? 3 : d < 7.5 ? 2 : 1
  return min(cap, hit.pellets + Number(hit.head))
}

function behind(a, player) {
  const x = player.x - a.body.x, z = player.z - a.body.z
  const yaw = a.root.rotation.y
  // Rear 120 degrees, using the same horizontal facing as pursuit.
  return x * sin(yaw) + z * cos(yaw) < -0.5 * Math.hypot(x, z)
}

// The burst lives in the courtyard, so it is occluded and reflected like the cast.
function burstArt() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  for (const [size, color] of [[247,'#170e1c'],[225,'#ee4321'],[173,'#ffa512'],[126,'#fff1a3']]) {
    star(ctx,256,256,size,color)
    ctx.translate(256,256)
    ctx.rotate(0.06)
    ctx.translate(-256,-256)
  }
  return new T.CanvasTexture(canvas)
}

export function combat({ g, scene, cam, camera, actors, nav, physics, spray, hud, voice, grenade }) {
  // Guests hear their hit reactions once the host confirms the result.
  const guest = () => g.run?.team?.host === false
  const signs = scene.children.filter(obj => obj.name === 'Marquee')
  const ray = new T.Raycaster()
  const cross = new T.Vector2()
  const probe = new T.Ray()
  const art = burstArt()
  const throws = []
  let previous = 0, queued = null, cancelReload
  const windingUp = () => g.toss > duration-release
  function reset() {
    for (const item of throws) {
      scene.remove(item.prop, item.burst)
      item.burst.material.dispose()
    }
    throws.length = 0
    previous = 0
    queued = null
    cancelReload?.()
    cancelReload = null
    Object.assign(g, {
      fireTimes: [], slot: 0, stock: slots.map((s) => s.size ?? null), hits: 0, elapsed: 0,
      reserve: reserves(g.run),
      drawTime: 0, slash: 0, toss: 0, blast: 0, bloom: 0, uses: slots.map(() => 0),
    })
  }
  function interrupt() {
    cancelReload?.()
    cancelReload = queued = null
    g.trigger = false
    g.reload = g.fire = g.kick = g.slash = 0
    if (windingUp()) g.stock[4]++
    g.toss = 0
  }
  const busy = () => g.run && (!g.hp || g.run.rescue?.holding)
  function equip(index) {
    if (busy()) return
    if (g.mode !== 'playing' || g.finish || index === g.slot) return
    if (g.run && !g.run.owned[index]) return
    if (index === 4 && !g.stock[4]) return
    // A swap during anticipation waits for the fingers to release the prop.
    if (windingUp()) {
      queued = index
      return
    }
    if (g.slot !== 4) previous = g.slot
    cancelReload?.()
    cancelReload = null
    g.slot = index
    g.fireTimes.length = 0
    g.reload = g.fire = g.kick = g.slash = g.toss = g.bloom = 0
    g.drawTime = 0.18
    g.trigger = false
    play('draw')
    hud()
  }
  function reload() {
    if (busy()) return
    const item = slots[g.slot]
    if (g.mode !== 'playing' || g.reload || g.finish || !item.reload || !g.reserve[g.slot] || g.stock[g.slot] === item.size) return
    g.reload = item.reload
    const speed = g.run?.quick ? 1.5 : 1
    cancelReload = g.slot === 2 ? exchangeAudio(-1,0,speed) :
      play(g.slot === 1 ? 'scatter-load' : 'sidearm-load',0,0,speed)
    voice.reload(!g.stock[g.slot], actors.filter(a => a.hp && a.body.distanceTo(cam.position) < 4).length >= 3, item.size)
    hud()
  }
  function feedback(hit, direction, mine, impactSound) {
    const { a, head } = hit
    a.flash = 1
    a.swing = 0
    a.stun = 0.36
    a.hitSide = hit.side
    if (mine) {
      g.mark = 0.17
      g.lastKill = a.hp === 0
    }
    spray.add(hit.point, g.yaw, a.hp ? 'body' : head ? 'critical' : 'finish', g.clock, undefined, a.body.y)
    if (hit.surface) a.wounds.mark(hit.surface, g.clock)
    if (!a.hp) physics.start(a, hit, direction)
    if (impactSound) play(a.hp ? 'hit' : 'kill')
  }
  function damage(hit, amount, direction, assist = false, impactSound = true) {
    const { a, head } = hit
    const team = g.run?.team
    if (team && !team.host) return team.hit(hit, amount, direction)
    const power = assist ? assist.bag?.power : g.run?.power
    if (power > 0) amount *= 2
    // Resolve on the host against full spawn health. A grouped blast counts
    // once, and a body hit can never beat a headshot on the same target.
    if (a.headshots > 1 && (head || hit.slot === 1)) {
      const portion = a.maxHp / a.headshots
      amount = head ? portion : min(amount, portion)
    }
    a.hp = max(0, a.hp - amount)
    feedback(hit, direction, !assist, impactSound)
    team?.impact(hit, direction, assist || team.me)
    if (!a.hp) {
      if (!assist) {
        g.kills++
        if (head) g.criticals++
      }
      if (g.run) g.run.kill(a, assist, head)
      else if (g.kills === actors.length) g.finish = 2.28
    }
  }
  function assist(a, point, direction) {
    damage({ a, point, side: 1 }, 1, direction, true)
    hud()
  }
  // Slopes in camera space stay consistent across screen sizes and FOVs.
  function spread() {
    if (g.slot === 1) return .145 * (1 - .35 * g.focus)
    if (g.slot === 2) return .045 * g.bloom * (1 - .72 * g.focus)
    return 0
  }
  function reticleSpread() {
    const radius = spread() * g.h * cam.projectionMatrix.elements[5] / 2
    return { radius, aspect: g.slot === 1 ? patternHeight : 1 }
  }
  function trace(x, y, range = Infinity) {
    const projection = cam.projectionMatrix.elements
    ray.setFromCamera(cross.set(x * projection[0], y * projection[5]), cam)
    let nearest = min(range, nav.cover(ray.ray)), hit
    for (const a of actors) {
      const result = a.hit(ray)
      if (result && result.distance < nearest) {
        hit = result
        nearest = hit.distance
      }
    }
    return hit
  }
  function contacts() {
    const hits = new Map()
    const width = spread()
    if (g.slot === 1) {
      for (const [x, y] of pattern) {
        const hit = trace(x * width, y * width * patternHeight, shotgunRange)
        if (!hit) continue
        // Resolve just once per infected, including the wound, fall and score.
        const group = hits.get(hit.a)
        if (!group) {
          hits.set(hit.a, { ...hit, pellets: 1, dir: ray.ray.direction.clone() })
        } else {
          group.pellets++
          const distance = min(group.distance, hit.distance)
          if (hit.head && !group.head) {
            Object.assign(group, hit)
            group.dir.copy(ray.ray.direction)
          }
          group.distance = distance
        }
      }
    } else {
      // A repeatable spiral keeps rapid fire varied without moving the first shot.
      const n = g.uses[g.slot]
      const angle = n * PI * (3 - Math.sqrt(5))
      const radius = width * Math.sqrt((1 + (n * 3) % 7) / 7)
      const hit = trace(cos(angle) * radius, sin(angle) * radius)
      if (hit) hits.set(hit.a, { ...hit, dir: ray.ray.direction.clone() })
      if (g.slot === 2) g.bloom = min(1, g.bloom + .34)
    }
    return hits
  }
  function nearby(origin, radius, arc = false) {
    const list = []
    for (const a of actors) {
      if (!a.hp) continue
      const point = a.joints.chest.child.getWorldPosition(new V())
      const delta = point.clone().sub(origin)
      const d = delta.length()
      if (d > radius) continue
      delta.normalize()
      if (arc && delta.dot(ray.ray.direction) < 0.54) continue
      probe.set(origin, delta)
      if (nav.cover(probe) < d) continue
      list.push({ a, point, dir: delta, side: Math.sign(delta.x), distance: d })
    }
    return list
  }
  function launch(age) {
    g.run?.team?.spent(4, 1)
    camera()
    cam.updateMatrixWorld()
    const prop = grenade.clone()
    prop.visible = true
    departure(prop,cam.aspect,Math.tan(T.MathUtils.degToRad(cam.getEffectiveFOV()/2))/Math.tan(T.MathUtils.degToRad(29.5)))
    const centre = prop.position.clone().applyMatrix4(cam.matrixWorld)
    const spin = prop.quaternion.clone().premultiply(cam.quaternion)
    const velocity = new V(-.10,0,-8).applyQuaternion(cam.quaternion)
    velocity.y += 2.15
    const burst = new T.Sprite(new T.SpriteMaterial({ map: art, depthWrite: false }))
    burst.visible = false
    scene.add(prop, burst)
    throws.push({ prop, burst, centre, spin, velocity, firstFrame: age, age: 0, flash: 0 })
  }
  function fly(dt) {
    for (let i = throws.length - 1; i >= 0; i--) {
      const item = throws[i]
      const { prop, burst, velocity } = item
      const p = item.centre
      if (!prop.visible) {
        item.flash += dt
        burst.scale.setScalar(0.72 + 3.9 * T.MathUtils.smootherstep(item.flash, 0, 0.36))
        burst.material.opacity = 1 - T.MathUtils.smoothstep(item.flash, 0.12, 0.46)
        if (item.flash >= 0.46) {
          scene.remove(prop, burst)
          burst.material.dispose()
          throws.splice(i, 1)
        }
        continue
      }
      const stepTime = item.firstFrame ?? dt
      item.firstFrame = null
      item.age += stepTime
      // Integrate at the midpoint so a long render frame doesn't lower the arc.
      velocity.y -= 7.5 * stepTime
      probe.origin.copy(p)
      probe.direction.copy(velocity).normalize()
      const step = stepTime * velocity.length()
      velocity.y -= 7.5 * stepTime
      const wall = nav.cover(probe)
      p.addScaledVector(probe.direction, max(0, min(step, wall - 0.08)))
      p.y = max(0.12, p.y)
      tumble(prop,p,spinBy(item.spin,stepTime))
      if (p.y > 0.12 && wall > step + 0.08 && item.age < 1.5 &&
          !actors.some(a => a.hp && Math.hypot(a.body.x-p.x,a.body.z-p.z)<0.48 && p.y>=a.body.y && p.y<a.body.y+1.8)) continue
      prop.visible = false
      burst.visible = true
      burst.position.copy(p)
      burst.position.y += 0.46
      g.blast = 1
      play('blast')
      g.run?.team?.blast(p)
      const victims = nearby(p, 3.45)
      for (const hit of victims) {
        const amount = hit.distance < 1.8 ? 6 : hit.distance < 2.85 ? 3 : 1
        damage(hit, amount, hit.dir, false, false)
      }
      if (victims.length && !guest()) voice.shot({ hit: true, kill: victims.some(hit => !hit.a.hp) })
      hud()
    }
  }
  function shoot() {
    if (busy()) return
    if (g.mode !== 'playing' || g.traversal || g.reload || g.cool || g.finish || shoving(g)) return
    const i = g.slot, item = slots[i]
    if (g.stock[i] === 0) return reload()
    g.cool = item.interval
    g.drawTime = 0
    g.uses[i]++
    g.run?.team?.attack(i)
    if (item.size) g.stock[i]--
    camera()
    cam.updateMatrixWorld()
    ray.setFromCamera(cross.set(0, 0), cam)
    if (i === 4) {
      g.toss = duration
      play('rattle')
    } else if (i === 3) {
      g.slash = item.interval
      play('slice')
      const hit = nearby(cam.position, 1.92, true).sort((a,b) => a.distance-b.distance)[0]
      if (hit) {
        play('cut')
        const backstab = behind(hit.a, cam.position)
        damage(hit, backstab ? hit.a.hp : 2, ray.ray.direction, false, false)
        impact(g, g.aim.x, g.aim.y, backstab ? 'backstab' : 'slash')
        if (!guest()) voice.shot({ hit: true, kill: !hit.a.hp })
      }
    } else {
      g.shots++
      g.fireTimes.push(g.clock)
      if (g.fireTimes.length > 4) g.fireTimes.shift()
      g.fire = 0.105
      g.kick = 1
      play(['sidearm', 'scatter', 'rapid'][i])
      const hits = contacts()
      if (hits.size) g.hits++
      let mark = null
      const before = g.kills
      for (const hit of hits.values()) {
        hit.slot = i
        const amount = i === 1 ? shotgunDamage(hit) : hit.head ? hit.a.hp : 1
        damage(hit, amount, hit.dir, false, !mark)
        if (hit.head && !hit.a.hp) mark = 'critical'
        else mark ??= 'body'
      }
      if (mark) g.lastKill = g.kills > before
      impact(g, g.aim.x, g.aim.y, mark)
      let sign = false
      if (!mark) {
        ray.setFromCamera(cross.set(0, 0), cam)
        const board = ray.intersectObjects(signs, false)[0]
        sign = !!board && board.distance <= nav.cover(ray.ray) + 0.14
      }
      if (!mark || !guest()) voice.shot({ hit: !!mark, kill: g.kills > before, critical: mark === 'critical', sign })
    }
    hud()
  }
  function tick(dt) {
    g.elapsed += dt
    g.bloom = max(0, g.bloom - 1.65 * dt)
    g.blast *= Math.exp(-dt * 7)
    g.drawTime = max(0,g.drawTime-dt)
    g.slash = max(0,g.slash-dt)
    if (g.toss) {
      const before = duration-g.toss
      g.toss = max(0,g.toss-dt)
      const time = duration-g.toss
      if (before < .218 && time >= .218) play('cast')
      if (before < release && time >= release) launch(time-release)
      if (time >= .414 && queued !== null) {
        equip(queued)
        queued = null
      } else if (!g.toss && !g.stock[4]) equip(previous)
    }
    fly(dt)
    if (g.slot === 1 && g.fireTimes.length) {
      const at = g.fireTimes.at(-1) + cellTime
      if (g.clock >= at && g.clock - dt < at) play('cell-tick', .52)
    }
    if (g.slot === 2) {
      for (const shot of g.fireTimes) brassAudio(shot, g.clock-dt, g.clock)
    }
    if (g.reload) {
      const before = g.reload
      const speed = g.run?.quick ? 1.5 : 1
      g.reload = max(0, g.reload - dt * speed)
      if (g.slot === 1) {
        for (const [row, frame] of pulseFrames.entries()) {
          const beat = slots[1].reload - frame / 60
          if (before > beat && g.reload <= beat && g.stock[1] < 2 * (row + 1)
              && g.stock[1] + g.reserve[1] > 2 * row) play('pack-pulse', -.26, row)
        }
      }
      if (g.slot === 2) {
        const full = slots[2].reload
        cancelReload = exchangeAudio((1-before/full)*exchangeFrames,
          (1-g.reload/full)*exchangeFrames, speed, cancelReload)
      }
      if (!g.reload) {
        cancelReload = null
        // Commit only on completion. Switching or going down cancels for free.
        const i = g.slot
        const rounds = min(slots[i].size - g.stock[i], g.reserve[i])
        g.stock[i] += rounds
        g.reserve[i] -= rounds
        g.run?.team?.spent(i, rounds)
        hud()
      }
    } else if (!g.stock[g.slot] && g.reserve[g.slot] && !g.cool) reload()
    if (g.trigger && g.slot === 2 && g.stock[g.slot] && !g.cool) shoot()
  }
  function remoteBlast(position) {
    const burst = new T.Sprite(new T.SpriteMaterial({ map: art, depthWrite: false }))
    burst.position.fromArray(position)
    burst.position.y += .46
    scene.add(burst)
    throws.push({ prop: new T.Object3D(), burst, flash: 0 })
    throws.at(-1).prop.visible = false
    play('blast')
  }
  return { reset, interrupt, equip, reload, shoot, tick, assist, damage, feedback, remoteBlast, reticleSpread, pending: () => throws.length + Number(windingUp()), airborne: () => throws.some(t => t.prop.visible) }
}
