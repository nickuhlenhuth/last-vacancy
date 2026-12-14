import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import source from '../models/viewmodel.glb'
import { createPrint, inks } from '../study/print.js'
import { playerModel } from '../player.js'
import { duration, release, departure, spinBy, tumble } from './toss.js'
import { stage } from '../study/stage.js'
import { arc, rack, slots } from './kit.js'
import { brassTime, cellTime, rifleCases, tumbleCell } from './firing.js'
import { brassAudio, exchangeAudio } from './rifle-sounds.js'
import { play as sound, volume, wake } from '../../src/audio.js'

const el = (id) => document.getElementById(id)
async function init() {
  const print = createPrint({ ...inks, line: 1.66, dots: 0.31, wear: 0.58, hatch: 0.45 })
  const canvas = document.querySelector('canvas')
  const renderer = stage(canvas, print)
  const scene = new T.Scene()
  const eye = new T.PerspectiveCamera(31, 1, 0.05, 290)
  const orbit = new OrbitControls(eye, canvas)
  orbit.minDistance = 2
  orbit.maxDistance = 240
  orbit.zoomSpeed = 1.25
  const original = await new GLTFLoader().parseAsync(source.buffer, '')
  const pistol = original.scene.getObjectByName('Sidearm')
  pistol.animations = original.animations
  pistol.rotation.set(0, 0, 0)
  pistol.traverse((o) => {
    if (o.isMesh) o.material = print.swatch(o.material.name)
  })
  const props = await rack(print, pistol)
  const anchor = new T.Group()
  const loose = props.pack.cell
  const eject = rifleCases(scene, props.rifle)
  const releasePoint = new T.Vector3(.42, 2.53, -3.99)
  scene.add(anchor, loose)
  anchor.add(...props)
  const preview = { anchor, scene, stable: true }
  const hand = new T.Group()
  const held = await playerModel(hand, true)
  held.showSelection(false)
  const flying = held.props[4].clone()
  const centre = new T.Vector3(),
    tip = new T.Vector3()
  hand.add(flying)
  hand.scale.setScalar(34)
  scene.add(hand)
  let hands = false,
    pov = false,
    aiming = false,
    reload = false
  let index = 1,
    frame = 0,
    speed = 1,
    running = false,
    back = 1,
    last = 0
  const center = new T.Vector3()
  const startReload = 15
  const rifleShots = [.25, .25 + slots[2].interval, .25 + 2 * slots[2].interval, 1.24]
  let audible = false, stopSound
  let launchView
  const buttons = slots.map((s, i) => {
    const b = document.createElement('button')
    b.innerHTML = '<b>' + (i + 1) + '</b>' + s.name
    b.onclick = () => select(i)
    el('rack').append(b)
    return b
  })
  function pose() {
    const t = frame / 120
    document.querySelector('output').value = Math.round(frame) + ' / 120'
    el('scrub').value = frame
    const secs = frame / 60
    const events = index === 2 ? rifleShots : [.25]
    const fireTimes = index < 3 && !reload ? events.filter((time) => secs >= time) : []
    const age = secs - (fireTimes.at(-1) ?? -100)
    const fire = Math.max(0, 0.105 - age)
    const stock = slots.map(s => s.size ?? null)
    const endReload = startReload + Math.round((slots[index].reload || 0) * 60)
    const charging = reload && frame >= startReload && frame < endReload
    if (reload && frame < endReload) stock[index] = 0
    else if (index < 3) stock[index] -= fireTimes.length
    loose.visible = !hands && index === 1 && age >= cellTime && age < cellTime + .46
    if (loose.visible) tumbleCell(loose, releasePoint, age - cellTime, 1.7, .25, 1)
    const bareShots = !hands && index === 2 ? fireTimes : null
    eject.update(bareShots, fireTimes.length, secs, bareShots ? props.motion(2,brassTime) : null, 1.7)
    if (hands) {
      const time = Math.min(duration, Math.max(0, secs - 0.25))
      const kick = Math.exp(-13 * age)
      const state = {
        clock: secs,
        slot: index,
        focus: +aiming,
        kick,
        fire,
        fireTimes,
        shots: fireTimes.length,
        sprint: 0,
        thrust: 0,
        reload: charging ? slots[index].reload * ((endReload-frame)/(endReload-startReload)) : 0,
        land: 0,
        lift: 0,
        step: 0,
        bob: 0,
        sway: 0,
        drawTime: 0,
        slash: Math.max(0, 0.46 - secs),
        toss: index === 4 && time > 0 ? duration - time : 0,
        stock,
      }
      // Seeking directly into a flight must sample the wrist at release.
      // Cache this reference pose until the framing or aim changes.
      if (index === 1 && age >= cellTime && age < cellTime + .46 && launchView !== aiming) {
        held.update({ ...state, clock: .25 + cellTime }, eye, tip)
        launchView = aiming
      }
      if (index === 2 && !reload && launchView !== aiming) {
        for (const [j, time] of events.entries()) {
          held.update({ ...state, clock: time + brassTime, fireTimes: events.slice(0,j+1), shots: j+1 },eye,tip)
        }
        launchView = aiming
      }
      held.update(state, eye, tip)
      const flight = secs - 0.25 - release
      flying.visible = index === 4 && flight >= 0 && flight < 0.66
      if (flying.visible) {
        departure(flying, eye.aspect)
        centre.copy(flying.position)
        centre.z -= 8 * flight
        centre.y += 2.15 * flight - 7.5 * flight * flight
        centre.x -= 0.1 * flight
        tumble(flying, centre, spinBy(flying.quaternion, flight))
      }
      return
    }
    const recoil = props.motion(index, age)
    if (index === 1) props.pack.charge(0,stock[1],0)
    if (index === 1 || index === 2) {
      anchor.position.copy(recoil.position)
      anchor.quaternion.copy(recoil.quaternion)
      print.uniforms.flash.value = fire / 0.105
      return
    }
    print.uniforms.flash.value = 0
    const swing = arc(t)
    const kick = arc(t * 5)
    anchor.rotation.set(
      index < 3 ? 0.2 * kick : 0.55 * swing,
      (index === 3 ? -1.55 : 0.44) * swing,
      (index === 4 ? 2 * Math.PI : 0.32) * swing,
    )
    anchor.position.copy(center).applyQuaternion(anchor.quaternion).negate().add(center)
    const part = props[index]
    part.position.z = index < 3 ? 0.93 * kick : -1.34 * swing
  }
  function play(on) {
    running = on
    if (!on) {
      stopSound?.()
      stopSound = null
    }
    volume(!audible || !on || index !== 2)
    el('motion').textContent = on ? 'Pause' : 'Action'
  }
  function view(yaw = -1.02, elevation = 0.25, zoom = 1) {
    if (pov) {
      orbit.target.set(0, 0, -20)
      eye.position.set(0, 0, 0)
      orbit.update()
      renderer.resetHistory()
      return
    }
    if (hands) {
      if (reload) orbit.target.set(1,-1,-14)
      else if (index === 4) orbit.target.set(2.7, -1.5, -14)
      else if (index === 1 || index === 2) orbit.target.set(2.4, -4.7, -20)
      else orbit.target.set(3.8, -3.8, -15)
      const span = (reload ? 26 : index === 4 ? 18 : 21) / Math.min(1, eye.aspect * 1.38)
      eye.position
        .setFromSphericalCoords(span / zoom, Math.PI / 2 - elevation, yaw)
        .add(orbit.target)
      orbit.update()
      renderer.resetHistory()
      return
    }
    const size = new T.Box3().setFromObject(props[index]).getSize(new T.Vector3())
    const aspect = eye.aspect
    const distance =
      Math.max((size.length() * 1.85) / Math.min(1.32, aspect), size.y * 3.3, 13) / zoom
    orbit.target.copy(center)
    eye.position.setFromSphericalCoords(distance, Math.PI / 2 - elevation, yaw).add(center)
    orbit.update()
    renderer.resetHistory()
  }
  function select(i, keep = false) {
    el('recharge').hidden = i !== 1 && i !== 2
    if (el('recharge').hidden || !hands || i !== index) reload = false
    el('recharge').setAttribute('aria-pressed', reload)
    index = i
    el('foley').hidden = i !== 2
    launchView = undefined
    hand.visible = hands
    anchor.visible = !hands
    eye.fov = hands ? 59 : 31
    const near = slots[i].framing ? 0.032 : 0.153
    eye.near = pov ? near * 34 : hands ? 0.045 * 34 : 0.05
    orbit.enabled = !pov
    el('pov').setAttribute('aria-pressed', pov)
    el('aim').hidden = el('center-dot').hidden = !pov || i > 2 || reload
    if (el('aim').hidden) aiming = false
    el('aim').setAttribute('aria-pressed', aiming)
    if (hands) eye.clearViewOffset()
    else eye.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.04, innerWidth, innerHeight)
    el('hands').setAttribute('aria-pressed', hands)
    preview.anchor = hands ? hand : anchor
    if (!keep) { play(false); frame = 0 }
    props.forEach((p, j) => {
      p.visible = i === j
      p.position.setScalar(0)
      buttons[j].setAttribute('aria-pressed', i === j)
    })
    pose()
    anchor.updateMatrixWorld(true)
    new T.Box3().setFromObject(props[i]).getCenter(center)
    if (hands) view(0, 0)
    else view(i === 3 ? -1.35 : -1.02)
  }
  function resize() {
    renderer.resize(innerWidth, innerHeight, 'High')
    eye.aspect = innerWidth / innerHeight
    eye.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.04, innerWidth, innerHeight)
    select(index, reload)
  }
  el('hands').onclick = () => {
    hands = pov || !hands
    pov = false
    select(index, reload && hands)
  }
  el('pov').onclick = () => {
    pov = !pov
    hands = true
    select(index, reload)
  }
  el('aim').onclick = () => {
    if (el('aim').hidden) return
    aiming = !aiming
    el('aim').setAttribute('aria-pressed', aiming)
    pose()
    renderer.resetHistory()
  }
  el('recharge').onclick = () => {
    if (el('recharge').hidden) return
    reload = !reload
    if (reload && !hands) pov = true
    hands = true
    select(index)
    play(true)
  }
  el('motion').onclick = () => play(!running)
  el('foley').onclick = () => {
    if (index !== 2) return
    audible = !audible
    if (audible) wake(false)
    volume(!audible || !running)
    el('foley').textContent = audible ? 'Sound on' : 'Sound off'
    el('foley').setAttribute('aria-pressed',audible)
  }
  el('reset').onclick = () => select(index)
  el('hide').onclick = () => document.body.classList.toggle('clean')
  el('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : 1
    el('speed').textContent = speed + '×'
  }
  el('step').onclick = () => {
    play(false)
    frame = (Math.floor(frame) + 1) % 121
    pose()
  }
  el('scrub').oninput = (e) => {
    play(false)
    frame = +e.target.value
    pose()
  }
  el('back').onclick = () => {
    back = 3 - back
    renderer.resetHistory()
  }
  canvas.ondblclick = el('reset').onclick
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') document.body.classList.remove('clean')
  })
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyZ' && !e.repeat) {
      const sleeves = held.print.uniforms.zackSleeves
      sleeves.value = !sleeves.value
      if (!hands) el('pov').click()
      renderer.resetHistory()
      return
    }
    const keys = {
      KeyG: 'hands',
      KeyF: 'pov',
      KeyQ: 'aim',
      KeyL: 'recharge',
      KeyM: 'foley',
      Space: 'motion',
      Period: 'step',
      KeyS: 'speed',
      KeyH: 'hide',
      KeyR: 'reset',
      KeyB: 'back',
    }
    if (e.code in keys) {
      e.preventDefault()
      el(keys[e.code]).click()
    } else if (/^Digit[1-5]$/.test(e.code)) select(+e.code.at(-1) - 1)
  })
  addEventListener('resize', resize)
  resize()
  if (location.hash === '#zack') {
    held.print.uniforms.zackSleeves.value = true
    el('pov').click()
  }
  if (location.hash === '#reload') el('recharge').click()
  if (location.hash === '#rifle') {
    select(2)
    el('recharge').click()
  }
  document.body.dataset.ready = 'yes'
  if (location.hash === '#qa') {
    // Screen offsets from the reticle, in fractions of the viewport height.
    window.projectProp = (...points) => {
      eye.updateMatrixWorld(true)
      return points.map(point => {
        const p = held.props[index].localToWorld(new T.Vector3(...point)).project(eye)
        return [p.x * eye.aspect / 2, -p.y / 2]
      })
    }
    // Compare the outer edge at the base, joint and nail in camera space.
    // The original painted coordinates identify the same skin in both poses.
    window.thumbProfile = () => {
      const mesh = hand.getObjectByName('Support')
      const rest = mesh.geometry.attributes._rest
      const edge = [Infinity, Infinity, Infinity]
      const point = new T.Vector3()
      hand.updateMatrixWorld(true)
      eye.updateMatrixWorld(true)
      for (let i = 0; i < rest.count; i++) {
        if (rest.getX(i) > -10 || rest.getY(i) < 39) continue
        const s = -rest.getZ(i)
        const section =
          Math.abs(s - 34) < 5 ? 0 : Math.abs(s - 60) < 5 ? 1 : Math.abs(s - 89) < 5 ? 2 : -1
        if (section < 0) continue
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld).project(eye)
        edge[section] = Math.min(edge[section], point.x)
      }
      return edge
    }
    window.inspectCharge = (...angle) => {
      if (angle.length) view(...angle)
      const { lights, panel, cell } = held.props.pack
      const rig = hand.getObjectByName('SupportRig')
      const local = panel.worldToLocal(rig.getWorldPosition(new T.Vector3()))
      const cellPoint = cell.getWorldPosition(new T.Vector3())
      eye.updateMatrixWorld(true)
      const points = []
      for (const x of [-1.27, 1.27]) for (const y of [-.35, 1.72])
        points.push(panel.localToWorld(new T.Vector3(x,y,-7.12)).project(eye).toArray())
      return {
        local: local.toArray(), points,
        charged: lights.filter(c => c.r > .9).length,
        travel: panel.position.length(),
        airborne: cell.visible, cell: cellPoint.project(eye).toArray(),
        rotation: panel.quaternion.angleTo(rig.quaternion),
      }
    }
    window.inspectRifle = (...angle) => {
      if (angle.length) view(...angle)
      const { magazine, discarded, pool } = held.props.rifle
      const rig = hand.getObjectByName('SupportRig')
      hand.updateMatrixWorld(true)
      eye.updateMatrixWorld(true)
      const projected = obj => obj.getWorldPosition(new T.Vector3()).project(eye).toArray()
      const palm = magazine.getObjectByName('PalmContact')
      return {
        old: discarded.visible && projected(discarded),
        fresh: magazine.visible && projected(magazine),
        travel: magazine.position.distanceTo(magazine.getObjectByName('MagazineArt').position.clone().negate()),
        contact: palm.worldToLocal(rig.getWorldPosition(new T.Vector3())).length(),
        rotation: palm.getWorldQuaternion(new T.Quaternion()).angleTo(rig.getWorldQuaternion(new T.Quaternion())),
        cases: (hands ? pool : eject.pool).filter(p=>p.mesh.visible).map(p=>projected(p.mesh)),
        weights: hand.getObjectByName('Support').morphTargetInfluences,
      }
    }
    window.handPose = () => {
      const rig = hand.getObjectByName('SupportRig')
      const heldProp = held.props[index]
      const accent = heldProp.getObjectByName('Accent' + heldProp.name)
      const pivot = hand.getObjectByName('SupportSleeve')
      const wrist = pivot.getWorldPosition(new T.Vector3())
      const elbow = pivot.localToWorld(new T.Vector3(0, 0.3, 0))
      const root = held.model.attachment.shell
      return {
        arm: wrist.distanceTo(elbow) / hand.scale.x,
        palm: rig.position.z,
        panel: accent?.position.z,
        xyz: root.getWorldPosition(new T.Vector3()).divideScalar(hand.scale.x).toArray(),
        aim: root.getWorldQuaternion(new T.Quaternion()).toArray(),
        narrow: hand.getObjectByName('Support').morphTargetInfluences[0],
        active: hand.getObjectByName('Support').visible,
      }
    }
    window.inspectProp = (i, ...args) => {
      select(i)
      view(...args)
    }
    window.poseGrip = (i, settings = {}, angle) => {
      hands = true
      select(i)
      const t = {
        clock: 0,
        slot: i,
        focus: 0,
        kick: 0,
        fire: 0,
        sprint: 0,
        thrust: 0,
        reload: 0,
        land: 0,
        lift: 0,
        step: 0,
        bob: 0,
        sway: 0,
        drawTime: 0,
        slash: 0,
        toss: 0,
        stock: slots.map(s => s.size ?? null),
        ...settings,
      }
      held.update(t, eye, tip)
      const support = hand.getObjectByName('Support')
      if (angle) {
        orbit.target.copy(support.localToWorld(new T.Vector3(-0.036, 0, 0)))
        eye.position
          .setFromSphericalCoords(angle[2], Math.PI / 2 - angle[1], angle[0])
          .add(orbit.target)
      } else {
        orbit.target.set(0, 0, -20)
        eye.position.set(0, 0, 0)
      }
      orbit.update()
      renderer.resetHistory()
    }
  }
  function loop(now) {
    if (running) {
      const before = frame
      frame = (frame + Math.min(0.075, (now - last) / 1000) * speed * 60) % 120
      pose()
      if (audible && index === 2) {
        if (reload) {
          stopSound = exchangeAudio(before-startReload, frame-startReload, 1, stopSound)
        } else for (const shot of rifleShots) {
          if (before < shot*60 && frame >= shot*60) sound('rapid')
          brassAudio(shot, before/60, frame/60)
        }
      }
    }
    last = now
    print.sync(renderer.px, 0)
    held.print.sync(renderer.px, 0)
    preview.stable = !running && !hands
    renderer.render(preview, eye, null, back)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}
init().catch((err) => {
  el('loading').textContent = 'Could not load study'
  console.error(err)
})
