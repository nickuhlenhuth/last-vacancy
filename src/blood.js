// Four original ink stamps shared by the canvas game and the courtyard's particle pass.
// The wet edge faces right. Each stroke is stretched between two points on its arc.
const { PI, cos, sin, max, min, sqrt } = Math
export const tileSize = 256
// Ink, shadow, midtone, light, glint, pavement edge and pool.
const palettes = {
  Red: ['#240919', '#820421', '#d80a24', '#ff3624', '#ffb475', '#790721', '#bb0e25'],
  Green: ['#061912', '#275c1b', '#63bc25', '#b7f530', '#fffbb5', '#204918', '#529217'],
  Purple: ['#1b082a', '#531486', '#ad37eb', '#ed77ff', '#ffe5ff', '#421461', '#8d25b8'],
}
export function bloodArt(color = 'Red') {
  const art = document.createElement('canvas')
  art.width = tileSize * 4
  art.height = tileSize
  const c = art.getContext('2d')
  c.lineJoin = 'round'
  const [ink, wine, ruby, light, glint, edge, pool] = palettes[color]
  function fill(d, color, weight = 0) {
    const path = new Path2D(d)
    c.fillStyle = color
    c.fill(path)
    if (weight) {
      c.strokeStyle = ink
      c.lineWidth = weight
      c.stroke(path)
    }
  }
  function bead(x, y, w, h, color) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, 2 * PI)
    c.fill()
  }
  // Forks and torn negative shapes break up the silhouette of the main fan.
  fill('M6 145 Q75 114 100 88 L71 123 Q146 85 158 51 C167 22 179 33 164 62 L144 92 Q173 81 202 32 C217 11 227 23 212 52 L190 87 C219 66 246 59 248 99 Q250 131 214 139 Q180 143 205 164 C233 195 215 211 196 190 Q170 158 149 159 L182 207 Q156 178 123 167 L139 190 Q96 152 6 145Z', wine, 6)
  fill('M15 143 Q104 126 164 76 L146 104 Q193 75 208 30 C222 15 222 33 207 57 L181 101 Q239 55 243 99 Q247 121 214 122 L180 125 Q158 146 203 178 Q196 188 165 159 Q128 132 84 144 L125 131Z', ruby)
  fill('M27 142 Q135 115 154 93 L138 118 Q179 108 207 47 L178 110 Q239 62 240 95 L211 109 Q171 105 151 127Z', light)
  fill('M206 91 Q228 74 238 91 Q228 87 206 91', glint)
  bead(234, 41, 6, 13, ruby)
  bead(235, 181, 7, 10, light)
  bead(166, 217, 4, 9, wine)
  c.translate(tileSize, 0)
  fill('M8 139 Q90 121 157 66 C201 28 247 49 247 116 C247 184 203 216 164 172 Q134 141 8 139Z', wine, 9)
  fill('M13 138 Q74 129 166 68 C213 37 242 67 240 111 Q228 166 184 147 L141 132 L157 148 Q123 132 13 138Z', ruby)
  fill('M81 124 Q132 111 178 71 Q214 47 235 86 L208 88 L221 97 L177 94Z', light)
  fill('M163 96 Q196 58 221 75 Q203 73 163 96', glint)
  c.translate(tileSize, 0)
  bead(128, 128, 117, 112, ink)
  bead(128, 124, 102, 101, wine)
  bead(145, 101, 81, 77, light)
  bead(169, 64, 27, 13, glint)
  c.translate(tileSize, 0)
  // The pavement stain has broken light edges and a few thin wet highlights.
  fill('M17 144 Q44 136 58 113 L31 77 Q76 99 85 83 L75 56 Q112 89 131 63 L164 19 Q155 72 178 72 Q202 78 221 64 L207 93 Q192 110 237 141 Q186 127 189 149 L217 184 Q172 174 168 188 L147 223 Q134 197 131 183 L103 204 Q111 156 55 190 L70 163Z', edge, 6)
  fill('M34 139 Q86 112 60 98 L91 104 L86 81 Q141 94 154 54 Q154 94 204 82 Q183 96 201 117 Q180 134 190 158 Q152 143 148 192 Q132 167 101 168 L129 154 Q101 139 76 161 L85 141Z', pool)
  fill('M42 141 L109 119 L146 123 L88 129 L119 132Z M132 98 L163 91 L183 99Z M146 160 L154 143 L167 145Z', ruby)
  for (let i = 0; i < 37; i++) {
    const a = i * 2.4, r = 88 + (i * 19) % 32
    bead(128 + r * cos(a), 128 + r * sin(a), 2 + i % 6, 2 + i % 5, i % 2 ? wine : pool)
  }
  return art
}

