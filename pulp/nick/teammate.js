import * as T from 'three'
import pose from '../models/teammate-pose.json'

// Blender's Contact shape is a bind-space displacement. Share the buffers
// across both costumes, but keep each actor's influence on its own mesh.
let contact
export function prepare(mesh) {
  const g = mesh.geometry
  if (!contact) {
    const count = g.attributes.position.count
    const p = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const n = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const d = pose.edits
    for (let i = 0; i < d.length; i += 7) {
      p.setXYZ(d[i], d[i+1] / 1e6, d[i+2] / 1e6, d[i+3] / 1e6)
      n.setXYZ(d[i], d[i+4] / 1e4, d[i+5] / 1e4, d[i+6] / 1e4)
    }
    p.name = n.name = 'Contact'
    contact = { position: [p], normal: [n] }
  }
  g.morphTargetsRelative = true
  g.morphAttributes = contact
  mesh.updateMorphTargets()
}

// The hand study was posed around an object at the origin. Its inverse
// wrist transform places that whole frame under the animated full-body hand.
export function teammateCarry(asset, props) {
  const skin = asset.getObjectByProperty('isSkinnedMesh', true)
  const wrist = asset.getObjectByName('RightHand')
  const forearm = wrist.parent, arm = forearm.parent
  const shell = new T.Group()
  shell.name = 'Carry'
  shell.position.fromArray(pose.offset)
  shell.quaternion.fromArray(pose.rotation)
  shell.add(...props)
  shell.visible = false
  const fingers = Object.entries(pose.fingers).map(([name, q]) =>
    [asset.getObjectByName(name), new T.Quaternion().fromArray(q)])
  const saved = [arm, forearm, wrist, ...fingers.map(([b]) => b)].map(b => [b, b.quaternion.clone()])
  const animatedWrist = saved.find(([bone]) => bone === wrist)[1]
  function restore() {
    if (shell.visible) for (const [bone, q] of saved) bone.quaternion.copy(q)
  }
  function apply(on) {
    if (on !== shell.visible) {
      if (on) wrist.add(shell)
      else shell.removeFromParent()
      shell.visible = on
    }
    skin.morphTargetInfluences[0] = Number(on)
    if (!on) return
    for (const [bone, q] of saved) q.copy(bone.quaternion)
    for (const [bone, q] of fingers) bone.quaternion.copy(q)
  }

  const back = new T.Vector3(), up = new T.Vector3(), right = new T.Vector3()
  const frame = new T.Matrix4(), parent = new T.Quaternion(), target = new T.Quaternion()
  const handFrame = shell.quaternion.clone().invert()
  const twist = new T.Quaternion()
  // A single direction leaves the palm free to roll with the walk clip.
  // Lock the frame to vertical and put axial rotation in the sleeve, so the
  // cuff doesn't collapse at a twisted wrist. Local +Y runs along this bone.
  function orient(direction, weight = 1) {
    back.copy(direction).normalize().negate()
    right.set(back.z, 0, -back.x)
    if (right.lengthSq() < 1e-8) right.set(-1, 0, 0).applyQuaternion(asset.quaternion)
    right.normalize()
    up.crossVectors(back, right)
    forearm.getWorldQuaternion(parent).invert()
    target.setFromRotationMatrix(frame.makeBasis(right, up, back)).multiply(handFrame).premultiply(parent)
    wrist.quaternion.slerp(target, weight)
    twist.copy(wrist.quaternion).multiply(parent.copy(animatedWrist).invert())
    twist.set(0, twist.y, 0, twist.w).normalize()
    forearm.quaternion.multiply(twist)
    wrist.quaternion.premultiply(twist.invert())
  }

  const aim = new T.Vector3(), axis = new T.Vector3()
  function facing(pitch) {
    return aim.set(0, Math.sin(pitch), Math.cos(pitch)).applyQuaternion(asset.quaternion)
  }
  function point(bone, tip, pitch) {
    bone.parent.getWorldQuaternion(parent).invert()
    facing(pitch).applyQuaternion(parent)
    axis.copy(tip.position).normalize().applyQuaternion(bone.quaternion)
    bone.quaternion.premultiply(target.setFromUnitVectors(axis, aim))
  }
  function raise(pitch, lift) {
    point(arm, forearm, pitch - .47)
    point(forearm, wrist, pitch + .16)
    orient(facing(pitch + lift))
  }
  return { shell, wrist, accessory: props[0], apply, restore, orient, raise }
}
