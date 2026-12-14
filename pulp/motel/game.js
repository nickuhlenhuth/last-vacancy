import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPrint, inks } from '../study/print.js'
import { stage } from '../study/stage.js'
import { motelKit } from './model.js'

async function init() {
  const el = id => document.getElementById(id)
  const canvas = document.querySelector('canvas')
  const print = createPrint({ ...inks, line: 1.45, dots: .21, wear: .33, hatch: .3 })
  const renderer = stage(canvas, print)
  const { stairs, suite, shield } = await motelKit(print)
  const scene = new T.Scene(), anchor = new T.Group()
  scene.add(anchor)
  const eye = new T.PerspectiveCamera(48, 1, .015, 80)
  const orbit = new OrbitControls(eye, canvas)
  orbit.minDistance = .13
  orbit.maxDistance = 35
  const buttons = [...document.querySelectorAll('#rack button')]
  let back = 1, active = 0
  function view(angle, tilt, zoom = 1) {
    const [y, z, distance, azimuth, lift] = [
      [1.91, -3.49, 10, .96, .32],
      [1.19, -3.17, 3.5, -.34, .12],
      [0, 0, 1.28, .41, .28],
    ][active]
    orbit.target.set(0, y, z)
    const ratio = Math.min(1, eye.aspect * 1.04)
    eye.position.setFromSphericalCoords(distance / ratio / zoom, Math.PI/2 - (tilt ?? lift),
      angle ?? azimuth).add(orbit.target)
    orbit.update()
    renderer.resetHistory()
  }
  function select(i) {
    active = i
    anchor.clear()
    anchor.add([stairs, suite, shield][i])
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
  el('back').onclick = () => {
    back = 3 - back
    renderer.resetHistory()
  }
  el('reset').onclick = canvas.ondblclick = () => view()
  el('hide').onclick = () => document.body.classList.toggle('clean')
  canvas.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch') document.body.classList.remove('clean')
  })
  addEventListener('keydown', e => {
    if (/^Digit[123]$/.test(e.code)) select(+e.key - 1)
    else ({ KeyB: el('back'), KeyH: el('hide'), KeyR: el('reset') })[e.code]?.click()
  })
  addEventListener('resize', resize)
  resize()
  select(0)
  if (location.hash === '#qa') window.inspectMotel = view
  document.body.dataset.ready = 'yes'
  renderer.gl.setAnimationLoop(() => {
    print.sync(renderer.px, 0)
    renderer.render({ anchor, scene, stable: true }, eye, null, back)
  })
}
init().catch(console.error)
