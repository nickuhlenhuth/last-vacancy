import * as T from 'three'
import { sampler } from './firing.js'

const smooth = T.MathUtils.smoothstep
export const exchangeFrames = 70
export const dropFrame = 10
export const impactFrame = 46

// Use the printed mesh from the saved workbench, split into independently
// animated islands. Keep all hand-off transforms in the rifle's local space.
export function exchange(asset) {
  const wrist = asset.scene.getObjectByName('RifleWrist')
  const prop = wrist.getObjectByName('Rifle')
  const magazine = prop.getObjectByName('Magazine')
  const discarded = prop.getObjectByName('Discard')
  const reach = prop.getObjectByName('LeftReach')
  const contact = magazine.getObjectByName('PalmContact')
  const origin = prop.getObjectByName('BrassOrigin').position.clone()
  const brass = asset.scene.getObjectByName('RifleBrass')
  const tracks = [wrist, magazine, discarded, reach].map(o =>
    sampler(asset.animations, 'Exchange_' + o.name, o))
  const position = new T.Vector3()
  const rotation = new T.Quaternion()
  const palm = new T.Object3D()
  let frame = 0

  function reload(progress, target, aspect, push) {
    frame = progress * exchangeFrames
    // Outside the gesture keep a single complete prop for pickups and clones.
    if (!frame) {
      magazine.visible = true
      magazine.position.copy(rest)
      magazine.quaternion.identity()
      discarded.visible = false
      discarded.position.copy(rest)
      discarded.quaternion.identity()
      return
    }
    for (const play of tracks) play(frame / 60)
    discarded.visible = frame < 31
    magazine.visible = frame >= 21
    const narrow = 1 - smooth(aspect,.43,1.18)
    const weight = smooth(frame,0,11) * (1 - smooth(frame,59,70)) * (1 - push)
    position.copy(wrist.position).multiplyScalar(prop.scale.x)
    position.x -= narrow * .061
    position.z -= narrow * .065
    target.position.lerp(position,weight)
    target.quaternion.slerp(wrist.quaternion,weight)
    // Move the in-flight gesture inside a portrait crop. Fade the offset
    // before impact. The palm inherits the full adjustment without sliding.
    if (narrow) {
      const pull = smooth(frame,15,23) * (1 - smooth(frame,33,42))
      position.set(.16,0,-.039).multiplyScalar(narrow * pull / prop.scale.x)
        .applyQuaternion(rotation.copy(target.quaternion).invert())
      magazine.position.add(position)
      reach.position.add(position)
    }
    if (frame >= 21 && frame <= 51) {
      palm.quaternion.multiplyQuaternions(magazine.quaternion,contact.quaternion)
      palm.position.copy(contact.position).applyQuaternion(magazine.quaternion).add(magazine.position)
    } else {
      palm.position.copy(reach.position)
      palm.quaternion.copy(reach.quaternion)
    }
    palm.position.multiplyScalar(prop.scale.x).add(prop.position)
  }

  // Relax on the outward swing and again as the left hand clears the heel.
  function placeHand(rig, weights) {
    if (frame) {
      rig.position.copy(palm.position)
      rig.quaternion.copy(palm.quaternion)
    }
    const cup = smooth(frame,16,22) * (1 - smooth(frame,50,54))
    const open = smooth(frame,3,8) * (1 - smooth(frame,13,18))
      + smooth(frame,51,55) * (1 - smooth(frame,58,62))
    weights[0] = (1 - cup) * (1 - open)
    weights[1] = cup * (1 - open)
    weights[2] = open
    return smooth(frame,9,17) * (1 - smooth(frame,22,32))
  }
  const rest = discarded.position.clone()
  reload(0)
  return { prop, magazine, discarded, brass, origin, reload, placeHand }
}

// Derive two additional poses from the saved narrow sculpt. Rotate each
// pad about its root, keeping UVs, print coordinates and cuff weights intact.
// The original hand study and the shotgun continue to use the original keys.
export function fingerPoses(mesh) {
  const { attributes, morphAttributes } = mesh.geometry
  const p = new T.Vector3(), n = new T.Vector3()
  const axis = new T.Vector3(0,0,1)
  mesh.parent.updateMatrixWorld(true)
  mesh.morphTargetInfluences[0] = 1
  for (const open of [false, true]) {
    const delta = morphAttributes.position[0].clone()
    const normals = morphAttributes.normal[0].clone()
    delta.name = open ? 'Reach' : 'Cup'
    for (let i=0; i<delta.count; i++) {
      mesh.getVertexPosition(i,p).multiplyScalar(1000)
      const {x,y,z} = p
      if (y < -32) continue
      const thumb = x < 0
      const sign = thumb ? -1 : 1
      const w = smooth(Math.abs(x),7,22) * smooth(y,-30,0)
      const curl = open ? -.82 : .04
      const angle = sign * curl * w * (thumb ? .62 : smooth(y,-17,22))
      const cx = 25*sign, cy = -10
      p.x = (x-cx)*Math.cos(angle) - (y-cy)*Math.sin(angle) + cx
      p.y = (x-cx)*Math.sin(angle) + (y-cy)*Math.cos(angle) + cy
      p.x += sign * w * (open ? 6 : thumb ? -3.5 : -4.55)
      if (open) p.z += w * (thumb ? -7 : z * .21)
      p.set(p.x-x,p.y-y,p.z-z).multiplyScalar(.001)
      delta.setXYZ(i,delta.getX(i)+p.x,delta.getY(i)+p.y,delta.getZ(i)+p.z)
      n.fromBufferAttribute(attributes.normal,i)
      p.fromBufferAttribute(normals,i).add(n).applyAxisAngle(axis,angle).sub(n)
      normals.setXYZ(i,p.x,p.y,p.z)
    }
    morphAttributes.position.push(delta)
    morphAttributes.normal.push(normals)
    mesh.morphTargetInfluences.push(0)
  }
  mesh.updateMorphTargets()
}
