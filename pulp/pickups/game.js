import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPrint, inks } from '../study/print.js'
import { stage } from '../study/stage.js'
import { pickupModels, floatItem } from './model.js'

async function init() {
  const el = id => document.getElementById(id)
  const canvas = document.querySelector('canvas')
  const print = createPrint({ ...inks, line: 1.55, dots: .29, wear: .66, hatch: .39 })
  const renderer = stage(canvas, print)
  const props = Object.values(await pickupModels(print))
  const scene = new T.Scene(), anchor = new T.Group()
  anchor.scale.setScalar(10)
  scene.add(anchor)
  const eye = new T.PerspectiveCamera(32, 1, .08, 180)
  const orbit = new OrbitControls(eye, canvas)
  orbit.minDistance = 4
  orbit.maxDistance = 110
  const buttons = [...document.querySelectorAll('#rack button')]
  let back = 1, active, clock = 0, moving = false, slow = false
  function view(angle = .43, tilt = .26, zoom = 1) {
    orbit.target.set(0, active === props[2] ? 0 : .3, 0)
    eye.position.setFromSphericalCoords(Math.max(17.4, 14 / eye.aspect)/zoom, Math.PI/2-tilt, angle).add(orbit.target)
    orbit.update()
    renderer.resetHistory()
  }
  function select(i) {
    anchor.clear()
    active = props[i]
    anchor.add(active)
    buttons.forEach((b,j) => b.ariaPressed = String(i === j))
    view()
  }
  buttons.forEach((b,i) => b.onclick = () => select(i))
  function resize() {
    renderer.resize(innerWidth, innerHeight, 'High')
    eye.aspect = innerWidth / innerHeight
    eye.updateProjectionMatrix()
    view()
  }
  function play(on) {
    moving = on
    el('move').textContent = on ? 'Pause' : 'Float'
  }
  el('move').onclick = () => play(!moving)
  el('slow').onclick = () => el('slow').ariaPressed = String(slow = !slow)
  el('step').onclick = () => { play(false); clock += 1/60 }
  el('back').onclick = () => { back = 3-back; renderer.resetHistory() }
  el('reset').onclick = canvas.ondblclick = () => { play(false); clock = 0; view() }
  el('hide').onclick = () => document.body.classList.toggle('clean')
  canvas.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch') document.body.classList.remove('clean')
  })
  addEventListener('keydown', e => {
    const action = ({ KeyB:'back', KeyH:'hide', KeyR:'reset', Space:'move', KeyS:'slow', Period:'step' })[e.code]
    if (action) { e.preventDefault(); el(action).click() }
    else buttons[Number(e.key)-1]?.click()
  })
  addEventListener('resize', resize)
  select(0)
  resize()
  if (location.hash === '#qa') window.inspectPickup = { view, time: () => clock }
  document.body.dataset.ready = 'yes'
  let last = performance.now()
  renderer.gl.setAnimationLoop(now => {
    if (moving) clock += Math.min(.08, (now-last)/1000) * (slow ? .25 : 1)
    last = now
    if (clock) floatItem(active, clock)
    else { active.rotation.set(0,0,0); active.position.y = 0 }
    print.sync(renderer.px, 0)
    renderer.render({ anchor, scene, stable: !moving }, eye, null, back)
  })
}
init().catch(console.error)
