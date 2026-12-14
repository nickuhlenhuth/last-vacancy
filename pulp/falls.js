import * as T from 'three'
import R from '@dimforge/rapier3d-compat'

const V = T.Vector3,
  Q = T.Quaternion
const up = new V(0, 1, 0),
  zero = new V()
const position = new V(),
  rotation = new Q(),
  deltaRotation = new Q()
const fixed = 1 / 90

// Only defeated actors enter the physics world. All coordinates here are
// world-space metres including each actor's scale and approach angle.
export async function falls() {
  await R.init()
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = fixed
  world.numSolverIterations = 8
  const active = []
  let remainder = 0
  function build(walls, plan) {
    world.createCollider(
      R.ColliderDesc.cuboid(20, 0.2, 20).setTranslation(0, -0.2, 0).setFriction(0.89),
    )
    const edges = plan ? [
      [0, -13.33, 19, .3], [0, 11.52, 19, .3], ...plan.solids,
    ] : [
      [-10.98, 0, 0.3, 15],
      [9.01, 0, 0.3, 15],
      [0, -13.33, 12, 0.3],
      [0, 11.52, 12, 0.3],
    ]
    for (const [x, z, w, d, yaw = 0, top, base = 0] of [...walls, ...edges]) {
      const h = top ? (top-base)/2 : w > 1 && d > 1 ? 0.69 : 2
      world.createCollider(
        R.ColliderDesc.cuboid(w, h, d)
          .setTranslation(x, base+h, z)
          .setRotation(new Q().setFromAxisAngle(up, yaw)),
      )
    }
  }
  function start(a, hit, dir) {
    const pieces = []
    const scale = a.root.scale.x
    const bone = (name) => a.joints[name].child
    const point = (name) => bone(name).getWorldPosition(new V())
    // Imported skeletons have pre-bent limbs. Infer their current bend
    // from three world positions, including the rotation in the bind pose.
    function bendAngle(upper, joint, lower) {
      const pivot = point(joint)
      return point(upper).sub(pivot).negate().angleTo(point(lower).sub(pivot))
    }
    const right = new V(1, 0, 0).applyQuaternion(a.root.quaternion)
    // Each body starts with identity rotation at the bone pivot. Its local
    // collider follows the angled segment of the exact pose we interrupted.
    function segment(name, end, radius, mass, parent, limits, offset = 0) {
      const node = bone(name)
      const origin = point(name)
      const delta = end.clone().sub(origin)
      const startRot = node.getWorldQuaternion(new Q())
      const rigid = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(...origin.toArray())
          .setLinearDamping(0.19)
          .setAngularDamping(2.65),
      )
      const mid = delta.clone().multiplyScalar(0.5 + offset)
      const length = Math.max(0.005, 0.5 * delta.length() - radius * scale * 0.63)
      world.createCollider(
        R.ColliderDesc.capsule(length, radius * scale)
          .setTranslation(...mid.toArray())
          .setMass(mass)
          .setFriction(0.84)
          .setRotation(new Q().setFromUnitVectors(up, delta.normalize())),
        rigid,
      )
      if (parent) {
        const pivot = origin.clone().sub(parent.origin)
        const joint = world.createImpulseJoint(
          limits ? R.JointData.revolute(pivot, zero, right) : R.JointData.spherical(pivot, zero),
          parent.rigid,
          rigid,
          true,
        )
        joint.setContactsEnabled(false)
        if (limits) {
          joint.setLimits(...limits)
          joint.configureMotorVelocity(0, 3.1)
        }
      }
      const piece = { origin, startRot, node, rigid }
      pieces.push(piece)
      return piece
    }
    const pelvis = segment('hips', point('chest'), 0.139, 17, null, null, -0.17)
    const spine = segment('chest', point('neck'), 0.142, 20, pelvis, [-0.5, 0.39])
    segment(
      'head',
      bone('faceFrame').localToWorld(new V(0, 0.221, 0.015)),
      0.117,
      5,
      spine,
      [-0.39, 0.51],
      0.09,
    )
    for (const l of ['L', 'R']) {
      const arm = segment('arm' + l, point('elbow' + l), 0.069, 2.7, spine)
      const tip = point('palm' + l).lerp(point('talon' + l + '1'), 1.32)
      const flex = a.mixamo
        ? bendAngle('arm' + l, 'elbow' + l, 'palm' + l)
        : bone('elbow' + l).quaternion.angleTo(a.joints['elbow' + l].base)
      segment('elbow' + l, tip, 0.055, 2, arm, [-2.3 + flex, flex])
      const femur = point('knee' + l)
        .sub(point('leg' + l))
        .applyQuaternion(a.root.quaternion.clone().invert())
      const pitch = -Math.atan2(femur.z, -femur.y)
      const thigh = segment('leg' + l, point('knee' + l), 0.091, 7.3, pelvis, [
        -1.51 - pitch,
        0.29 - pitch,
      ])
      const bend = a.mixamo
        ? bendAngle('leg' + l, 'knee' + l, 'boot' + l)
        : bone('knee' + l).quaternion.angleTo(a.joints['knee' + l].base)
      const shin = segment('knee' + l, point('boot' + l), 0.074, 4, thigh, [
        -bend - 0.112,
        2.14 - bend,
      ])
      const sole = (
        a.mixamo
          ? point('boot' + l).lerp(point('toe' + l), 0.82)
          : bone('boot' + l).localToWorld(new V(0, -0.038, 0.074))
      ).sub(shin.origin)
      world.createCollider(
        R.ColliderDesc.ball(0.073 * scale)
          .setTranslation(...sole.toArray())
          .setMass(1)
          .setFriction(0.48),
        shin.rigid,
      )
    }
    // Carry some of the approach into the fall and transfer momentum through
    // the torso. A glancing hit also turns the shoulders.
    const velocity = new V(0, 0, 0.51 * a.walk).applyQuaternion(a.root.quaternion)
    for (const { rigid } of pieces) rigid.setLinvel(velocity, true)
    const push = dir
      .clone()
      .setY(0.05)
      .normalize()
      .multiplyScalar(hit.head ? 58 : 44)
    const strike = point('neck').lerp(hit.point, 0.34)
    strike.y = Math.max(point('chest').y, strike.y)
    spine.rigid.applyImpulseAtPoint(push, strike, true)
    active.push({ a, pieces, spine, elapsed: 0, landed: false })
  }
  function remove(i) {
    for (const { rigid } of active[i].pieces) world.removeRigidBody(rigid)
    active.splice(i, 1)
  }
  function reset() {
    while (active.length) remove(0)
    remainder = 0
  }
  function retire(actor) {
    const i = active.findIndex(fall => fall.a === actor)
    if (i >= 0) remove(i)
  }
  function tick(dt, play) {
    if (!active.length) return
    remainder += dt
    while (remainder >= fixed) {
      world.step()
      remainder -= fixed
    }
    for (let i = active.length - 1; i >= 0; i--) {
      const fall = active[i]
      const { a, pieces, spine } = fall
      fall.elapsed += dt
      // Restore local rotations down the hierarchy. The skinned mesh always
      // uses the original bone lengths, even during a heavy landing.
      for (const { rigid, node, startRot } of pieces) {
        if (node === pieces[0].node)
          node.position.copy(node.parent.worldToLocal(position.copy(rigid.translation())))
        node.parent.getWorldQuaternion(rotation).invert()
        node.quaternion
          .copy(rotation)
          .multiply(deltaRotation.copy(rigid.rotation()))
          .multiply(startRot)
          .normalize()
      }
      const chest = spine.rigid.worldCom()
      if (!fall.landed && chest.y < a.body.y + 0.29) {
        fall.landed = true
        play('fall')
      }
      a.settle(fall.elapsed, position.copy(chest).lerp(pieces[0].rigid.translation(), 0.5))
      // Retire the simulation after the landing. Keep the last skinned pose.
      if (fall.elapsed > 3.5 || (fall.elapsed > 1 && pieces.every((p) => p.rigid.isSleeping())))
        remove(i)
    }
  }
  return { build, start, tick, reset, retire }
}
