import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPrint, inks } from '../study/print.js'
import { stage } from '../study/stage.js'
import { counter } from './model.js'

async function init() {
  const el = (id) => document.getElementById(id)
  const canvas = document.querySelector('canvas')
  const print = createPrint({ ...inks, line: 1.55, dots: 0.24, wear: 0.44, hatch: 0.4 })
  const renderer = stage(canvas, print)
  const anchor = await counter(print)
  const scene = new T.Scene()
  scene.add(anchor)
  anchor.scale.setScalar(10)
  const eye = new T.PerspectiveCamera(32, 1, 0.08, 180)
  const orbit = new OrbitControls(eye, canvas)
  orbit.minDistance = 4
  orbit.maxDistance = 90
  let back = 1
  function view(angle = 0.52, tilt = 0.29, zoom = 1) {
    orbit.target.set(0, 6.4, 0)
    eye.position
      .setFromSphericalCoords(Math.max(39, 38 / eye.aspect) / zoom, Math.PI / 2 - tilt, angle)
      .add(orbit.target)
    orbit.update()
    renderer.resetHistory()
  }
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
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') document.body.classList.remove('clean')
  })
  addEventListener('keydown', (e) =>
    ({ KeyB: el('back'), KeyH: el('hide'), KeyR: el('reset') })[e.code]?.click(),
  )
  addEventListener('resize', resize)
  resize()
  if (location.hash === '#qa') window.inspectCounter = view
  document.body.dataset.ready = 'yes'
  renderer.gl.setAnimationLoop(() => {
    print.sync(renderer.px, 0)
    renderer.render({ anchor, scene, stable: true }, eye, null, back)
  })
}
init().catch(console.error)
