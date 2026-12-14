import * as T from 'three'
import { ambience, play, playZombie, wake, volume, listen } from '../src/audio.js'
import { playerVoice } from '../src/player-voice.js'
import { rain, effects, glow, star, reticle } from '../src/paint.js'
import { textures, renderer, u } from './render.js'
import { motelKit } from './motel/model.js'
import { counterWall, floorPlan, sheltered, west, east } from './motel/layout.js'
import { court } from './court.js'
import { falls } from './falls.js'
import { blood } from './blood.js'
import { courtCast } from './court-infected.js'
import { playerModel } from './player.js'
import { navigation } from './navigation.js'
import { jump, movePlayer, shove } from './movement.js'
import { advance, traversalView } from './traversal.js'
import { combat } from './loadout/combat.js'
import { slots } from './loadout/kit.js'
import { dashboard } from './loadout/hud.js'
import { book, names } from './survival/book.js'
import { survival } from './survival/run.js'
import { multiplayer } from './coop/lobby.js'
import { counter } from './counter/model.js'
import portrait from './art/survivor.webp'

const el = (id) => document.getElementById(id)
// Preserve the fixed encounter and its camera/rig regression suite.
const study = ['#study', '#qa'].includes(location.hash)
const issue = study ? null : book()
let run, online
const canvas = el('scene'),
  fx = el('fx'),
  ctx = fx.getContext('2d')
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(59, 1, 0.035, 125)
const spray = blood(scene)
const voice = playerVoice(el('player-voice'))
const weather = ambience(el('ambience'))
const hand = new T.Scene(),
  eye = new T.PerspectiveCamera(59, 1, 0.153, 30)
let survivor, actions, panel
const player = new T.Vector3(),
  fly = new T.Vector3(),
  tip = new T.Vector3()
const { sin, cos, PI, hypot, max, min } = Math,
  clamp = T.MathUtils.clamp
const keys = new Set(),
  g = { mode: 'loading', clock: 0 },
  buttons = [...document.querySelectorAll('[data-color]')]
const stick = new T.Vector2()
let view,
  actors,
  physics,
  nav,
  drag,
  prev = 'ready',
  muted = false,
  clean = false,
  lookSpeed = 1,
  saved,
  angle = 0,
  portraitIndex = 0,
  bodyIndex = 0,
  fullBody = false,
  subject,
  studyTime = 0,
  still = false,
  timer,
  dirty = true
