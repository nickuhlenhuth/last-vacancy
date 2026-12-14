import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const raw = readFileSync('pulp/models/grips.glb')
const info = JSON.parse(raw.toString('utf8', 20, 20 + raw.readUInt32LE(12)))
for (const mesh of info.meshes) {
  const p = mesh.primitives[0]
  assert.deepEqual(
    mesh.extras.targetNames,
    mesh.name === 'Throw' ? ['Uncurl', 'Spread'] : ['Narrow'],
  )
  for (const key of ['NORMAL', 'TEXCOORD_0', 'TEXCOORD_1', 'COLOR_0', '_REST'])
    assert(key in p.attributes)
  if (mesh.name === 'Support') {
    const chart = info.accessors[p.attributes._PALM]
    assert(chart && chart.type === 'VEC3' && chart.componentType === 5126)
    assert.equal(chart.count, info.accessors[p.attributes.POSITION].count)
    const view = info.bufferViews[chart.bufferView]
    const start = 28 + raw.readUInt32LE(12) + (view.byteOffset ?? 0) + (chart.byteOffset ?? 0)
    let pad = 0, fold = 0
    for (let i = 0; i < chart.count; i++) {
      const offset = start + i * (view.byteStride ?? 12)
      const u = raw.readFloatLE(offset), v = raw.readFloatLE(offset+4), mask = raw.readFloatLE(offset+8)
      assert(Number.isFinite(u+v) && mask >= 0 && mask <= 1)
      if (mask < .8 || v < 6 || v > 25) continue
      if (Math.abs(u+15) < 8) pad++
      if (Math.abs(u-8) < 5) fold++
    }
    assert(pad > 10 && fold > 10, 'Palm and thumb crease must share the local print coordinates')
  }
}
assert(info.nodes.some((n) => n.name === 'SupportSleeve'))
assert(info.nodes.some((n) => n.name === 'SupportPalm'))
assert.equal(info.skins.length, 1)

