import { MathUtils, Vector3 } from 'three'
import { deck, spans } from './motel/layout.js'

const { clamp, lerp, smoothstep } = MathUtils
const { min, max, hypot, sqrt } = Math

// From the hood, over the windshield and down to the trunk. Keep the same
// profile as court.car, including the offset of the cabin along local Z.
export function surface(b, z) {
  if (b.kind !== 'car') return b.box.max.y
  return lerp(.94, b.box.max.y, clamp(min((z+1.76)/.64, (1.29-z)/.73), 0, 1))
}

export function headroom(p) {
  if (p.y <= .92 || p.y > 1.65) return 0
  for (const [a,b] of spans) {
    const margin = min(p.z-a,b-p.z)
    if (margin > -.8) return smoothstep(p.y,.92,1.39)*smoothstep(margin,-.8,-.16)
  }
  return 0
}

// The contact point is fixed in the world. The animation, camera and remote
// copies use this same clock, including a short recovery after foot contact.
export function crossing(kind, from, edge, to) {
  const climb = kind === 'climb', drop = kind === 'drop'
  // A pursuer starting further inside a roof first runs out to the edge.
  const runOut = clamp((hypot(to.x-from.x,to.z-from.z)-.45)*.31,0,.31)
  const vaultRise = .48 + .62*max(0, edge.y-from.y-1.6)
  const rise = drop ? runOut : climb ? .56 + .19*(to.y-from.y) : vaultRise
  const peak = drop ? from.y : max(edge.y, to.y) + (climb ? .035 : .095)
  const fall = climb ? .16 : sqrt(2 * max(.04, peak-to.y) / 15)
  const duration = rise + fall + .155
  return { kind, from:new Vector3().copy(from), edge, to, peak, rise, fall, duration,
    yaw:Math.atan2(to.x-from.x, to.z-from.z), time:0 }
}

export function phase(m) {
  const up = m.rise ? min(1, m.time/m.rise) : 1
  const down = clamp((m.time-m.rise)/m.fall, 0, 1)
  const settle = max(0, (m.time-m.rise-m.fall)/.155)
  const plant = m.kind === 'drop' ? 0 : smoothstep(up,0,.26) * (1-smoothstep(up,.55,.94))
  const tuck = m.kind === 'drop' ? .42 * Math.sin(Math.PI*down) :
    smoothstep(up,.22,.91) * (1-smoothstep(down,m.kind==='vault' ? .16 : 0,.91))
  const impact = smoothstep(down,.77,1) * (1-smoothstep(settle,0,1))
  const blend = smoothstep(m.time,0,.145) * (1-smoothstep(settle,0,1))
  return { up, down, plant, tuck, impact, blend }
}

export function advance(who, p, dt, play) {
  const m = who.traversal
  const { from, to, edge, rise, fall, peak, kind } = m
  const before = m.time
  m.time = min(m.duration, before+dt)
  const { up, down } = phase(m)
  if (before < rise+fall && m.time >= rise+fall) play?.('step')
  if (kind === 'climb') {
    p.lerpVectors(from, to, smoothstep(m.time, rise*.23, rise+fall))
  } else if (kind === 'vault') {
    // Cross the top rail at the apex, keeping forward speed into the fall.
    const fraction = hypot(edge.x-from.x,edge.z-from.z) / hypot(to.x-from.x,to.z-from.z)
    const over = min(.72, max(.46, fraction + .14))
    const t = up < 1 ? over*up*up : lerp(over, 1, down*(2-down))
    p.lerpVectors(from, to, t)
  } else {
    const t = min(1,m.time/(rise+fall))
    p.lerpVectors(from,to,t*(1.45-.45*t))
  }
  p.y = up < 1 ? lerp(from.y, peak, smoothstep(up,.12,1)) : lerp(peak,to.y,down*down)
  if (m.time >= m.duration) {
    p.copy(to)
    who.traversal = null
  }
}

// Ease into a short look down at the planted hands. Never change the actual
// look input, so a turn during the vault carries through to the landing.
export function traversalView(cam, hero) {
  const m = hero.traversal
  if (!m) return
  const { plant, tuck, impact } = phase(m)
  const low = headroom(m.to)
  const high = smoothstep(m.edge.y-m.from.y,1.05,1.5)
  cam.position.y -= ((.32-.27*high)*plant + .26*tuck + .17*impact) * (1-.6*low)
  cam.rotation.x -= ((.47-.29*high)*plant+.14*tuck) * smoothstep(hero.pitch,-1,-.18)
  cam.rotation.z += .047*plant - .034*tuck
  if (low && m.kind === 'climb')
    cam.position.y = lerp(cam.position.y,min(cam.position.y,deck-.43),smoothstep(low,.1,.7))
}
