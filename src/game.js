import { spawn, advance, setPhase, testHit, load, clamp, rand } from './actors.js'
import { draw, impact } from './paint.js'
import { stain } from './blood-canvas.js'
import { ambience, wake, volume, play } from './audio.js'
import { playerVoice } from './player-voice.js'

const el = (id) => document.getElementById(id)
const nick = playerVoice(el('player-voice'))
const weather = ambience(el('ambience'))
const canvas = el('scene')
const c = canvas.getContext('2d', { alpha: false })
const keys = new Set()
const clip = 8,
  coarse = matchMedia('(pointer:coarse)').matches
const g = { mode: 'loading', w: 0, h: 0, clock: 0, aim: { x: 0, y: 0 }, touch: coarse, light: 0 }
let previous = 'ready',
  mute = false,
  tipTimer,
  lastHUD = ''
function quiet() {
  const pause = document.hidden || g.mode === 'paused' || g.mode === 'frame'
  if (mute || pause || g.mode === 'lost') nick.interrupt()
  volume(mute, pause)
}
const preferences = [
  'none',
  'contrast(1.14) saturate(1.48) sepia(.23) hue-rotate(-14deg)',
  'grayscale(1) contrast(1.22) sepia(.16)',
]
const paletteButtons = Array.from(document.querySelectorAll('[data-color]'))
function color(i, note = true) {
  canvas.style.filter = preferences[i]
  for (const b of paletteButtons) b.setAttribute('aria-pressed', Number(b.dataset.color) === i)
  clearTimeout(tipTimer)
  const msg = el('mode-note')
  msg.hidden = !note
  msg.textContent = paletteButtons[i].textContent
  tipTimer = setTimeout(() => (msg.hidden = true), 900)
}
function hud() {
  const tag = [g.hp, g.ammo, g.kills, +!!g.reload].join('|')
  if (lastHUD === tag) return
  lastHUD = tag
  el('hp').textContent = g.hp
  el('kills').textContent = g.kills
  el('count').textContent = String(g.ammo).padStart(2, '0')
  el('reload').hidden = !g.reload
  for (const [id, n] of [
    ['bars', g.hp / 20],
    ['rounds', g.ammo],
  ]) {
    Array.from(el(id).children).forEach((bar, i) => bar.classList.toggle('empty', i >= n))
  }
}
function mode(name) {
  keys.clear()
  g.mode = name
  document.body.dataset.mode = name
  const end = name === 'won' || name === 'lost'
  el('overlay').hidden = !end && name !== 'paused'
  el('pause-panel').hidden = name !== 'paused'
  el('result').hidden = !end
  el('frame-tip').hidden = name !== 'frame'
  canvas.style.cursor = name === 'frame' ? 'none' : ''
  if (end) {
    el('end-title').textContent = name === 'won' ? 'Lot clear!' : 'Overrun!'
    const shots = g.shots === 1 ? '1 shot' : g.shots + ' shots'
    const heads = g.criticals === 1 ? '1 headshot' : g.criticals + ' headshots'
    el('stats').textContent = g.kills + ' / 2 kills   ·   ' + shots + '   ·   ' + heads
    play(name === 'won' ? 'win' : 'lose')
  }
  quiet()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
function reset() {
  nick.reset()
  Object.assign(g, {
    time: 0,
    player: { x: 0, z: 0, bob: 0, vx: 0, step: 0 },
    actors: [spawn(0), spawn(1)],
    aim: { x: g.w / 2, y: g.h / 2 },
    kills: 0,
    hp: 100,
    shots: 0,
    criticals: 0,
    ammo: clip,
    cool: 0,
    reload: 0,
    mark: 0,
    kick: 0,
    fire: 0,
    damage: 0,
    shakeX: 0,
    shakeY: 0,
    light: 0,
    nextStorm: 2.9,
    flashTime: 2,
    effects: [],
    sprays: [],
    words: [],
    finish: 0,
  })
  previous = 'ready'
  mode('ready')
  hud()
  draw(c, g)
}
function resume() {
  mode(previous)
}
function pause() {
  if (g.mode === 'paused' || g.mode === 'frame') return resume()
  if (g.mode === 'ready' || g.mode === 'playing') {
    previous = g.mode
    mode('paused')
  }
}
function freeze() {
  if (g.mode === 'frame') return resume()
  if (g.mode === 'playing' || g.mode === 'ready') previous = g.mode
  else if (g.mode !== 'paused') return
  mode('frame')
  draw(c, g)
}
function start() {
  wake()
  if (g.mode === 'ready') mode('playing')
}
function hurt() {
  if (g.damage > 0.24 || g.hp <= 0) return
  g.hp -= 20
  g.damage = 1
  play('ouch')
  if (g.hp) nick.hurt()
  hud()
  if (g.hp <= 0) mode('lost')
}
function reload() {
  if (g.reload || g.ammo === clip || g.mode !== 'playing' || g.finish) return
  g.reload = 0.95
  play('reload')
  nick.reload(!g.ammo, false, clip)
  hud()
}
function shoot() {
  if (!['ready', 'playing'].includes(g.mode)) return
  start()
  if (g.finish || g.cool > 0 || g.reload > 0) return
  if (g.ammo === 0) return reload()
  g.ammo--
  g.shots++
  g.cool = 0.145
  g.fire = 0.095
  g.kick = 1
  g.angle = rand(0, Math.PI)
  play('shoot')
  const { x, y } = g.aim
  g.lastKill = false
  for (let i = g.visible.length - 1; i >= 0; i--) {
    const view = g.visible[i],
      a = view.a
    if (!a.hp) continue
    const hit = testHit(view, x - g.shakeX, y - g.shakeY)
    if (!hit) continue
    const critical = hit === 'critical'
    a.hp = Math.max(0, a.hp - (critical ? 3 : 1))
    a.flash = 0.092
    g.mark = 0.16
    if (a.hp === 0) {
      g.kills++
      if (critical) g.criticals++
      g.lastKill = true
      setPhase(a, 'down', 0)
      if (g.kills === 2) g.finish = 1.1
    } else setPhase(a, 'stun', 0.285)
    play(a.hp ? 'hit' : 'kill', (x / g.w) * 2 - 1)
    stain(g, view, x, y, critical ? 'critical' : g.lastKill ? 'finish' : 'body')
    impact(g, x, y, hit)
    nick.shot({ hit: true, kill: g.lastKill, critical })
    hud()
    return
  }
  impact(g, x, y, null)
  nick.shot({ hit: false })
  hud()
}
function move(dt) {
  const p = g.player
  const axis = (a, b) => Number(keys.has(a) || keys.has(b))
  const dx = axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft')
  const dz = axis('KeyW', 'ArrowUp') - axis('KeyS', 'ArrowDown')
  const len = Math.hypot(dx, dz) || 1
  const x = p.x,
    z = p.z
  p.x = clamp(x + (dx / len) * dt * 2.4, -1.65, 1.65)
  const near = Math.min(...g.actors.filter((a) => a.hp).map((a) => a.z))
  p.z = clamp(z + (dz / len) * dt * 1.9, -0.96, Math.min(0.9, near - 1.32))
  const speed = Math.hypot(p.x - x, p.z - z)
  p.vx += (dx / len - p.vx) * Math.min(dt * 12, 1)
  p.step += speed * 6
  p.bob += (speed > 0 ? 0.035 * Math.sin(p.step) - p.bob : -p.bob) * Math.min(1, dt * 19)
}
function update(dt) {
  g.clock += dt
  g.flashTime += dt
  g.nextStorm -= dt
  if (g.nextStorm <= 0) {
    g.nextStorm = rand(7, 14)
    g.flashTime = 0
    weather.thunder(-0.35)
  }
  g.light = Math.max(
    0,
    0.31 - g.flashTime * 2.8,
    g.flashTime > 0.16 ? 0.27 - (g.flashTime - 0.16) * 1.22 : 0,
  )
  if (g.mode !== 'playing') return
  g.time += dt
  weather.tick(dt)
  if (!g.finish) move(dt)
  for (const a of g.actors) advance(a, g, dt, play, hurt)
  if (g.mode === 'playing') nick.tick(dt, {
    cleared: g.finish > 0,
    safe: g.actors.every(a => !a.hp || a.z - g.player.z > 3),
  })
  for (const prop of ['cool', 'fire', 'mark', 'damage'])
    g[prop] = Math.max(0, g[prop] - dt * (prop === 'damage' ? 2 : 1))
  g.kick *= Math.exp(-dt * 16)
  g.shakeX = (g.kick * 2 + g.damage * 5) * rand(-1, 1)
  g.shakeY = (g.kick * 3 + g.damage * 5) * rand(-1, 1)
  if (g.reload > 0) {
    g.reload = Math.max(0, g.reload - dt)
    if (!g.reload) {
      g.ammo = clip
      hud()
    }
  } else if (!g.ammo && g.cool <= 0) reload()
  for (const p of g.effects) {
    p.life -= dt
    if (p.burst) continue
    p.x += p.dx * dt * g.h
    p.y += p.dy * dt * g.h
    p.dy += dt * 1.12
  }
  for (const word of g.words) word.life -= dt
  g.words = g.words.filter((p) => p.life > 0)
  g.effects = g.effects.filter((p) => p.life > 0)
  if (g.finish > 0) {
    g.finish -= dt
    if (g.finish <= 0) mode('won')
  }
}
function resize() {
  const { width: w, height: h } = canvas.getBoundingClientRect()
  const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3100000 / (w * h)))
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  c.imageSmoothingQuality = 'high'
  g.aim.x = w * (g.aim.x / g.w || 0.5)
  g.aim.y = h * (g.aim.y / g.h || 0.5)
  Object.assign(g, { w, h })
  if (g.mode !== 'loading') draw(c, g)
}
function aim(e) {
  if (g.mode !== 'ready' && g.mode !== 'playing') return
  g.touch = e.pointerType === 'touch'
  g.aim = { x: e.clientX, y: e.clientY }
}
function sound() {
  wake()
  mute = !mute
  quiet()
  const b = el('sound')
  b.title = (mute ? 'Unmute' : 'Mute') + ' (M)'
  b.setAttribute('aria-label', mute ? 'Unmute' : 'Mute')
  b.classList.toggle('muted', mute)
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    el('full').hidden = true
  }
}
function events() {
  el('full').hidden = !document.fullscreenEnabled
  el('full').onclick = fullscreen
  el('pause').onclick = pause
  el('sound').onclick = sound
  el('ammo').onclick = reload
  el('trigger').onclick = () => {
    g.aim = { x: g.w / 2, y: g.h / 2 }
    start()
  }
  el('resume').onclick = resume
  el('retry').onclick = el('again').onclick = reset
  el('freeze').onclick = freeze
  for (const b of paletteButtons) b.onclick = () => color(+b.dataset.color, false)
  canvas.onpointermove = aim
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    if (g.mode === 'frame') return resume()
    aim(e)
    shoot()
  }
  canvas.oncontextmenu = (e) => {
    e.preventDefault()
    reload()
  }
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
    if (e.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code)) return
    if (e.code === 'KeyH') return freeze()
    if (e.code === 'Escape' || e.code === 'KeyP') return pause()
    if (e.code === 'KeyM') return sound()
    if (e.code === 'KeyF') return fullscreen()
    if (/^Digit[123]$/.test(e.code)) return color(Number(e.code.slice(-1)) - 1)
    if (g.mode === 'frame') return
    if (e.code === 'KeyT') return reset()
    if (g.mode === 'paused') return
    if (['won', 'lost'].includes(g.mode)) {
      if (['Space', 'Enter', 'KeyR'].includes(e.code)) reset()
      return
    }
    if (e.code === 'KeyR') reload()
    if (e.code === 'Space') {
      e.preventDefault()
      shoot()
    }
    if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
      e.preventDefault()
      start()
      keys.add(e.code)
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => {
    keys.clear()
    if (g.mode === 'playing' && !g.finish) pause()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && g.mode === 'playing') pause()
    quiet()
  })
  window.addEventListener('resize', resize)
}
let prev = 0
function loop(now) {
  const dt = Math.min(0.06, (now - prev) / 1000)
  prev = now
  if (dt > 0 && ['ready', 'playing'].includes(g.mode)) {
    update(dt)
    draw(c, g)
  }
  requestAnimationFrame(loop)
}
async function init() {
  await Promise.all([
    load(),
    ...['Type', 'Brush', 'Digits'].map((f) => document.fonts.load('20px ' + f)),
  ])
  for (let i = 0; i < 5; i++) el('bars').append(document.createElement('i'))
  for (let i = 0; i < clip; i++) el('rounds').append(document.createElement('i'))
  if (coarse) {
    el('trigger').textContent = 'Tap to start'
    el('frame-tip').textContent = 'Tap to return'
  }
  resize()
  color(0, false)
  reset()
  events()
  requestAnimationFrame(loop)
}
init().catch((err) => {
  el('loading').textContent = 'Could not load scene. Refresh to retry.'
  console.error(err)
})
