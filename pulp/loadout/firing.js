import * as T from 'three'
import { brass, flare } from '../study/effects.js'

export const cellTime = 18 / 60
export const brassTime = 1.5 / 60

// Sample the Blender actions by elapsed game time. The study can seek in
// either direction and gameplay can pause on any frame of the same curve.
export function sampler(clips, name, target) {
  const clip = clips.find((c) => c.name === name)
  const rows = clip.tracks.map((track) => ({
    value: target[track.name.split('.').pop()],
    sample: track.createInterpolant(),
  }))
  return (t) => {
    for (const row of rows) row.value.fromArray(row.sample.evaluate(t))
  }
}

export function motion(props, clips, pistolClips) {
  const kick = new T.Object3D()
  const reset = () => {
    kick.position.set(0, 0, 0)
    kick.quaternion.identity()
  }
  const actions = props.slice(0, 3).map((prop, i) => {
    if (!i) {
      const tracks = ['Slide', 'Hammer'].map((name) =>
        sampler(pistolClips, 'Fire_' + name, prop.getObjectByName(name)),
      )
      return (age) => {
        for (const play of tracks) play(age)
      }
    }
    const accent = prop.getObjectByName('Accent' + prop.name)
    const play = sampler(clips, 'Fire_Kick' + prop.name, kick)
    const surface = sampler(clips, 'Fire_' + accent.name, accent)
    return (age) => {
      play(age)
      surface(age)
    }
  })
  const panel = props[1].getObjectByName('AccentShotgun')
  return (index, age) => {
    reset()
    panel.quaternion.identity()
    actions[index]?.(age)
    return kick
  }
}

// Play the same arc in the prop inspector and in the camera's foreground
// layer. The inspector uses the unscaled Blender artwork.
export function tumbleCell(cell, origin, t, aspect, id, scale) {
  const wide = T.MathUtils.smoothstep(aspect, .44, 1.65)
  const units = scale / .0178
  cell.position.copy(origin)
  cell.position.x += units * t * (.16 + .84 * wide + .05 * Math.sin(3 * id))
  cell.position.y += units * t * (1.68 - 4.9 * t)
  cell.position.z += units * t * .21
  cell.rotation.set(.35 + 18*t, .64 - 13*t, 1.2 + 7*t, 'YXZ')
  cell.scale.setScalar(scale)
}

// One pool per foreground. Each piece keeps the transform it had at release,
// even when the next shot starts or the player is already reloading.
export function rifleCases(scene, rifle, scale = 1) {
  const pool = Array.from({ length: 4 }, (_, i) => {
    const mesh = i ? rifle.brass.clone() : rifle.brass
    mesh.visible = false
    mesh.scale.setScalar(scale)
    scene.add(mesh)
    return { mesh, start: new T.Vector3(), turn: new T.Quaternion() }
  })
  const axis = new T.Vector3()
  const spin = new T.Quaternion()
  const marker = rifle.origin.clone().multiplyScalar(scale).add(rifle.prop.position)
  function update(times, count, clock, frame, aspect) {
    const wide = T.MathUtils.smoothstep(aspect,.45,1.65)
    for (let j=0; j<pool.length; j++) {
      const id = times?.at(-1-j)
      const number = count - j
      const piece = pool[(number + pool.length) % pool.length]
      const { mesh, start, turn } = piece
      const t = clock - id - brassTime
      mesh.visible = id !== undefined && t >= -1e-6 && t < .4
      if (!mesh.visible) continue
      if (piece.time !== id || Math.abs(t) < 1e-6) {
        piece.time = id
        start.copy(marker).applyQuaternion(frame.quaternion).add(frame.position)
        turn.copy(frame.quaternion)
      }
      // More depth on narrow screens. The high point stays above the teal
      // silhouette while the long side turns across the light.
      const phase = number * 2.4
      const u = scale / .0178 * Math.max(0,t)
      mesh.position.copy(start)
      mesh.position.x += u * (.079 + wide * (.99 + .115 * Math.cos(phase)))
      mesh.position.y += u * (1.67 + .16 * Math.sin(phase) - (7.4-2.4*wide)*t)
      mesh.position.z -= u * (.78 - .63 * wide + .08 * Math.cos(phase))
      axis.set(-.77, .61, .39*Math.sin(phase)).normalize()
      mesh.quaternion.multiplyQuaternions(spin.setFromAxisAngle(axis, (.29 + t * (24 + 4*Math.cos(phase)))),turn)
      mesh.rotateZ(t * 19)
    }
  }
  return { update, pool }
}

