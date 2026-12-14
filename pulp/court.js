import { motel } from './motel/scenery.js'
import { cars } from './motel/layout.js'
import * as T from 'three'
import { batch, print, decal } from './geometry.js'
import { color } from './render.js'
const pi = Math.PI,
  { cos, sin } = Math
const navy = '#0b1626',
  rust = '#ac3f31',
  steel = '#415665',
  blue = '#257d8a',
  cream = '#ffe0a6'
let seed = 46
const rand = (a, b) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647)
function glow(scene, x, y, z, w, hex, alpha) {
  const tex = decal(80, 80, (c) => {
    const f = c.createRadialGradient(40, 40, 0, 40, 40, 39)
    f.addColorStop(0, 'white')
    f.addColorStop(0.29, '#ffffff68')
    f.addColorStop(1, '#ffffff00')
    c.fillStyle = f
    c.fillRect(0, 0, 80, 80)
  })
  const sp = new T.Sprite(
    new T.SpriteMaterial({
      map: tex,
      opacity: alpha,
      depthWrite: false,
      color: color(hex),
      blending: T.AdditiveBlending,
    }),
  )
  sp.scale.setScalar(w)
  sp.position.set(x, y, z)
  scene.add(sp)
  return sp
}
function neon() {
  return decal(256, 1024, (c, w, h) => {
    c.fillStyle = '#461826'
    c.fillRect(0, 0, w, h)
    c.lineWidth = 11
    c.strokeStyle = '#ff3928'
    c.strokeRect(10, 10, w - 20, h - 20)
    c.lineWidth = 3
    c.strokeStyle = '#ffd287'
    c.strokeRect(10, 10, w - 20, h - 20)
    c.font = '170px Digits'
    c.textAlign = 'center'
    for (let i = 0; i < 5; i++) {
      const l = 'MOTEL'[i],
        y = 181 + i * 191
      c.shadowColor = '#ff2509'
      c.shadowBlur = 33
      c.strokeStyle = '#ff3b19'
      c.lineWidth = 19
      c.strokeText(l, w / 2, y)
      c.shadowBlur = 5
      c.fillStyle = '#ff6446'
      c.fillText(l, w / 2, y)
      c.strokeStyle = '#fff5bb'
      c.lineWidth = 5
      c.strokeText(l, w / 2, y)
    }
  })
}
function placard(text, bg = '#131b28', fg = cream) {
  return decal(384, 140, (c, w, h) => {
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.strokeStyle = fg
    c.lineWidth = 6
    c.strokeRect(4, 4, w - 8, h - 8)
    c.textAlign = 'center'
    c.fillStyle = fg
    c.font = '94px Digits'
    c.fillText(text, w / 2, h * 0.79, w * 0.91)
  })
}
function palm(g, x, z, h) {
  const bend = rand(-1.8, 1.65)
  let prev = [x, -0.4, z]
  for (let i = 1; i <= 12; i++) {
    const q = i / 12,
      next = [x + bend * q * q, h * q, z]
    g.rod(prev, next, 0.245 - 0.1 * q, i % 3 ? '#23232a' : '#302739', 0.176 - 0.081 * q, 7)
    prev = next
  }
  const ox = x + bend
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      r = rand(2, 3.8),
      h1 = rand(-2, 1.2)
    const point = (q, off = 0, down = 0) => [
      ox + cos(a) * r * q - sin(a) * off,
      h + sin(pi * q) * 1.18 + h1 * q - down,
      z + sin(a) * r * q + cos(a) * off,
    ]
    const tone = i % 2 ? '#0b1828' : '#103344'
    for (let j = 0; j < 10; j++) {
      const b = j / 10,
        e = (j + 1) / 10,
        w = 0.08 + sin(b * pi) * 0.41
      g.quad(point(b, -w * 0.34), point(b, w * 0.34), point(e, w * 0.16), point(e, -w * 0.16), tone)
      for (const side of [-1, 1]) {
        const drop = rand(0.25, 0.96)
        g.quad(
          point(b),
          point(e),
          point(e + 0.085, w * side, w * 0.94),
          point(e - 0.005, w * side, w * drop),
          tone,
        )
      }
    }
  }
}
function car(g, light, x, z, rot, col) {
  g.place(x, 0, z, rot)
  light.place(x, 0, z, rot)
  const { box, rod, quad } = g
  box(0, 0.55, 0, 2.03, 0.53, 4.64, col)
  box(0, 0.81, 0, 2.045, 0.12, 4.6, col)
  box(0, 0.88, -0.05, 1.96, 0.12, 4.38, col)
  box(0, 1.495, -0.27, 1.7, 0.095, 1.68, col)
  for (const k of [-1, 1]) {
    const l = k === 1 ? 1.29 : -1.76,
      top = k === 1 ? 0.56 : -1.12
    quad([-0.97, 0.94, l], [0.97, 0.94, l], [0.839, 1.47, top], [-0.839, 1.47, top], '#143041')
    quad(
      [k * 0.965, 0.94, 1.28],
      [k * 0.965, 0.94, -1.75],
      [k * 0.84, 1.46, -1.11],
      [k * 0.84, 1.46, 0.56],
      '#102839',
    )
    rod([k * 0.978, 0.918, 1.31], [k * 0.83, 1.477, 0.553], 0.055, col)
    rod([k * 0.978, 0.918, -1.781], [k * 0.83, 1.477, -1.1], 0.086, col)
    rod([k * 0.96, 0.918, -0.71], [k * 0.84, 1.477, -0.65], 0.055, navy)
    box(k * 1.027, 0.731, 0, 0.03, 0.047, 4.52, '#9bb2af')
    box(k * 1.029, 0.787, -0.53, 0.031, 0.045, 0.23, steel)
    box(k * 1.048, 1.02, 0.95, 0.19, 0.112, 0.18, col)
    for (const j of [-1, 1]) {
      const p = j * 1.45
      for (const [a, b, r, c] of [
        [0.84, 1.08, 0.396, navy],
        [1.08, 1.093, 0.24, '#9cafaa'],
        [1.093, 1.114, 0.193, '#203447'],
        [1.114, 1.134, 0.111, steel],
      ])
        rod([k * a, 0.398, p], [k * b, 0.398, p], r, c, r, 22)
      box(0, 0.357, 2.36 * j, 2.1, 0.135, 0.15, '#86b4b6')
    }
    box(0, 0.626, 2.34, 1.94, 0.315, 0.045, navy)
    for (let j = 0; j < 4; j++) box(0, 0.523 + 0.068 * j, 2.37, 0.927, 0.018, 0.026, steel)
    for (let j = 0; j < 2; j++) {
      const dx = k * (0.635 + 0.244 * j)
      rod([dx, 0.65, 2.34], [dx, 0.65, 2.39], 0.124, steel, 0.124, 14)
      light.rod([dx, 0.65, 2.39], [dx, 0.65, 2.4], 0.091, k > 0 ? '#ffc95f' : '#ac7b4d')
    }
    light.box(0.65 * k, 0.606, -2.34, 0.55, 0.152, 0.04, '#ec301a')
    box(0.462 * k, 0.953, 1.71, 0.165, 0.012, 1.02, navy)
  }
  g.place()
  light.place()
}
export function court(scene, assets, kit, plan) {
  const g = batch(scene),
    light = batch(scene, 3)
  const { box, rod } = g
  // The facade, balcony, outdoor fixtures and room signs all use the same local grid.
  const collisions = []
  function wing(x, z, yaw, rooms) {
    const group = new T.Group()
    group.position.set(x, 0, z)
    group.rotation.y = yaw
    scene.add(group)
    g.place(x, 0, z, yaw)
    light.place(x, 0, z, yaw)
    const width = rooms * 4.65
    box(0, 2.86, -1.5, width, 5.9, 2.97, blue)
    box(0, 0.06, 0.74, width, 0.12, 1.64, steel)
    for (let floor = 0; floor < 2; floor++) {
      const y = 0.115 + floor * 2.91
      box(0, y + 2.83, 0.54, width + 0.2, 0.19, 2.14, '#304354')
      box(0, y + 2.9, 1.606, width + 0.24, 0.183, 0.14, rust)
      light.box(0, y + 2.975, 1.68, width + 0.2, 0.034, 0.056, '#fe613b')
      for (let i = 0; i < rooms; i++) {
        const ox = -width / 2 + 2.325 + i * 4.65
        const room = print(
          group,
          4.65,
          2.81,
          ox,
          y + 1.4,
          0,
          0,
          assets.room,
          (i + floor) % 4 === 1 ? '#7293be' : (i + floor) % 3 ? '#f6e4c2' : '#acc2cd',
        )
        const a = ox - 1.456,
          b = ox + 0.78
        print(group, 0.364, 0.143, a, y + 1.9, 0.033, 0, placard('' + (101 + floor * 100 + i)))
        box(a, y + 2.5, 0.085, 1.11, 0.161, 0.156, navy)
        light.box(a, y + 2.5, 0.176, 1.007, 0.093, 0.032, '#fff2a3')
        glow(group, a, y + 2.46, 0.28, 2.42, '#ff7d18', (i + floor) % 4 === 1 ? 0.15 : 0.49)
        for (const k of [-1, 1]) {
          box(a + k * 0.535, y + 1.088, 0.057, 0.047, 2.22, 0.105, '#392f2a')
          box(b + k * 1.165, y + 1.515, 0.044, 0.039, 1.46, 0.107, navy)
          box(b, y + 1.513 + k * 0.723, 0.066, 2.378, 0.054, 0.165, navy)
        }
        box(b, y + 1.512, 0.082, 0.062, 1.446, 0.153, steel)
        g.ball(a + 0.393, y + 1.01, 0.075, 0.07, 0.07, 0.07, cream)
        if (i === 0) box(ox - 2.29, y + 1.4, 1.32, 0.153, 2.8, 0.15, rust)
        box(ox + 2.29, y + 1.4, 1.32, 0.153, 2.8, 0.15, rust)
        if (floor) {
          for (let j = 0; j < 18; j++)
            box(ox - 2.2 + j * 0.255, y + 0.455, 1.4, 0.029, 0.947, 0.033, navy)
          box(ox, y + 0.936, 1.4, 4.659, 0.064, 0.08, navy)
          box(ox, y + 0.941, 1.449, 4.659, 0.017, 0.008, '#9e9292')
        } else {
          box(ox, 0.15, 1.55, 4.63, 0.18, 0.118, '#e49b3d')
          const world = group.localToWorld(new T.Vector3(ox + 2.29, 0, 1.32))
          collisions.push([world.x, world.z, 0.11, 0.11])
          if (i % 2 === 0) {
            const px = ox + 0.56
            rod([px, 0.1, 0.38], [px, 0.533, 0.38], 0.21, rust, 0.31, 10)
            for (let j = 0; j < 21; j++) {
              const a = j * 2.4,
                r = rand(0.185, 0.454)
              rod(
                [px, 0.48, 0.38],
                [px + sin(a) * r, rand(0.618, 1.31), 0.38 + cos(a) * r],
                0.073,
                j % 2 ? '#196252' : '#357964',
                0.002,
                4,
              )
            }
          }
        }
      }
    }
    g.place()
    light.place()
  }
  if (plan) motel(scene, g, light, assets, kit, plan, placard, glow)
  else {
    wing(8.75, 0, -pi / 2, 6)
    wing(-10.7, 0, pi / 2, 6)
  }
  wing(3.93, 12.95, pi, 2)
  if (!plan) wing(5.84, -13.15, 0, 1)
  cars.forEach((spec, i) => {
    const bounds = !plan && i === 1 ? [4.36,9.1,1.12,2.42,-2.775,...spec.slice(5)] : spec
    car(g, light, bounds[0], bounds[1], bounds[4], ['#1ea49f','#b9422d','#e8b650'][i])
    collisions.push(bounds)
  })
  // Mid-century roadside marquee, readable from both approaches.
  const nx = -7.08,
    nz = -6.7
  box(nx, 3.72, nz, 0.26, 7.44, 0.27, '#8b4230')
  box(nx, 4.55, nz, 1.72, 4.99, 0.32, '#853626')
  for (const i of [-1, 1]) {
    print(scene, 1.56, 4.94, nx, 4.55, nz + i * 0.175, i === 1 ? 0 : pi, neon()).name = 'Marquee'
    print(
      scene,
      2.68,
      0.693,
      nx,
      1.776,
      nz + i * 0.19,
      i === 1 ? 0 : pi,
      placard('VACANCY', '#183333', '#61ffe6'),
    ).name = 'Marquee'
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4 + 0.22,
      r = i % 2 ? 0.685 : 1.03
    light.rod(
      [nx + 0.69, 7.04, nz + 0.246],
      [nx + 0.69 + sin(a) * r, 7.04 + cos(a) * r, nz + 0.246],
      0.129,
      '#ff9428',
      0.002,
      4,
    )
  }
  light.ball(nx + 0.69, 7.04, nz + 0.27, 0.23, 0.23, 0.2, '#fff6bf')
  glow(scene, nx + 0.69, 7.04, nz + 0.5, 3, '#ff630f', 0.88)
  glow(scene, nx, 4.5, nz + 0.47, 6.36, '#ff190c', 0.69)
  collisions.push([nx, nz, 0.34, 0.26])
  if (!plan) collisions.push([-7.5, -9.31, 0.18, 0.18])
  // Reception and the rear exit.
  box(-4.42, 1.68, 12.73, 9.6, 3.36, 2.4, '#297d81')
  box(-4.42, 3.23, plan ? 12.46 : 11.55, 10.2, 0.31, 2.7, rust)
  light.box(-4.42, 3.32, plan ? 11.08 : 10.17, 10.3, 0.054, 0.089, '#ffac52')
  if (plan)
    for (const x of [-6.2, -3.2]) box(x,4.05,11.43,.094,1.54,.09,navy)
  print(scene, 4.06, 1.27, -4.7, plan ? 5.06 : 3.94, 11.02, pi, placard('OFFICE', '#8b181c', '#ffdd84'))
  for (let j = 0; j < 8; j++) {
    const x = -8.38 + j * 1.101
    box(x, 1.61, 11.48, 1.112, 2.326, 0.17, navy)
    light.box(x, 1.61, 11.379, 1.026, 2.11, 0.06, j === 3 ? '#102735' : '#f68836')
    for (let k = 0; k < 13; k++) box(x, 2.59 - k * 0.089, 11.3, 1.054, 0.042, 0.049, navy)
  }
  for (const z of [-13.16, 13.02]) {
    for (let x = -11; x < 10; x += 0.275) box(x, 1.08, z, 0.063, 2.19, 0.071, navy)
    for (const y of [0.26, 1.72, 2.16]) box(0, y, z, 22, 0.089, 0.11, navy)
  }
  for (let j = 0; j < 22; j++) {
    const a = j * 2.4,
      r = rand(18, 26) + (plan ? 3 : 0)
    palm(g, cos(a) * r, sin(a) * r, rand(6.5, 12.1))
  }
  palm(g, -7.5, plan ? -14.8 : -9.31, 8.46)
  palm(g, 2.77, -15, 8.47)
  for (let i = 0; i < 74; i++) {
    const a = i * 2.4,
      r = rand(29, 42),
      h = rand(1, 6.87)
    box(cos(a) * r, h / 2, sin(a) * r, rand(2, 6.9), h, 5, '#0a1627')
  }
  for (const z of [-15.4, 16]) {
    for (const x of [-14, -3, 8, 19]) {
      rod([x, 0, z], [x, 6.93, z], 0.137, navy, 0.081)
      box(x, 6.44, z, 2.1, 0.13, 0.12, navy)
      for (let l = 0; l < 3; l++) {
        function end(q) {
          return [x - 11 * q, 6.49 - 3.4 * q * (1 - q) - l * 0.245, z + l * 0.44]
        }
        for (let j = 0; j < 10; j++) rod(end(j * 0.1), end((j + 1) * 0.1), 0.019, navy, 0.019, 4)
      }
    }
  }
  for (let i = 0; i < 38; i++) {
    const x = rand(-8.8, 7.3),
      z = rand(-12.1, 11.41)
    box(x, 0.009, z, 0.21, 0.008, 0.3, i % 3 ? '#415268' : '#ae895b', 0, rand(0, pi))
  }
  g.finish()
  light.finish()
  return collisions
}
