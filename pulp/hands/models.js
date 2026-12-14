import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadNick } from '../nick/model.js'
import { grips } from '../loadout/grips.js'
import { rack, slots } from '../loadout/kit.js'
import studyArm from '../models/nick-v2-hand.glb'
import studyPair from '../models/nick-v2-arms.glb'

// Compare in the same wrist frame as the foreground pass. Leave the
// full-body exports and the gameplay renderer alone.
function forearm(mesh) {
  const { index, attributes: {skinWeight, skinIndex} } = mesh.geometry
  const arm = mesh.skeleton.bones.map(b => /^Right(Arm|ForeArm|Hand)/.test(b.name))
  const keep = new Uint8Array(skinWeight.count)
  for (let i = 0; i < keep.length; i++) {
    let weight = 0
    for (let j = 0; j < 4; j++)
      if (arm[skinIndex.getComponent(i,j)]) weight += skinWeight.getComponent(i,j)
    keep[i] = weight > .7
  }
  const out = []
  for (let i = 0; i < index.count; i += 3) {
    const [a,b,c] = [index.getX(i),index.getX(i+1),index.getX(i+2)]
    if (keep[a] && keep[b] && keep[c]) out.push(a,b,c)
  }
  mesh.geometry.setIndex(out)
}

// A's live corrective normally switches buffers. For the study's empty-hand
// flex only, interpolate that correction along with the knuckle rotations.
function blendSurface(mesh, rest, held) {
  const data = held.clone()
  const changes = []
  for (let i = 0; i < data.array.length; i++)
    if (held.array[i] !== rest.array[i]) changes.push(i)
  return t => {
    if (t === 0 || t === 1) {
      mesh.geometry.setAttribute(rest.name, t ? held : rest)
      return
    }
    for (const i of changes) data.array[i] = T.MathUtils.lerp(rest.array[i],held.array[i],t)
    data.needsUpdate = true
    mesh.geometry.setAttribute(rest.name, data)
  }
}

async function current(print) {
  const model = await loadNick(print)
  const {asset, attachment: {shell,accessory}} = model
  asset.scale.setScalar(1)
  const mesh = asset.getObjectByName('Nick')
  forearm(mesh)
  const joints = mesh.skeleton.bones.filter(b => /^RightHand.+[123]$/.test(b.name))
  const opened = joints.map(b => b.quaternion.clone())
  const {position,normal} = mesh.geometry.attributes
  model.equipped = true
  model.seek(0)
  const closed = joints.map(b => b.quaternion.clone())
  const surface = [position,normal].map((a,i) => {
    a.name = i ? 'normal' : 'position'
    return blendSurface(mesh,a,mesh.geometry.attributes[a.name])
  })
  const root = new T.Group()
  root.matrixAutoUpdate = false
  root.matrix.copy(shell.matrixWorld).invert()
  root.add(asset)
  return {mesh, root, accessory, curl(t) {
    joints.forEach((b,i) => b.quaternion.slerpQuaternions(opened[i],closed[i],t))
    surface.forEach(apply => apply(t))
  }}
}

async function candidate(print, source) {
  const {scene: root,animations} = await new GLTFLoader().parseAsync(source.buffer,'')
  const mesh = root.getObjectByProperty('isSkinnedMesh',true)
  const base = mesh.material.map
  base.colorSpace = T.NoColorSpace
  base.anisotropy = 8
  mesh.material = print.material('fabric','#ffffff',{painted:true,maps:{base}})
  mesh.material.defines.CONTACT_MASKS = 1
  mesh.material.side = T.DoubleSide
  mesh.frustumCulled = false
  const mixer = new T.AnimationMixer(root)
  const action = mixer.clipAction(T.AnimationClip.findByName(animations,'Curl')).play()
  action.paused = true
  return {mesh,root,curl(t,fit) {
    action.time = t * action.getClip().duration
    mixer.update(0)
    mesh.morphTargetInfluences[mesh.morphTargetDictionary.Contact] = fit ? t : 0
  }}
}

// Sample the resting player frame using the same artwork and camera data
// as the courtyard. All study motion is applied to this frame as a unit.
export function rifleFrame(target, aspect, prop, phase) {
  const {tip,framing} = slots[2]
  const bob = .003*Math.sin(2*phase)
  const sway = .003*Math.cos(phase)
  target.rotation.set(.138-1.3*bob, framing.yaw*Math.min(1,aspect*.81)+1.3*sway, -.077, 'YXZ')
  const center = target.position.fromArray(tip).multiplyScalar(prop.scale.x).add(prop.position)
  center.z -= framing.lead
  center.applyQuaternion(target.quaternion)
  target.position.set(-center.x,-center.y,-.326)
}

export async function hands(print) {
  const [a,single,double] = await Promise.all([
    current(print),candidate(print,studyArm),candidate(print,studyPair),
  ])
  const pistol = a.accessory
  const registration = pistol.position.clone()
  const props = await rack(print,pistol)
  const rifle = props[2]
  pistol.position.copy(registration)
  rifle.position.copy(registration)
  rifle.scale.copy(pistol.scale)
  const b = {}
  for (const view of [a,b]) {
    view.scene = new T.Scene()
    view.anchor = new T.Group()
    view.scene.add(view.anchor)
    view.anchor.scale.setScalar(34)
    view.stable = true
  }
  a.anchor.add(a.root)
  const support = await grips(a.anchor,a.mesh,print)
  a.support = a.anchor.getObjectByName('Support')
  const copies = {sidearm:pistol.clone(),rifle:rifle.clone()}
  function select(name) {
    const paired = name==='rifle'
    a.accessory.removeFromParent()
    b.accessory?.removeFromParent()
    b.root?.removeFromParent()
    Object.assign(b,paired ? double : single)
    a.accessory = paired ? rifle : pistol
    b.accessory = copies[name]
    a.anchor.add(a.accessory)
    b.anchor.add(b.root,b.accessory)
  }
  return {pair:[a,b], select, support}
}
