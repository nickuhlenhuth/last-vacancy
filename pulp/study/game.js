import * as T from 'three'
import { lot } from './lot.js'
import { stage } from './stage.js'
import { createPrint } from './print.js'
import { loadModel, states } from './model.js'
import { tuning, defaults, backdrops } from './tuning.js'

const $ = (s) => document.querySelector(s)
const canvas = $('canvas')
const clamp = T.MathUtils.clamp
const rest = { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0, mx: 0, my: 0 }
const view = { ...rest }
const config = { ...defaults }
const qa = location.hash === '#qa'
let notice
function notify(text) {
  $('#notice').textContent = text
  $('#notice').hidden = false
  clearTimeout(notice)
  notice = setTimeout(() => ($('#notice').hidden = true), 1900)
}

function orbit() {
  const touches = new Map()
  const span = () => {
    const [a, b] = touches.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, e)
  }
  canvas.onpointermove = (e) => {
    const start = touches.get(e.pointerId)
    if (!start) {
      if (e.pointerType === 'mouse') {
        view.mx = clamp(e.movementX * 0.028, -1, 1)
        view.my = clamp(-e.movementY * 0.028, -1, 1)
      }
      return
    }
    const dx = e.x - start.x,
      dy = e.y - start.y
    if (touches.size === 2) {
      const before = span()
      touches.set(e.pointerId, e)
      view.zoom = clamp((view.zoom * before) / Math.max(1, span()), 0.64, 2.5)
    } else {
      if (e.shiftKey || e.buttons === 2) {
        const k = (0.58 * config.distance * view.zoom) / innerHeight
        view.x = clamp(view.x + dx * k, -7, 7)
        view.y = clamp(view.y - dy * k, -7, 7)
      } else {
        view.yaw += dx * 0.008
        view.pitch = clamp(view.pitch + dy * 0.006, -1.79, 0.97)
      }
      touches.set(e.pointerId, e)
    }
  }
  canvas.onlostpointercapture = (e) => touches.delete(e.pointerId)
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onwheel = (e) => {
    e.preventDefault()
    view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.001), 0.64, 2.5)
  }
  canvas.ondblclick = () => $('#reset').click()
  canvas.onclick = (e) => {
    if (e.pointerType === 'touch' && $('#ui').hidden) $('#restore').click()
  }
}

async function start() {
  await Promise.all([document.fonts.load('24px Digits'), document.fonts.load('17px Type')])
  const print = createPrint(config)
  const screen = stage(canvas, print)
  const eye = new T.PerspectiveCamera(config.fov, 1, 0.1, 80)
  const [world, model] = await Promise.all([lot(), loadModel(print)])
  let state = 'Idle',
    paused = false,
    fpsStart = performance.now(),
    frames = 0
  function resize() {
    eye.aspect = view.aspect = innerWidth / innerHeight
    screen.resize(innerWidth, innerHeight, config.quality)
    world.resize(screen.gl, eye.aspect)
  }
  function changed(k) {
    screen.resetHistory()
    if (k === 'all' || k === 'quality') resize()
    if (k === 'all') Object.assign(view, rest)
    eye.fov = config.fov
    eye.updateProjectionMatrix()
    $('#location span').textContent = config.backdrop
    $('#style span').textContent = config.comic ? 'Comic' : 'Base'
    $('#rate').textContent = config.speed + '×'
    refresh()
  }
  const refresh = tuning(config, changed, notify)
  addEventListener('resize', () => {
    resize()
    changed()
  })
  changed('all')
  orbit()
  const modes = [...$('#modes').children]
  modes.forEach((button, i) => {
    button.onclick = () => {
      state = states[i]
      for (const option of modes) option.setAttribute('aria-pressed', option === button)
    }
  })
  $('#style').onclick = () => {
    config.comic = !config.comic
    changed()
  }
  $('#location').onclick = () => {
    config.backdrop = backdrops[(backdrops.indexOf(config.backdrop) + 1) % backdrops.length]
    changed()
  }
  $('#reset').onclick = () => Object.assign(view, rest)
  $('#tune').onclick = () => {
    $('#panel').hidden = !$('#panel').hidden
    $('#tune').setAttribute('aria-expanded', !$('#panel').hidden)
  }
  $('#restore').onclick = $('#hide').onclick = () => {
    $('#ui').hidden = !$('#ui').hidden
    $('#restore').hidden = !$('#ui').hidden
    document.body.classList.toggle('clean', $('#ui').hidden)
  }
  function pause(value) {
    paused = value
    $('#pause path').setAttribute('d', paused ? 'M6 3l15 9-15 9z' : 'M5 4h5v16H5zm9 0h5v16h-5z')
    $('#pause').title = paused ? 'Resume (P)' : 'Pause (P)'
    $('#pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause')
    $('#step').hidden = !paused
  }
  $('#pause').onclick = () => pause(!paused)
  $('#rate').onclick = () => {
    config.speed = config.speed === 1 ? 0.25 : config.speed === 0.25 ? 0.1 : 1
    changed()
  }
  $('#step').onclick = () => {
    pause(true)
    draw(1 / 60)
  }
  $('#fire').onclick = () => {
    if (model.fx.fire()) {
      // Hold the first frame briefly at low frame rates so a flash is never skipped.
      draw(1 / 60)
      last = performance.now()
    }
  }
  const keys = {
    p: 'pause',
    s: 'rate',
    ' ': 'fire',
    '.': 'step',
    t: 'tune',
    v: 'style',
    h: 'hide',
    b: 'location',
    r: 'reset',
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input,select')) return
    if (e.key === 'Escape' && !$('#panel').hidden) $('#tune').click()
    const key = e.key.toLowerCase()
    const btn = keys[key] ? $('#' + keys[key]) : modes[Number(key) - 1]
    if (btn) {
      e.preventDefault()
      if (!e.repeat || e.key === '.') btn.click()
    }
  })
  function draw(dt) {
    const { time, light } = model.update(dt, state, config, view)
    view.mx *= Math.exp(-18 * dt)
    view.my *= Math.exp(-18 * dt)
    world.clock.value = time
    model.fx.project(eye)
    print.sync(screen.px, light)
    screen.render(model, eye, world, backdrops.indexOf(config.backdrop))
    $('#fire').classList.toggle('active', model.fx.age < 0.11)
  }
  let last = performance.now()
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, 0.065)
    last = now
    draw(paused ? 0 : dt * config.speed)
    frames++
    if (now - fpsStart > 650) {
      $('#fps').value = Math.round((frames * 1000) / (now - fpsStart)) + ' FPS'
      fpsStart = now
      frames = 0
    }
    requestAnimationFrame(loop)
  }
  if (qa) {
    window.study = {
      step: draw,
      view,
      config,
      model,
      status: () => ({
        state,
        paused,
        age: model.fx.age,
        shots: model.fx.count,
        live: model.fx.live,
        slide: model.asset.getObjectByName('Slide').position.z,
        hammer: model.asset.getObjectByName('Hammer').rotation.x,
        camera: { ...view },
        config: { ...config },
      }),
    }
  }
  draw(0)
  $('#ui').hidden = false
  $('#splash').hidden = true
  document.body.dataset.ready = 'yes'
  last = fpsStart = performance.now()
  requestAnimationFrame(loop)
}
start().catch((e) => {
  $('#splash').textContent = 'The study could not start. Open it in a browser with WebGL 2.'
  console.error(e)
})
