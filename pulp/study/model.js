import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import source from '../models/viewmodel.glb'
import { action } from './effects.js'

export const motion = {
  fov: 32,
  x: -0.62,
  y: -0.45,
  distance: 18.65,
  yaw: 43.66,
  pitch: 19.82,
  roll: -3.495,
  sway: 1,
  bob: 1,
  breath: 1,
  speed: 1,
  spring: 108,
  damping: 18,
  thumb: 0,
  index: 0,
  middle: 0,
  ring: 0,
  little: 0,
  wrist: 0,
}
export const states = ['Idle', 'Walk', 'Run', 'Inspect']
const { sin, cos, PI } = Math
const rad = T.MathUtils.degToRad

class Spring {
  x = 0
  velocity = 0
  step(dt, target, settings) {
    const n = Math.ceil(dt * 120)
    for (let i = 0; i < n; i++) {
      const acceleration = (target - this.x) * settings.spring - this.velocity * settings.damping
      this.velocity += (acceleration * dt) / n
      this.x += (this.velocity * dt) / n
    }
    return this.x
  }
}

export async function loadModel(print) {
  const { scene: asset, animations: clips } = await new GLTFLoader().parseAsync(source.buffer, '')
  const scene = new T.Scene(),
    pivot = new T.Group(),
    moving = new T.Group()
  const materials = new Map()
  // Pose in the artist's coordinate system, preserving the imported joint bases.
  const joints = new Map()
  asset.updateMatrixWorld(true)
  asset.traverse((obj) => {
    if (obj.isBone) {
      const local = obj.getWorldQuaternion(new T.Quaternion()).invert()
      const axis = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(local)
      joints.set(obj.name, {
        obj,
        rest: obj.quaternion.clone(),
        x: axis(1, 0, 0),
        y: axis(0, 1, 0),
        z: axis(0, 0, 1),
      })
    }
    if (!obj.isMesh) return
    const name = obj.material.name
    if (!materials.has(name)) materials.set(name, print.swatch(name))
    obj.material = materials.get(name)
    obj.frustumCulled = false
  })
  scene.add(pivot)
  pivot.add(moving)
  moving.add(asset)
  asset.position.set(0, 0.21, 1.8)
  const fx = action({ asset, clips, print, pivot })
  const delta = new T.Quaternion()
  function pose(id, x, y, z) {
    const joint = joints.get(id)
    const q = joint.obj.quaternion.copy(joint.rest)
    if (x) q.multiply(delta.setFromAxisAngle(joint.x, x))
    if (y) q.multiply(delta.setFromAxisAngle(joint.y, y))
    if (z) q.multiply(delta.setFromAxisAngle(joint.z, z))
  }
  const walk = new Spring(),
    run = new Spring(),
    turn = new Spring(),
    lagX = new Spring(),
    lagY = new Spring()
  const fingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Little']
  let t = 0,
    cycle = 0,
    look = 0,
    previous = 'Idle'
  function update(dt, state, config, view) {
    // Sample the exact handoff pose even on a frame that straddles release.
    const split = fx.untilRelease
    if (split > 0 && split < dt) {
      poseFrame(split, state, config, view)
      dt -= split
    }
    return poseFrame(dt, state, config, view)
  }
  function poseFrame(dt, state, config, view) {
    t += dt
    const kick = fx.advance(dt)
    const isWalking = walk.step(dt, Number(state === 'Walk'), config)
    const isRunning = run.step(dt, Number(state === 'Run'), config)
    const inspect = turn.step(dt, Number(state === 'Inspect'), config)
    if (state === 'Inspect' && previous !== 'Inspect') look = 0
    previous = state
    if (state === 'Inspect') look += dt
    const arc = inspect * (0.5 - 0.5 * cos(look * 1.46))
    const step = isWalking + isRunning * 1.51
    cycle += dt * (5.51 + isRunning * 2.77)
    const side = config.sway * (sin(cycle) * step * 0.158 + lagX.step(dt, view.mx, config) * 0.27)
    const up =
      config.bob * step * 0.143 * cos(2 * cycle) +
      config.sway * lagY.step(dt, view.my, config) * 0.18
    const breath = sin(t * 1.872) * config.breath
    const narrow = Math.max(0, 1.31 / view.aspect - 1)
    pivot.rotation.set(
      rad(config.pitch) + view.pitch,
      rad(config.yaw) + view.yaw,
      rad(config.roll),
      'ZXY',
    )
    pivot.position.set(
      config.x + view.x + 0.43 * Math.min(1, narrow),
      config.y + view.y,
      -config.distance * view.zoom * (1 + narrow * 1.01),
    )
    moving.position.set(
      0.046 * cos(t * 1.31) * config.breath + side + 0.28 * arc,
      up + 0.056 * breath - 0.4 * isRunning - 0.57 * kick - 0.26 * arc,
      0.49 * kick - 1.35 * arc - 1.35 * isRunning,
    )
    moving.rotation.set(
      0.03 * kick - 0.083 * isRunning,
      0.73 * arc + side * 0.099,
      0.025 * step * sin(cycle) - 0.099 * arc - 0.025 * kick,
      'YXZ',
    )
    pose(
      'Wrist',
      0.104 * kick + 0.005 * breath + up * 0.036 + 0.069 * arc + rad(config.wrist),
      -0.02 * kick + 0.009 * sin(t * 1.27) * config.breath + side * 0.057,
      -0.23 * arc + 0.105 * isRunning - 0.03 * kick,
    )
    for (const [i, name] of fingers.entries()) {
      const stretch = arc * (0.53 + 0.42 * cos(look * 2.9 - i * 0.71))
      const ease =
        config[name.toLowerCase()] + stretch + 0.032 * (0.5 + 0.5 * sin(t * 2.33 + i * 1.7))
      const direction = i === 0 ? 1 : -1
      const flex = ease * direction
      const press = i === 1 && fx.age < 0.22 ? Math.sin((PI * fx.age) / 0.22) : 0
      pose(name + 1, (i === 0 ? 0.092 : 0.017) * ease, flex * 0.036 + 0.06 * press, 0)
      pose(name + 2, 0.016 * ease, flex * (i === 1 ? 0.04 : 0.16) + press * 0.072, 0)
      pose(name + 3, 0, flex * (i === 1 ? 0.08 : 0.21), 0.035 * ease)
    }
    fx.draw()
    return { time: t, light: 0.08 * sin(t * 1.31) + side * 0.3 + 0.19 * arc }
  }
  return { scene, pivot, asset, wrist: joints.get('Wrist').obj, fx, update }
}
