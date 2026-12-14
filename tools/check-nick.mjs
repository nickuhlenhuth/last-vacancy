import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const folder = '.test/nick'
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({
  ...(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const page = await browser.newPage({
    offline: true,
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('INVALID_')) errors.push(m.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const key = (k) => page.keyboard.press(k)
  const status = () => page.evaluate(() => study.status())
  const snap = async (name) => {
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 96 })
  }
  const frame = (yaw, phase = 0) =>
    page.evaluate(
      ([yaw, phase]) => {
        study.view.yaw = yaw
        study.model.seek(phase)
        study.draw(0)
      },
      [yaw, phase],
    )
  await page.goto(pathToFileURL(process.cwd() + '/Nick Study.html').href + '#qa')
  await page.waitForSelector('body[data-ready=yes]')
  assert.equal((await status()).name, 'Idle')
  await snap('start')
  await key('p')
  assert.equal((await status()).paused, true)
  const check = await page.evaluate(() => {
    const { asset, animations } = study.model
    const names = []
    let vertices = 0
    asset.traverse((o) => {
      if (o.isBone) names.push(o.name)
      if (!o.isMesh || o !== asset.getObjectByName('Nick')) return
      if (!o.isSkinnedMesh) throw Error('Detached mesh ' + o.name)
      const { skinWeight: w, position, uv } = o.geometry.attributes
      if (!uv || !position || !w) throw Error('Missing print attributes on ' + o.name)
      for (let i = 0; i < w.count; i++) {
        const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)
        if (!Number.isFinite(sum) || Math.abs(sum - 1) > 0.00025)
          throw Error('Invalid weights on ' + o.name)
      }
      vertices += w.count
    })
    for (const clip of animations)
      for (const track of clip.tracks) {
        const { values } = track,
          n = track.getValueSize()
        if (!values.every(Number.isFinite)) throw Error('Invalid track ' + track.name)
        for (let i = 0; i < n; i++)
          if (Math.abs(values[i] - values[values.length - n + i]) > 0.0002)
            throw Error('Loop discontinuity in ' + clip.name + ' ' + track.name)
      }
    return { names, vertices, clips: animations.map((a) => a.name).sort() }
  })
  console.log(check.names.length, 'joints,', check.vertices, 'exported vertices')
  assert.deepEqual(check.clips, ['Creep', 'Idle', 'Jump', 'Run', 'Walk'])
  for (const j of [
    'Head',
    'Spine2',
    'Satchel',
    'LeftFoot',
    'RightFoot',
    'LeftHandIndex1',
    'RightHandThumb3',
  ])
    assert(check.names.includes(j))
  // Sweep the exported soles and check the jaw silhouette as the head turns.
  const { contacts, projection } = await page.evaluate(() => {
    const { model } = study
    const skin = model.asset.getObjectByName('Nick')
    const p = model.asset.position.clone()
    const pos = skin.geometry.attributes.position
    const soles = []
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.125) soles.push(i)
    // Nick is looking over his shoulder in the source. Measure along the face
    // in bind space and exclude the raised jacket collar from the throat sample.
    const forward = p.clone().set(-0.6, 0, 0.8)
    function landmark(height, width) {
      let sample,
        front = -Infinity
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getX(i)) > width || Math.abs(pos.getY(i) - height) > 0.008) continue
        const distance = p.fromBufferAttribute(pos, i).dot(forward)
        if (distance <= front) continue
        front = distance
        sample = (inverse) =>
          skin
            .getVertexPosition(i, p)
            .applyMatrix4(skin.matrixWorld)
            .applyMatrix4(inverse)
            .dot(forward)
      }
      if (!sample) throw Error('Missing profile landmark at ' + height)
      return sample
    }
    const chin = landmark(1.589, 0.09)
    const throat = landmark(1.547, 0.04)
    const { bones, boneInverses } = skin.skeleton
    const headBind = boneInverses[bones.indexOf(model.head)]
    const inverse = model.head.matrixWorld.clone()
    const contacts = {},
      projection = {}
    for (const clip of model.animations) {
      model.play(clip.name, false)
      const heights = []
      let minimum = Infinity
      for (let f = 0; f < 60; f++) {
        model.seek(f / 60)
        inverse.multiplyMatrices(model.head.matrixWorld, headBind).invert()
        minimum = Math.min(minimum, 1000 * (chin(inverse) - throat(inverse)))
        let y = Infinity
        skin.skeleton.update()
        for (const i of soles) {
          skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld)
          y = Math.min(y, p.y)
        }
        heights.push((y * 1000) / model.asset.scale.x)
      }
      contacts[clip.name] = [Math.min(...heights), Math.max(...heights)]
      projection[clip.name] = minimum
    }
    model.play('Idle', false)
    return { contacts, projection }
  })
  console.log('Lowest sole over each cycle (mm)', contacts)
  console.log('Minimum chin projection beyond throat (mm)', projection)
  for (const [name, [low, high]] of Object.entries(contacts)) {
    assert(projection[name] > 45, name + ' lost chin definition in profile')
    assert(Number.isFinite(low) && low > -6, name + ' below floor')
    if (name === 'Jump') assert(high > 200)
    else if (name === 'Run') assert(high > 8 && high < 160)
    else assert(high < 12, name + ' lost floor contact')
  }
  await key('g')
  for (const action of ['Idle', 'Walk', 'Run']) {
    await page.evaluate((action) => study.model.play(action, false), action)
    await frame(-1, 0.12)
    await snap('carry-' + action)
    assert(await page.evaluate(() => study.model.attachment.shell.visible))
    const fit = await page.evaluate(() => {
      const { asset, attachment } = study.model
      const mesh = asset.getObjectByName('Nick')
      const { handSpace, skinIndex, skinWeight, _carry } = mesh.geometry.attributes
      const local = attachment.shell.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
      const vec = () => asset.position.clone().setScalar(0)
      const thumb = [],
        nail = new Map()
      const fingers = { Index: [], Middle: [], Ring: [], Pinky: [] }
      const names = mesh.skeleton.bones.map(
        (b) => b.name.match(/^RightHand(Thumb|Index|Middle|Ring|Pinky)[23]$/)?.[1],
      )
      const along = vec().set(-0.15, 0.21, -0.966),
        across = vec().set(0.48, 0.865, 0.135)
      const axis = vec().crossVectors(along, across)
      const center = vec().set(-32.6, 62, -84.5)
      for (let i = 0; i < skinIndex.count; i++) {
        let j = 0
        for (let k = 1; k < 4; k++)
          if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, j)) j = k
        const digit = names[skinIndex.getComponent(i, j)]
        if (!digit) continue
        const q = mesh.getVertexPosition(i, vec()).applyMatrix4(local).multiplyScalar(1000)
        if (digit === 'Thumb') {
          thumb.push(q)
          const v = vec().fromBufferAttribute(handSpace, i).sub(center)
          if (Math.hypot(v.dot(along) / 8, v.dot(across) / 6) < 1 && Math.abs(v.dot(axis)) < 6)
            nail.set(i, q)
        } else if (_carry.getZ(i) < 0) fingers[digit].push(q)
      }
      const normal = vec(),
        ids = mesh.geometry.index.array
      for (let i = 0; i < ids.length; i += 3) {
        const a = nail.get(ids[i]),
          b = nail.get(ids[i + 1]),
          c = nail.get(ids[i + 2])
        if (a && b && c) normal.add(vec().subVectors(b, a).cross(vec().subVectors(c, a)))
      }
      function closest(a, b) {
        let min = Infinity
        for (const p of a) for (const q of b) min = Math.min(min, p.distanceToSquared(q))
        return Math.sqrt(min)
      }
      const { Index, Middle, Ring, Pinky } = fingers
      // In Carry, the last two segments of both fingers curl across the
      // wrist's XZ plane. Measure their thickness independent of camera angle.
      function width(points) {
        const y = points.map((p) => p.y)
        return Math.max(...y) - Math.min(...y)
      }
      return {
        up: normal.normalize().y,
        indexRatio: width(Index) / width(Middle),
        gaps: [
          closest(thumb, Index),
          closest(thumb, Middle),
          closest(Index, Middle),
          closest(Middle, Ring),
          closest(Ring, Pinky),
        ],
      }
    })
    console.log(action, 'nail normal Y, index/middle width ratio and fingertip gaps in mm', fit)
    assert(fit.up > 0.9, action + ' rotated the thumbnail sideways')
    assert(fit.indexRatio > 0.92 && fit.indexRatio < 1.04, action + ' distorted index thickness')
    assert(
      fit.gaps.every((d) => Number.isFinite(d) && d > 0.5),
      action + ' lost finger separation',
    )
  }
  await key('g')
  await key('1')
  await frame(0.36)
  await snap('home')
  await key('f')
  await snap('portrait')
  await key('c')
  assert(await page.locator('#reference').isVisible())
  await snap('comparison')
  await key('c')
  await frame(1.92)
  await snap('profile')
  await frame(-1.03)
  await snap('opposite')
  await key('h')
  await page.setViewportSize({ width: 900, height: 780 })
  await page.evaluate(() => Object.assign(study.view, { pitch: 0, zoom: 0.204, y: 0.035 }))
  await frame(-1.03)
  await snap('jaw')
  await page.setViewportSize({ width: 1440, height: 900 })
  await key('h')
  await key('r')
  await frame(Math.PI)
  await snap('rear')
  for (const [i, name] of ['Idle', 'Walk', 'Run', 'Creep', 'Jump'].entries()) {
    await key(String(i + 1))
    assert.equal((await status()).name, name)
    await frame([0.36, -0.54, 1.12, -0.9, 0.64][i], [0, 0.08, 0.04, 0.28, 0.47][i])
    await snap('pose-' + name)
  }
  await key('2')
  await page.locator('#timeline').fill('346')
  const old = await status()
  assert(Math.abs(old.phase - 0.346) < 0.002 && old.paused)
  await key('.')
  assert((await status()).phase > old.phase)
  await key('s')
  assert.equal((await status()).config.speed, 0.25)
  await key('Space')
  await page.waitForTimeout(250)
  await key('p')
  assert((await status()).phase > old.phase + 0.02)
  await key('1')
  await key('r')
  const start = await status()
  await page.mouse.move(630, 405)
  await page.mouse.down()
  await page.mouse.move(790, 449, { steps: 5 })
  await page.mouse.up()
  await page.mouse.wheel(0, -179)
  await page.waitForTimeout(100)
  const moved = await status()
  assert(moved.view.yaw > start.view.yaw && moved.view.zoom < 1)
  await key('r')
  assert.deepEqual((await status()).view, start.view)
  await key('a')
  await page.waitForTimeout(210)
  assert((await status()).view.yaw > start.view.yaw)
  await key('a')
  await key('v')
  assert.equal((await status()).config.comic, false)
  await snap('base')
  await key('v')
  for (const back of ['Motel', 'Studio', 'Paper']) {
    await key('b')
    assert.equal((await status()).config.backdrop, back)
    await snap(back)
  }
  await key('t')
  const file = (config) =>
    page.setInputFiles('#file', {
      name: 'preset.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(config)),
    })
  await file({ line: 4, quality: 'wrong' })
  assert.equal((await status()).config.line, start.config.line)
  await file({ line: 2.1, backdrop: 'Studio' })
  await page.waitForFunction(() => study.config.line === 2.1)
  await snap('tune')
  await page.click('#defaults')
  await key('Escape')
  await key('h')
  assert(await page.locator('#modes').isHidden())
  await key('h')
  for (const [w, h] of [
    [1024, 720],
    [812, 375],
    [390, 844],
    [360, 720],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await page.locator('#modes button').nth(2).tap()
    assert.equal((await status()).name, 'Run')
    await frame(1.29, 0.39)
    await snap('size-' + w)
    const cuts = await page.evaluate(() =>
      [...document.querySelectorAll('nav button,footer button')]
        .filter((b) => {
          const { left, right, bottom, top } = b.getBoundingClientRect()
          return left < 0 || right > innerWidth || bottom > innerHeight || top < 0
        })
        .map((b) => b.title),
    )
    assert.deepEqual(cuts, [])
  }
  await page.tap('#portrait')
  await snap('phone-portrait')
  await page.tap('#hide')
  assert(await page.locator('#modes').isHidden())
  await page.touchscreen.tap(154, 378)
  await page.locator('#modes').waitFor({ state: 'visible', timeout: 2500 })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(pathToFileURL(process.cwd() + '/Nick Comparison.html').href)
  await page.waitForSelector('body[data-ready=yes]')
  assert.match(await page.locator('#left').innerText(), /1,506,910/)
  assert.match(await page.locator('#right').innerText(), /103,112/)
  await snap('sources')
  for (const mode of ['original', 'rig', 'updated']) {
    await page.click('[data-view=' + mode + ']')
    assert.equal(await page.locator('body').getAttribute('data-mode'), mode)
    assert(await page.locator('#right').isHidden())
  }
  await snap('revised-front')
  await page.mouse.move(900, 390)
  await page.mouse.down()
  await page.mouse.move(756, 421, { steps: 3 })
  await page.mouse.up()
  await snap('left-eye')
  await page.click('#clay')
  await snap('left-eye-clay')
  await page.click('#clay')
  await page.click('#body')
  await page.click('#reset')
  await page.click('#face')
  await page.click('[data-view=both]')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('phone-sources')
  assert.deepEqual(errors, [])
  console.log('Nick study and comparison passed offline.')
} finally {
  await browser.close()
}
