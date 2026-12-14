// Bake the existing Blender hand study into a sparse, wrist-relative pose.
// Use the actual GLBs so all the vertices duplicated at UV seams are covered.
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const folder = new URL('../pulp/models/', import.meta.url)
const loader = new GLTFLoader()
loader.register(() => ({
  name: 'skip-images',
  loadTexture: () => Promise.resolve(new T.Texture()),
}))
async function read(name) {
  const bytes = await readFile(new URL(name + '.glb', folder))
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
  const mesh = gltf.scene.getObjectByProperty('isSkinnedMesh', true)
  return { ...gltf, mesh }
}
const { scene, animations, mesh } = await read('nick-v2-hand')
const mixer = new T.AnimationMixer(scene)
const curl = mixer.clipAction(T.AnimationClip.findByName(animations, 'Curl')).play()
curl.paused = true
curl.time = curl.getClip().duration
mixer.update(0)
scene.updateMatrixWorld(true)

const wrist = scene.getObjectByName('RightHand')
const rotation = wrist.getWorldQuaternion(new T.Quaternion()).invert()
const offset = wrist.getWorldPosition(new T.Vector3()).negate().applyQuaternion(rotation)
const fingers = {}
wrist.traverse(bone => {
  if (bone.isBone && /[123]$/.test(bone.name)) fingers[bone.name] = bone.quaternion.toArray()
})
assert.equal(Object.keys(fingers).length, 15)

const { attributes, morphAttributes, morphTargetsRelative } = mesh.geometry
assert(morphTargetsRelative)
const contact = mesh.morphTargetDictionary.Contact
const p = new T.Vector3(), n = new T.Vector3()
const key = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)].map(x => Math.round(x * 1e6)).join('/')
const changes = new Map()
for (let i = 0; i < attributes.position.count; i++) {
  p.fromBufferAttribute(morphAttributes.position[contact], i)
  n.fromBufferAttribute(morphAttributes.normal[contact], i)
  if (!p.lengthSq() && n.lengthSq() < 1e-8) continue
  const delta = [...p.multiplyScalar(1e6).toArray(), ...n.multiplyScalar(1e4).toArray()].map(Math.round)
  changes.set(key(attributes.position, i), delta)
}
function fit({ mesh }) {
  const { position } = mesh.geometry.attributes
  const seen = new Set(), edits = []
  for (let i = 0; i < position.count; i++) {
    const k = key(position, i)
    if (!changes.has(k)) continue
    edits.push(i, ...changes.get(k))
    seen.add(k)
  }
  assert.equal(seen.size, changes.size, 'Full body and hand study no longer share bind vertices')
  return edits
}
const edits = fit(await read('nick-v2'))
assert.deepEqual(fit(await read('zack')), edits, 'Survivor hands must share vertex order')
const data = { rotation: rotation.toArray(), offset: offset.toArray(), fingers, edits }
await writeFile(new URL('teammate-pose.json', folder), JSON.stringify(data) + '\n')
console.log('Teammate pose •', Object.keys(fingers).length, 'joints,', edits.length / 7, 'corrected vertices')