const frameHelp = el('frame-tip').textContent
function finishStudy() {
  if (subject) subject.inspect(0)
  subject = null
  fullBody = false
  el('frame-tip').textContent = frameHelp
}
const active = () => g.mode === 'playing' || g.mode === 'frame'
const liveRoom = () => run?.team && g.mode !== 'lost'
function quiet() {
  const pause = document.hidden || g.mode === 'paused' || g.mode === 'frame'
  if (muted || pause || g.mode === 'lost' || g.mode === 'store') voice.interrupt()
  volume(muted, pause)
}
function hud() {
  el('hp').textContent = g.hp
  if (!run) el('kills').textContent = g.kills
  if (run) {
    const count = run.maxHp / 20
    while (el('bars').childElementCount < count) el('bars').append(document.createElement('i'))
    while (el('bars').childElementCount > count) el('bars').lastElementChild.remove()
    run.display()
  }
  panel.update()
  Array.from(el('bars').children).forEach((b, i) => b.classList.toggle('empty', i >= g.hp / 20))
}
function stance() {
  const label = g.traversal ? '' : g.duck > 0.5 ? 'Crouched' : g.sprint > 0.5 ? 'Sprinting' : ''
  if (el('stance').textContent !== label) el('stance').textContent = label
  if (el('duck').ariaPressed !== String(g.crouched)) el('duck').ariaPressed = String(g.crouched)
  const aiming = String(g.slot < 3 && keys.has('TouchAim'))
  if (el('aim').ariaPressed !== aiming) el('aim').ariaPressed = aiming
}
let storeEscape = false
let lockedInPlay = false
function mode(name, resetView = false) {
  storeEscape = false
  finishStudy()
  run?.rescue.release()
  keys.clear()
  g.trigger = false
  panel.board(false)
  stance()
  stick.set(0, 0)
  drag = null
  dirty = true
  // Switch mesh visibility with the mode, before any input or render can
  // observe the next scene. Pausing from selection keeps Nick on the stage.
  if (run) {
    el('desk').hidden = name !== 'book'
    if (name === 'book') issue.show()
    el('store').hidden = name !== 'store'
    el('run-hud').hidden = name !== 'playing'
  }
  survivor.showSelection(name === 'book' || name === 'ready' || (name === 'paused' && prev === 'ready'), resetView)
  document.body.dataset.mode = g.mode = name
  const end = name === 'lost' || name === 'won'
  el('overlay').hidden = !end && name !== 'paused'
  el('pause-panel').hidden = name !== 'paused'
  el('result').hidden = !end
  el('frame-tip').hidden = name !== 'frame'
  hand.visible = name !== 'frame'
  panel.actionLabel()
  if (!active()) {
    lockedInPlay = false
    if (document.pointerLockElement) document.exitPointerLock()
  }
  if (end) {
    el('end-title').textContent = name === 'won' ? 'Lot clear!' : 'Overrun!'
    const plural = (n, label) => n + ' ' + label + (n === 1 ? '' : 's')
    el('stats').textContent =
      g.kills +
      ' / ' + actors.length + ' kills  ·  ' +
      plural(g.shots, 'shot') +
      '  ·  ' +
      plural(g.criticals, 'headshot')
    if (run) {
      if (run.loss) el('end-title').textContent = run.loss
      el('stats').textContent = 'Wave '+run.wave+'  ·  '+g.kills+' kills  ·  '+run.ally.kills+' AI kills  ·  $'+run.collected+' collected'
      if (run.team) {
        const scores = run.team.members.map(p => 'P'+(p.id+1)+' · '+p.hero.kills+' kills')
        el('stats').textContent = ['Wave '+run.wave,...scores,'$'+run.collected+' collected'].join('  /  ')
      }
    }
    play(name === 'won' ? 'win' : 'lose')
  }
  document.activeElement?.blur()
  quiet()
}
function reset(next = 'ready') {
  finishStudy()
  physics.reset()
  spray.reset()
  voice.reset()
  teammateStatus = new WeakMap()
  nextRemark = 0
  actions.reset()
  player.set(0, 0, 5.42)
  for (const a of actors) a.reset()
  Object.assign(g, {
    hp: 100,
    kills: 0,
    shots: 0,
    criticals: 0,
    clock: 0,
    step: 0,
    footfalls: 0,
    bob: 0,
    kick: 0,
    sway: 0,
    focus: 0,
    sprint: 0,
    zoom: 1,
    crouched: false,
    duck: 0,
    height: 0,
    jumpRequested: false,
    traversal: null,
    lift: 0,
    land: 0,
    shove: 0,
    thrust: 0,
    pushed: [],
    reload: 0,
    cool: 0,
    damage: 0,
    fire: 0,
    mark: 0,
    finish: 0,
    words: [],
    effects: [],
    thunder: 0,
    storm: 5.8,
    yaw: 0,
    pitch: -0.035,
  })
  prev = 'ready'
  clean = false
  document.body.classList.remove('clean')
  run?.reset()
  mode(next, true)
  hud()
}
function lock() {
  if (!active() || document.pointerLockElement || matchMedia('(pointer:coarse)').matches) return
  try {
    canvas.requestPointerLock?.()?.catch(() => {})
  } catch {}
}
function start() {
  wake()
  mode('playing')
  lock()
}
function free() {
  if (g.mode === 'frame') {
    Object.assign(g, saved)
    mode(prev)
    return
  }
  if (g.mode === 'paused') mode(prev)
  if (!['ready', 'playing'].includes(g.mode)) return
  prev = g.mode
  angle = 0
  portraitIndex = 0
  bodyIndex = 0
  saved = { yaw: g.yaw, pitch: g.pitch }
  fly.copy(cam.position)
  if (run?.avatar) {
    fly.set(player.x - sin(g.yaw) * 2.35, player.y + 1.21 + g.height, player.z - cos(g.yaw) * 2.35)
    g.yaw += PI
    g.pitch = -.13
  }
  mode('frame')
  lock()
}
function orbit() {
  if (g.mode !== 'frame') return
  finishStudy()
  const live = actors.filter((a) => a.hp)
  const focus = live[Math.floor(angle / 4) % live.length] || actors[0]
  const y = focus.root.rotation.y + (angle * PI) / 2
  const p = focus.body
  const scale = focus.root.scale.x
  const d = max(2.31, scale * 2.14, scale * 1.81 * innerHeight / innerWidth)
  // Nudge a blocked profile view around a neighbor or parked car.
  const line = new T.Line3(p, fly), nearest = new T.Vector3()
  for (const offset of [0, -.22, .22, -.44, .44, -.66, .66, 0]) {
    g.yaw = y + offset
    fly.set(p.x + sin(g.yaw) * d, p.y, p.z + cos(g.yaw) * d)
    if (nav.clear(p, fly, 1.15) && !live.some(a => a !== focus &&
      line.closestPointToPoint(a.body, true, nearest).distanceToSquared(a.body) < (.52 * a.root.scale.x) ** 2)) break
  }
  fly.y += 1.36
  g.pitch = Math.atan2(.93 * scale - 1.36, d)
  angle = (angle + 1) % (4 * Math.max(1, live.length))
}
// Use the posed head's local frame, so the close-ups follow a turn or a head tilt.
function closeUp() {
  if (g.mode !== 'frame') free()
  if (g.mode !== 'frame') return
  finishStudy()
  const live = actors.filter((a) => a.hp)
  if (!live.length) return
  const i = portraitIndex++ % (live.length * 3)
  subject = live[Math.floor(i / 3)]
  still = false
  studyTime = 0
  subject.inspect(0, 0)
  studyHint()
  const bone = subject.joints.faceFrame.child
  const theta = [0, 0.73, 1.56][i % 3]
  const focus = bone.localToWorld(new T.Vector3(0, 0.098, 0.044))
  const radius = innerWidth < innerHeight ? 0.65 : 0.55
  fly.copy(
    bone.localToWorld(
      new T.Vector3(radius * Math.sin(theta), 0.115, 0.044 + radius * Math.cos(theta)),
    ),
  )
  const dir = focus.sub(fly)
  g.yaw = Math.atan2(-dir.x, -dir.z)
  g.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z))
}
function bodyStudy() {
  if (g.mode !== 'frame') free()
  if (g.mode !== 'frame') return
  const time = fullBody ? studyTime : 0
  const frozen = fullBody && still
  finishStudy()
  const live = actors.filter((a) => a.hp)
  if (!live.length) return
  const i = bodyIndex++ % (live.length * 4)
  subject = live[Math.floor(i / 4)]
  fullBody = true
  still = frozen
  studyTime = time
  subject.inspect(0, studyTime, true)
  studyHint()
  const theta = subject.root.rotation.y + [0, -0.78, -1.56, 2.54][i % 4] * (subject.id % 2 ? -1 : 1)
  const d = subject.root.scale.x * max(2.14, (1.81 * innerHeight) / innerWidth)
  const p = subject.body
  fly.set(p.x + sin(theta) * d, p.y + 1.1, p.z + cos(theta) * d)
  g.yaw = theta
  g.pitch = Math.atan2(0.93 * subject.root.scale.x - 1.1, d)
}
function studyHint() {
  el('frame-tip').textContent =
    (fullBody ? 'B' : 'J') +
    ' Next angle · Space ' +
    (still ? 'Animate' : 'Freeze') +
    ' · H Hide · G Return'
}
function pause() {
  if (g.mode === 'paused') {
    mode(prev)
    lock()
    return
  }
  if (g.mode === 'frame') free()
  if (['ready', 'playing'].includes(g.mode)) {
    prev = g.mode
    mode('paused')
  }
}
function hurt(damage = 20) {
  if (g.hp <= 0 || run?.barrier > 0 || run?.rescue.shield > 0 || g.damage > 0.18) return
  if (run) run.unhurt = false
  g.hp = max(0, g.hp - damage)
  g.damage = 1
  play('ouch')
  if (g.hp) voice.hurt()
  hud()
  if (!g.hp && !run) mode('lost')
}
function look(dx, dy) {
  if (!active()) return
  const sensitivity = (0.0023 * lookSpeed) / (g.mode === 'frame' ? 1 : g.zoom)
  g.yaw -= dx * sensitivity
  g.pitch = clamp(g.pitch - dy * sensitivity, -1.48, 1.48)
}
function localMovement(type) {
  if (type === 'step') g.footfalls++
  play(type)
}
function walk(dt) {
  const held = (k) => +keys.has(k)
  look(
    (held('ArrowRight') - held('ArrowLeft')) * dt * 720,
    (held('ArrowDown') - held('ArrowUp')) * dt * 510,
  )
  if (g.mode === 'playing') {
    if (g.hp) movePlayer(g, dt, player, keys, stick, nav, localMovement)
    else if (g.traversal) advance(g,player,dt)
    stance()
    return
  }
  const x = held('KeyD') - held('KeyA') + stick.x,
    f = held('KeyW') - held('KeyS') - stick.y
  const v = dt * 3.6 / max(1, hypot(x, f))
  fly.x = clamp(fly.x + v * (x * cos(g.yaw) - f * cos(g.pitch) * sin(g.yaw)), run ? west.x-4 : -10.5, run ? east.x+4 : 8.6)
  fly.z = clamp(fly.z - v * (f * cos(g.pitch) * cos(g.yaw) + x * sin(g.yaw)), -13, 11.2)
  fly.y = clamp(fly.y + v * (f * sin(g.pitch) + held('KeyE') - held('KeyQ')), 0.18, 8.25)
}
const sight = new T.Ray(), projected = new T.Vector3()
let teammateStatus, nextRemark
// Short one-off teammate reactions are local to each listener.
function hearTeammate(hero, body, role) {
  const last = teammateStatus.get(hero)
  if (!last) {
    teammateStatus.set(hero, { hp: hero.hp, kills: hero.kills })
    return
  }
  const cue = hero.hp < last.hp ? 'H' : hero.kills > last.kills ? 'K' : ''
  last.hp = hero.hp
  last.kills = hero.kills
  if (!cue || !hero.hp || g.clock < nextRemark || voice.line) return
  const distance = player.distanceTo(body)
  if (distance > 10 || !nav.clear(player, body, 1.2)) return
  const side = (body.x - player.x) * cos(g.yaw) - (body.z - player.z) * sin(g.yaw)
  const id = cue + (1 + Math.floor(Math.random() * 6))
  if (voice.teammate(names[role], id, clamp(side / 3, -.8, .8), .78 - distance * .05))
    nextRemark = g.clock + 18
}
function dialogue(dt) {
  camera()
  cam.updateMatrixWorld()
  sight.origin.copy(cam.position)
  let count = 0, inView = 0, safe = true
  for (const a of actors) {
    if (!a.hp) continue
    projected.copy(a.body)
    projected.y += 1.25
    const d = projected.distanceTo(cam.position)
    if (d < 3.3) safe = false
    sight.direction.subVectors(projected, cam.position).normalize()
    projected.project(cam)
    if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1) continue
    if (nav.cover(sight) < d) continue
    count++
    inView |= 1 << a.id
  }
  voice.tick(dt, { running: g.sprint > 0.5, inView, count, safe, cleared: g.finish > 0 })
  if (run?.team) {
    for (const p of run.team.others) hearTeammate(p.hero, p.body, p.choice)
  } else if (run) hearTeammate(run.ally, run.ally.body, run.partner)
}
function tick(dt) {
  if (g.mode === 'frame') {
    if (subject && !still) {
      studyTime += dt
      subject.inspect(dt, studyTime, fullBody)
    }
    return walk(dt)
  }
  if (g.mode !== 'ready' && g.mode !== 'playing' && !liveRoom()) return
  g.clock += dt
  g.storm -= dt
  if (g.storm <= 0) {
    g.storm = 8 + Math.random() * 6
    g.thunder = 0.38
    weather.thunder(-0.3)
  }
  if (g.mode === 'playing') weather.tick(dt, run && sheltered(cam.position), run?.team?.audio.active)
  g.thunder = max(0, (g.thunder || 0) - dt)
  if (g.mode === 'playing') walk(dt)
  else if (g.traversal) advance(g,player,dt,play)
  if (!run) {
    for (const a of actors) a.tick(dt, player, g.mode === 'playing', nav, playZombie, hurt)
  } else if (g.mode === 'playing' || liveRoom()) run.tick(dt)
  physics.tick(dt, play)
  for (const k of ['fire', 'mark', 'cool', 'damage'])
    g[k] = max(0, g[k] - dt * (k === 'damage' ? 1.9 : 1))
  g.kick *= Math.exp(-dt * 13)
  if (g.mode === 'playing' || liveRoom()) {
    if (drag?.tap && drag.dist < 7 && g.slot === 2 && g.clock - drag.start > 0.16) {
      drag.tap = false
      g.trigger = true
    }
    actions.tick(dt)
    run?.dialogue.tick(dt)
    if (g.mode === 'playing' && g.hp && (!run || run.phase==='horde')) dialogue(dt)
    panel.tick()
  }
  for (const p of g.effects) {
    p.life -= dt
    if (p.burst) continue
    p.x += p.dx * dt * g.h
    p.y += p.dy * dt * g.h
    p.dy += dt * 1.12
  }
  for (const w of g.words) w.life -= dt
  g.effects = g.effects.filter((p) => p.life > 0)
  g.words = g.words.filter((p) => p.life > 0)
  if (g.finish > 0 && (g.finish -= dt) <= 0) mode('won')
}
function camera() {
  const free = g.mode === 'frame'
  const zoom = free ? 1 : g.zoom
  if (cam.zoom !== zoom) {
    cam.zoom = zoom
    cam.updateProjectionMatrix()
  }
  if (free) cam.position.copy(fly)
  else {
    const y = 1.51 + g.bob + g.height - 0.51 * T.MathUtils.smoothstep(g.duck, 0, 1)
    cam.position.set(player.x, player.y + (run?.rescue.target === 'player' ? .58 : y - .055 * g.land), player.z)
  }
  cam.rotation.set(g.pitch, g.yaw, free ? 0 : g.damage * 0.023 * sin(33 * g.clock), 'YXZ')
  const watching = run?.team?.watching
  if (watching) {
    cam.position.copy(watching.body)
    cam.position.y += 1.51 + watching.hero.height - .51 * watching.hero.duck
    cam.rotation.set(watching.hero.pitch, watching.hero.yaw, 0, 'YXZ')
  }
  if (!free) traversalView(cam,watching?.hero ?? g)
  listen(cam)
}
function draw() {
  camera()
  u.t.value = g.clock
  u.flash.value = g.fire / 0.105 + g.blast
  u.strike.value = max(0, g.thunder - 0.18, g.thunder < 0.17 ? g.thunder * 1.6 : 0)
  u.lamp.value.set(player.x, cam.position.y - 0.11, player.z)
  const roster = survivor.update(g, eye, tip)
  spray.draw(g.clock)
  if (run && g.mode !== 'frame') hand.visible = !roster && !!g.hp && !run.rescue.holding
  // Keep close reflections in the puddles. Skip a second skinning pass
  // for distant and fallen characters in Survival.
  if (run && !roster) {
    for (const a of actors)
      a.skin.layers.set(g.mode === 'frame' || (a.hp && a.body.distanceToSquared(player) < 25) ? 0 : 1)
  }
  view.draw(roster, !!slots[g.slot].framing)
  const { w, h } = g
  ctx.clearRect(0, 0, w, h)
  if (!run || !sheltered(cam.position)) rain(ctx, g, true)
  if (g.mode==='frame' || roster) return
  if (g.damage) {
    const stain = ctx.createRadialGradient(w / 2, h / 2, h * 0.21, w / 2, h / 2, w * 0.58)
    stain.addColorStop(0, '#97040000')
    stain.addColorStop(1, '#d61803')
    ctx.globalAlpha = g.damage
    ctx.fillStyle = stain
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = 1
  }
  if (g.blast > 0.01) {
    ctx.fillStyle = 'rgba(255,165,62,' + 0.42 * g.blast + ')'
    ctx.fillRect(0,0,w,h)
  }
  if (g.fire) {
    const x = (w * (tip.x + 1)) / 2,
      y = (h * (1 - tip.y)) / 2
    // The dimensional flash moves with the animation. Let the ink overlay
    // fade early enough to see the arc and the gap between repeated shots.
    const flare = max(0, 1 - (0.105 - g.fire) / (g.slot === 2 ? 0.055 : 0.078))
    if (flare) {
      const r = (g.slot === 1 ? 0.105 : 0.072) * h * flare ** 0.64
      glow(ctx, x, y, r * 2.3, '#ff9527bb')
      star(ctx, x, y, r * 0.68, '#ff7217', '#140d16')
      star(ctx, x, y, r * 0.53, '#ffcd33')
      star(ctx, x, y, r * 0.32, '#fff9ce')
    }
  }
  effects(ctx, g)
  if (!clean && g.mode === 'playing') {
    run?.draw(ctx)
    if (g.hp && !run?.rescue.holding) reticle(ctx, g, g.focus, g.sprint, actions.reticleSpread())
  }
}
function resize() {
  const w = innerWidth,
    h = innerHeight,
    q = min(devicePixelRatio || 1, 1.6)
  Object.assign(g, { w, h, aim: { x: w / 2, y: h / 2 } })
  fx.width = w * q
  fx.height = h * q
  ctx.setTransform(q, 0, 0, q, 0, 0)
  view.resize(w, h, renderScale)
  dirty = true
}
function colors(i, note = true) {
  u.grade.value = i === 1 ? 1 : 0
  canvas.style.filter = i === 2 ? 'grayscale(1) contrast(1.25) sepia(.16)' : 'none'
  buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === i))
  clearTimeout(timer)
  const msg = el('mode-note')
  msg.hidden = !note
  msg.textContent = buttons[i].textContent
  timer = setTimeout(() => (msg.hidden = true), 900)
  dirty = true
}
function events() {
  el('sound').onclick = () => {
    wake()
    muted = !muted
    quiet()
    el('sound').classList.toggle('muted', muted)
    el('sound').title = (muted ? 'Unmute' : 'Mute') + ' (M)'
    el('sound').setAttribute('aria-label', muted ? 'Unmute' : 'Mute')
  }
  el('full').hidden = !document.fullscreenEnabled
  el('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      el('full').hidden = true
    }
  }
  for (const id of ['line', 'grain'])
    el(id).oninput = (e) => {
      u[id].value = +e.target.value
      dirty = true
    }
  el('speed').oninput = (e) => {
    lookSpeed = e.target.valueAsNumber / 100
    el('speed-value').value = e.target.value + '%'
  }
  const confirm = () => run ? online.confirm() : start()
  el('trigger').onclick = confirm
  el('nick-card').onclick = start
  if (run) {
    el('survival').disabled = false
    el('to-book').hidden = el('zack-card').hidden = el('max-card').hidden = el('end-book').hidden = false
    el('to-book').onclick = el('end-book').onclick = () => online.menu()
    el('survival').onclick = () => {
      wake()
      play('page')
      mode('ready',true)
    }
    el('nick-card').querySelector('small').textContent = 'Tough · +20 HP'
    el('nick-card').ariaLabel = 'Select Nick, extra health'
    for (const [choice, id] of names.map(name => name.toLowerCase()+'-card').entries()) {
      el(id).onclick = () => {
        play('select')
        online.choose(choice)
        el(id).blur()
      }
    }
    el('retry').textContent = 'Main menu'
    el('pause-panel').querySelector('.strap').textContent = 'Survival  /  Paused'
    const commands = document.querySelector('.bindings')
    commands.children[10].innerHTML = 'Shop / Hold to revive <kbd>E</kbd>'
    el('freeze').textContent = 'Restart'
  }
  const preview = el('nick-preview')
  let pointer = null
  preview.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    preview.setPointerCapture(e.pointerId)
    pointer = { x: e.clientX, y: e.clientY, distance: 0, id: e.pointerId }
  }
  preview.onpointermove = (e) => {
    if (pointer?.id !== e.pointerId || !preview.hasPointerCapture(e.pointerId)) return
    const dx = e.clientX - pointer.x
    pointer.distance += hypot(dx, e.clientY - pointer.y)
    pointer.x = e.clientX
    pointer.y = e.clientY
    survivor.rotate(dx)
  }
  preview.onpointerup = (e) => {
    if (pointer?.id !== e.pointerId) return
    if (g.mode === 'ready' && pointer.distance < 6) confirm()
    pointer = null
  }
  preview.onlostpointercapture = (e) => {
    if (pointer?.id === e.pointerId) pointer = null
  }
  const { reload, shoot, equip } = actions
  function trigger() {
    if (!g.hp || run?.rescue.holding) return
    g.trigger = g.slot === 2
    shoot()
  }
  el('ammo').onclick = () => { reload(); el('ammo').blur() }
  let wheel = 0, lastWheel = -Infinity, lastDirection = 0
  window.addEventListener('wheel', (e) => {
    if (g.mode !== 'playing' || e.ctrlKey || e.metaKey || !e.deltaY) return
    e.preventDefault()
    const delta = e.deltaY * (e.deltaMode === 0 ? 1 : 40)
    const direction = Math.sign(delta)
    const first = e.timeStamp - lastWheel > 180 || lastDirection !== direction
    lastWheel = e.timeStamp
    lastDirection = direction
    wheel += delta
    // Respond immediately to a new gesture, then group fine trackpad events.
    if (first || Math.abs(wheel) >= 40) {
      let index = (g.slot + direction + slots.length) % slots.length
      for (let n=0; n<slots.length; n++) {
        if ((!run || run.owned[index]) && (index!==4 || g.stock[4])) break
        index = (index + direction + slots.length) % slots.length
      }
      equip(index)
      wheel = 0
    }
  }, { passive: false })
  el('pause').onclick = el('resume').onclick = pause
  const again = () => run ? online.again() : reset()
  el('again').onclick = again
  el('retry').onclick = () => run ? online.menu() : reset()
  el('freeze').onclick = run ? () => reset() : free
  buttons.forEach((b, i) => (b.onclick = () => colors(i, false)))
  const push = () => {
    if (!g.hp || run?.rescue.holding) return
    const before = g.shove
    shove(g, player, actors, nav, play)
    if (!before && g.shove) run?.team?.push()
    if (!before && g.shove && g.pushed.length) voice.shove()
  }
  const duck = () => {
    g.crouched = !g.crouched
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  // Pointer events only report the first button down and the last one up.
  // Mouse events also report a left click while the right button is held.
  canvas.onmousedown = (e) => {
    if (g.mode !== 'playing') return
    e.preventDefault()
    if (e.button === 2) keys.add('MouseRight')
    if (e.button === 1) push()
    if (e.button === 0 && (document.pointerLockElement === canvas || keys.has('MouseRight')))
      trigger()
  }
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) g.trigger = false
    if (e.button === 2) keys.delete('MouseRight')
  })
  canvas.onpointerdown = (e) => {
    if (!active() || document.pointerLockElement || ![0, 2].includes(e.button)) return
    if (e.pointerType !== 'mouse') e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, dist: 0, tap: e.button === 0, start: g.clock }
  }
  canvas.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id || document.pointerLockElement) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    drag.dist += hypot(dx, dy)
    look(dx * 2.3, dy * 2.3)
  }
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    g.trigger = false
    if (drag.tap && drag.dist < 7) {
      shoot()
      lock()
    }
    drag = null
  }
  canvas.onpointercancel = (e) => {
    if (e.pointerType === 'mouse') keys.delete('MouseRight')
    if (drag?.id === e.pointerId) { drag = null; g.trigger = false }
  }
  el('fire').onpointerdown = (e) => {
    if (g.mode === 'frame') return free()
    el('fire').setPointerCapture(e.pointerId)
    trigger()
  }
  el('fire').onlostpointercapture = () => { g.trigger = false }
  el('duck').onpointerdown = duck
  el('jump').onpointerdown = () => jump(g)
  el('shove').onpointerdown = push
  el('aim').onpointerdown = () => {
    if (g.slot >= 3) return
    if (keys.has('TouchAim')) keys.delete('TouchAim')
    else keys.add('TouchAim')
  }
  const move = (e) => {
    const b = el('walk').getBoundingClientRect()
    stick.set((e.clientX - b.x - b.width / 2) / 27, (e.clientY - b.y - b.height / 2) / 26)
  }
  el('walk').onpointerdown = (e) => {
    el('walk').setPointerCapture(e.pointerId)
    move(e)
  }
  el('walk').onpointermove = (e) => {
    if (el('walk').hasPointerCapture(e.pointerId)) move(e)
  }
  el('walk').onlostpointercapture = () => stick.set(0, 0)
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) look(e.movementX, e.movementY)
  })
  document.addEventListener('pointerlockchange', () => {
    // An unlock posted by the shop may arrive after we are back in play.
    const wasLocked = lockedInPlay
    lockedInPlay = active() && document.pointerLockElement === canvas
    if (wasLocked && !document.pointerLockElement && active()) pause()
  })
  window.addEventListener('keydown', (e) => {
    const k = e.code
    if (e.altKey || e.metaKey) return
    if (online?.key(k)) return
    if (k === 'Tab' && g.mode === 'playing' && !e.ctrlKey) {
      e.preventDefault()
      if (!e.repeat) panel.board(true)
      return
    }
    if (e.repeat) return
    if (e.ctrlKey) {
      if (g.mode !== 'playing' || !/^(Control(Left|Right)|Key[WASDQRV]|Arrow.*|Space|Enter)$/.test(k))
        return
      e.preventDefault()
    }
    if (e.target.tagName === 'BUTTON' && ['Space', 'Enter'].includes(k)) return
    if (k === 'KeyK' && document.body.classList.contains('in-room')) return el('mic').click()
    if (k === 'KeyM') return el('sound').click()
    if (run) {
      if (g.mode === 'book' && k !== 'KeyF') {
        if (k==='Space' || k==='Enter') e.preventDefault()
        return issue.key(k)
      }
      if (g.mode === 'store') {
        // Chrome can use the same Escape to release a freshly acquired
        // pointer lock. Finish the key gesture before asking for it back.
        if (k === 'Escape') {
          e.preventDefault()
          storeEscape = true
          return
        }
        return run.counter.key(k)
      }
      if (g.mode === 'ready') {
        if (k==='Escape') return mode('book')
        if (/^Digit[123]$/.test(k)) return online.choose(Number(k[5]) - 1)
        if (k === 'ArrowLeft' || k === 'ArrowRight')
          return online.choose((run.choice + names.length + (k === 'ArrowLeft' ? -1 : 1)) % names.length)
      }
      if (g.mode==='playing' && k==='KeyE') {
        e.preventDefault()
        if (!run.rescue.press()) run.counter.open()
        return
      }
    }
    if (k === 'KeyT') return reset()
    if (k === 'KeyF') return el('full').click()
    if (k === 'Escape' || k === 'KeyP') return pause()
    if (k === 'KeyG' || (k === 'KeyC' && ['frame', 'ready'].includes(g.mode))) return free()
    if (k === 'KeyC' && g.mode === 'playing') return duck()
    if (k === 'KeyV') return g.mode === 'frame' ? orbit() : push()
    if (k === 'KeyB') return bodyStudy()
    if (k === 'KeyJ') return closeUp()
    if (subject && k === 'Space') {
      e.preventDefault()
      still = !still
      studyHint()
      return
    }
    if (k === 'KeyH') {
      clean = !clean
      document.body.classList.toggle('clean', clean)
      dirty = true
      return
    }
    if (g.mode === 'playing' && /^(Digit|Numpad)[1-5]$/.test(k))
      return equip(+k.at(-1) - 1)
    if (!(run && g.mode === 'ready') && /^Digit[123]$/.test(k)) return colors(+k.slice(-1) - 1)
    if (g.mode === 'paused') return
    if (['lost', 'won'].includes(g.mode)) {
      if (k === 'Enter' || k === 'Space') again()
      return
    }
    if (k === 'KeyR') return reload()
    if (/^(Key[WASDQE]|(Shift|Control)(Left|Right)|Arrow.*|Space|Enter)$/.test(k)) {
      e.preventDefault()
      if (g.mode === 'ready') {
        if (k === 'Enter' || k === 'Space') confirm()
        return
      }
      if (k === 'Space') return jump(g)
      if (k === 'Enter' && g.mode === 'playing') return trigger()
      keys.add(k)
    }
  })
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code)
    if (e.code === 'KeyE') run?.rescue.release()
    if (e.code === 'Escape' && storeEscape && g.mode === 'store') {
      e.preventDefault()
      start()
      return
    }
    if (e.code === 'Tab') panel.board(false)
    if (e.code === 'Enter') g.trigger = false
  })
  window.addEventListener('blur', () => {
    keys.clear()
    if (active()) pause()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active()) pause()
    quiet()
  })
  window.addEventListener('resize', resize)
}
// Leave the HUD and cover at native resolution. Only reduce world detail
// after sustained slow frames, ignoring isolated stalls and menu time.
let last = 0, renderScale = 1, sampleTime = 0, frames = 0
function budget(dt) {
  if (g.mode !== 'playing' || run.phase !== 'horde') {
    sampleTime = frames = 0
    return
  }
  sampleTime += dt
  frames++
  if (sampleTime < 2) return
  const fps = frames / sampleTime
  const next = fps < 43 ? Math.max(0.7, renderScale - 0.15)
    : fps > 58 ? Math.min(1, renderScale + 0.15) : renderScale
  if (Math.abs(next - renderScale) > 0.01) {
    renderScale = next
    view.resize(g.w, g.h, renderScale)
  }
  sampleTime = frames = 0
}
function loop(now) {
  const dt = clamp((now - last) * 0.001, 0, 0.064)
  last = now
  if (run) budget(dt)
  if (g.mode === 'book' || (g.mode === 'store' && !liveRoom())) {
    requestAnimationFrame(loop)
    return
  }
  if (dirty || active() || g.mode === 'ready' || liveRoom()) {
    tick(dt)
    draw()
    dirty = false
  }
  requestAnimationFrame(loop)
}
async function init() {
  const [assets, cast, simulation] = await Promise.all([
    textures(),
    courtCast(scene),
    falls(),
    ...['Type', 'Brush', 'Digits'].map((f) => document.fonts.load('20px ' + f)),
  ])
  survivor = await playerModel(hand)
  actors = cast
  el('kill-total').textContent = actors.length
  const kit = issue && await motelKit(survivor.print, true)
  const plan = issue && floorPlan()
  const walls = court(scene, assets, kit, plan)
  if (issue) walls.push(counterWall)
  physics = simulation
  physics.build(walls, plan)
  nav = navigation(walls, actors, plan)
  actions = combat({ g, scene, cam, camera, actors, nav, physics, spray, hud, voice, grenade: survivor.props[4] })
  panel = dashboard(g, actions, actors, issue ? null : portrait)
  if (issue) {
    run = await survival({
      g, scene, cam, player, survivor, nav, actors, actions, hud, mode, hurt, voice,
      shield:kit.shield, signs:kit.signs, doors:kit.doors, counter:await counter(survivor.print,true), resume:start,
    })
  }
  if (run) cam.layers.enable(1)
  if (run) online = multiplayer({ g, run, scene, player, survivor, nav, actors, actions, physics,
    issue, hud, start, reset, mode, hurt, voice })
  view = renderer(canvas, scene, cam, hand, eye, assets)
  const face = document.createElement('div')
  face.id = 'portrait'
  if (!run) face.style.backgroundImage = el('nick-photo').style.backgroundImage = 'url(' + portrait + ')'
  el('health').prepend(face)
  for (let j = 0; j < 5; j++) el('bars').append(document.createElement('i'))
  if (matchMedia('(pointer:coarse)').matches)
    document.querySelector('.tips').textContent = 'Drag to look · Tap to fire'
  resize()
  colors(1, false)
  events()
  reset(issue ? 'book' : 'ready')
  online?.invite()
  if (location.hash === '#survival-qa') {
    window.profileLot = { hurt, tick, draw, actors, run, cam, player, actions, nav, g, fly, hand, ray: new T.Raycaster() }
    window.inspectRun = () => ({
      wave:run.wave, phase:run.phase, left:run.left, wait:run.wait, cash:run.cash, collected:run.collected,
      role:run.role, maxHp:run.maxHp, quick:run.quick, barrier:run.barrier, power:run.power, drops:run.pickups.drops.map(d=>d.sprite.position.toArray()),
      ammoDrops:run.pickups.ammoDrops.map(d=>d.sprite.position.toArray()),
      finds:run.pickups.finds.filter(f=>f.group.visible || f.fallback?.visible)
        .map(f=>[f.fallback?.visible ? 'power' : f.kind,...f.pos.toArray()]),
      ally:{...run.ally,body:run.ally.body.toArray()},
      rescue:{target:run.rescue.target, left:run.rescue.left, progress:run.rescue.progress, near:run.rescue.near},
      display:document.body.dataset.mode, hp:g.hp, slot:g.slot, stock:g.stock, reserve:g.reserve, owned:run.owned, kills:g.kills,
      live:actors.filter(a=>a.hp).map(a=>[a.gait,a.speed,a.hp,a.body.toArray()]),
    })
    window.stepRun = (seconds,lookAt) => {
      // Drive the same game clock offline independently of render speed.
      if (lookAt) {
        const [x,y,z] = lookAt
        g.yaw = Math.atan2(player.x-x,player.z-z)
        g.pitch = Math.atan2(y-player.y-1.51,Math.hypot(player.x-x,player.z-z))
      }
      while (seconds>1e-8) { tick(Math.min(1/60,seconds)); seconds-=1/60 }
      if (g.mode!=='book') draw()
    }
  }
  if (location.hash === '#qa' || location.hash === '#survival-qa')
    window.inspectLot = () => ({
      position: cam.position.toArray(),
      yaw: g.yaw,
      pitch: g.pitch,
      time: g.clock,
      blood: spray.count,
      line: voice.line,
      loadout: {
        slot: g.slot + 1, stock: [...g.stock], reserve: [...g.reserve], uses: [...g.uses], hits: g.hits,
        pending: actions.pending(), airborne: actions.airborne(), toss: g.toss, elapsed: g.elapsed, blast: g.blast,
        visible: survivor.props.findIndex(p => p.visible) + 1,
        brass: survivor.props.rifle.pool.filter(p => p.mesh.visible).map(p => p.mesh.position.clone().project(eye).toArray()),
      },
      controls: {
        zoom: cam.zoom, focus: g.focus, sprint: g.sprint, duck: g.duck,
        height: g.height, reload: g.reload, shove: g.shove, shots: g.shots,
      },
      survivor: {
        name: run?.avatar?.name ?? survivor.model.asset.getObjectByName('Nick').name,
        triangles:
          (run?.avatar?.model ?? survivor.model).asset.getObjectByProperty('isSkinnedMesh', true).geometry.index.count / 3,
        prop: survivor.model.attachment.shell.visible,
        phase: (run?.avatar?.model ?? survivor.model).phase,
      },
      cast: actors.map((a) => {
        const center = a.joints.faceFrame.child.localToWorld(new T.Vector3(0, 0.145, 0.035))
        const delta = center.sub(cam.position)
        return {
          hp: a.hp,
          wounds: a.wounds.count,
          fall: a.fall,
          step: a.step,
          hitSide: a.hitSide,
          joints: Object.fromEntries(
            [
              'hips',
              'chest',
              'head',
              'neck',
              'toeL',
              'toeR',
              'faceFrame',
              'clavicleL',
              'armR',
              'armL',
              'elbowR',
              'elbowL',
              'palmR',
              'palmL',
              'kneeR',
              'kneeL',
              'bootL',
              'bootR',
            ].map((name) => [
              name,
              a.joints[name].child.getWorldPosition(new T.Vector3()).toArray(),
            ]),
          ),
          rig: a.mixamo ? 'Tripo' : 'Illustrated',
          model: a.skin.name,
          triangles: a.skin.geometry.index.count / 3,
          pose: [
            ...[
              'chest',
              'neck',
              'head',
              'clavicleL',
              'armL',
              'armR',
              'elbowL',
              ...a.accessories,
              'palmL',
              'palmR',
            ].map((name) => a.joints[name].child.quaternion.toArray()),
            [...a.expressions],
          ],
          body: a.body.toArray(),
          yaw: Math.atan2(-delta.x, -delta.z),
          pitch: Math.atan2(delta.y, hypot(delta.x, delta.z)),
        }
      }),
    })
  requestAnimationFrame(loop)
}
init().catch((err) => {
  el('desk').hidden = true
  document.body.classList.remove('survival')
  el('loading').textContent = 'Could not load courtyard. Try Chrome with WebGL 2 enabled.'
  console.error(err)
})
