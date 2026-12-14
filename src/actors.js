import clerk from '../art/clerk.webp'
import waitress from '../art/waitress.webp'
import clerkRun from '../art/clerk-run.webp'
import waitressRun from '../art/waitress-run.webp'
import view from '../art/sidearm.webp'
import motel from '../art/motel.webp'

export const clamp = (x, l, h) => Math.max(l, Math.min(h, x))
export const mix = (x, y, t) => x + (y - x) * t
export const rand = (a, b) => mix(a, b, Math.random())
export const resources = {}
async function decode(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

// Authored cels. Coordinates are relative to each actor's 3 x 2 animation sheet.
// Head centers follow the pose, including the knockback frame.
const heads = [
  [
    [212, 110],
    [622, 94],
    [1025, 82],
    [220, 732],
    [625, 740],
    [1042, 705],
    [193, 123],
    [535, 75],
    [1031, 116],
  ],
  [
    [217, 121],
    [630, 122],
    [1034, 100],
    [227, 763],
    [634, 762],
    [1042, 736],
    [211, 141],
    [534, 98],
    [1038, 139],
  ],
]
function sheet(image, person, reactions) {
  const bitmap = document.createElement('canvas')
  bitmap.width = bitmap.height = 1254
  const ctx = bitmap.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, 1254, 1254).data
  return Array.from({ length: 6 }, (_, i) => {
    const row = i > 2,
      col = i % 3
    const split = reactions ? (person ? 648 : 641) : person ? 622 : 627
    const cols = reactions && row ? [0, 420, person ? 802 : 804, 1254] : [0, 414, 835, 1254]
    const left = cols[col],
      top = row ? split : 0
    const w = cols[col + 1] - left,
      h = (row ? 1254 : split) - top
    const cx = col * 418 + 209
    const feet = person
      ? [617, 619, 605, 1248, 1253, 1250, 628, 629, 629, 1204, 1215, 1214]
      : [617, 610, 580, 1240, 1237, 1234, 619, 614, 615, 1200, 1199, 1183]
    const foot = feet[i + (reactions ? 6 : 0)]
    const [hx, hy] = heads[person][i + (reactions ? 6 : 0)] || [0, 0]
    return {
      image,
      left,
      top,
      w,
      h,
      cx,
      foot,
      hx,
      hy,
      opaque(x, y) {
        if (x < left || y < top || x >= left + w || y >= top + h) return false
        return pixels[(Math.floor(y) * 1254 + Math.floor(x)) * 4 + 3] > 90
      },
    }
  })
}

