import { survivorSteps } from './stride.js'
import { loadNick } from '../nick/model.js'
import { traversalPose, firstPersonArms } from '../traversal-pose.js'
import { headroom } from '../traversal.js'

// One body moves between check-in and the lot. The near camera continues
// using the hand meshes shared by the original player and the loadout study.
export async function survivorBody(print, world, player, variant) {
  const model = await loadNick(print, variant)
  const { asset } = model
  const skin = asset.getObjectByProperty('isSkinnedMesh', true)
  skin.material.fragmentShader = skin.material.fragmentShader.replace(
    'layout(location=1) out vec4 surface;', 'vec4 surface;',
  )
  const last = player.clone()
  const steps = survivorSteps(asset)
  const crossing = traversalPose(asset)
  let sleeves
  let airborne = false
  function start(scene, scale) {
    crossing.restore()
    if (sleeves) sleeves.visible = false
    steps.restore()
    scene.add(asset)
    asset.position.set(0, 0, 0)
    asset.rotation.set(0, 0, 0)
    asset.scale.setScalar(scale)
    model.play('Idle', false)
    model.seek(0)
    last.copy(player)
    airborne = false
  }
  function preview(scene) {
    if (asset.parent !== scene) start(scene, 5)
    skin.layers.set(0)
    return model
  }
  function place(g, dt) {
    const entering = asset.parent !== world
    if (entering) start(world, 1)
    // Layer 2 belongs to the reflection camera. The free camera can see
    // the whole frozen pose without putting the head in the player view.
    skin.layers.set(g.mode === 'frame' ? 0 : 2)
    if (sleeves) sleeves.visible = !!g.traversal && g.mode !== 'frame'
    if (!entering && g.mode !== 'playing') return
    crossing.restore()
    steps.restore()
    const distance = Math.hypot(last.x-player.x,last.z-player.z)
    last.copy(player)
    asset.position.copy(player)
    // Opening the free camera directly from check-in already reverses yaw.
    asset.rotation.y = g.yaw + (g.mode === 'frame' ? 0 : Math.PI)
    if (g.traversal) {
      sleeves ??= firstPersonArms(skin)
      asset.rotation.y = g.traversal.yaw
      model.play('Idle')
      model.update(dt)
      crossing.apply(g.traversal)
      return
    }
    if (g.height > 0) {
      model.play('Jump', false)
      model.seek(.32 + .33 * Math.max(0, Math.min(1, (3.8 - g.lift) / 7.6)))
      asset.position.y += g.height - .28 * Math.sin(Math.PI * (model.phase - .32) / .33)
      airborne = true
      return
    }
    const clip = g.duck > .5 && !headroom(player) ? 'Creep' : distance < .0001 ? 'Idle' : g.sprint > .5 ? 'Run' : 'Walk'
    model.play(clip, !airborne)
    airborne = false
    const stride = clip === 'Run' ? 2.092 : clip === 'Creep' ? .778 : 1.097
    model.update(clip === 'Idle' ? dt : distance * model.duration / stride, dt)
    steps.apply()
    crossing.apply(null)
  }
  return { name: variant.name, model, preview, place, hide: () => asset.removeFromParent() }
}