// Distances in metres, y up. Horizontal drag limits the reach. Solve y(t) = 0
// once at emission so slow motion and long frames leave identical landing marks.
const drag = 1.85, gravity = 11.5
const travel = (t) => t / (1 + t * drag)
export function spray(point, yaw, kind, clock, random = Math.random) {
  const between = (a, b) => a + (b - a) * random()
  const critical = kind === 'critical', fatal = kind !== 'body'
  // Keep the same two pulses and flight timing, with a tighter fan on body hits.
  const reach = critical ? 0.5 : 0.25
  const scale = critical ? 1.42 : fatal ? 1.29 : 1.12
  const streams = critical ? 19 : fatal ? 16 : 12
  const side = random() > 0.5 ? 1 : -1
  const { x, y, z } = point
  const drops = [], stains = []
  function emit(a, speed, depth, width, delay, tile, land) {
    speed *= reach
    depth *= reach
    width *= reach
    const lateral = cos(a) * speed, vy = sin(a) * speed
    const vx = lateral * cos(yaw) + depth * sin(yaw)
    const vz = -lateral * sin(yaw) + depth * cos(yaw)
    const b = vy + y * drag
    const stop = (b + sqrt(b * b + 4 * gravity * max(y, 0))) / (2 * gravity)
    const t = travel(stop)
    drops.push({ vx, vy, vz, width, delay, stop, tile })
    if (land) stains.push({
      x: x + vx * t, z: z + vz * t, at: stop + delay,
      size: width * between(2.2, 4.1), angle: between(0, 2 * PI),
    })
  }
  const tilt = between(0.35, 1.1)
  for (let i = 0; i < streams; i++) {
    // A dominant high fan, a few low counterstrokes and a delayed second surge.
    const a = i % 3 ? tilt + between(-0.95, 0.92) : between(1.4, 4.6)
    const angle = side > 0 ? a : PI - a
    const speed = scale * between(3.1, 6.7)
    const delay = i < streams * 0.68 ? between(0, 0.026) : between(0.065, 0.145)
    const depth = i % 2 ? between(-4.6, 0) : between(1.3, 3.2)
    emit(angle, speed, depth, scale * between(0.12, 0.235), delay, 0, true)
    for (let j = 0; j < 8; j++) {
      const fat = j < 3
      emit(angle + between(-0.29, 0.29), speed * between(0.48, 1.6), depth + between(-1.7, 1.1),
        scale * (fat ? between(0.034, 0.084) : between(0.015, 0.045)),
        delay + between(0, 0.06), fat ? 1 : 2, j === 0)
    }
  }
  for (let i = 0; i < streams * 3; i++)
    emit(between(0, PI * 2), scale * between(0.6, 7), between(-3, 1.6),
      scale * between(0.012, 0.059), between(0, 0.17), i % 2 + 1, false)
  // Fan out across the near side of the silhouette even when the initial
  // splash is occluded by clothing. A short, broad core ties the jets together.
  for (const angle of [between(-0.4, 0.55), PI + between(-0.75, 0.3), tilt, PI - tilt])
    emit(angle, scale * between(4.7, 6.2), between(1.1, 2.8), 0.19 * scale, 0, 0, true)
  for (let i = 0; i < 14; i++)
    emit(between(0, PI * 2), between(0.5, 2.3), between(0.3, 1.6),
      scale * between(0.065, 0.17), between(0, 0.105), 1, false)
  stains.push({ x, z, at: 0.25, size: (fatal ? 1.9 : 0.94) * sqrt(reach), angle: between(0, PI) })
  return { x, y, z, drops, stains, clock }
}

// The tail samples an earlier time on the same arc. Long jets pinch off
// into individual beads, then stretch again as the drops accelerate down.
export function paintSpray(burst, clock, draw) {
  const { x, y, z, drops, stains } = burst
  const age = clock - burst.clock
  for (const s of stains) {
    const t = age - s.at
    if (t <= 0) continue
    const w = s.size * min(1, 0.26 + sqrt(t * 3.4 / s.size))
    draw(3, s.x, 0.006, s.z, w, s.angle, 0, 0)
  }
  if (age > 2.2) return
  for (const d of drops) {
    const t = age - d.delay
    if (t <= 0 || t >= d.stop) continue
    const f = travel(t), h = (d.vy - gravity * t) * f
    const jet = d.tile === 0
    const intact = max(0, 1 - max(t - 0.12, 0) * 4.6)
    const tail = max(0, t - (jet ? 0.17 * intact + 0.022 : d.tile === 1 ? 0.025 : 0.006))
    const prev = travel(tail), delta = f - prev
    const width = d.width * (jet ? 0.43 + intact * 0.74 : 1) * min(1, 0.22 + t * 19)
    draw(jet && intact < 0.2 ? 1 : d.tile,
      x + d.vx * f, y + h, z + d.vz * f, width,
      d.vx * delta, h - (d.vy - gravity * tail) * prev, d.vz * delta)
  }
}
