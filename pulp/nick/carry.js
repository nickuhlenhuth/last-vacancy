import { modelBuffer } from '../model-buffer.js'
import { fitHand } from './hand-fit.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import artwork from '../models/viewmodel.glb'

const V = T.Vector3,
  Q = T.Quaternion

// Both skeletons use the same rigid artwork in the hand study's coordinates.
export async function sidearm(print) {
  const { scene, animations } = await new GLTFLoader().parseAsync(await modelBuffer(artwork), '')
  const accessory = scene.getObjectByName('Sidearm')
  accessory.animations = animations
  const cache = new Map()
  accessory.traverse((o) => {
    if (!o.isMesh) return
    const n = o.material.name
    if (!cache.has(n)) cache.set(n, print.swatch(n))
    o.material = cache.get(n)
  })
  accessory.scale.setScalar(0.0178)
  accessory.rotation.set(0, 0, 0)
  accessory.position.set(-0.0035, 0.066, -0.048)
  return accessory
}

// The original Nick and the foreground camera share this skeleton.
export async function carry(model, print) {
  const accessory = await sidearm(print)
  const root = model.asset
  root.updateMatrixWorld(true)
  const wrist = root.getObjectByName('RightHand')
  const shell = new T.Group()
  shell.name = 'Carry'
  wrist.add(shell)
  const inverse = wrist.getWorldQuaternion(new Q()).invert()
  const turn = new T.Euler(-Math.PI / 2, Math.PI, 0, 'YXZ')
  const frame = new Q().setFromEuler(turn).multiply(new Q().setFromAxisAngle(new V(0, 1, 0), -0.49))
  shell.quaternion.copy(inverse).multiply(frame.invert())
  shell.add(accessory)
  shell.visible = false
  const parts = []
  // Author the five arcs in a wrist-relative frame. Keeping this frame local
  // makes the pose independent of the shoulder and the current animation.
  const arcs = {
    Thumb: [
      [-20, 16, 5],
      [-3, 20, -30],
      [6, -3, -26],
    ],
    Index: [
      [1, 10, -39],
      [-24, 1, -5],
      [-19, -2, 7],
    ],
    Middle: [
      [-26, 0, -36],
      [-27, 0, 1],
      [-6, 0, 26],
    ],
    Ring: [
      [-27, 0, -34],
      [-26, 1, 2],
      [-4, 0, 22],
    ],
    Pinky: [
      [-21, 2, -26],
      [-22, 2, 3],
      [-4, 3, 20],
    ],
  }
  for (const [finger, segments] of Object.entries(arcs)) {
    const joints = segments.map((_, i) => root.getObjectByName('RightHand' + finger + (i + 1)))
    for (const [i, bone] of joints.entries()) {
      const rest = bone.quaternion.clone()
      const a = bone.children[0].position.clone().normalize().applyQuaternion(rest)
      const toParent = bone.parent.getWorldQuaternion(new Q()).invert()
      const b = new V(...segments[i])
        .normalize()
        .applyQuaternion(shell.getWorldQuaternion(new Q()))
        .applyQuaternion(toParent)
      const pose = new Q().setFromUnitVectors(a, b).multiply(rest)
      // Swing locates the fingertip but leaves roll unspecified. Distribute
      // the twist over the two outer joints so the nail turns up with the skin.
      if (finger === 'Thumb' && i > 0) {
        pose.premultiply(new Q().setFromAxisAngle(b, T.MathUtils.degToRad(i === 1 ? 42 : 38)))
      }
      parts.push({ bone, pose, auto: rest })
      bone.quaternion.copy(pose)
    }
  }
  root.updateMatrixWorld(true)
  // Only the original first-person mesh has the authored hand morph.
  const original = root.getObjectByName('Nick')
  const fit = original && fitHand(original, shell)
  for (const p of parts) p.bone.quaternion.copy(p.auto)
  return {
    shell,
    accessory,
    wrist,
    restore() {
      for (const p of parts) p.bone.quaternion.copy(p.auto)
    },
    apply(on) {
      if (shell.visible !== on) fit?.(on)
      shell.visible = on
      for (const p of parts) {
        p.auto.copy(p.bone.quaternion)
        if (on) p.bone.quaternion.copy(p.pose)
      }
    },
  }
}
