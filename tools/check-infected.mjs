import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import './check-waitress.mjs'

const dir = '.test/infected/'
mkdirSync(dir, { recursive: true })
// Verify the wrist-to-middle-tip lengths on the shipped rigs in bind space.
for (const name of ['clerk', 'waitress']) {
  const b = readFileSync('pulp/models/' + name + '.glb')
  const json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
  const node = (n) => json.nodes.find((x) => x.name === n)
  for (const n of [
    'jaw',
    'topLip',
    'bottomLip',
    'upperLidL',
    'lowerLidL',
    'upperLidR',
    'lowerLidR',
  ])
    assert(node(n))
  const lengths = ['L', 'R'].map((s) =>
    ['talon' + s + '1', 'curl' + s + '1'].reduce((sum, n, i) => {
      const bond = node(n)
      assert(!bond.scale || bond.scale.every((x) => Math.abs(x - 1) < 0.00001))
      return sum + Math.hypot(...bond.translation) * (i ? 1 / 0.54 : 1)
    }, 0),
  )
  assert(Math.abs(lengths[0] - lengths[1]) < 1e-5)
  assert(lengths[0] > 0.16 && lengths[0] < 0.21)
  console.log(
    name,
    'hand lengths in mm',
    lengths.map((l) => Math.round(l * 1000)),
  )
}
// Validate the standalone GLB as well as its rendering inside the study.
for (const name of ['clerk', 'waitress']) {
  const b = readFileSync('comparisons/tripo/' + name + '-motion.glb')
  const asset = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
  const mesh = asset.meshes[0]
  const triangles = asset.accessors[mesh.primitives[0].indices].count / 3
  if (name === 'clerk') assert.equal(triangles, 53018)
  else {
    assert.equal(triangles, 61112)
    for (const key of ['TEXCOORD_0', 'TEXCOORD_1', 'JOINTS_0', 'WEIGHTS_0'])
      assert(key in mesh.primitives[0].attributes, 'missing ' + key)
  }
  assert.deepEqual(mesh.extras.targetNames, ['Snarl', 'Clench', 'BlinkR', 'BlinkL'])
  assert.deepEqual(asset.animations.map((a) => a.name).sort(), ['Idle', 'Lunge', 'Shamble'])
  function samples(action, path, tag = '') {
    const channel = action.channels.find(
      (c) => c.target.path === path && asset.nodes[c.target.node].name.endsWith(tag),
    )
    assert(channel, action.name + ' missing ' + path + ' ' + tag)
    const acc = asset.accessors[action.samplers[channel.sampler].output]
    assert.equal(acc.componentType, 5126)
    const view = asset.bufferViews[acc.bufferView]
    const offset =
      b.byteOffset + 28 + b.readUInt32LE(12) + (view.byteOffset || 0) + (acc.byteOffset || 0)
    return new Float32Array(b.buffer, offset, acc.count * (acc.type === 'VEC4' ? 4 : 1))
  }
  for (const action of asset.animations) {
    const weights = samples(action, 'weights')
    assert(weights.every((x) => Number.isFinite(x) && x >= 0 && x <= 1))
    assert(Math.max(...weights.filter((_, i) => i % 4 === 0)) > 0.08)
    if (action.name !== 'Lunge')
      for (const lid of [2, 3]) assert(Math.max(...weights.filter((_, i) => i % 4 === lid)) > 0.9)
    for (const side of ['Left', 'Right'])
      for (const digit of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
        const rot = samples(action, 'rotation', side + 'Hand' + digit + '1')
        assert(
          rot.some((v, i) => Math.abs(v - rot[i % 4]) > 0.005),
          side + digit + ' is rigid',
        )
        for (let n = 0; n < 4; n++)
          assert(Math.abs(rot[n] - rot[rot.length - 4 + n]) < 0.0001, 'Finger loop seam')
      }
  }
}

