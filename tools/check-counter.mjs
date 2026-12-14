import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = '.test/counter'
mkdirSync(dir, { recursive: true })
const src = readFileSync('pulp/models/counter.glb')
const { meshes } = JSON.parse(src.toString('utf8', 20, 20 + src.readUInt32LE(12)))
assert.equal(meshes.length, 2)
for (const m of meshes)
  for (const p of m.primitives)
    for (const attr of ['TEXCOORD_0', 'NORMAL', 'COLOR_0']) assert(attr in p.attributes)
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 960, height: 640 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(pathToFileURL('Counter Study.html').href + '#qa')
  await page.waitForSelector('body[data-ready]')
  async function snap(key) {
    await page.waitForTimeout(160)
    await page.screenshot({ path: dir + '/' + key + '.jpg', quality: 93 })
  }
  await snap('home')
  await page.keyboard.press('h')
  for (const [name, ...args] of [
    ['front', 0, 0.08],
    ['left', -1.57, 0],
    ['rear', Math.PI, 0.23],
    ['right', 1.57, 0],
    ['close', -0.36, 0.49, 1.52],
  ]) {
    await page.evaluate((p) => inspectCounter(...p), args)
    await snap(name)
  }
  await page.keyboard.press('r')
  await page.keyboard.press('b')
  await page.keyboard.press('h')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('phone')
  assert.deepEqual(errors, [])
  console.log('Counter GLB and offline controls passed.')
} finally {
  await browser.close()
}