// Sample the skin under the painted nail in the scan coordinates used by
// nick/detail.js. Measure both morphs in the support palm's local frame.
const { scene } = await new GLTFLoader().parseAsync(
  raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), '',
)
scene.updateMatrixWorld(true)
const support = scene.getObjectByName('Support')
const { attributes, morphAttributes } = support.geometry
const nailCenter = new Vector3(-32.6, 62, -84.5)
const v = new Vector3()
for (const [pose, narrow, width] of [['Wide', 0, 25.46], ['Narrow', 1, 21.7]]) {
  support.morphTargetInfluences[0] = narrow
  const outward = new Vector3()
  const nail = new Vector3()
  let palm = 0, pad = 0, samples = 0
  for (let i = 0; i < attributes.position.count; i++) {
    if (v.fromBufferAttribute(attributes._rest, i).distanceTo(nailCenter) < 5.5) {
      nail.add(support.getVertexPosition(i, v))
      samples++
      outward.add(v.fromBufferAttribute(attributes.normal, i))
      if (narrow) outward.add(v.fromBufferAttribute(morphAttributes.normal[0], i))
    }
    const { x, y, z } = support.getVertexPosition(i, v).multiplyScalar(1000)
    if (Math.abs(x) < 12 && Math.abs(z) < 25 && Math.abs(y - (narrow ? -.6 : -1.25)) < .65) palm++
    if (y > 1 && y < 15 && z < -28 && Math.abs(x + width) < .5) pad++
  }
  assert(samples > 10)
  nail.multiplyScalar(1000 / samples)
  assert(nail.y > 3 && nail.y < 14 && nail.z < -42, pose + ' thumb must stay low and extended')
  assert(outward.normalize().x < -.9, pose + ' thumbnail must face out to the side')
  assert(palm > 30 && pad > 20, pose + ' must have contact across the palm and thumb pad')
}
const out = '.test/grip'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, offline: true })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(0, 350))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 850))
    }
  })
  await page.goto(pathToFileURL('Loadout Study.html').href + '#qa')
  await page.waitForSelector('body[data-ready]', { timeout: 15000 })
  const key = (k) => page.keyboard.press(k)
  async function snap(name) {
    await page.waitForTimeout(80)
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
    assert.deepEqual(errors, [])
  }
  await key('g')
  await key('h')
  for (const i of [2, 3, 5]) {
    await key('' + i)
    await snap('w' + i)
    for (const [label, angle, tilt] of [
      ['left', -0.86, 0.12],
      ['right', 1.07, 0.03],
      ['bottom', -0.52, -0.83],
      ['front', 2.63, 0.16],
    ]) {
      await page.evaluate((args) => inspectProp(...args), [i - 1, angle, tilt, 1])
      await snap('w' + i + '-' + label)
    }
  }
  await key('f')
  const scrub = (frame) =>
    page.evaluate((f) => {
      const bar = document.querySelector('#scrub')
      bar.value = f
      bar.dispatchEvent(new Event('input'))
      return handPose()
    }, frame)
  async function checkThumb(slot) {
    const [root, joint, nail] = await page.evaluate(() => thumbProfile())
    assert([root, joint, nail].every(Number.isFinite))
    // Compare in screen pixels so a portrait crop can use the same tolerance.
    const { width, height } = page.viewportSize()
    const bend = Math.abs(joint - (root + nail) / 2) * width / 2
    assert(bend < height * .007, 'Keep a smooth thumb silhouette in slot ' + slot)
  }
  async function checkFraming(slot, viewport) {
    // Sample the exported artwork independently of the pose settings.
    const rifle = slot === 3
    const end = rifle ? [0, 2.18, -26.2] : [0, 2.21, -23.7]
    const edge = rifle ? [0, 4.15, -18.5] : [0, 3.28, -23.4]
    const label = viewport + ' slot ' + slot
    const project = (...points) => page.evaluate(points => projectProp(...points), points)
    for (const motion of [{}, { clock: 1.7, bob: .022, sway: -.011 }, { clock: 4, bob: -.022, sway: .011 }]) {
      await page.evaluate(args => poseGrip(...args), [slot - 1, motion])
      const [[x,y], [u,v]] = await project(end, [0, end[1], 0])
      assert(x > .012 && x < .1 && y > .02 && y < .06, 'Keep the dot clear at rest, ' + label)
      const miss = Math.abs(x*v - y*u) / Math.hypot(u-x, v-y)
      assert(miss < .002, 'The projected centre line missed the dot, ' + label)
    }
    await key('q')
    assert.equal(await page.getAttribute('#aim', 'aria-pressed'), 'true')
    const [[x,y], [rearX]] = await project(edge, [0, 3.36, -1.2])
    assert(Math.abs(x) < .001 && Math.abs(rearX) < .001, 'Off-centre while raised, ' + label)
    assert(y > .008 && y < .022, 'Unexpected gap below the dot, ' + label)
    if (rifle) {
      const [[,top],[,bottom]] = await project([0, 4.75, -3.57], [0, 3.64, -18.5])
      assert(top < -.02 && bottom > .02 && Math.abs(top + bottom) < .01, 'Window off centre, ' + label)
    }
    await snap(viewport + '-raised' + slot)
    await key('q')
  }
  for (const slot of [1, 2, 3]) {
    await key(String(slot))
    const base = await scrub(0)
    if (slot > 1) await checkThumb(slot)
    const frames = slot === 2 ? [0, 16, 19, 27, 35, 39, 45, 70] : [0, 17, 20, 23, 28, 30, 43, 62]
    for (const frame of frames) {
      const pose = await scrub(frame)
      assert.equal(pose.active, slot !== 1)
      if (slot > 1) {
        assert(Math.abs(pose.arm - 0.3) < 0.0001)
        assert.equal(pose.narrow, Number(slot === 3))
        assert(Math.abs(pose.palm - base.palm - (slot === 2 ? pose.panel * 0.0178 : 0)) < 0.00001)
        if (frame === 17 || frame === 19) assert(pose.xyz[2] > base.xyz[2] + 0.01)
        if (frame === 35 || frame === 17) assert(pose.panel > 0.1)
        if (frame > 55) assert(Math.abs(pose.xyz[2] - base.xyz[2]) < 0.00001)
      }
      if (slot !== 1 || frame === 17) await snap('pov' + slot + '-' + frame)
    }
    if (slot > 1) await checkFraming(slot, 'desktop')
  }
  await key('f')
  for (const i of [1, 2]) {
    for (const [label, settings, angle] of [
      ['side', {}, [-1.21, 0.12, 7]],
      ['profile', {}, [-1.85, 0.14, 6.8]],
      ['nail', {}, [-2.56, 0.58, 5.12]],
      ['inner', {}, [1.37, -0.31, 7]],
      ['underside', {}, [-1.36, -0.6, 8.7]],
      ['thumb', {}, [-0.47, 0.48, 7]],
      ['focus', { focus: 1 }],
      ['sprint', { sprint: 1 }],
      ['push', { thrust: 1 }],
      ['reload', { reload: i === 1 ? 0.675 : 0.58 }],
    ]) {
      await page.evaluate((args) => poseGrip(...args), [i, settings, angle])
      await snap(label + (i + 1))
    }
  }
  await key('5')
  await key('r')
  for (const frame of [15, 20, 24, 27, 30, 32, 33, 34, 36, 38, 41, 46, 51, 55, 59, 63]) {
    await page.evaluate((f) => {
      const bar = document.querySelector('#scrub')
      bar.value = f
      bar.dispatchEvent(new Event('input'))
    }, frame)
    await snap('t' + frame)
  }
  await key('h')
  await page.setViewportSize({ width: 390, height: 844 })
  for (const i of [2, 3, 5]) {
    await key('' + i)
    await snap('phone' + i)
  }
  await key('f')
  await key('h')
  for (const i of [2, 3]) {
    await key(String(i))
    await snap('phone-pov' + i)
    await checkThumb(i)
    await checkFraming(i, 'phone')
  }
  console.log('Hand shapes, orbit views, crosshair alignment and throw sequence passed offline.')
} finally {
  await browser.close()
}
