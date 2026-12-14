import * as T from 'three'
import { stage } from '../study/stage.js'
import { createPrint, inks } from '../study/print.js'
import { tripoModel } from './tripo.js'
import { infectedStats } from '../infected-stats.js'
import { cast } from '../cast.js'
import runC from '../../art/clerk-run.webp'
import runW from '../../art/waitress-run.webp'
import reactC from '../../art/clerk.webp'
import reactW from '../../art/waitress.webp'
import maleFront from '../../art/infected-bases/male-front.png'
import maleBack from '../../art/infected-bases/male-back.png'
import femaleFront from '../../art/infected-bases/female-front.png'
import femaleBack from '../../art/infected-bases/female-back.png'

const $ = (id) => document.getElementById(id)
const clamp = T.MathUtils.clamp
const actorNames = Array.from($('cast').children, (button) => button.id)
const courtView = new URLSearchParams(location.search).has('court')
const largest = Math.max(...Object.values(infectedStats).map(stats => stats.scale))
const referenceId = (id) => {
  const base = $(actorNames[id]).dataset.base
  return base ? actorNames.indexOf(base) : id
}
const baseReference = () => state.id >= 2
const labels = [
  ['Plant', 'Pass', 'Drive', 'Reach', 'Recover', 'Lunge'],
  ['Slump', 'Recoil', 'Grab', 'Kneel', 'Buckle', 'Down'],
]
const phases = [0.18, 0.48, 1.74, 0.04, 1.51, 0.77].map((x) => x * Math.PI)
const canvas = $('rig')
const timeScale = [1, 0.25, 0.1]
const state = {
  id: 0,
  mode: 0,
  track: 0,
  frame: 0,
  running: false,
  speed: 0,
  clock: 0,
  phase: 0,
  back: 1,
  small: false,
}
const rest = { yaw: 0, pitch: 0.119, zoom: 1, x: 0, y: 0, portrait: false, hand: false }
const view = { ...rest }
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(43, 1, 0.015, 45)
const silhouette = { value: false }
const exports = new Map()
let tripo,
  actors,
  sheets,
  screen,
  print,
  dirty = true