const browser = await chromium.launch({
  ...(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1360, height: 900 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 600))
    }
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('Unexpected network request')
  })
  await page.goto(pathToFileURL(resolve('Infected Study.html')).href)
  await page.waitForSelector('[data-ready=true]')
  const click = (s) => page.locator(s).click()
  const snap = async (n) => {
    await page.waitForTimeout(135)
    await page.screenshot({ path: dir + n + '.jpg', quality: 94 })
  }
  const key = (k) => page.keyboard.press(k)
  const fit = async () =>
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('#deck').getBoundingClientRect().bottom <= innerHeight + 1,
      ),
    )
  await fit()
  await snap('clerk')
  await click('#track button:last-child')
  await snap('slump')
  for (const id of ['clerk', 'waitress']) {
    if (id === 'waitress') await click('#cast button:nth-child(2)')
    await click('#portrait')
    await click('#profile')
    await page.locator('#mouth').fill('1')
    await snap(id + '-open')
    const crop = () => page.locator('#rig').screenshot()
    const opened = await crop()
    await page.locator('#mouth').fill('0.5')
    await snap(id + '-half')
    assert(!opened.equals(await crop()), id + ' jaw did not move')
    await click('#profile')
    const watching = await crop()
    await click('#blink')
    assert(!watching.equals(await crop()), id + ' blink did not change face')
    await page.locator('#mouth').fill('0')
    await snap(id + '-closed')
    await click('#auto')
    await key('r')
    await click('#track button:last-child')
    for (let i = 1; i <= 6; i++) {
      await key(String(i))
      assert.equal(await page.locator('body').getAttribute('data-frame'), String(i - 1))
      if (id === 'waitress') await snap('pose' + i)
    }
    await key('1')
  }
  await click('#track button:first-child')
  await key('Space')
  await page.waitForFunction(() => document.body.dataset.frame !== '0')
  await key('Space')
  await key('.')
  await key('s')
  await click('#finish button:nth-child(2)')
  await click('#size')
  await snap('distance')
  await click('#size')
  await click('#finish button:last-child')
  await snap('silhouette')
  await click('#finish button:first-child')
  await key('b')
  await key('h')
  await page.mouse.move(500, 350)
  await page.mouse.down()
  await page.mouse.move(895, 350)
  await page.mouse.up()
  await snap('reverse')
  await key('h')
  await key('r')
  for (const actor of ['clerk', 'waitress']) {
    const prefix = actor === 'clerk' ? '' : 'waitress-'
    await page.setViewportSize({ width: 1360, height: 900 })
    await click('#poses')
    await click('#' + actor)
    await click('#tripo')
    await page.waitForSelector('body[data-loaded=tripo]')
    assert.equal(await page.locator('#source').getAttribute('download'), actor + '.webp')
    await snap(prefix + 'tripo')
    await click('#reverse')
    await snap(prefix + 'tripo-back')
    await click('#portrait')
    await snap(prefix + 'tripo-face')
    await click('#profile')
    await click('#material button:last-child')
    await snap(prefix + 'tripo-clay')
    await key('r')
    await click('#motion')
    await page.waitForSelector('body[data-loaded=motion]')
    await click('#material button:first-child')
    await click('#portrait')
    const crop = () => page.locator('#rig').screenshot()
    const restFace = await crop()
    await page.locator('#mouth').fill('1')
    await snap(prefix + 'motion-open')
    const snarl = await crop()
    assert(!snarl.equals(restFace))
    await click('#blink')
    assert(!snarl.equals(await crop()))
    await page.locator('#mouth').fill('0')
    await snap(prefix + 'motion-shut')
    await click('#profile')
    await snap(prefix + 'motion-shut-side')
    await click('#profile')
    await click('#auto')
    assert(restFace.equals(await crop()), 'Auto did not restore the original expression')
    await click('#hand')
    await page.locator('#grip').fill('0')
    const relaxed = await crop()
    await page.locator('#grip').fill('1')
    assert(!relaxed.equals(await crop()))
    await snap(prefix + 'motion-grasp')
    await key('r')
    for (const [i, name] of [
      [2, 'idle'],
      [3, 'walk'],
      [4, 'lunge'],
    ]) {
      await click('#moves button:nth-child(' + i + ')')
      await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 0.018)
      const slider = page.locator('#scrub')
      const bounds = await slider.boundingBox()
      await page.mouse.click(bounds.x + bounds.width * 0.44, bounds.y + bounds.height / 2)
      await snap(prefix + 'motion-' + name)
      assert.match(await page.locator('#play').innerText(), /play/i)
      const held = Number(await slider.inputValue())
      assert(Math.abs(held - 0.44) < 0.015, name + ' scrubbed to ' + held)
      const posed = await crop()
      await key('.')
      assert(!posed.equals(await crop()), name + ' did not advance')
    }
    await click('#size')
    await snap(prefix + 'motion-distance')
    await key('r')
    await click('#profile')
    await snap(prefix + 'motion-side')
    await click('#reverse')
    await snap(prefix + 'motion-back')
    await key('r')
    if (actor === 'waitress') {
      // Inspect both sides of the moving jaw, including the underside
      // during a head turn, away from the outstretched arms.
      await click('#moves button:nth-child(2)')
      await page.locator('#scrub').fill('0.28')
      await click('#portrait')
      await click('#profile')
      await snap('waitress-profile')
      const rect = await page.locator('#rig').boundingBox()
      await page.mouse.move(rect.x + 510, rect.y + 300)
      await page.mouse.down()
      await page.mouse.move(rect.x + 117, rect.y + 300)
      await page.mouse.up()
      await snap('waitress-other-profile')
      await page.mouse.down()
      await page.mouse.move(rect.x + 213, rect.y + 221)
      await page.mouse.up()
      await page.locator('#mouth').fill('1')
      await snap('waitress-under-jaw')
      await key('r')
      await click('#moves button:nth-child(4)')
      await page.locator('#scrub').fill('0.44')
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await snap(prefix + 'motion-mobile')
    await fit()
    await click('#tripo')
    await page.waitForSelector('body[data-loaded=tripo]')
    await snap(prefix + 'tripo-mobile')
    await fit()
  }
  await click('#poses')
  await click('#cast button:nth-child(2)')
  await snap('mobile')
  await fit()
  await click('#motion')
  await page.waitForSelector('body[data-loaded=motion][data-character=waitress]')
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 0.02)
  await click('#clerk')
  await page.waitForSelector('body[data-loaded=motion][data-character=clerk]')
  await click('#waitress')
  await page.waitForSelector('body[data-loaded=motion][data-character=waitress]')
  await page.setViewportSize({ width: 320, height: 640 })
  await fit()
  const outfits = {
    male: 'male', female: 'female', garage: 'male', varsity: 'female',
    tourist: 'male', rosie: 'female', punk: 'male', jogger: 'female',
  }
  for (const [actor, base] of Object.entries(outfits)) {
    await click('#' + actor)
    await page.waitForSelector('body[data-loaded=motion][data-character=' + actor + ']')
    assert(await page.locator('#poses').isDisabled())
    assert.equal(await page.locator('#source').getAttribute('download'), base + '-front.png')
    await fit()
    await page.setViewportSize({ width: 1360, height: 880 })
    await click('#moves button:nth-child(3)')
    await page.locator('#scrub').fill('0.17')
    await snap(actor + '-walk')
    await click('#reverse')
    assert.equal(await page.locator('#source').getAttribute('download'), base + '-back.png')
    await snap(actor + '-back')
    await key('r')
    await click('#moves button:last-child')
    await page.locator('#scrub').fill('0.43')
    await snap(actor + '-reach')
    await click('#profile')
    await snap(actor + '-profile')
    await click('#portrait')
    await snap(actor + '-snarl')
    await click('#blink')
    await snap(actor + '-blink')
    await key('r')
    await click('#tripo')
    await page.waitForSelector('body[data-loaded=tripo]')
    await snap(actor + '-master')
    await click('#motion')
    await page.waitForSelector('body[data-loaded=motion]')
    await page.setViewportSize({ width: 320, height: 640 })
    await fit()
    await snap(actor + '-phone')
  }
  await click('#clerk')
  await click('#poses')
  assert.equal(await page.locator('body').getAttribute('data-actor'), 'clerk')
  assert.deepEqual(errors, [])
  console.log('Infected study passed offline.')
} finally {
  await browser.close()
}
