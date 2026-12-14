// Sample the actual baked skin and action tracks. Chrome separately loads the
// material maps. The CPU test only needs the vertex, skeleton and clip buffers.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AnimationMixer, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

for (const [actor, model, travel] of [
  ['waitress', 'Waitress', 176],
  ['male', 'MaleBase', 216],
  ['female', 'FemaleBase', 194],
  ['garage', 'Garage', 216],
  ['varsity', 'Varsity', 194],
  ['tourist', 'Tourist', 216],
  ['rosie', 'Rosie', 194],
  ['punk', 'Punk', 216],
  ['jogger', 'Jogger', 194],
]) {
  const base = actor !== 'waitress'
  const file = readFileSync('comparisons/tripo/' + actor + '-motion.glb')
  const loader = new GLTFLoader().register((parser) => ({
    name: 'GeometryOnly',
    beforeRoot() {
      for (const material of parser.json.materials) {
        delete material.normalTexture
        delete material.pbrMetallicRoughness.baseColorTexture
      }
    },
  }))
  const { scene, animations } = await loader.parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
    '',
  )
  const skin = scene.getObjectByName(model)
  assert(skin.isSkinnedMesh)
  if (base) {
    assert.deepEqual(animations.map((c) => c.name).sort(), ['Idle', 'Lunge', 'Shamble'])
    assert.deepEqual(Object.keys(skin.morphTargetDictionary).sort(), ['BlinkL', 'BlinkR', 'Clench', 'Snarl'])
    assert(skin.geometry.attributes.uv1 && skin.geometry.attributes.color)
  }
  const { bones } = skin.skeleton
  assert.equal(bones.length, base ? 64 : 70)
  const bone = (key) => bones.find((b) => b.name.endsWith('mixamorig' + key))
  const mixer = new AnimationMixer(scene)
  const { position, skinWeight, skinIndex } = skin.geometry.attributes
  const variant = base && !model.endsWith('Base')
  let locks = 0
  const shoes = [[], []]
  const point = (key) => bone(key).getWorldPosition(new Vector3()).multiplyScalar(1700)
  const sides = ['Left', 'Right']
  scene.updateMatrixWorld(true)
  const lengths = sides.map((s) => point(s + 'Hand').distanceTo(point(s + 'HandMiddle4')))
  assert(Math.abs(lengths[0] - lengths[1]) < 1)
  for (let i = 0; i < position.count; i++) {
    if (variant && position.getY(i) > 1.001) {
      locks++
      assert.equal(bones[skinIndex.getX(i)], bone('Head'), 'Hair detached from head')
      assert.equal(skinWeight.getX(i), 1)
    }
    const w = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i)
    assert(Math.abs(w - 1) < 1e-5)
    if (position.getY(i) < 0.042) shoes[position.getZ(i) < 0 ? 0 : 1].push(i)
    // A weight crossing from the thumb to a far knuckle produces a spike on the reach.
    for (let k = 0; k < 4; k++) {
      const { name } = bones[skinIndex.getComponent(i, k)]
      if (skinWeight.getComponent(i, k) < 0.15) continue
      if (base) {
        if (name.includes('HandThumb')) assert(Math.abs(position.getZ(i)) > 0.21)
        // No torso weights on the free forearm. A light stray influence
        // here pulls a visible spike back toward the abdomen at full reach.
        if (Math.abs(position.getZ(i)) > 0.14 && position.getY(i) > 0.41 && position.getY(i) < 0.64)
          assert(/Arm|Hand/.test(name), 'stray influence ' + name)
        continue
      }
      if (name.includes('LeftHandThumb')) assert(-position.getZ(i) < 0.15)
      if (name.includes('RightHandThumb')) assert(position.getZ(i) < 0.136)
    }
  }

  if (variant) assert(locks > 100, 'Missing modeled hairstyle')
  const v = new Vector3()
  for (const clip of animations) {
    for (const track of clip.tracks) {
      const stride = track.getValueSize()
      const end = track.values.length - stride
      for (let i = 0; i < stride; i++)
        assert(Math.abs(track.values[i] - track.values[end + i]) < 1e-4, clip.name + ' seam on ' + track.name)
    }
    for (const name of base ? ['LeftHandIndex1', 'RightHandMiddle2', 'Neck'] : ['Ponytail', 'LooseCurls', 'Ribbon', 'ApronTie', 'Hem']) {
      const track = clip.tracks.find((t) => t.name.endsWith(name + '.quaternion'))
      assert(track?.values.some((x, i, a) => Math.abs(x - a[i % 4]) > 0.01), name + ' frozen')
    }
    const action = mixer.clipAction(clip).play()
    const drift = [[], []]
    const walk = clip.name === 'Shamble'
    let height = 0
    for (let i = 0; i < 120; i++) {
      const u = i / 120
      mixer.setTime(u * clip.duration)
      scene.updateMatrixWorld(true)
      for (const [k, side] of sides.entries()) {
        const phase = (u + 0.5 * k) % 1
        const y = Math.min(...shoes[k].map((j) => skin.getVertexPosition(j, v).y * 1700))
        assert(y > -0.5, 'Sole below floor')
        // Exclude the final interpolated frame at toe-off. Cancel the
        // in-place belt speed before measuring the planted foot's drift.
        if (walk && phase >= 0.53) continue
        height = Math.max(height, Math.abs(y))
        drift[k].push(point(side + 'Foot').x + (walk ? phase * 1.7 * travel / 0.54 : 0))
      }
    }
    const slide = Math.max(...drift.map((values) => Math.max(...values) - Math.min(...values)))
    console.log(model, clip.name, 'contact error (mm)', height.toFixed(3), 'drift (mm)', slide.toFixed(3))
    assert(height < 0.5 && slide < 0.5)
    action.stop()
  }
}
