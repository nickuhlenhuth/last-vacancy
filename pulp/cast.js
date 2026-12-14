import { pursue } from './pursuit.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import waitress from './models/waitress.glb'
import clerk from './models/clerk.glb'
import { illustrated } from './infected.js'

const temp = new T.Quaternion(),
  euler = new T.Euler(),
  vec = new T.Vector3()
const { sin, cos, max, min, abs, atan2, PI } = Math
const ease = (x) => {
  const v = T.MathUtils.clamp(x, 0, 1)
  return v * v * (3 - 2 * v)
}
// Retain the original illustrated rigs for the Poses comparison in Infected Study.
export async function cast(scene, id) {
  const source = id ? waitress : clerk
  const { scene: root } = await new GLTFLoader().parseAsync(source.buffer, '')
  const joints = {},
    parts = [],
    flash = { value: 0 }
  root.updateMatrixWorld(true)
  const faceFrame = root.getObjectByName('faceFrame')
  root.traverse((child) => {
    if (child.isBone) {
      const parent = child.parent.getWorldQuaternion(new T.Quaternion())
      joints[child.name] = {
        child,
        base: child.quaternion.clone(),
        parent,
        inv: parent.clone().invert(),
      }
    }
    if (child.isMesh) {
      child.material = illustrated(child.material, flash)
      child.frustumCulled = false
      parts.push(child)
    }
  })
  scene.add(root)
  const body = root.position
  // Express offsets in the rest pose's axes so elbows and knees bend around
  // the correct local pivots even when the actor is rotated or falling.
  function pose(name, x, y = 0, z = 0) {
    const { child, inv, parent, base } = joints[name]
    temp.setFromEuler(euler.set(x, y, z, 'YXZ'))
    child.quaternion.copy(inv).multiply(temp).multiply(parent).multiply(base)
  }
  function reset() {
    pelvis.position.copy(restHips)
    body.set(id ? 0.839 : -1.16, 0, id ? 0.93 : 1.66)
    root.scale.setScalar(id ? 0.987 : 1.085)
    root.rotation.set(0, id ? -0.298 : 0.489, 0)
    Object.assign(a, {
      hp: 3,
      phase: 'idle',
      delay: id ? 1.85 : 0.81,
      stun: 0,
      walk: 0,
      step: 0,
      fall: 0,
      swing: 0,
      hitSide: 0,
      time: id * 1.1,
      flash: 0,
      roared: false,
      footfalls: 0,
      calls: 0,
      gazeX: 0,
      gazeY: 0,
      tufts: Array.from({ length: 4 }, () => ({ x: 0, v: 0 })),
    })
    animate(0)
  }
  // Isolate the facial study from the simulated encounter, including hair inertia.
  const previewHair = Array.from({ length: 4 }, () => ({ x: 0, v: 0 }))
  function resetStudy() {
    for (const strand of previewHair) {
      strand.x = 0
      strand.v = 0
    }
  }
  function inspect(dt, clock, fullBody) {
    if (!a.hp) return
    if (clock === 0) resetStudy()
    animate(dt, clock, fullBody)
  }
  const hipsOffset = new T.Quaternion(),
    legTarget = new T.Quaternion()
  const pelvis = joints.hips.child
  const restHips = pelvis.position.clone()
  const hipPoint = new T.Vector3()
  // Solve the ankle target in actor space. The foot goes backwards at
  // exactly the chase speed in stance and clears the ground on the return.
  function plant(side, l, phase, walk, strike) {
    const progress = (phase / PI + (side === 1 ? 0 : 1)) % 2
    const swing = max(0, progress - 1)
    const lift = sin(swing * PI)
    const reach = progress < 1 ? 0.25 - 0.5 * progress : 0.5 * ease(swing) - 0.25
    const idle = side * (id ? 0.055 : -0.041)
    const z = idle * (1 - walk) + reach * walk + 0.024
    const y = 0.104 + lift * walk * (side === 1 ? 0.21 : 0.232)
    hipPoint
      .set(0.103 * side, -0.021, 0)
      .applyQuaternion(hipsOffset)
      .add(pelvis.position)
    const down = hipPoint.y - y
    const out = side * (0.128 + 0.068 * (1 - walk) + 0.055 * strike) - hipPoint.x
    const length = Math.hypot(down, out, z - hipPoint.z)
    const bend = Math.acos(min(1, length / 0.80156))
    const roll = atan2(out, down)
    const thigh = 0.08 - atan2(z - hipPoint.z, Math.hypot(down, out)) - bend
    const shin = bend * 2 - 0.16
    // Counterrotate the hip joint so the support leg doesn't inherit pelvis sway.
    legTarget.setFromEuler(euler.set(thigh, 0, roll, 'ZXY'))
    legTarget.premultiply(temp.copy(hipsOffset).invert())
    const leg = joints['leg' + l]
    leg.child.quaternion.copy(leg.inv).multiply(legTarget).multiply(leg.parent).multiply(leg.base)
    pose('knee' + l, shin)
    if (id) pose('hem' + l, thigh + 0.32 * shin - 0.1, 0.04 * sin(phase), side * 0.06)
    pose('toe' + l, -0.17 * lift * walk)
    const toe = 0.28 * lift * walk * cos(PI * swing)
    pose('boot' + l, -thigh - shin + toe, side * (0.12 + 0.04 * strike), -roll)
  }
  // Full-body beats shared by the comparison board and the game.
  // Positive phase plants the actor's left foot and advances the opposite hand.
  function animate(dt, clock, fullBody = false, poseStudy) {
    const studying = clock !== undefined
    const preview = studying && fullBody
    const time = studying ? clock : a.time
    const q = time + id * 0.78
    const cycle = preview ? clock % 4.5 : 0
    const g = poseStudy?.phase ?? (preview ? cycle * 2 * PI : a.step)
    const h = poseStudy?.run ?? (preview ? ease(cycle * 2) * ease((3.34 - cycle) * 3) : a.walk)
    const swing = preview ? (cycle > 3.25 ? 4.5 - cycle : 0) : a.swing
    const wind = swing > 0 ? sin(PI * ease((1.25 - swing) * 1.12)) : 0
    const attack = poseStudy?.reach ?? wind * wind
    const hurt = poseStudy?.flinch ?? (preview ? 0 : sin(PI * ease(a.stun / 0.36)))
    const twist = hurt * (poseStudy ? 1 : a.hitSide)
    const stride = cos(g) * h
    const shift = sin(g) * h
    const sway = sin(q * 2.27),
      lean = sin(q * 1.79 + 2)
    const slump = (1 - h) * (1 - attack)
    pelvis.position.set(
      0.022 * shift + 0.013 * lean,
      0.867 - 0.024 * stride * stride + 0.007 * sway - 0.054 * attack - 0.028 * hurt,
      0.045 * attack,
    )
    const pelvisTilt = -0.045 + 0.033 * shift
    const pelvisYaw = -0.133 * stride
    const pelvisRoll = -0.042 * shift + 0.022 * lean
    hipsOffset.setFromEuler(euler.set(pelvisTilt, pelvisYaw, pelvisRoll, 'YXZ'))
    pose('hips', pelvisTilt, pelvisYaw, pelvisRoll)
    const arch = 0.6 + 0.18 * h + 0.059 * slump + 0.16 * attack + 0.037 * lean - 0.71 * hurt
    pose('spine', arch * 0.29, 0.144 * stride + 0.12 * twist, 0.047 * sway)
    pose('ribs', arch * 0.31, 0.153 * stride + 0.15 * twist, -0.075 * shift)
    pose('chest', arch * 0.4, 0.17 * stride + 0.24 * twist, 0.054 * shift + 0.037 * lean)
    const pitch = arch + pelvisTilt
    const turn = studying ? 0.13 * sin(1.91 * time) + 0.05 * sin(4.3 * time) : a.gazeX * 0.38
    const lunge = studying && !preview && !poseStudy ? ease((sin(2.16 * time) - 0.6) * 2.5) : attack
    const nod = sin(2.27 * time - 0.38)
    const bob = h * sin(2 * g - 0.56)
    const yaw = turn + 0.08 * sin(2 * time) - 0.35 * stride - 0.17 * twist
    const roll =
      (id ? -0.49 : 0.42) * slump + 0.05 * sin(1.79 * time + 2) + 0.1 * hurt - 0.065 * shift
    const lag = 0.018 * cos(2 * time) + 0.024 * cos(4.3 * time)
    pose('neck', 0.55 + 0.037 * h + 0.025 * nod, 0.23 * yaw - lag, 0.28 * roll)
    pose('upperNeck', 0.3 + 0.024 * nod + 0.036 * bob, 0.38 * yaw, 0.32 * roll)
    pose(
      'head',
      -pitch - 0.8 + 0.18 * slump - 0.13 * hurt - 0.066 * lunge + 0.038 * nod,
      0.39 * yaw + lag,
      0.4 * roll,
    )
    const breath = sin(time * 3.8 + id * 0.73)
    const snarl = ease((sin(time * 2.16 + id) - 0.6) * 2.5)
    const open =
      poseStudy?.mouth ??
      T.MathUtils.clamp(
        0.26 + 0.12 * breath + 0.21 * snarl + 0.71 * lunge + 0.49 * h + 0.23 * hurt,
        0,
        1,
      )
    a.open = open
    const close = 1 - ease(open / 0.34)
    pose(
      'jaw',
      -0.118 + 0.445 * open,
      0.017 * sin(time * 2.9) * open,
      0.021 * sin(time * 1.76) * open,
    )
    pose('topLip', 0.23 * close)
    pose('bottomLip', -0.235 * close)
    // The eyes track the player in head space. A short, uneven blink gives
    // way to a wide stare on the forward part of the attack.
    const blinkTime = (time + id * 0.66) % 4.19
    const blink = Math.exp(-(((blinkTime - 2.45) / 0.106) ** 2)) * (1 - lunge)
    for (const side of [-1, 1]) {
      const suffix = side > 0 ? 'L' : 'R'
      const squint =
        poseStudy?.eyes ??
        T.MathUtils.clamp(
          blink + 0.075 + 0.08 * breath + 0.09 * side * lean + 0.61 * hurt - 0.19 * lunge,
          0,
          1,
        )
      // Retract the luminous surface behind the lids during a complete blink.
      const closed = ease((squint - 0.48) * 2.2)
      joints['eye' + suffix].child.scale.set(
        1 - 0.28 * closed,
        1 - 0.96 * closed,
        1 - 0.93 * closed,
      )
      pose(
        'eye' + suffix,
        (studying ? 0.06 * cos(time * 3.1) : a.gazeY) + 0.025 * sin(time * 5.3),
        (studying ? -turn * 0.53 : a.gazeX * 0.83) - side * 0.034,
      )
      pose('upperLid' + suffix, 0.57 * squint)
      pose('lowerLid' + suffix, -0.53 * squint)
    }
    // Different spring rates keep individual sections from swinging together.
    const groups = ['fringe', 'locksL', 'locksR', 'nape']
    for (let i = 0; i < groups.length; i++) {
      const state = (studying ? previewHair : a.tufts)[i],
        dir = i === 2 ? -1 : 1
      const target =
        0.101 * sin(2.27 * time + i) +
        0.083 * sin(time * 1.79 + 2) * dir -
        0.37 * turn +
        0.12 * h * sin(g * 2 - i) +
        0.24 * lunge -
        0.46 * hurt
      const freq = 15 - i * 1.75,
        steps = Math.ceil(dt * 90)
      for (let k = 0; k < steps; k++) {
        const step = dt / steps
        state.v += ((target - state.x) * freq * freq - 1.11 * freq * state.v) * step
        state.x += state.v * step
      }
      pose(
        groups[i],
        state.x * (i === 0 ? 0.62 : 1),
        0.28 * state.x,
        dir * (i === 0 ? 1.5 : 0.47) * state.x,
      )
    }
    if (!id) {
      pose('tie', -0.8 * pitch - 0.06 - 0.23 * h, 0.11 * sway, 0.1 + 0.4 * h + 0.11 * stride)
      pose(
        'tieMiddle',
        -0.22 * pitch + 0.12 * cos(q * 2) - 0.17 * h,
        0.21 * shift,
        0.07 + 0.19 * sin(g - 0.7) * h,
      )
      pose('tieTip', 0.09 * sin(4 * q) + 0.18 * shift, 0.28 * lean, -0.16 + 0.28 * stride)
    } else {
      pose('ponytail', -0.23 + 0.14 * lean + 0.18 * shift, 0.17 * stride, 0.084 * sway - 0.29 * h)
      pose('ribbons', 0.14 * lean - 0.36 * h, 0.11 * sway, 0.18 * shift + 0.1 * lean)
    }
    for (const side of [-1, 1]) {
      const l = side > 0 ? 'L' : 'R'
      plant(side, l, g, h, attack)
      const lead = (1 - side * cos(g)) * 0.5 * h
      const extension = attack + (1 - attack) * lead
      const recoil = hurt * (0.8 + side * 0.32)
      pose(
        'clavicle' + l,
        0.04 * shift,
        side * (0.08 * extension + 0.14 * recoil),
        side * (0.07 * extension + 0.19 * slump + 0.08 * h),
      )
      pose(
        'arm' + l,
        -pitch + 0.29 - 0.35 * slump + 1.16 * h - 2.39 * extension + 0.69 * attack + 0.38 * recoil,
        side * (0.03 + 0.07 * extension - 0.02 * h),
        side * (0.07 - 0.255 * slump - 0.05 * attack + 0.33 * h - 0.27 * lead + 0.21 * hurt),
      )
      pose(
        'elbow' + l,
        -0.23 - 0.08 * lean - 0.16 * h - 0.22 * (h - lead) - 0.38 * recoil,
        -0.07 * side,
        side * (0.045 + 0.03 * sway),
      )
      pose(
        'palm' + l,
        0.07 + 0.083 * sway - 0.074 * lead - 0.27 * attack,
        side * (0.23 + 0.57 * slump) + 0.13 * shift,
        -side * 0.14,
      )
      pose('thumb' + l, 0.12 + 0.06 * lean, 0.16 * side, -side * (0.02 + 0.31 * extension))
      for (let k = 0; k < 4; k++) {
        pose(
          'talon' + l + k,
          0.15 + 0.12 * sin(q * 3 + k) + 0.08 * slump - 0.27 * extension,
          0,
          side * (k - 1.5) * (0.013 + 0.235 * extension),
        )
        pose('curl' + l + k, 0.28 + 0.12 * sin(q * 3.5 + k) + 0.14 * slump - 0.22 * extension)
      }
    }
    sync()
  }
  function studyPose(options, time, dt) {
    animate(dt, time, false, options)
    // Three pose keys from the lower reaction row, for inspection only.
    // The live encounter hands the current pose to Rapier instead.
    const key = options.drop
    if (!key) return
    const prone = key === 3,
      bowed = key === 2
    pelvis.position.set(0, prone ? 0.17 : 0.425, 0)
    pose('hips', prone ? 1.54 : 0)
    pose('spine', bowed ? 0.27 : prone ? 0 : -0.08)
    pose('ribs', bowed ? 0.35 : prone ? 0 : -0.12)
    pose('chest', bowed ? 0.37 : prone ? 0 : -0.14)
    pose('neck', prone ? -0.12 : bowed ? 0.33 : -0.14)
    pose('upperNeck', 0)
    pose('head', prone ? -0.16 : bowed ? 0.17 : -0.12, prone ? 0.71 : 0.12, 0.11)
    for (const [side, l] of [
      [1, 'L'],
      [-1, 'R'],
    ]) {
      pose('leg' + l, prone ? 0.12 : -0.56, 0, side * 0.285)
      pose('knee' + l, prone ? 0.06 : 2.24)
      pose('boot' + l, prone ? 0.3 : 0.58)
      if (id) pose('hem' + l, prone ? 0 : -0.31, 0, side * 0.12)
      pose('arm' + l, prone ? -2.55 : bowed ? -0.9 : 0.35, 0, side * (prone ? 0.91 : 0.39))
      pose(
        'elbow' + l,
        prone ? -0.57 : bowed ? (side === 1 ? -1.07 : -0.27) : -2.05,
        side * (bowed ? 0.15 : 0.42),
        side * (prone ? -1 : bowed ? (side === 1 ? -1.25 : -0.54) : 0.53),
      )
      pose('palm' + l, prone ? 0.14 : 0)
    }
    sync()
  }
  function sync() {
    flash.value = a.flash
    root.updateMatrixWorld(true)
    for (const part of parts) part.skeleton.update()
  }
  function settle(elapsed, center) {
    a.fall = elapsed
    a.flash = max(0, 1 - elapsed * 8)
    const relax = ease(elapsed / 0.34)
    for (const l of ['L', 'R']) {
      joints['eye' + l].child.scale.set(1 - 0.28 * relax, 1 - 0.96 * relax, 1 - 0.93 * relax)
      pose('upperLid' + l, 0.54 * relax)
      pose('lowerLid' + l, -0.41 * relax)
    }
    if (!id) pose('tie', -0.18 * (1 - relax), 0.14, 0.3 * relax)
    sync()
  }
  function tick(dt, player, sim, move, play, harm) {
    if (!a.hp) return
    a.time += dt
    vec.copy(player).setY(1.51)
    faceFrame.worldToLocal(vec)
    const follow = 1 - Math.exp(-dt * 14)
    a.gazeX = T.MathUtils.lerp(a.gazeX, T.MathUtils.clamp(atan2(vec.x, vec.z), -0.19, 0.19), follow)
    a.gazeY = T.MathUtils.lerp(
      a.gazeY,
      T.MathUtils.clamp(atan2(0.164 - vec.y, Math.hypot(vec.x, vec.z)), -0.088, 0.088),
      follow,
    )
    pursue(a, dt, player, sim, move, play, harm)
    animate(dt)
  }
  function hit(ray) {
    if (!a.hp) return
    // Reject the empty space between the fingers. Test the animated skin
    // itself instead of an always-facing capsule or square.
    for (const mesh of parts) mesh.computeBoundingSphere()
    const p = ray.intersectObjects(parts, false)[0]
    if (!p) return
    vec.copy(p.point)
    faceFrame.worldToLocal(vec)
    const head = vec.length() < 0.35 && vec.y > 0.005 && abs(vec.x) < 0.155 && abs(vec.z) < 0.198
    const side = T.MathUtils.clamp(root.worldToLocal(vec.copy(p.point)).x / 0.175, -1, 1)
    return { a, distance: p.distance, head, side, point: p.point }
  }
  const a = { root, body, id, joints, reset, tick, hit, inspect, studyPose, resetStudy, settle }
  reset()
  return a
}
