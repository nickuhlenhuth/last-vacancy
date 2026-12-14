import * as T from 'three'
import data from '../models/teammate-pose.json'
import { pairedPose } from './paired.js'

const shapes = ['Contact', 'Wide', 'Narrow']
const poses = shapes.map(key => data[key])

// Blender's Contact shape is a bind-space displacement. Share the buffers
// across both costumes, but keep each actor's influence on its own mesh.
let contact
export function prepare(mesh) {
  const g = mesh.geometry
  if (!contact) {
    const count = g.attributes.position.count
    contact = { position: [], normal: [] }
    for (const pose of poses) {
      const p = new T.BufferAttribute(new Float32Array(count * 3), 3)
      const n = new T.BufferAttribute(new Float32Array(count * 3), 3)
      const d = pose.edits
      for (let i = 0; i < d.length; i += 7) {
        p.setXYZ(d[i], d[i+1] / 1e6, d[i+2] / 1e6, d[i+3] / 1e6)
        n.setXYZ(d[i], d[i+4] / 1e4, d[i+5] / 1e4, d[i+6] / 1e4)
      }
      p.name = n.name = shapes[contact.position.length]
      contact.position.push(p)
      contact.normal.push(n)
    }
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
  shell.add(...props)
  shell.visible = false
  const paired = props.length > 2 ? pairedPose(asset, poses) : null
  const variants = (paired ? poses : [poses[0]]).map(({ fingers, arms }) => {
    const rotation = new T.Quaternion().fromArray(arms.Right.rotation).invert()
    const offset = new T.Vector3().fromArray(arms.Right.position).negate().applyQuaternion(rotation)
    const digits = Object.entries(fingers).map(([name, q]) =>
      [asset.getObjectByName(name), new T.Quaternion().fromArray(q)])
    return { rotation, offset, digits }
  })
  const joints = new Set([arm, forearm, wrist, ...(paired?.joints ?? [])])
  for (const { digits } of variants) for (const [bone] of digits) joints.add(bone)
  const saved = new Map([...joints].map(b => [b, b.quaternion.clone()]))
  const animatedWrist = saved.get(wrist)
  let index = 0, selected
  function select(slot) {
    if (slot === selected) return
    selected = slot
    index = paired && (slot === 1 || slot === 2) ? slot : 0
    shell.position.copy(variants[index].offset)
    shell.quaternion.copy(variants[index].rotation)
    props.forEach((p, i) => p.visible = slot === i)
  }
  select(0)
  function restore() {
    if (shell.visible) for (const [bone, q] of saved) bone.quaternion.copy(q)
  }
  function apply(on) {
    if (on !== shell.visible) {
      if (on) wrist.add(shell)
      else shell.removeFromParent()
      shell.visible = on
    }
    skin.morphTargetInfluences.fill(0)
    if (!on) return
    skin.morphTargetInfluences[index] = 1
    for (const [bone, q] of saved) q.copy(bone.quaternion)
    for (const [bone, q] of variants[index].digits) bone.quaternion.copy(q)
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
    if (index) return paired.raise(index, pitch, lift)
    point(arm, forearm, pitch - .47)
    point(forearm, wrist, pitch + .16)
    orient(facing(pitch + lift))
  }
  return { shell, wrist, get accessory() { return props[selected] }, select, apply, restore, orient, raise }
}