export async function load() {
  const [a, b, c, d, weapon, back] = await Promise.all(
    [clerkRun, waitressRun, clerk, waitress, view, motel].map(decode),
  )
  resources.sheets = [
    [...sheet(a, 0, false), ...sheet(c, 0, true)],
    [...sheet(b, 1, false), ...sheet(d, 1, true)],
  ]
  Object.assign(resources, { weapon, back })
}
export function spawn(id) {
  return {
    id,
    hp: 3,
    phase: 'idle',
    timer: id ? 1.35 : 0.28,
    stride: id ? 0.13 : 0,
    x: id ? 1.08 : -1.05,
    z: id ? 4.46 : 3.5,
    size: id ? 1.77 : 1.86,
    frame: id ? 6 : 0,
    flash: 0,
    lane: id ? 1 : -1,
    elapsed: 0,
    lastStep: -1,
  }
}
export function setPhase(actor, phase, timer) {
  Object.assign(actor, { phase, timer, elapsed: 0 })
}
export function advance(actor, game, dt, sound, hurt) {
  const a = actor,
    p = game.player
  a.elapsed += dt
  a.timer -= dt
  a.flash = Math.max(0, a.flash - dt)
  const dx = p.x - a.x,
    dz = a.z - p.z
  const pan = clamp(-dx * 0.48, -1, 1)
  switch (a.phase) {
    case 'down':
      a.frame = a.elapsed < 0.1 ? 7 : a.elapsed < 0.23 ? 9 : a.elapsed < 0.36 ? 10 : 11
      if (a.elapsed >= 0.36 && !a.landed) {
        a.landed = true
        sound('fall', pan)
      }
      break
    case 'idle':
      if (a.timer <= 0) {
        setPhase(a, 'run', 0)
        sound('cry', pan, a.id)
      }
      break
    case 'stun':
      a.frame = 7
      a.z += dt * 0.66
      if (a.timer <= 0) setPhase(a, 'run', 0)
      break
    case 'run': {
      const speed = a.id ? 1.06 : 0.83
      const weave = 0.14 * Math.sin(game.time * 3 + 2 * a.id)
      const target = p.x + a.lane * (0.48 + clamp((dz - 1.5) * 0.22, 0, 0.9)) + weave
      a.x += clamp(target - a.x, -dt * 1.42, dt * 1.42)
      a.z = Math.max(p.z + 1.36, a.z - dt * speed)
      a.stride += dt * (a.id ? 1.7 : 1.45)
      a.frame = Math.floor(a.stride * 6) % 6
      if (a.lastStep !== Math.floor(a.stride * 2)) {
        a.lastStep = Math.floor(a.stride * 2)
        sound('step', pan)
      }
      if (dz < 1.76 && Math.abs(dx) < 1.07) setPhase(a, 'reach', 0.59)
      break
    }
    case 'reach':
      a.frame = 8
      if (a.timer <= 0) {
        if (dz < 2.18 && Math.abs(dx) < 1.05) hurt(a)
        setPhase(a, 'recover', 0.73)
      }
      break
    case 'recover':
      a.frame = 6
      if (a.timer <= 0) setPhase(a, 'run', 0)
  }
}

// Perspective projection onto the parking lot. Standing figures share a
// ground plane, and the same projection is used for pointer hit testing.
export function project(a, g) {
  const { w, h, player: p } = g
  const d = Math.max(1.3, a.z - p.z)
  const f = Math.min(h * 0.87, w * 1.21)
  const ratio = clamp(w / h, 0.42, 2.5)
  const r = Math.min(1, Math.max(0.54, ratio / 1.32))
  const falling = a.phase === 'down'
  const run = a.phase === 'run'
  const reach = a.phase === 'reach' ? Math.sin(a.elapsed * 4.5) * 0.09 : 0
  const s = f / (d - reach)
  const scale = (a.size * s) / 605
  const wobble = Math.sin(g.clock * 1.8 + a.id * 3.5)
  const offset = falling ? 0 : run ? Math.cos(a.stride * Math.PI * 2) * 0.035 : wobble * 0.017
  let x = w * 0.5 + (a.x - p.x + offset) * s * r
  const border = Math.min(w * 0.14, s * 0.27)
  x = clamp(x, border, w - border)
  const y =
    h * (ratio < 0.86 ? 0.514 : 0.538) +
    (1.26 + p.bob) * s -
    (run
      ? Math.abs(Math.sin(a.stride * 2 * Math.PI)) * 0.052
      : a.frame === 6
        ? 0.009 * (wobble + 1)
        : 0) *
      s
  const cel = resources.sheets[a.id][a.frame]
  const flip = a.frame === 3 || a.frame === 4
  const left = x + (flip ? cel.cx - cel.left - cel.w : cel.left - cel.cx) * scale,
    top = y + (cel.top - cel.foot) * scale
  return { a, cel, d, s, x, y, left, top, flip, scale, width: scale * cel.w, height: scale * cel.h }
}
export function testHit(t, x, y) {
  const c = t.cel
  const sx = (t.flip ? t.left + t.width - x : x - t.left) / t.scale + c.left,
    sy = (y - t.top) / t.scale + c.top
  const pad = clamp(6 / t.scale, 8, 29)
  for (const [ax, ay] of [
    [0, 0],
    [pad, 0],
    [-pad, 0],
    [0, pad],
    [0, -pad],
  ]) {
    if (c.opaque(sx + ax, sy + ay)) {
      return ((sx - c.hx) / 76) ** 2 + ((sy - c.hy) / 87) ** 2 <= 1 ? 'critical' : 'hit'
    }
  }
  return null
}
