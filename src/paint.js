import { resources, project, rand, clamp } from './actors.js'
import { paintBlood } from './blood-canvas.js'
const pi = Math.PI,
  T = 2 * pi
const ink = '#0b1015',
  ivory = '#fff8d9',
  gold = '#ffbd23',
  red = '#f63625'
const drops = Array.from({ length: 440 }, () => [
  Math.random(),
  Math.random(),
  Math.random(),
  Math.random(),
])
const cracks = Array.from({ length: 60 }, () => [Math.random(), Math.random(), Math.random()])
const burst = Array.from({ length: 36 }, (_, i) => [
  (T * i) / 36,
  i % 2 ? rand(0.24, 0.53) : rand(0.56, 1.02),
])
function poly(c, pts, color, stroke, width = 2) {
  c.beginPath()
  for (const p of pts) c.lineTo(...p)
  c.closePath()
  c.fillStyle = color
  c.fill()
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}
function glow(c, x, y, r, color) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color)
  light.addColorStop(1, 'transparent')
  c.fillStyle = light
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function oval(c, x, y, rx, ry, color) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, T)
  c.fillStyle = color
  c.fill()
}

function background(c, g) {
  const { w, h, clock: t, player: p } = g
  const img = resources.back
  const z = Math.max(w / img.width, h / img.height) * (1.047 + 0.038 * p.z)
  const bw = img.width * z,
    bh = img.height * z
  const x = (w - bw) / 2 - clamp(p.x * h * 0.04, -(bw - w) * 0.46, (bw - w) * 0.46)
  const y = (h - bh) * 0.506 + p.bob * h * 0.21
  c.drawImage(img, x, y, bw, bh)
  c.save()
  c.globalCompositeOperation = 'screen'
  const flicker = 1 - 0.65 * (Math.sin(t * 3.7) > 0.98 && Math.sin(t * 59) > 0.12)
  c.globalAlpha = flicker
  glow(c, x + 0.259 * bw, y + 0.27 * bh, 0.17 * bh, '#ff30184f')
  glow(c, x + 0.279 * bw, y + 0.78 * bh, 0.14 * bh, '#ff250e4e')
  glow(c, x + 0.79 * bw, y + 0.55 * bh, 0.235 * bh, '#ffa63036')
  if (g.light > 0) {
    c.globalAlpha = g.light
    glow(c, x + bw * 0.51, y + bh * 0.18, bh * 0.76, '#b1efff')
    c.fillStyle = '#9cceff50'
    c.fillRect(0, 0, w, h)
  }
  c.restore()
}

function rain(c, g, near) {
  const { clock: t, w, h } = g
  const u = h / 850
  c.save()
  c.lineWidth = near ? Math.max(1.1, u * 1.35) : Math.max(0.6, u * 0.82)
  c.strokeStyle = near ? '#c7edff72' : '#c7edff4d'
  c.beginPath()
  for (let i = near ? 355 : 0; i < (near ? 440 : 355); i++) {
    const [x, y, v, l] = drops[i]
    const speed = 0.84 + v * 0.43 + (near ? 0.62 : 0)
    const px = ((x + 1 - ((t * speed * 0.109) % 1)) % 1) * (w + 50) - 20
    const py = ((y + t * speed) % 1) * (h + 80) - 42
    const len = (near ? 26 : 11) * (0.31 + l) * u
    c.moveTo(px, py)
    c.lineTo(px - len * 0.16, py + len)
  }
  c.stroke()
  if (!near) {
    c.strokeStyle = '#b2e2ff82'
    c.lineWidth = u
    c.beginPath()
    for (const [r, y, d] of drops.slice(0, 123)) {
      const tick = t * (1.6 + d) + y * 18
      const f = tick % 1
      const px = ((r + Math.floor(tick) * 0.377) % 1) * w
      const py = h * (0.683 + 0.32 * y)
      const size = (0.5 + y) * u
      if (f > 0.65) continue
      const rad = (1 + f * 20) * size
      c.moveTo(px + rad, py)
      c.ellipse(px, py, rad, rad * 0.12, 0, 0, pi * 1.56)
      if (f < 0.22) {
        c.moveTo(px - 5 * size, py - 4 * size)
        c.lineTo(px, py)
        c.lineTo(px + 3 * size, py - 5 * size)
      }
    }
    c.stroke()
  }
  c.restore()
}

