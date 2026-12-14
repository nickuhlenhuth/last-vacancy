import * as T from 'three'
import { stage } from '../study/stage.js'
import { createPrint, inks } from '../study/print.js'
import { controls, printGroups, backdrops } from '../study/controls.js'
import { loadNick, states } from './model.js'
import { nickV2, zack, max } from './v2.js'
import { sidearm } from './carry.js'
import { teammateCarry } from './teammate.js'
import { rack, worldProp } from '../loadout/kit.js'
import front from '../../art/nick/nick-front.png'
import original from '../art/survivor.webp'
import { kneeling } from './kneel.js'
import { background } from './background.js'

const $ = (s) => document.querySelector(s)
const canvas = $('canvas')
const clamp = T.MathUtils.clamp
const defaults = {
  ...inks,
  backdrop: 'Paper',
  quality: 'High',
  line: 1.25,
  cool: 0.61,
  warm: 0.52,
  key: -0.46,
  threshold: 0.22,
  vignette: 0.12,
  grain: 0.15,
  dots: 0.32,
  hatch: 0.49,
  speed: 1,
  orbitSpeed: 25,
  fov: 26,
}
const config = { ...defaults }
const rest = { yaw: 0.36, pitch: 0.053, zoom: 1, x: 0, y: 0, portrait: false, spin: false }
const view = { ...rest }
let notice
function notify(message) {
  $('#notice').textContent = message
  $('#notice').hidden = false
  clearTimeout(notice)
  notice = setTimeout(() => ($('#notice').hidden = true), 1900)
}
function spin(on) {
  view.spin = on
  $('#spin').setAttribute('aria-pressed', on)
}
function reset(portrait = false) {
  Object.assign(view, rest)
  if (portrait) Object.assign(view, { portrait: true, yaw: 0.16, pitch: 0, zoom: 0.31 })
  $('#portrait').setAttribute('aria-pressed', portrait)
  spin(false)
}
function orbit() {
  const pointers = new Map()
  let tap
  const span = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
    tap = pointers.size === 1 && e.pointerType === 'touch' ? e : null
    spin(false)
  }
  canvas.onpointermove = (e) => {
    const previous = pointers.get(e.pointerId)
    if (!previous) return
    if (tap && Math.hypot(e.x - tap.x, e.y - tap.y) > 7) tap = null
    const dx = e.x - previous.x,
      dy = e.y - previous.y
    if (pointers.size === 2) {
      const before = span()
      pointers.set(e.pointerId, e)
      view.zoom = clamp((view.zoom * before) / Math.max(span(), 1), 0.115, 2.15)
    }
    if (e.shiftKey || e.buttons === 2 || pointers.size === 2) {
      const k = (2.25 * view.zoom) / innerHeight / pointers.size
      view.x = clamp(view.x - dx * k, -1.6, 1.6)
      view.y = clamp(view.y + dy * k, -1.5, 1.5)
    } else {
      view.yaw += dx * 0.008
      view.pitch = clamp(view.pitch + dy * 0.006, -1.42, 1.42)
    }
    pointers.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.ondblclick = () => $('#reset').click()
  canvas.onpointerup = (e) => {
    if (tap && e.pointerId === tap.pointerId && $('#ui').hidden) $('#restore').click()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    const old = view.zoom
    view.zoom = clamp(old * Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.035 : 0.0012)), 0.115, 2.15)
    // Keep the inspected point under the cursor on zoom.
    view.x += (2.25 * (old - view.zoom) * (e.x - innerWidth / 2)) / innerHeight
    view.y -= (2.25 * (old - view.zoom) * (e.y - innerHeight / 2)) / innerHeight
  }
}
async function start() {
  const print = createPrint(config)
  const screen = stage(canvas, print)
  const variant = __MAX__ ? max : __ZACK__ ? zack : __NICK_V2__ ? nickV2 : undefined
  const art = new Image()
  art.src = variant ? front : original
  const [model, world] = await Promise.all([loadNick(print, variant), background(print), art.decode()])
  if (variant) {
    document.title = 'Last Vacancy · ' + variant.name + ' · Player Study'
    $('.sub').textContent = __MAX__ ? 'Survivor 03  /  Max' : __ZACK__ ? 'Survivor 02  /  Zack' : 'Survivor 01  /  Nick'
    canvas.setAttribute('aria-label',canvas.getAttribute('aria-label').replace('Nick',variant.name))
    const pistol = await sidearm(print)
    const offset = pistol.position.clone()
    const props = (await rack(print, pistol)).slice(0, 3).map(worldProp)
    for (const prop of props) {
      prop.position.copy(offset)
      prop.scale.copy(pistol.scale)
    }
    model.attachment = teammateCarry(model.asset, props)
    const buttons = [...$('#carry-items').children]
    buttons.forEach((button, i) => button.onclick = () => {
      if (!model.equipped) $('#carry').click()
      model.attachment.select(i)
      buttons.forEach(b => b.setAttribute('aria-pressed', b === button))
      screen.resetHistory()
    })
    $('#reference figcaption').textContent = __MAX__ || __ZACK__ ? 'Nick · Base design' : 'Tripo reference'
  }
  const eye = new T.PerspectiveCamera(config.fov, 1, 0.03, 100)
  let paused = false,
    last = performance.now(),
    frames = 0,
    fpsStart = last
  const pose = variant ? null : kneeling(model.asset)
  let down = false
  if (pose) {
    const button = document.createElement('button')
    button.title = 'Downed (6)'
    button.textContent = 'Down'
    $('#modes').append(button)
  }
  const modes = [...$('#modes').children]
  const timeline = $('#timeline')
  const target = new T.Vector3(),
    center = new T.Vector3()
  function resize() {
    eye.aspect = innerWidth / innerHeight
    screen.resize(innerWidth, innerHeight, config.quality)
    world.resize(screen.gl, eye.aspect)
    eye.updateProjectionMatrix()
  }
  function changed(k) {
    screen.resetHistory()
    if (k === 'all' || k === 'quality') resize()
    if (k === 'all') {
      reset()
      if (!$('#reference').hidden) showArt()
    }
    eye.fov = config.fov
    eye.updateProjectionMatrix()
    document.body.dataset.back = config.backdrop
    $('#location span').textContent = config.backdrop
    $('#style span').textContent = config.comic ? 'Comic' : 'Base'
    $('#rate').textContent = config.speed + '×'
    refresh()
  }
  const refresh = controls(
    config,
    changed,
    notify,
    defaults,
    {
      Scene: printGroups.Scene,
      Motion: [
        ['speed', 'Time scale', 0.05, 2, 0.05],
        ['orbitSpeed', 'Spin °/s', 5, 120, 1],
        ['fov', 'Field of view', 16, 55, 1],
      ],
      'Ink & light': printGroups['Ink & light'],
      'Print & wear': printGroups['Print & wear'],
      Palette: printGroups.Palette,
    },
    'last-vacancy-nick.json',
  )
  addEventListener('resize', resize)
  orbit()
  // Use the survivor drawing. The comparison follows
  // the framing toggle and never enters the 3D pass.
  const reference = $('#reference canvas')
  function showArt() {
    if (variant) {
      const [x,y,w,h] = view.portrait ? [354,0,310,355] : [0,0,1024,1536]
      reference.width = w
      reference.height = h
      reference.getContext('2d').drawImage(art, x, y, w, h, 0, 0, w, h)
      return
    }
    const [x, y, w, h] = view.portrait ? [230, 0, 622, 773] : [1046, 0, 457, 1024]
    reference.width = w
    reference.height = h
    reference.getContext('2d').drawImage(art, x / 2, y / 2, w / 2, h / 2, 0, 0, w, h)
  }
  changed('all')
  $('#compare').onclick = () => {
    $('#reference').hidden = !$('#reference').hidden
    $('#compare').setAttribute('aria-pressed', !$('#reference').hidden)
    showArt()
  }
  modes.forEach(
    (button, i) =>
      (button.onclick = () => {
        pose?.restore()
        down = i === 5
        if (down && model.equipped) $('#carry').click()
        $('#carry').disabled = down
        model.play(down ? 'Idle' : states[i], !paused)
        screen.resetHistory()
        modes.forEach((option) => option.setAttribute('aria-pressed', option === button))
      }),
  )
  $('#carry').onclick = () => {
    model.equipped = !model.equipped
    if (variant) $('#carry-items').hidden = !model.equipped
    $('#carry').setAttribute('aria-pressed', model.equipped)
    screen.resetHistory()
  }
  $('#location').onclick = () => {
    config.backdrop = backdrops[(backdrops.indexOf(config.backdrop) + 1) % backdrops.length]
    changed()
  }
  $('#style').onclick = () => {
    config.comic = !config.comic
    changed()
  }
  $('#reset').onclick = () => {
    reset()
    showArt()
  }
  $('#portrait').onclick = () => {
    reset(!view.portrait)
    showArt()
  }
  $('#spin').onclick = () => spin(!view.spin)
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
  timeline.oninput = () => {
    pause(true)
    screen.resetHistory()
    model.seek(timeline.valueAsNumber / 1000)
  }
  const keys = {
    ' ': 'pause',
    p: 'pause',
    s: 'rate',
    '.': 'step',
    t: 'tune',
    v: 'style',
    h: 'hide',
    b: 'location',
    r: 'reset',
    f: 'portrait',
    a: 'spin',
    c: 'compare',
    g: 'carry',
    ...(variant && { 6: 'sidearm-pose', 7: 'wide-pose', 8: 'narrow-pose' }),
  }
  addEventListener('keydown', (e) => {
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      (e.target.closest('#options') && e.target.matches('input,select'))
    )
      return
    if (e.key === 'Escape' && !$('#panel').hidden) $('#tune').click()
    const key = e.key.toLowerCase()
    const btn = keys[key] ? $('#' + keys[key]) : modes[Number(key) - 1]
    if (btn) {
      e.preventDefault()
      if (!e.repeat || key === '.') btn.click()
    }
  })
  let jumpFrame = 0
  function draw(dt, wall = 0) {
    if (view.spin) view.yaw += (wall * config.orbitSpeed * Math.PI) / 180
    model.asset.rotation.y = view.yaw
    pose?.restore()
    model.update(dt)
    if (variant && model.equipped) model.attachment.raise(0, 0)
    if (down) pose.apply(1)
    const tall = innerWidth <= 680
    const small = innerHeight <= 510
    const top = tall ? 54 : 0
    const bottom = tall ? 139 : small ? 80 : 110
    const room = Math.max(0.42, 1 - (top + bottom) / innerHeight)
    const jump = model.name === 'Jump'
    jumpFrame = T.MathUtils.lerp(jumpFrame, Number(jump), paused ? 1 : 1 - Math.exp(-wall * 14))
    const width = variant && model.equipped ? 1.78 : 1.35
    const height = view.portrait
      ? Math.max(2.27, 0.94 / eye.aspect)
      : Math.max((2.04 + 0.37 * jumpFrame) / room, width / eye.aspect)
    const distance = (5 * height * 0.5 * view.zoom) / Math.tan((config.fov * Math.PI) / 360)
    if (view.portrait) {
      model.head.getWorldPosition(center)
      center.y += 0.19
    } else
      center.set(
        0,
        5 * (0.917 + 0.196 * jumpFrame - (height * (bottom - top)) / (2 * innerHeight)),
        0,
      )
    target.copy(center)
    target.x += 5 * view.x
    target.y += 5 * view.y
    eye.position
      .set(0, Math.sin(view.pitch) * distance, Math.cos(view.pitch) * distance)
      .add(target)
    eye.lookAt(target)
    eye.updateMatrixWorld()
    print.sync(screen.px, 0)
    const back = backdrops.indexOf(config.backdrop)
    world.update(eye, model, back, dt)
    screen.render(model, eye, world, back === 0 ? 0 : 3)
    timeline.value = Math.round(1000 * model.phase)
    timeline.style.setProperty('--p', timeline.valueAsNumber / 10 + '%')
  }
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, 0.08)
    last = now
    draw(paused ? 0 : dt * config.speed, dt)
    frames++
    if (now - fpsStart > 700) {
      $('#fps').value = Math.round((frames * 1000) / (now - fpsStart)) + ' FPS'
      frames = 0
      fpsStart = now
    }
    requestAnimationFrame(loop)
  }
  if (location.hash === '#qa')
    window.study = {
      model,
      view,
      config,
      draw,
      eye,
      changed,
      status: () => ({ name: model.name, phase: model.phase, paused, view, config }),
    }
  draw(0)
  $('#ui').hidden = false
  $('#splash').hidden = true
  document.body.dataset.ready = 'yes'
  last = fpsStart = performance.now()
  requestAnimationFrame(loop)
}
start().catch((e) => {
  $('#splash').textContent = 'Could not load the study. Open this file in a browser with WebGL 2.'
  console.error(e)
})
