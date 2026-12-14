import { modelBuffer } from '../model-buffer.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import source from '../models/nick-tripo.glb'
import { carry } from './carry.js'

export const states = ['Idle', 'Walk', 'Run', 'Creep', 'Jump']
export async function loadNick(print, variant) {
  const { scene: asset, animations } = await new GLTFLoader().parseAsync(await modelBuffer(variant?.mesh ?? source), '')
  const scene = new T.Scene()
  scene.add(asset)
  // Keep the shared contour pass in illustration units. GLB and motion stay in metres.
  asset.scale.setScalar(5)
  asset.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { map, normalMap } = mesh.material
    map.colorSpace = T.NoColorSpace
    map.anisotropy = 8
    if (normalMap) normalMap.anisotropy = 4
    const material = print.material('fabric', '#ffffff', {
      maps: { base: map, normal: normalMap },
      painted: true,
    })
    if (variant) material.defines.CONTACT_MASKS = 1
    material.side = T.DoubleSide
    mesh.material = material
    variant?.prepare(mesh)
    mesh.frustumCulled = false
  })
  // The two-view rig has its own finger joints. Only the old rig carries
  // the authored first-person hand data and its corresponding attachment.
  const attachment = variant ? null : await carry({ asset }, print)
  return animateNick(asset, animations, scene, attachment)
}

export function animateNick(asset, animations, scene, attachment) {
  const mixer = new T.AnimationMixer(asset)
  const actions = new Map(animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
  const head = asset.getObjectByName('Head')
  const feet = ['RightFoot', 'LeftFoot'].map((key) => asset.getObjectByName(key))
  const anchor = asset.getObjectByName('Spine2')
  let active = actions.get('Idle').play()
  let previous,
    fade = 1
  const model = {
    scene,
    asset,
    head,
    feet,
    attachment,
    equipped: false,
    anchor,
    animations,
    get name() {
      return active.getClip().name
    },
    get duration() {
      return active.getClip().duration
    },
    get phase() {
      return active.time / model.duration
    },
    play(name, blend = true) {
      if (active === actions.get(name)) return
      previous?.stop()
      const phase = model.phase
      previous = active
      active = actions.get(name).reset().play()
      if (
        ['Walk', 'Run', 'Creep'].includes(previous.getClip().name) &&
        ['Walk', 'Run', 'Creep'].includes(name)
      ) {
        active.time = phase * model.duration
      }
      fade = blend ? 0 : 1
      model.update(0)
    },
    seek(phase) {
      fade = 1
      active.time = Math.min(0.999999, phase) * model.duration
      model.update(0)
    },
    update(dt, elapsed = dt) {
      // A stationary crouch holds the gait phase but still blends the pose.
      fade = Math.min(1, fade + elapsed / 0.185)
      const weight = fade * fade * (3 - 2 * fade)
      active.setEffectiveWeight(weight)
      if (previous) {
        previous.setEffectiveWeight(1 - weight)
        if (fade >= 1) {
          previous.stop()
          previous = null
        }
      }
      model.attachment?.restore()
      mixer.update(dt)
      model.attachment?.apply(model.equipped)
      scene.updateMatrixWorld(true)
      model.stable = fade === 1 && (dt === 0 || model.name === 'Idle')
    },
  }
  return model
}