function actor(c, v, g) {
  const { a, cel: f, x, y, s, top, left, width, height } = v
  const fallen = a.frame === 11
  const draw = () => {
    if (v.flip) {
      c.save()
      c.translate(2 * left + width, 0)
      c.scale(-1, 1)
    }
    c.drawImage(f.image, f.left, f.top, f.w, f.h, left, top, width, height)
    if (v.flip) c.restore()
  }
  // Reflections flatten and break into thin horizontal strips on wet pavement.
  if (y < g.h && !fallen) {
    c.save()
    c.translate(0, y)
    c.scale(1, -0.62)
    c.translate(0, -y)
    c.globalAlpha = 0.255
    draw()
    c.globalAlpha = 0.105
    c.translate(4 * Math.sin(a.id + g.clock * 2), 0)
    c.beginPath()
    for (let i = 0; i < 12; i++) c.rect(left, y - i * height * 0.055, width, height * 0.021)
    c.clip()
    draw()
    c.restore()
  }
  if (fallen) {
    oval(c, x, y - s * 0.23, s * 0.61, s * 0.28, '#020a13ab')
    oval(c, x - s * 0.09, y - s * 0.09, s * 0.52, s * 0.125, '#000813e6')
  } else {
    oval(c, x, y - s * 0.012, s * 0.49, s * 0.077, '#020b14a6')
    oval(c, x, y - s * 0.012, s * 0.34, s * 0.039, '#01060abe')
  }
  if (a.phase === 'run') {
    c.strokeStyle = '#bbebf998'
    c.lineWidth = 1.45
    c.beginPath()
    const contact = (a.stride * 2) % 1
    const sx = x + (a.frame < 3 ? -0.1 : 0.1) * s
    const r = s * contact * 0.33
    c.ellipse(sx, y, r, r * 0.135, 0, 0.1, 5.38)
    if (contact < 0.66)
      for (let i = 0; i < 8; i++) {
        const b = (i - 4) * 0.52,
          py = y - r * Math.cos(b) * 0.55
        c.moveTo(sx + r * Math.sin(b), py)
        c.lineTo(sx + r * Math.sin(b) * 1.19, py - 2 - (i % 4) * 1.5)
      }
    c.stroke()
  }
  c.save()
  if (fallen) c.globalAlpha = 0.9
  draw()
  if (a.flash > 0 || g.light > 0.12) {
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = clamp(a.flash * 6 + g.light * 0.5, 0, 0.56)
    draw()
  }
  c.restore()
}
export function impact(g, x, y, type) {
  const critical = type === 'critical' || type === 'backstab'
  const label = { critical: 'HEADSHOT!', backstab: 'BACKSTAB!', slash: 'SLASH!' }[type]
  const n = type ? 0 : 9
  for (let i = 0; i < n; i++) {
    const angle = rand(0, T),
      v = rand(0.055, 0.45),
      time = rand(0.15, 0.52)
    g.effects.push({
      x,
      y,
      dx: v * Math.cos(angle),
      dy: v * Math.sin(angle) - 0.075,
      life: time,
      time,
      size: rand(1, 6),
      color: i % 2 ? gold : ivory,
    })
  }
  const time = type ? 0.105 : 0.16
  g.effects.push({ burst: true, x, y, life: time, time, type })
  if (type)
    g.words.push({
      x,
      y,
      text: label ?? (g.kills > 0 && g.lastKill ? 'KRAK!' : 'BLAM!'),
      life: 0.52,
      tilt: rand(-0.26, -0.1),
      side: x < g.w * 0.5 ? -1 : 1,
      critical,
    })
}
function star(c, x, y, r, color, stroke) {
  poly(
    c,
    burst.map(([a, v]) => [x + Math.cos(a) * r * v, y + Math.sin(a) * r * v]),
    color,
    stroke,
  )
}
function effects(c, g) {
  const u = Math.min(g.h / 850, g.w / 590)
  for (const p of g.effects) {
    const f = p.life / p.time
    if (p.burst) {
      star(c, p.x, p.y, (p.type ? 70 : 32) * u * f ** 0.52, gold, ink)
      star(c, p.x, p.y, (p.type ? 55 : 24) * u * f ** 0.52, ivory)
      continue
    }
    const r = p.size * u * f
    poly(
      c,
      [
        [p.x, p.y],
        [p.x + r, p.y + 1.3 * r],
        [p.x + p.dx * r * 10, p.y + p.dy * r * 10],
        [p.x - r, p.y],
      ],
      p.color,
    )
  }
  for (const q of g.words) {
    const t = 0.52 - q.life
    const k = clamp(t / 0.062, 0.12, 1) * (1 + Math.sin(Math.min(t * 14, pi)) * 0.18)
    c.save()
    c.globalAlpha = clamp(q.life * 8, 0, 1)
    const margin = (q.critical ? 137 : 105) * u
    const x = clamp(q.x + q.side * 115 * u, margin, g.w - margin)
    c.translate(x, Math.max(70 * u, q.y - (t * 102 + 45) * u))
    c.scale(k * u, k * u)
    c.rotate(q.tilt)
    c.textAlign = 'center'
    c.font = (q.critical ? '34' : '42') + 'px Brush'
    c.lineJoin = 'round'
    c.strokeStyle = ink
    c.lineWidth = 10
    c.strokeText(q.text, 0, 0)
    c.fillStyle = red
    c.fillText(q.text, 2, 4)
    c.fillStyle = q.critical ? gold : ivory
    c.fillText(q.text, 0, 0)
    c.restore()
  }
}
function weapon(c, g) {
  const { w, h, clock: t, player: p } = g
  const kick = g.kick,
    reload = Math.sin((pi * g.reload) / 0.95)
  const size = Math.min(h * 0.63, w * 0.82)
  const mx = g.aim.x / w - 0.5,
    my = g.aim.y / h - 0.5
  const sway = Math.sin(t * 1.45) * 0.006
  const x = w * 0.5 + Math.min(w * 0.115, h * 0.208) + size * (mx * 0.24 + sway - p.vx * 0.013)
  const rotation = 0.015 + mx * 0.13 - kick * 0.21 + reload * 0.44 + my * 0.19
  const coverage = Math.min(
    0.718 + 0.3 * Math.sin(rotation),
    0.72 - 0.17 * my + kick * 0.092 - reload * 0.56 - 0.009 * Math.cos(t * 1.8) - p.bob * 0.79,
  )
  const y = h - size * coverage
  c.save()
  c.translate(x + size * 0.7, y + size * 0.72)
  c.rotate(rotation)
  c.translate(-size * 0.7, -size * 0.72)
  if (g.fire > 0) {
    const f = g.fire / 0.095
    const sx = 0.089 * size,
      sy = 0.213 * size
    c.save()
    c.translate(sx, sy)
    c.rotate(g.angle)
    c.globalAlpha = Math.min(1, f * 3)
    glow(c, 0, 0, size * 0.41, '#ffcc56e3')
    star(c, 0, 0, size * 0.29 * f ** 0.4, '#ff7119', ink)
    star(c, 0, 0, size * 0.236 * f ** 0.4, gold)
    star(c, 0, 0, size * 0.17 * f ** 0.4, '#fffee1')
    c.restore()
  }
  c.drawImage(resources.weapon, 0, 0, size, size)
  c.restore()
}
function reticle(c, g, focus = 0, sprint = 0, { radius = 0, aspect = 1 } = {}) {
  const { x, y } = g.aim
  c.save()
  c.translate(x, y)
  const u = clamp(g.h / 850, 0.84, 1.65)
  c.scale(u, u)
  if (g.mark > 0) c.rotate(pi * 0.25)
  const ring = aspect !== 1 && !g.mark
  const r = Math.max(7 + g.kick * 6 - 2 * focus + 5 * sprint, g.mark ? 0 : radius / u)
  if (!g.mark) c.globalAlpha = ring ? 1 - .3 * focus : 1 - focus
  c.beginPath()
  for (let i = 0; i < 4; i++) {
    if (ring) {
      const angle = i * pi / 2
      const start = angle - .21
      c.moveTo(r * Math.cos(start), r * aspect * Math.sin(start))
      c.ellipse(0, 0, r, r * aspect, 0, start, angle + .21)
    } else {
      c.moveTo(0, r)
      c.lineTo(0, r + 10)
      c.rotate(pi * 0.5)
    }
  }
  c.lineWidth = ring ? 6 : 5
  c.strokeStyle = ink
  c.stroke()
  c.lineWidth = ring ? 3 : 2.4
  c.strokeStyle = g.mark > 0 ? red : ivory
  c.stroke()
  c.globalAlpha = 1
  const dot = 2 + 0.65 * focus
  oval(c, 0, 0, dot + 1.4, dot + 1.4, ink)
  oval(c, 0, 0, dot, dot, g.mark > 0 ? red : ivory)
  c.restore()
}
export function draw(c, g) {
  const { w, h } = g
  c.save()
  c.translate(g.shakeX, g.shakeY)
  background(c, g)
  rain(c, g, false)
  paintBlood(c, g, true)
  g.visible = g.actors.map((a) => project(a, g)).sort((a, b) => b.d - a.d)
  for (const view of g.visible) actor(c, view, g)
  paintBlood(c, g, false)
  rain(c, g, true)
  c.restore()
  const shade = c.createRadialGradient(
    w * 0.5,
    h * 0.5,
    h * 0.26,
    w * 0.5,
    h * 0.5,
    Math.hypot(w, h) * 0.51,
  )
  shade.addColorStop(0, '#09142100')
  shade.addColorStop(0.74, '#000d1825')
  shade.addColorStop(1, '#01071591')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  weapon(c, g)
  if (g.damage > 0) {
    c.save()
    c.globalAlpha = g.damage
    const stain = c.createRadialGradient(w / 2, h / 2, h * 0.11, w / 2, h / 2, w * 0.69)
    stain.addColorStop(0, '#ff352400')
    stain.addColorStop(1, '#da1303ed')
    c.fillStyle = stain
    c.fillRect(0, 0, w, h)
    for (const [x, y, z] of cracks) {
      c.fillStyle = '#991709'
      const dx = x * w,
        dy = y * h * 0.11
      poly(
        c,
        [
          [dx - 6, 0],
          [dx + h * (z - 0.4) * 0.14, dy],
          [dx + 14, 0],
        ],
        '#ad130c',
      )
      oval(c, dx, h - dy, 6 * z, 8 * z, '#a11410')
    }
    c.restore()
  }
  effects(c, g)
  if ((g.mode === 'ready' || g.mode === 'playing') && !g.touch) reticle(c, g)
}

// Also used by the WebGL scene over its final color pass.
export { rain, effects, glow, star, reticle }
