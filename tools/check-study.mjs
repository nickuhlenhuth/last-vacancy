import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const folder = '.test/study'
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({
  ...(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('INVALID_')) errors.push(m.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const status = () => page.evaluate(() => window.study.status())
  const key = (k) => page.keyboard.press(k)
  const step = (dt) => page.evaluate((dt) => window.study.step(dt), dt)
  const snap = async (name) => {
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    )
    await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 95 })
  }
  await page.goto(pathToFileURL(process.cwd() + '/Viewmodel Study.html').href + '#qa')
  await page.waitForSelector('body[data-ready=yes]')
  const initial = await status()
  await snap('home')
  assert.equal(initial.state, 'Idle')
  const bones = await page.evaluate(() => {
    const { asset } = study.model
    const list = []
    asset.traverse((obj) => {
      if (obj.isBone) list.push(obj.name)
      if (obj.isSkinnedMesh) {
        const { skinWeight: w, color, uv } = obj.geometry.attributes
        if (!color || !uv) throw Error('Missing paint or UVs')
        for (let i = 0; i < w.count; i++) {
          const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)
          if (Math.abs(1 - sum) > 0.0002) throw Error('Unnormalized weights')
        }
      }
    })
    if (asset.getObjectByName('Sidearm').parent.name !== 'Wrist') throw Error('Prop detached')
    if (asset.getObjectByName('CaseFX').parent.name !== 'Slide') throw Error('Missing FX marker')
    return list
  })
  assert.equal(bones.length, 17)
  for (const finger of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) {
    for (let j = 1; j <= 3; j++) assert(bones.includes(finger + j))
  }
  await key('p')
  await key('h')
  await snap('player')
  // Pan by one render pixel at the pivot and follow the metal in the default
  // pose. Screen-space noise will change even after compensating for the pan.
  const drift = await page.evaluate(() => {
    const { config, view, step } = study
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2')
    const { width: w, height: h } = canvas
    const width = Math.floor(w * 0.105)
    const height = Math.floor(h * 0.22)
    const read = () => {
      step(0)
      const pixels = new Uint8Array(width * height * 4)
      gl.readPixels(w >> 1, Math.floor(h * 0.42), width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    const x = view.x
    const before = read()
    view.x += (2 * config.distance * Math.tan((config.fov * Math.PI) / 360)) / h
    const after = read()
    view.x = x
    step(0)
    let total = 0
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width - 1; col++) {
        const i = (row * width + col) * 4
        for (let c = 0; c < 3; c++) total += Math.abs(before[i + c] - after[i + c + 4])
      }
    }
    return total / ((width - 1) * height * 3)
  })
  assert(drift < 4, `Excessive texture shimmer after a one-pixel pan (${drift.toFixed(2)}/255)`)
  // A whole-pixel pan misses glints that appear and vanish between pixels.
  // Measure how far each idle frame deviates from its two neighbors at 60 Hz.
  const flicker = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2')
    const { width: w, height: h } = canvas
    const regions = [
      ['metal', 0.065, 0.32, 0.13, 0.23],
      ['glove', 0, 0.61, 0.12, 0.082],
    ].map(([name, x, y, width, height]) => {
      const cols = Math.floor(h * width)
      const rows = Math.floor(h * height)
      const frames = Array.from({ length: 3 }, () => new Uint8Array(cols * rows * 4))
      const left = Math.floor(w / 2 + x * h)
      const bottom = Math.floor((1 - y - height) * h)
      return { name, left, bottom, cols, rows, frames, sum: 0 }
    })
    for (let i = 0; i < 8; i++) study.step(1 / 60)
    const count = 36
    for (let i = 0; i < count + 2; i++) {
      study.step(1 / 60)
      for (const r of regions) {
        const [a, b, c] = r.frames
        gl.readPixels(r.left, r.bottom, r.cols, r.rows, gl.RGBA, gl.UNSIGNED_BYTE, c)
        if (i >= 2) {
          for (let j = 1; j < c.length; j += 4) r.sum += (b[j] - (a[j] + c[j]) / 2) ** 2
        }
        r.frames = [b, c, a]
      }
    }
    return regions.map((r) => [r.name, Math.sqrt(r.sum / (r.cols * r.rows * count))])
  })
  for (const [area, rms] of flicker) {
    console.log(`Idle brightness fluctuation on ${area}: ${rms.toFixed(2)}/255 RMS`)
    assert(rms < 1.4, `Excessive idle shimmer on ${area}`)
  }
  await key('Space')
  const flash = await status()
  assert.equal(flash.shots, 1)
  assert(flash.hammer < initial.hammer - 0.2)
  await snap('flash')
  assert.deepEqual((await status()).age, flash.age)
  await key('.')
  // Check the reveal in the animated marker's local space, including a
  // wrist edit on a held frame. A fixed offset would drift off the artwork.
  const localCase = () =>
    page.evaluate(() => {
      const { asset, pivot, fx } = study.model
      const marker = asset.getObjectByName('CaseFX')
      const point = marker.position.clone().fromArray(fx.live[0])
      return marker.worldToLocal(pivot.localToWorld(point)).toArray()
    })
  assert((await localCase())[1] < -0.2)
  await key('.')
  const emerging = await localCase()
  assert(emerging.every((v) => Math.abs(v) < 0.04))
  await snap('emerging')
  const bend = (value) =>
    page.evaluate((angle) => {
      study.config.wrist = angle
      study.step(0)
    }, value)
  await bend(12)
  assert((await localCase()).every((v, i) => Math.abs(v - emerging[i]) < 1e-5))
  await bend(0)
  await step(2 / 60)
  const recoil = await status()
  assert(recoil.slide > 0.5 && recoil.hammer > initial.hammer + 0.4)
  assert.equal(recoil.live.length, 1)
  await snap('recoil')
  // Inspect the silhouette from the side just after the bright flash clears.
  await step(2 / 60)
  await page.evaluate(() => Object.assign(study.view, { yaw: 0.75, zoom: 0.85, x: 2.7, y: -0.85 }))
  await snap('after-flash')
  await key('r')
  await step(7 / 60)
  const airborne = (await status()).live
  assert.notDeepEqual(airborne, recoil.live)
  await bend(-12)
  assert.deepEqual((await status()).live, airborne)
  await bend(0)
  await snap('ejected')
  await step(0.18)
  const settled = await status()
  assert(Math.abs(settled.slide) < 0.001)
  assert(Math.abs(settled.hammer - initial.hammer) < 0.001)
  await key('h')
  await page.locator('#fire').click()
  await step(0.08)
  assert.equal((await status()).live.length, 2)
  await step(1.3)
  assert.equal((await status()).live.length, 0)
  await key('s')
  assert.equal((await status()).config.speed, 0.25)
  await key('h')
  for (const [name, yaw, pitch, zoom, x, y] of [
    ['thumb', 0.42, 0.71, 0.76, -1.13, 0.9],
    ['knuckles', -2.24, -0.26, 0.86, 1.84, 1.22],
  ]) {
    await page.evaluate((v) => Object.assign(study.view, v), { yaw, pitch, zoom, x, y })
    await snap(name)
  }
  await key('h')
  await key('r')
  await page.mouse.move(520, 350)
  await page.mouse.down()
  await page.mouse.move(320, 410, { steps: 5 })
  await page.mouse.up()
  assert((await status()).camera.yaw < -1)
  await page.mouse.wheel(0, 120)
  await page.waitForFunction(() => study.view.zoom > 1.05)
  await key('r')
  assert.equal((await status()).camera.yaw, 0)
  await key('v')
  await key('b')
  assert.equal((await status()).config.comic, false)
  await snap('studio')
  await key('t')
  const select = page.locator('[name=quality]')
  for (const preset of ['Low', 'Medium', 'Ultra', 'High']) {
    await select.selectOption(preset)
    assert.equal((await status()).config.quality, preset)
  }
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()])
  await file.saveAs(folder + '/preset.json')
  await page.locator('#defaults').click()
  assert.deepEqual((await status()).config, initial.config)
  await page.locator('#file').setInputFiles(folder + '/preset.json')
  await page.waitForFunction(() => !study.config.comic && study.config.speed === 0.25)
  await page
    .locator('#file')
    .setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"line":200}'),
    })
  await page.waitForFunction(() =>
    document.querySelector('#notice').textContent.includes('Invalid'),
  )
  assert.equal((await status()).config.line, initial.config.line)
  await page.locator('#defaults').click()
  await snap('panel')
  await key('t')
  for (const [i, mode] of ['Idle', 'Walk', 'Run', 'Inspect'].entries()) {
    await key(String(i + 1))
    assert.equal((await status()).state, mode)
    await page.evaluate(() => {
      for (let i = 0; i < 41; i++) study.step(1 / 30)
    })
    await snap(mode)
  }
  await page.setViewportSize({ width: 393, height: 852 })
  await snap('portrait')
  await page.setViewportSize({ width: 1280, height: 720 })
  await key('1')
  await key('p')
  const fps = await page.evaluate(async () => {
    const next = () => new Promise(requestAnimationFrame)
    for (let i = 0; i < 20; i++) await next()
    const start = await next()
    let now = start,
      frames = 0
    while (now - start < 2000) {
      now = await next()
      frames++
    }
    return Math.round((frames * 1000) / (now - start))
  })
  console.log('Offline headless browser, 1280×720, High, 2 s idle sample:', fps, 'FPS')
  assert.deepEqual(errors, [])
  console.log('Viewmodel study passed.')
} finally {
  await browser.close()
}