// The comic star and tumbling highlights are the same dimensional art as
// the pistol study. Use the foreground camera, independent of player look.
export function accents(print, scene, study, slots, cell, rifle) {
  const burst = flare(print)
  const first = brass(print)
  const cases = [first, first.clone(), first.clone(), first.clone()]
  scene.add(burst, ...cases, cell)
  const origin = new T.Vector3()
  cell.visible = false
  const q = new T.Quaternion()
  const spin = new T.Euler()
  const point = new T.Vector3()
  const scale = 0.0178
  const eject = rifleCases(scene,rifle,scale)
  let history
  rifle.pool = eject.pool
  if (!study)
    for (const object of [burst, first, cell, rifle.brass])
      object.traverse((child) => {
        if (child.material)
          child.material.fragmentShader = child.material.fragmentShader.replace(
            'layout(location=1) out vec4 surface;',
            'vec4 surface;',
          )
      })
  return (g, frame, ages, aspect) => {
    const i = g.slot
    // Each round starts a new shot history at clock zero. Identical shot
    // times must not reuse a launch pose from a previous round or viewport.
    if (!study && history !== g.fireTimes) {
      history = g.fireTimes
      for (const piece of eject.pool) piece.time = undefined
    }
    eject.update(i === 2 ? g.fireTimes : null, g.shots || 0, g.clock, frame, aspect)
    burst.visible = i < 3 && ages[0] < 0.072
    if (burst.visible) {
      burst.position
        .fromArray(slots[i].tip)
        .multiplyScalar(scale)
        .add(point.set(-0.0035, 0.066, -0.048))
        .applyQuaternion(frame.quaternion)
        .add(frame.position)
      burst.quaternion.copy(frame.quaternion)
      burst.rotateZ((g.shots || 0) * 2.4 + ages[0] * 12)
      burst.scale.setScalar(scale * (i === 1 ? 2.4 : 1.75) * (1 - ages[0] / 0.073))
    }
    // The red spent cell is a separate foreground effect. The shot spacing
    // always exceeds its flight time, so just one mesh is needed.
    const flight = ages[0] - cellTime
    cell.visible = i === 1 && flight >= -1e-6 && flight < .46
    if (cell.visible) {
      const id = g.fireTimes.at(-1)
      if (cell.userData.launch !== id || (study && Math.abs(flight) < 1e-6)) {
        cell.userData.launch = id
        origin.set(.004,.111,-.119).applyQuaternion(frame.quaternion).add(frame.position)
      }
      tumbleCell(cell, origin, Math.max(0, flight), aspect, id, scale)
    }
    for (let j = 0; j < cases.length; j++) {
      const obj = cases[((g.shots || 0) + cases.length - j) % cases.length]
      const t = ages[j] - 0.075
      obj.visible = i === 0 && t >= 0 && t < 0.39
      if (!obj.visible) continue
      // Preserve each launch transform in play. A scrubbed study frame
      // can also reconstruct the arc without playing from the start.
      const id = g.clock - ages[j]
      if (study || obj.userData.launch !== id) {
        obj.userData.launch = id
        obj.userData.at ??= new T.Vector3()
        obj.userData.at
          .set(0.023, 0.102, -0.062)
          .applyQuaternion(frame.quaternion)
          .add(frame.position)
      }
      const phase = 5 * id
      obj.position.copy(obj.userData.at)
      obj.position.x += t * (1.46 + 0.16 * Math.sin(phase))
      obj.position.y += t * (0.92 + 0.14 * Math.cos(phase) - 4.9 * t)
      obj.position.z += 0.35 * t
      obj.quaternion.copy(q.setFromEuler(spin.set(1.3 - 18 * t, 13 * t, phase + 27 * t, 'YXZ')))
      obj.scale.setScalar(scale * 1.35)
    }
  }
}