const config = { ...inks, line: 1.05, grain: 0.11, contrast: 1.02, exposure: 1.08, vignette: 0.13 }
function check(id, on) {
  $(id).setAttribute('aria-pressed', on)
}
function mark(id, n) {
  Array.from($(id).children).forEach((b, i) => b.setAttribute('aria-pressed', i === n))
}
function group(id, fn) {
  Array.from($(id).children).forEach(
    (b, i) =>
      (b.onclick = () => {
        fn(i)
        mark(id, i)
        dirty = true
      }),
  )
  mark(id, 0)
}
function button(id, fn) {
  $(id).onclick = () => {
    fn()
    dirty = true
  }
}
function pause() {
  state.running = false
  $('play').textContent = '▶ Play'
}
function reset(face = false) {
  Object.assign(view, rest, { portrait: face })
  check('portrait', face)
  check('hand', false)
  check('profile', false)
  if (baseReference()) reference(0)
  if (face && state.small) $('size').click()
}
function clearExpression() {
  state.mouth = state.eyes = state.grip = undefined
  check('blink', false)
  check('auto', true)
}
function drawCel(canvas, i) {
  const { id, track } = state
  const img = sheets[track * 2 + id],
    row = i > 2,
    col = i % 3
  // Same boundaries as the playable painted test (src/actors.js).
  const split = track ? (id ? 648 : 641) : id ? 622 : 627
  const edges = track && row ? [0, 420, id ? 802 : 804, 1254] : [0, 414, 835, 1254]
  const x = edges[col],
    y = row ? split : 0,
    w = edges[col + 1] - x,
    h = row ? 1254 - split : split
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h)
}
function reference(i) {
  if (baseReference()) {
    const back = view.yaw === Math.PI
    const base = referenceId(state.id)
    const img = sheets[4 + 2 * (base - 2) + Number(back)]
    const panel = $('painting')
    panel.width = img.width
    panel.height = img.height
    panel.getContext('2d').drawImage(img, 0, 0)
    $('source').href = img.src
    $('source').download = actorNames[base] + (back ? '-back.png' : '-front.png')
    document.querySelector('#reference h2 span').textContent =
      (base !== state.id ? 'Base · ' : '') + (back ? 'Back' : 'Front')
    return
  }
  state.frame = i
  drawCel($('painting'), i)
  mark('strip', i)
  document.body.dataset.frame = i
}
function select(i) {
  pause()
  state.clock = 0
  state.phase = phases[i]
  actors[state.id].resetStudy()
  reference(i)
  dirty = true
}
function reload() {
  const { id, track } = state
  document.body.dataset.actor = state.motion ? 'motion' : state.tripo ? 'tripo' : actorNames[id]
  document.body.dataset.character = actorNames[id]
  document.querySelector('#model h2 span').textContent = state.motion
    ? 'Motion · ' + actorNames[id]
    : state.tripo
      ? 'Tripo · ' + actorNames[id]
      : 'Live model'
  $('status').hidden = !state.tripo || !!tripo
  $('poses').disabled = baseReference()
  $('source').textContent = baseReference() ? 'PNG ↓' : 'Sheet ↓'
  if (baseReference()) {
    pause()
    state.clock = 0
    reference(0)
    return
  }
  document.querySelector('#reference h2 span').textContent = 'Painted cel'
  $('source').href = sheets[track * 2 + id].src
  $('source').download = actorNames[id] + (track ? '' : '-run') + '.webp'
  $('strip').replaceChildren()
  for (let i = 0; i < 6; i++) {
    const button = document.createElement('button'),
      thumb = document.createElement('canvas')
    const label = document.createElement('span')
    label.textContent = '0' + (i + 1)
    button.title = labels[track][i]
    button.setAttribute('aria-label', button.title)
    button.onclick = () => select(i)
    drawCel(thumb, i)
    button.append(thumb, label)
    $('strip').append(button)
  }
  actors.forEach((a, i) => (a.root.visible = id === i))
  select(state.frame)
}
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h || !screen) return
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  screen.resize(w, h, 'High')
  dirty = true
}
function render(dt) {
  const { id, track, frame, mouth, eyes } = state
  if (state.tripo && !tripo) return
  const a = actors[id]
  state.clock += dt
  if (!state.tripo && !track && dt) {
    state.phase = (state.phase + dt * 2 * Math.PI) % (2 * Math.PI)
    const index = phases.reduce(
      (best, p, i) => (Math.cos(p - state.phase) > Math.cos(phases[best] - state.phase) ? i : best),
      0,
    )
    if (index !== frame) reference(index)
  }
  const pulse = 0.62 + 0.38 * Math.cos(state.clock * 4)
  const drop = track ? Math.max(0, frame - 2) : 0
  if (state.motion) {
    const { open, curl, t } = tripo.pose(state)
    $('scrub').value = t
    $('scrub').disabled = !state.mode
    $('mouth').value = open
    $('grip').value = curl
  } else if (!state.tripo) {
    a.studyPose(
      {
        run: 1 - track,
        phase: track ? 0 : state.phase,
        reach: track && frame === 2 ? pulse : 0,
        flinch: track && frame === 1 ? pulse : 0,
        drop,
        mouth,
        eyes,
      },
      state.clock,
      dt,
    )
    if (mouth == null) $('mouth').value = a.open
  }
  const center = state.tripo
    ? (view.hand ? tripo.hand : view.portrait ? tripo.face : tripo.center).clone()
    : view.portrait
      ? a.joints.faceFrame.child.localToWorld(new T.Vector3(0, 0.116, 0.048))
      : new T.Vector3(
          0,
          drop === 3 ? 0.15 : drop ? 0.58 : track ? 0.864 : 0.823,
          drop === 3 ? 0.206 : 0.17,
        )
  const yaw = view.yaw,
    pitch = view.pitch + (drop === 3 && !view.portrait ? 0.63 : 0)
  const direction = new T.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  )
  const reaching = state.motion && state.mode === 3 && !view.portrait && !view.hand
  if (reaching) center.z += 0.29
  if (state.tripo && id === 1 && !view.hand && !view.portrait) {
    // Keep the closer sneaker inside the frame in profile and rear views.
    center.y -= 0.065 * (1 - Math.max(0, Math.cos(yaw)))
    if (reaching) center.y -= 0.055
  }
  const reachWidth = id === 1 ? 0.64 + 0.37 * Math.abs(Math.sin(yaw)) : 0.85
  const minAspect = view.portrait || view.hand ? 0.83 : drop === 3 ? 1 : reaching ? reachWidth : 0.61
  const distance =
    (view.hand
      ? 0.65
      : view.portrait
        ? 0.78
        : drop === 3
          ? 2.95
          : drop
            ? 2.15
            : track
              ? 2.58
              : 2.47) *
    view.zoom *
    (state.tripo && courtView ? largest : 1) *
    Math.max(1, minAspect / camera.aspect)
  center.x += view.x * Math.cos(yaw)
  center.z -= view.x * Math.sin(yaw)
  center.y += view.y
  camera.position.copy(center).addScaledVector(direction, distance)
  camera.lookAt(center)
  config.line = (view.portrait ? 1.23 : 0.89) * clamp(canvas.clientHeight / 620, 0.52, 1.35)
  config.comic = !silhouette.value
  if (state.tripo) config.line *= state.motion && id >= 1 && !state.clay ? 0.52 : 0
  print.sync(screen.px, 0)
  const display = state.tripo ? tripo.scene : scene
  screen.render(
    { scene: display, anchor: state.tripo ? display : a.root, stable: false },
    camera,
    null,
    state.back,
  )
  dirty = false
}
function controls() {
  function setMotion(i) {
    state.mode = i
    mark('moves', i)
    state.clock = 0
    $('scrub').value = 0
    $('scrub').disabled = !i
    pause()
    if (i) {
      state.running = true
      $('play').textContent = 'Ⅱ Pause'
    }
    reference(i === 3 ? 2 : 0)
  }
  group('moves', setMotion)
  function showModel(id, version) {
    const comparing = state.tripo && version > 0 && state.id === id
    const currentMove = state.motion ? state.mode : 2
    state.tripo = version > 0
    state.motion = version === 2
    state.id = id
    state.version = version
    clearExpression()
    if (!comparing) reset()
    delete document.body.dataset.loaded
    tripo = null
    if (state.tripo) {
      state.track = 1
      state.frame = 0
      mark('track', 1)
      // Outfits share the same million-triangle master in the Tripo view.
      const actor = actorNames[state.motion ? id : referenceId(id)]
      const key = actor + '-' + version
      $('status').textContent = 'Loading Tripo ' + actor + '…'
      document.querySelector('#meshInfo span').textContent = ''
      const scale = courtView ? infectedStats[actorNames[referenceId(id)]].scale : 1
      if (!exports.has(key)) exports.set(key, tripoModel(silhouette, state.motion, actor, scale))
      exports
        .get(key)
        .then((model) => {
          if (state.id !== id || state.version !== version) return
          tripo = model
          tripo.clay.value = !!state.clay
          document.querySelector('#meshInfo span').textContent =
            'Static mesh · ' + (model.triangles / 1e6).toFixed(2) + 'M triangles · 2K'
          if (state.motion)
            document.querySelector('#model h2 span').textContent =
              courtView ? 'Motion · Courtyard scale' :
                'Motion · ' + Math.round(model.triangles / 1000) + (id >= 4 ? 'K · 3K' : 'K · 2K')
          $('status').hidden = true
          document.body.dataset.loaded = state.motion ? 'motion' : 'tripo'
          dirty = true
        })
        .catch((e) => {
          exports.delete(key)
          if (state.id !== id || state.version !== version) return
          $('status').textContent = 'Could not load the Tripo comparison'
          console.error(e)
        })
    }
    reload()
    if (state.motion) setMotion(comparing ? 0 : currentMove)
  }
  group('cast', (id) => {
    const version = id >= 4 || (id >= 2 && !state.version) ? 2 : (state.version ?? 0)
    mark('version', version)
    showModel(id, version)
  })
  group('version', (version) => showModel(state.id, version))
  button('hand', () => {
    const on = !view.hand
    reset()
    if (state.small) $('size').click()
    view.hand = on
    if (on) view.yaw = -1.15
    check('hand', on)
  })
  group('material', (i) => {
    state.clay = !!i
    if (tripo) tripo.clay.value = !!i
  })
  button('reverse', () => {
    view.yaw = view.yaw === Math.PI ? 0 : Math.PI
    if (baseReference()) reference(0)
    check('profile', false)
  })
  group('track', (track) => {
    state.track = track
    state.frame = 0
    reload()
  })
  group('finish', (i) => {
    document.body.dataset.tone = i
    silhouette.value = i === 2
    if (i === 2 && state.back === 2) $('back').click()
  })
  button('play', () => {
    if (state.motion && !state.mode) return setMotion(2)
    if (state.running) pause()
    else {
      state.running = true
      $('play').textContent = 'Ⅱ Pause'
    }
  })
  button('speed', () => {
    state.speed = (state.speed + 1) % 3
    $('speed').textContent = timeScale[state.speed] + '×'
  })
  button('next', () => {
    if (state.motion && !state.mode) setMotion(2)
    pause()
    render(1 / 60)
  })
  button('portrait', () => reset(!view.portrait))
  button('profile', () => {
    view.yaw = view.yaw === Math.PI / 2 ? 0 : Math.PI / 2
    if (baseReference()) reference(0)
    check('profile', view.yaw !== 0)
  })
  button('back', () => {
    if (silhouette.value) $('finish').firstElementChild.click()
    state.back = 3 - state.back
    document.body.classList.toggle('paper', state.back === 2)
    $('back').textContent = state.back === 1 ? 'Paper' : 'Night'
  })
  button('size', () => {
    state.small = !state.small
    check('size', state.small)
    document.body.classList.toggle('small', state.small)
    if (state.small) reset()
  })
  button('reset', () => {
    reset()
    clearExpression()
    if (state.small) $('size').click()
  })
  button('auto', clearExpression)
  button('blink', () => {
    state.eyes = state.eyes ? undefined : 1
    check('blink', !!state.eyes)
    check('auto', !state.eyes && state.mouth == null && state.grip == null)
  })
  $('scrub').onpointerdown = pause
  $('scrub').oninput = () => {
    if (!state.motion || !tripo || !state.mode) return
    pause()
    state.clock = Number($('scrub').value) * tripo.duration(state.mode)
    dirty = true
  }
  $('grip').oninput = () => {
    state.grip = Number($('grip').value)
    check('auto', false)
    dirty = true
  }
  $('mouth').oninput = () => {
    state.mouth = Number($('mouth').value)
    check('auto', false)
    dirty = true
  }
  for (const key of ['expand', 'restore'])
    button(key, () => document.body.classList.toggle('clean'))
  const pointers = new Map()
  const span = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const zoom = (k) => {
    view.zoom = clamp(view.zoom * k, 0.24, 2.3)
    dirty = true
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId)
    if (!last) return
    const dx = e.x - last.x,
      dy = e.y - last.y
    const dist = pointers.size === 2 ? span() : 0
    pointers.set(e.pointerId, e)
    if (dist) zoom(dist / Math.max(1, span()))
    if (e.shiftKey || e.buttons === 2 || dist) {
      const k =
        (view.zoom * (view.hand ? 0.51 : view.portrait ? 0.6 : 1.95)) /
        canvas.clientHeight /
        pointers.size
      view.x -= dx * k
      view.y += dy * k
    } else {
      view.yaw += dx * 0.008
      view.pitch = clamp(view.pitch + dy * 0.008, -1.46, 1.46)
      check('profile', false)
    }
    dirty = true
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.ondblclick = () => $('reset').click()
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(e.deltaY * 0.0014))
  }
  window.onkeydown = (e) => {
    const key = e.key.toLowerCase()
    const action = {
      ' ': 'play',
      p: 'play',
      '.': 'next',
      r: 'reset',
      f: 'portrait',
      h: 'expand',
      s: 'speed',
      b: 'back',
    }[key]
    if (state.tripo && !state.motion && ['play', 'next', 'speed'].includes(action)) return
    if (action) {
      e.preventDefault()
      $(action).click()
    }
    if (!state.tripo && /^[1-6]$/.test(key)) select(Number(key) - 1)
  }
}
async function start() {
  sheets = await Promise.all(
    [runC, runW, reactC, reactW, maleFront, maleBack, femaleFront, femaleBack].map(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      return img
    }),
  )
  actors = await Promise.all([0, 1].map((id) => cast(scene, id)))
  for (const a of actors) {
    a.root.position.set(0, 0, 0)
    a.root.scale.setScalar(1)
    a.root.rotation.set(0, 0, 0)
    a.root.traverse((o) => {
      if (o.isMesh) {
        o.material.defines.STUDY = 1
        o.material.uniforms.silhouette = silhouette
      }
    })
  }
  print = createPrint(config)
  screen = stage(canvas, print)
  controls()
  clearExpression()
  reload()
  resize()
  new ResizeObserver(resize).observe(canvas)
  let previous = performance.now()
  function loop(t) {
    const elapsed = Math.min(0.07, (t - previous) / 1000)
    previous = t
    if (dirty || state.running) render(state.running ? elapsed * timeScale[state.speed] : 0)
    requestAnimationFrame(loop)
  }
  render(0)
  $('status').hidden = true
  document.body.dataset.ready = 'true'
  const startView = location.hash.match(/^#(?:([a-z]+)-)?(motion|tripo)$/)
  if (startView && (!startView[1] || actorNames.includes(startView[1]))) {
    if (startView[1]) $(startView[1]).click()
    if ($(startView[2]).getAttribute('aria-pressed') !== 'true') $(startView[2]).click()
  }
  requestAnimationFrame(loop)
}
start().catch((err) => {
  $('status').textContent = 'Unable to load study · WebGL 2 required'
  console.error(err)
})
