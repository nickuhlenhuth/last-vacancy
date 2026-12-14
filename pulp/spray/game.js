import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { renderer, textures, u, color } from '../render.js'
import { court } from '../court.js'
import { blood } from '../blood.js'

const el = (id) => document.getElementById(id)
const canvas = document.querySelector('canvas')
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(59, 1, 0.035, 125)
const orbit = new OrbitControls(camera, canvas)
orbit.maxPolarAngle = Math.PI / 2 - 0.015
orbit.minDistance = 0.8
orbit.maxDistance = 11
orbit.mouseButtons.RIGHT = T.MOUSE.PAN
const lot = new T.Group()
const plate = new T.Mesh(
  new T.BoxGeometry(36, 22, 36),
  new T.MeshBasicMaterial({ color: color('#d4c6a7'), side: T.BackSide }),
)
plate.position.y = 11.002
plate.visible = false
scene.add(lot, plate)
const fx = blood(scene)
const modes = [...document.querySelectorAll('[data-kind]')]
const rates = [1, 0.25, 0.1]
let kind = 'critical', time = 0, speed = 1, paused = false
function reset() {
  camera.position.set(0, 1.72, innerWidth < innerHeight ? 4.9 : 3.7)
  orbit.target.set(0, 1.23, 0)
  orbit.update()
}
function select(name) {
  kind = name
  for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset.kind === kind))
  fx.reset()
  let seed = 77
  fx.add({ x: 0, y: name === 'critical' ? 1.58 : 1.12, z: 0 }, 0, name, 0,
    () => (seed = seed * 16807 % 2147483647) / 2147483647)
  time = paused ? 0.15 : 0
}
function pause(value) {
  paused = value
  el('playback').textContent = paused ? 'Play' : 'Pause'
}
for (const b of modes) b.onclick = () => select(b.dataset.kind)
el('playback').onclick = () => pause(!paused)
el('next').onclick = () => {
  pause(true)
  time = (time + 1 / 60) % 1.65
}
el('speed').onclick = () => {
  speed = (speed + 1) % rates.length
  el('speed').textContent = rates[speed] + '×'
}
el('backdrop').onclick = () => {
  plate.visible = !plate.visible
  lot.visible = !plate.visible
  el('backdrop').textContent = plate.visible ? 'Paper' : 'Lot'
}
el('home').onclick = reset
const colors = ['Red', 'Green', 'Purple']
let palette = 0
el('color').onclick = () => {
  palette = (palette + 1) % colors.length
  el('color').textContent = colors[palette]
  fx.setColor(colors[palette])
}
canvas.ondblclick = reset
el('clean').onclick = () => document.body.classList.toggle('clean')
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') document.body.classList.remove('clean')
})
const keys = { Space: 'playback', Period: 'next', KeyS: 'speed', KeyB: 'backdrop', KeyR: 'home', KeyH: 'clean', KeyC: 'color' }
window.addEventListener('keydown', (e) => {
  if (keys[e.code]) {
    e.preventDefault()
    el(keys[e.code]).click()
  } else modes[Number(e.key) - 1]?.click()
})
async function start() {
  const [assets] = await Promise.all([textures(), document.fonts.ready])
  u.shadowPositions.value = [new T.Vector3(50, 0, 50)]
  court(lot, assets)
  const empty = new T.Scene()
  empty.visible = false
  const view = renderer(canvas, scene, camera, empty, new T.PerspectiveCamera(), assets)
  window.onresize = () => view.resize(innerWidth, innerHeight)
  window.onresize()
  reset()
  select(kind)
  let last = performance.now()
  function frame(now) {
    if (!paused) time = (time + Math.min(0.06, (now - last) / 1000) * rates[speed]) % 1.65
    last = now
    u.t.value = time
    fx.draw(time)
    view.draw()
    requestAnimationFrame(frame)
  }
  document.body.dataset.ready = 'true'
  requestAnimationFrame(frame)
}
start()
