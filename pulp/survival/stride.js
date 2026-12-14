import * as T from 'three'
import { stairAt, deck, runLength, treads } from '../motel/layout.js'

// Extend the planted part of Shamble for sprinters, and shorten the drag
// leg's swing for a limp. Retain the clip's ankle pitch and knee plane.
const V = T.Vector3,
  Q = T.Quaternion
// Preserve the authored swing and ankle pitch. Blend across the edge of
// each tread over a boot width instead of snapping a whole leg to a riser.
function treadHeight(distance) {
  const index = T.MathUtils.clamp(distance*treads/runLength, 0, treads)
  const step = Math.floor(index)
  return (step + T.MathUtils.smoothstep(index-step, 0, .46)) * deck/treads
}

export function survivorSteps(asset) {
  const joint = name => ({ child: asset.getObjectByName(name) })
  const joints = { hips: joint('Hips') }
  for (const side of ['Left','Right']) {
    joints['leg'+side[0]] = joint(side+'UpLeg')
    joints['knee'+side[0]] = joint(side+'Leg')
    joints['boot'+side[0]] = joint(side+'Foot')
  }
  const pose = strideLayer(joints)
  const walker = { root:asset, body:asset.position, strideScale:1, stride:1, step:0 }
  return { restore:pose.restore, apply:()=>pose.apply(walker,0) }
}

export function strideLayer(joints) {
  const pelvis = joints.hips.child
  const rest = new V()
  const legs = ['L', 'R'].map((side) => {
    const bones = ['leg', 'knee', 'boot'].map((k) => joints[k + side].child)
    return { bones, pose: bones.map(() => new Q()) }
  })
  const hip = new V(),
    knee = new V(),
    foot = new V(),
    to = new V()
  const dir = new V(),
    pole = new V(),
    old = new V(),
    next = new V(),
    ahead = new V()
  const turn = new Q(),
    inverse = new Q(),
    ankle = new Q(),
    ankleTurn = new Q()
  let applied = false
  function restore() {
    if (!applied) return
    pelvis.position.copy(rest)
    for (const { bones, pose } of legs) bones.forEach((b, i) => b.quaternion.copy(pose[i]))
    applied = false
  }
  function align(bone, from, v) {
    bone.getWorldQuaternion(turn)
    bone.parent.getWorldQuaternion(inverse).invert()
    const delta = ankleTurn.setFromUnitVectors(from.normalize(), v.normalize())
    bone.quaternion.copy(inverse).multiply(delta).multiply(turn)
  }
  function apply(a, weight) {
    const stair = a.body.y > 0 && a.body.y < deck && stairAt(a.body.x,a.body.z)
    if (!stair && (!a.strideScale || a.strideScale === 1 || weight < .001)) return
    applied = true
    rest.copy(pelvis.position)
    const factor = (a.strideScale ?? 1) - 1
    const length = a.stride * 0.54 * 0.5 * a.root.scale.x * weight
    const drop = Math.max(0, factor) * length * .44 + (stair ? .055 : 0)
    ahead.set(0, 0, 1).applyQuaternion(a.root.quaternion)
    pelvis.getWorldPosition(hip)
    hip.y -= drop
    pelvis.position.copy(pelvis.parent.worldToLocal(hip))
    for (let i = 0; i < 2; i++) {
      const { bones, pose } = legs[i]
      const [upper, lower, boot] = bones
      bones.forEach((b, j) => pose[j].copy(b.quaternion))
      upper.getWorldPosition(hip)
      lower.getWorldPosition(knee)
      boot.getWorldPosition(foot)
      boot.getWorldQuaternion(ankle)
      const phase = (a.step / (2 * Math.PI) + i * 0.5) % 1
      const swing = Math.max(0, (phase - 0.54) / 0.46)
      const travel =
        phase <= 0.54 ? 1 - (2 * phase) / 0.54 : 2 * T.MathUtils.smoothstep(swing, 0, 1) - 1
      to.copy(foot).addScaledVector(ahead, factor * length * travel)
      const lift = a.gait === 'rush' ? 0.102 : i === 0 ? -0.033 : 0.014
      to.y += drop + lift * weight * Math.sin(Math.PI * swing) ** 2
      if (stair) to.y += treadHeight(stair.distance(to.z - ahead.z*.082)) - a.body.y
      const thigh = hip.distanceTo(knee),
        calf = knee.distanceTo(foot)
      dir.subVectors(to, hip)
      const reach = Math.min(dir.length(), thigh + calf - 0.0001)
      dir.normalize()
      to.copy(hip).addScaledVector(dir, reach)
      pole.subVectors(knee, hip)
      pole.addScaledVector(dir, -pole.dot(dir))
      if (pole.lengthSq() < 0.0004 || pole.dot(ahead) < 0)
        pole.copy(ahead).addScaledVector(dir, -dir.dot(ahead))
      const along = (thigh * thigh - calf * calf + reach * reach) / (2 * reach)
      next
        .copy(dir)
        .multiplyScalar(along)
        .addScaledVector(pole.normalize(), Math.sqrt(Math.max(0, thigh * thigh - along * along)))
      align(upper, old.subVectors(knee, hip), next)
      lower.getWorldPosition(knee)
      boot.getWorldPosition(foot)
      align(lower, old.subVectors(foot, knee), next.subVectors(to, knee))
      boot.quaternion.copy(lower.getWorldQuaternion(inverse).invert()).multiply(ankle)
    }
  }
  return { restore, apply }
}
