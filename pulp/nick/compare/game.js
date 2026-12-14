import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import original from '../../../comparisons/tripo/nick-tripo.glb'
import rig from '../../../comparisons/tripo/nick-rig.glb'
import updated from '../../models/nick-tripo.glb'

const $ = (id) => document.getElementById(id)
const canvas = document.querySelector('canvas')
const views = [...document.querySelectorAll('[data-view]')]
const actor = {}
const state = { clay: false, spin: false, body: false }
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.05, 9)
camera.position.z = 4
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.autoClear = false
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
const clay = new T.MeshStandardMaterial({ color: 0xd9b597, roughness: 0.84 })
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function load(key, file, title) {
  const { scene: asset } = await loader.parseAsync(file.buffer, '')
  const scene = new T.Scene(),
    spin = new T.Group(),
    size = new T.Group()
  const light = new T.DirectionalLight(0xfff3df, 2.55)
  light.position.set(-0.62, 1, 0.8)
  scene.add(new T.AmbientLight(0xd1e9ff, 1.24), light, spin)
  spin.add(size)
  size.add(asset)
  // Align only the object transforms to Blender's bind space. No texture
  // filtering pass, animation or comic shader on either side of the test.
  if (key !== 'updated') {
    size.scale.setScalar(1.81)
    size.rotation.y = -Math.PI / 2 - 0.49
    asset.position.set(-0.00976570696, 0, 0.0097656846)
  }
  let triangles = 0
  asset.traverse((o) => {
    if (!o.isMesh) return
    triangles += o.geometry.index.count / 3
    const map = o.material.map
    map.anisotropy = 8
    o.material = new T.MeshBasicMaterial({ map })
    o.frustumCulled = false
  })
  actor[key] = { scene, spin, title, triangles }
}
function draw() {
  const list = state.mode === 'both' ? ['original', 'updated'] : [state.mode]
  const width = canvas.clientWidth / list.length,
    height = canvas.clientHeight
  if (!width || !height) return
  const frame =
    Math.max(state.body ? 2.08 : 0.354, ((state.body ? 0.91 : 0.254) * height) / width) * state.zoom
  state.unit = frame / height
  camera.right = (frame * width) / height / 2
  camera.left = -camera.right
  camera.top = frame / 2
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  renderer.clear()
  list.forEach((name, i) => {
    const { scene, spin } = actor[name]
    spin.rotation.set(state.pitch, state.yaw, 0)
    spin.position
      .set(0, state.body ? 0.907 : 1.675, state.body ? 0 : 0.065)
      .applyQuaternion(spin.quaternion)
      .negate()
    spin.position.x += state.x
    spin.position.y += state.y
    scene.overrideMaterial = state.clay ? clay : null
    renderer.setViewport(width * i, 0, width, height)
    renderer.render(scene, camera)
  })
}
function switchView(mode) {
  state.mode = document.body.dataset.mode = mode
  const tag = (key) =>
    actor[key].title + '<span>' + actor[key].triangles.toLocaleString('en-US') + ' triangles</span>'
  $('left').innerHTML = tag(mode === 'both' ? 'original' : mode)
  $('right').hidden = mode !== 'both'
  $('right').innerHTML = tag('updated')
  for (const button of views) button.setAttribute('aria-pressed', button.dataset.view === mode)
  draw()
}
function spin(on) {
  state.spin = on
  $('spin').setAttribute('aria-pressed', on)
  let last = performance.now()
  renderer.setAnimationLoop(
    on
      ? (now) => {
          state.yaw += Math.max(0, Math.min(now - last, 60)) * 0.00052
          last = now
          draw()
        }
      : null,
  )
}
function frame(body) {
  Object.assign(state, {
    body,
    x: 0,
    y: 0,
    yaw: body ? 0.49 : 0.7,
    pitch: body ? 0 : -0.3,
    zoom: 1,
  })
  $('face').setAttribute('aria-pressed', !body)
  $('body').setAttribute('aria-pressed', body)
  spin(false)
  draw()
}
async function start() {
  await Promise.all([
    load('original', original, 'Tripo original'),
    load('rig', rig, 'Tripo rig'),
    load('updated', updated, 'Revised Nick'),
  ])
  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    draw()
  }
  const hash = location.hash.slice(1)
  state.mode = Object.hasOwn(actor, hash) ? hash : 'both'
  frame(false)
  switchView(state.mode)
  new ResizeObserver(resize).observe(canvas)
  resize()
  for (const button of views) button.onclick = () => switchView(button.dataset.view)
  $('body').onclick = () => frame(true)
  $('face').onclick = () => frame(false)
  $('reset').onclick = () => frame(state.body)
  $('spin').onclick = () => spin(!state.spin)
  $('clay').onclick = () => {
    state.clay = !state.clay
    $('clay').setAttribute('aria-pressed', state.clay)
    draw()
  }
  const pointers = new Map()
  const span = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const zoom = (factor) => {
    state.zoom = T.MathUtils.clamp(state.zoom * factor, 0.12, 4)
  }
  canvas.onpointerdown = (e) => {
    spin(false)
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointermove = (e) => {
    const a = pointers.get(e.pointerId)
    if (!a) return
    const dx = e.x - a.x,
      dy = e.y - a.y,
      pinch = pointers.size === 2
    const before = pinch ? span() : 0
    pointers.set(e.pointerId, e)
    if (pinch) zoom(before / Math.max(1, span()))
    if (pinch || e.shiftKey || e.buttons === 2) {
      state.x += (dx * state.unit) / pointers.size
      state.y -= (dy * state.unit) / pointers.size
    } else {
      state.yaw += dx * 0.008
      state.pitch = T.MathUtils.clamp(state.pitch + dy * 0.006, -1.5, 1.5)
    }
    draw()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(0.001 * e.deltaY))
    draw()
  }
  canvas.ondblclick = () => frame(state.body)
  $('loading').hidden = true
  document.body.dataset.ready = 'yes'
}
start().catch((error) => {
  console.error(error)
  $('loading').textContent = 'Could not load the models. Try Chrome with WebGL 2.'
})
