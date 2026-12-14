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

const nick = await read('nick-v2'), zack = await read('zack')
// Zack's ribbed cuffs move some vertices. Transfer relative displacements
// by topology so his jacket keeps its own contour.
const a = nick.mesh.geometry, b = zack.mesh.geometry
assert.deepEqual(a.index.array, b.index.array, 'Survivors must share topology')
for (const key of ['uv', 'skinIndex', 'skinWeight'])
  assert.deepEqual(a.attributes[key].array, b.attributes[key].array, 'Mismatched ' + key)
const key = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)].map(x => Math.round(x * 1e6)).join('/')
function contactEdits(mesh) {
  const { attributes, morphAttributes, morphTargetsRelative } = mesh.geometry
  assert(morphTargetsRelative)
  const contact = mesh.morphTargetDictionary.Contact
  const p = new T.Vector3(), n = new T.Vector3()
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
  return fit(nick)
}

async function extract(name, paired) {
  const { scene, animations, mesh } = await read(name)
  const mixer = new T.AnimationMixer(scene)
  const curl = mixer.clipAction(T.AnimationClip.findByName(animations, 'Curl')).play()
  curl.paused = true
  curl.time = curl.getClip().duration
  mixer.update(0)
  scene.updateMatrixWorld(true)

  const fingers = {}, arms = {}
  for (const side of paired ? ['Right', 'Left'] : ['Right']) {
    const wrist = scene.getObjectByName(side + 'Hand')
    wrist.traverse(bone => {
      if (bone.isBone && /[123]$/.test(bone.name)) fingers[bone.name] = bone.quaternion.toArray()
    })
    arms[side] = {
      position: wrist.getWorldPosition(new T.Vector3()).toArray(),
      rotation: wrist.getWorldQuaternion(new T.Quaternion()).toArray(),
      sleeve: wrist.parent.getWorldQuaternion(new T.Quaternion()).toArray(),
    }
  }
  assert.equal(Object.keys(fingers).length, paired ? 30 : 15)
  const edits = contactEdits(mesh)
  console.log(name, Object.keys(fingers).length, 'joints,', edits.length / 7, 'corrected vertices')
  return { fingers, arms, edits }
}

const data = {
  Contact: await extract('nick-v2-hand', false),
  Wide: await extract('nick-v2-wide', true),
  Narrow: await extract('nick-v2-arms', true),
}
await writeFile(new URL('teammate-pose.json', folder), JSON.stringify(data) + '\n')
