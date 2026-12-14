import * as T from 'three'
import { survivorSteps } from './stride.js'
import { advance } from '../traversal.js'
import { traversalPose } from '../traversal-pose.js'
import { kneeling } from '../nick/kneel.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { animateNick } from '../nick/model.js'
import { sidearm } from '../nick/carry.js'
import { teammateCarry } from '../nick/teammate.js'
import { u } from '../render.js'
import { playTeammateStep, playShot } from '../../src/audio.js'
import { decal } from '../geometry.js'
import { star } from '../../src/paint.js'

const V = T.Vector3
const Q = T.Quaternion

export async function partner(scene, print, player, actors, nav, actions, rigs) {
  // The survivors share the bind pose, joint order and clips. Keep one
  // independent set of bones for the partner and swap skins at check-in.
  const skins = rigs.map(rig => rig.asset.getObjectByProperty('isSkinnedMesh', true))
  const asset = clone(rigs[0].asset)
  const skin = asset.getObjectByProperty('isSkinnedMesh', true)
  asset.scale.setScalar(1)
  const attachment = teammateCarry(asset, [await sidearm(print)])
  const model = animateNick(asset, rigs[0].animations, asset, attachment)
  const pose = kneeling(asset)
  let lowered = 0
  scene.add(asset)
  // The body materials are already prepared by survivorBody.
  attachment.accessory.traverse((o) => {
    if (o.isMesh)
      o.material.fragmentShader = o.material.fragmentShader.replace(
        'layout(location=1) out vec4 surface;',
        'vec4 surface;',
      )
  })
  const shadow = new V()
  u.shadowPositions.value.push(shadow)
  const steps = survivorSteps(asset)
  const crossing = traversalPose(asset)
  const body = asset.position
  const state = { body }
  const ray = new T.Ray(),
    aim = new V(),
    old = new V(),
    direction = new V()
  const light = new T.Sprite(
    new T.SpriteMaterial({
      map: decal(128, 128, (c) => {
        star(c, 64, 64, 63, '#ff7e1c', '#180e1a')
        star(c, 64, 64, 42, '#fff3a2')
      }),
      depthWrite: false,
    }),
  )
  scene.add(light)
  light.scale.setScalar(0.44)
  const arm = asset.getObjectByName('RightArm')
  const forearm = asset.getObjectByName('RightForeArm')
  const hand = attachment.wrist
  const { head, anchor } = model
  const neck = asset.getObjectByName('Neck')
  const saved = [anchor, neck, head].map((bone) => ({
    bone,
    q: bone.quaternion.clone(),
  }))
  const origin = new V(),
    desired = new V(),
    axis = new V()
  const parent = new Q(),
    delta = new Q()
  function point(bone, localAxis, worldDirection, weight) {
    bone.parent.getWorldQuaternion(parent).invert()
    axis.copy(localAxis).normalize().applyQuaternion(bone.quaternion)
    desired.copy(worldDirection).normalize().applyQuaternion(parent)
    delta.setFromUnitVectors(axis, desired).multiply(bone.quaternion)
    bone.quaternion.slerp(delta, weight)
  }
  const forward = new V(0, 0, -1).applyQuaternion(attachment.shell.quaternion)
  // Both portraits face forward in the bind pose.
  const sight = new V(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Q()).invert())
  const gaze = new V(),
    goal = new V(),
    bearing = new V()
  function faceTarget(weight) {
    head.getWorldPosition(origin)
    direction.subVectors(aim, origin).normalize()
    // Share the turn along the spine so the collar stays below the jaw.
    for (const [bone, share] of turns) {
      head.getWorldQuaternion(delta)
      bone.getWorldQuaternion(parent).invert()
      gaze.copy(sight).applyQuaternion(delta).applyQuaternion(parent)
      point(bone, gaze, direction, weight * share)
    }
    head.getWorldPosition(origin)
    direction.subVectors(aim, origin).normalize()
    point(head, sight, direction, weight)
    return gaze.copy(sight).applyQuaternion(head.getWorldQuaternion(delta)).dot(direction)
  }
  const turns = [
    [anchor, 0.19],
    [neck, 0.44],
  ]
  let focus, flash, cooldown, shield, target, following, burst, hold
  function provision() {
    if (!state.hp) return
    if (state.cash >= 80 && !state.quick) {
      state.cash -= 80
      state.quick = true
    }
    if (state.cash >= 100 && !state.armor) {
      state.cash -= 100
      state.armor = true
      state.hp += 40
    }
  }
  function reset(role) {
    crossing.restore()
    state.traversal = null
    pose.restore()
    steps.restore()
    lowered = 0
    const look = skins[role]
    skin.geometry = look.geometry
    skin.material = look.material
    skin.name = look.name
    Object.assign(state, {
      hp: 100,
      dead: false,
      kills: 0,
      shots: 0,
      cash: 0,
      scooped: 0,
      quick: false,
      armor: false,
      minGaze: 1,
      minAim: 1,
    })
    for (const { bone, q } of saved) bone.quaternion.copy(q)
    burst = hold = 0
    body.set(1.55, 0, 4.14)
    asset.rotation.y = -0.48
    focus = flash = shield = 0
    asset.visible = true
    cooldown = 0
    following = light.visible = false
    target = null
    model.equipped = true
    model.play('Idle', false)
    model.seek(0.37)
    for (const { bone, q } of saved) q.copy(bone.quaternion)
    shadow.copy(body)
  }
  function hurt(damage) {
    if (shield > 0 || !state.hp) return
    shield = 0.87
    state.hp = Math.max(0, state.hp - damage)
    if (!state.hp) focus = flash = hold = 0
  }
  function revive() {
    state.hp = 60
    shield = 2
  }
  function tick(dt, phase, yaw, drops, aid) {
    if (state.dead) {
      light.visible = asset.visible = false
      shadow.set(100,0,100)
      return
    }
    crossing.restore()
    pose.restore()
    steps.restore()
    const rescuing = aid.target === 'player'
    const kneel = !state.hp || (rescuing && aid.near)
    lowered = T.MathUtils.clamp(lowered + dt * (kneel ? 2.9 : -2.6), 0, 1)
    if (rescuing || !state.hp) focus = flash = hold = 0
    const fighting = phase === 'horde'
    hold -= dt
    shield -= dt
    cooldown -= dt
    flash -= dt
    const distance = body.distanceTo(player)
    const separated = distance > 4.1 || !nav.direct(body, player)
    if (separated || distance < 1.23) following = true
    else if (distance > 1.8 && distance < 2.75) following = false
    old.copy(body)
    // Step out of the player's view cone, even if our following distance
    // is already comfortable. Use the same solid boundaries as pursuit.
    const dx = body.x - player.x,
      dz = body.z - player.z
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const across = dx * c - dz * s
    const ahead = -dx * s - dz * c
    const blocking = state.hp && !separated && ahead > 0 && ahead < 3.9 && Math.abs(across) < 0.8
    // Sweep nearby bills between attacks. Use the same walkable space as
    // the player, and return before the next pack arrives.
    let scavenging = false
    if (phase === 'break' && drops && state.hp && hold <= 0) {
      let nearest = 100
      for (const d of drops) {
        const p = d.sprite.position
        const range = body.distanceToSquared(p)
        if (!d.sprite.visible || range >= nearest || p.distanceToSquared(player) > 121) continue
        if (Math.abs(d.base-body.y) > 1.3) continue
        goal.set(p.x, d.base, p.z)
        nearest = range
        scavenging = true
      }
    }
    if (state.traversal) {
      advance(state,body,dt,()=>playTeammateStep(body))
    } else if (rescuing) {
      if (!aid.near) nav.chase(state, dt*4.45, player)
    } else if (scavenging) {
      nav.chase(state, dt * 3.65, goal)
    } else if (blocking) {
      const side = across < 0 ? -1 : 1
      body.x += side * c * dt * 2.15
      body.z -= side * s * dt * 2.15
      nav.constrain(body, state)
    } else if (following && state.hp) {
      if (!separated && distance < 1.8) {
        direction.subVectors(body, player).setY(0).normalize()
        if (!direction.lengthSq()) direction.x = 1
        body.addScaledVector(direction, dt * 2.3)
        nav.constrain(body, state)
      } else nav.chase(state, dt * (distance > 4 ? 4.45 : 1.65), player)
    }
    if (state.traversal) {
      focus = flash = hold = 0
      light.visible = false
      target = null
      asset.rotation.y = state.traversal.yaw
      for (const { bone, q } of saved) bone.quaternion.copy(q)
      model.equipped = false
      model.play('Idle')
      model.update(dt)
      for (const { bone, q } of saved) q.copy(bone.quaternion)
      crossing.apply(state.traversal)
      shadow.copy(body)
      asset.visible = distance > .8
      return
    }
    const speed = Math.min(4.45, Math.hypot(old.x-body.x,old.z-body.z) / Math.max(0.0001, dt))
    const moving = speed > 0.3
    let best = 16
    const previous = target
    if (hold <= 0) target = null
    ray.origin.copy(body).y += 1.34
    if (!rescuing && !lowered && hold <= 0 && fighting && state.hp)
      for (const a of actors) {
        if (!a.hp || a.delay > 0) continue
        const d = a.body.distanceTo(body)
        if (d > 16) continue
        // Prefer finishing a wounded target unless a much closer one breaks through.
        const danger = a.body.distanceTo(player)
        const score =
          Math.min(d, danger * 1.1) *
          (a === previous ? 0.52 : 1) *
          (danger < 2.6 ? 0.55 : 1) *
          (a.swing ? 0.65 : 1)
        if (score >= best) continue
        a.joints.chest.child.getWorldPosition(desired)
        ray.direction.subVectors(desired, ray.origin).normalize()
        if (nav.cover(ray) < ray.origin.distanceTo(desired)) continue
        target = a
        aim.copy(desired)
        best = score
      }
    const tracking = !!state.hp && (!!target || hold > 0)
    if (tracking) direction.subVectors(aim, body)
    else if (moving) direction.subVectors(body, old)
    else direction.subVectors(player, body)
    const angle = Math.atan2(direction.x, direction.z) - asset.rotation.y
    const error = Math.atan2(Math.sin(angle), Math.cos(angle))
    if (state.hp) asset.rotation.y += T.MathUtils.clamp(error, -dt * 8, dt * 8)
    const ready = tracking && Math.abs(error) < 0.32
    focus = T.MathUtils.damp(focus, ready ? 1 : 0, 17, dt)
    if (focus > 0.995) focus = 1
    for (const { bone, q } of saved) bone.quaternion.copy(q)
    model.equipped = !lowered && !rescuing
    model.play(lowered || !moving ? 'Idle' : speed > 2.5 ? 'Run' : 'Walk')
    const pace = speed > 2.5 ? 2.09 : 1.097
    const foot = Math.floor(2 * model.phase)
    model.update(lowered ? dt * .72 : moving ? (dt * speed * model.duration) / pace : dt)
    if (moving && !lowered && Math.floor(2 * model.phase) !== foot)
      playTeammateStep(body, speed > 2.5 ? 1 : 0)
    for (const { bone, q } of saved) q.copy(bone.quaternion)
    if (!lowered) steps.apply()
    pose.apply(lowered,rescuing)
    if (!lowered) crossing.apply(null)
    if (focus > 0.01) {
      // Retain the previous contact through the flash. During a large turn
      // lower the arm instead of reaching behind the character.
      if (!ready)
        aim
          .copy(body)
          .add(
            bearing
              .set(Math.sin(asset.rotation.y), 0.62, Math.cos(asset.rotation.y))
              .multiplyScalar(2),
          )
      const alignment = faceTarget(focus)
      arm.getWorldPosition(origin)
      direction.subVectors(aim, origin).normalize()
      desired.copy(direction)
      desired.y -= 0.39
      point(arm, forearm.position, desired, focus)
      forearm.getWorldPosition(origin)
      direction.subVectors(aim, origin).normalize()
      direction.y += 0.2
      point(forearm, hand.position, direction, focus)
      hand.getWorldPosition(origin)
      direction.subVectors(aim, origin).normalize()
      direction.y += Math.max(0, flash) * 1.7
      attachment.orient(direction, focus)
      if (target && target.hp && ready && alignment > 0.998 && focus > 0.96 && cooldown <= 0) {
        // The full-body hand has an offset pivot. Re-evaluate it after
        // rotating the wrist so the flash stays aligned even up close.
        for (let pass = 0; pass < 2; pass++) {
          attachment.accessory.localToWorld(ray.origin.set(0, 2.14, -8.42))
          direction.subVectors(aim, ray.origin).normalize()
          attachment.orient(direction)
        }
        attachment.accessory.localToWorld(ray.origin.set(0, 2.14, -8.42))
        ray.direction.subVectors(aim, ray.origin).normalize()
        const aimDot = axis
          .copy(forward)
          .applyQuaternion(hand.getWorldQuaternion(delta))
          .dot(ray.direction)
        if (aimDot > 0.995 && nav.cover(ray) >= ray.origin.distanceTo(aim)) {
          state.shots++
          state.minGaze = Math.min(state.minGaze, alignment)
          state.minAim = Math.min(state.minAim, aimDot)
          flash = 0.095
          hold = 0.13
          cooldown = ++burst % 4 ? 0.43 : state.quick ? 0.65 : 0.98
          actions.assist(target, aim, ray.direction)
          playShot(0, ray.origin, 0)
        }
      }
    }
    light.visible = flash > 0
    if (light.visible) attachment.accessory.localToWorld(light.position.set(0, 2.14, -8.42))
    shadow.copy(body)
    asset.visible = distance > 0.8
  }
  function hide() {
    light.visible = asset.visible = false
    shadow.set(100, 0, 100)
  }
  return { state, model, reset, hide, hurt, revive, provision, tick }
}
