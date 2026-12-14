import * as T from 'three'

// Solve both arms against one moving frame in world space. The study is
// rendered at 5x scale and the co-op bodies at 1x. No bone is stretched.
const V = T.Vector3, Q = T.Quaternion
const up = new V(0, 1, 0), x = new V(1, 0, 0)
const flip = new Q().setFromAxisAngle(up, Math.PI)

export function pairedPose(asset, poses) {
  const bone = name => asset.getObjectByName(name)
  const spine = bone('Spine1'), chest = bone('Spine2'), neck = bone('Neck')
  const center = new V(), reach = new V(), pole = new V(), axis = new V()
  const frame = new Q(), inverse = new Q(), q = new Q(), turn = new Q()
  const left = limb('Left'), right = limb('Right')

  function limb(side) {
    const wrist = bone(side + 'Hand'), fore = wrist.parent, arm = fore.parent
    const anchors = poses.map(({ arms }) => {
      if (!arms[side]) return
      const a = arms[side]
      return {
        position: new V().fromArray(a.position),
        wrist: new Q().fromArray(a.rotation),
        sleeve: new Q().fromArray(a.sleeve),
      }
    })
    return { arm, fore, wrist, anchors, start: new V(), end: new V() }
  }

  function setWorld(joint, rotation) {
    joint.parent.getWorldQuaternion(inverse).invert()
    joint.quaternion.multiplyQuaternions(inverse, rotation)
  }
  function rotate(joint, axis, angle) {
    joint.getWorldQuaternion(q).premultiply(turn.setFromAxisAngle(axis, angle))
    setWorld(joint, q)
  }
  function align(joint, direction, rotation) {
    axis.set(0, 1, 0).applyQuaternion(rotation)
    rotation.premultiply(turn.setFromUnitVectors(axis, direction))
    setWorld(joint, rotation)
  }

  function solve(limb, index, scale, elbow) {
    const { arm, fore, wrist, start, end, anchors } = limb
    const a = fore.position.length() * scale, b = wrist.position.length() * scale
    const d = end.distanceTo(start)
    const along = (d*d + a*a - b*b) / (2*d)
    const bend = Math.sqrt(Math.max(0, a*a - along*along))
    reach.subVectors(end, start).normalize()
    pole.set(elbow, -1, .08).applyQuaternion(frame)
    pole.addScaledVector(reach, -pole.dot(reach)).normalize()
    pole.multiplyScalar(bend).addScaledVector(reach, along)
    // Keep the sleeve roll from the fitted Blender study while swinging
    // its elbow. The animated shoulder supplies the jacket's upper folds.
    reach.subVectors(end, start).sub(pole).normalize()
    align(arm, pole.normalize(), arm.getWorldQuaternion(q))
    const anchor = anchors[index]
    align(fore, reach, q.multiplyQuaternions(frame, anchor.sleeve))
    setWorld(wrist, q.multiplyQuaternions(frame, anchor.wrist))
  }

  function place(limb, index, scale) {
    limb.end.copy(limb.anchors[index].position).multiplyScalar(scale).applyQuaternion(frame).add(center)
  }
  function raise(index, pitch, lift) {
    const wide = index === 1
    const scale = asset.scale.x
    asset.getWorldQuaternion(frame)
    // Turn the jacket slightly, preserving the clip's head direction.
    left.arm.getWorldPosition(left.start)
    right.arm.getWorldPosition(right.start)
    axis.subVectors(left.start, right.start).applyQuaternion(inverse.copy(frame).invert())
    const twist = Math.atan2(axis.z, axis.x) - (wide ? .48 : .54)
    rotate(spine, up, twist * .45)
    rotate(chest, up, twist * .55)
    rotate(neck, up, -twist)
    // Let the shoulders follow the camera so the hands don't fold into
    // the chest during a steep turn. The face follows the remaining arc.
    axis.copy(x).applyQuaternion(frame)
    rotate(spine, axis, -.28 * pitch)
    rotate(chest, axis, -.38 * pitch)
    rotate(neck, axis, -.34 * pitch)
    left.arm.getWorldPosition(left.start)
    right.arm.getWorldPosition(right.start)
    frame.multiply(flip).multiply(turn.setFromAxisAngle(x, pitch + lift))
    center.set(.132 + .018 * pitch * pitch, wide ? -.106 : -.092, (wide ? -.263 : -.277) + lift*.09)
      .multiplyScalar(scale).applyQuaternion(frame)
      .addScaledVector(left.start, .5).addScaledVector(right.start, .5)
    place(left, index, scale)
    // Deep crouches and extreme pitch can exhaust the reach of the far
    // arm. Translate the shared frame and both contacts together.
    reach.subVectors(left.end, left.start)
    const extra = reach.length() - (left.fore.position.length() + left.wrist.position.length() - .014) * scale
    if (extra > 0) {
      center.addScaledVector(reach.normalize(), -extra)
      place(left, index, scale)
    }
    place(right, index, scale)
    solve(left, index, scale, -.48)
    solve(right, index, scale, wide ? .91 : .76)
  }
  return { raise, joints: [spine, chest, neck, left.arm, left.fore, left.wrist] }
}
