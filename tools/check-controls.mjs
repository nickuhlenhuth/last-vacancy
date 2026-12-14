import { gear } from './check-gear.mjs'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { mkdirSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const out = '.test/controls'
mkdirSync(out, { recursive: true })
const url = pathToFileURL(process.cwd() + '/Last Vacancy 3D.html').href + '#qa'
const options = existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}
const browser = await chromium.launch({ ...options, args: ['--enable-unsafe-swiftshader'] })
const errors = []
async function balanceTests() {
  const probe = await browser.newPage({ offline: true })
  const { outputFiles } = await build({
    entryPoints: ['tools/check-balance.js'],
    bundle: true, write: false, globalName: 'balance', format: 'iife',
    define: { __AUDIO_BANK__: '{}' },
    loader: { '.glb': 'binary', '.webp': 'dataurl' },
  })
  await probe.addScriptTag({ content: outputFiles[0].text })
  const result = await probe.evaluate(() => balance.check())
  await probe.close()
  assert.deepEqual(result.shotgun, [5, 3, 2, 1, 0])
  assert.equal(result.farHead, 1)
  assert.equal(result.headshots, 0)
  assert.deepEqual(result.group, { hp: [6, 8], hits: 1, shots: 1 })
  assert.deepEqual(result.pistol, [1, 9])
  assert.deepEqual(result.rifle, [1, 9])
  assert(result.wide > result.aimed && result.aimed > 0 && result.settled === 0)
  assert.deepEqual(result.knife, [2, 2, 2, 9, 9, 9, 2])
  assert.deepEqual(result.backstab, ['BACKSTAB!', 1, 0, 0, true])
  assert.deepEqual(result.slash, ['SLASH!', false])
  assert.deepEqual(result.blocked, [0, 0, 0, 0])
  assert.deepEqual(result.grenade, [6, 3, 1, 0])
  assert.deepEqual(result.strikes, [40, 40, 20, 20, 20, 20, 20, 20, 20, 20])
  assert.equal(result.strong.length, 12)
  for (const test of result.strong) {
    assert.deepEqual(test.health, test.wave === 1 ? [9, 6, 3, 0] : [12, 8, 4, 0], JSON.stringify(test))
    assert.equal(test.kills, 1)
    assert.equal(test.criticals, 1)
  }
  console.log('Loadout range, accuracy, cover, backstabs and blast damage passed.')
}

async function open(hasTouch) {
  const viewport = hasTouch ? { width: 390, height: 844 } : { width: 1280, height: 720 }
  const page = await browser.newPage({ offline: true, viewport, hasTouch, isMobile: hasTouch })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push(r.url())
  })
  // Drive the real page one 50 ms frame at a time, even on software WebGL.
  const time = Date.now()
  await page.clock.install({ time })
  await page.clock.pauseAt(time + 10000)
  await page.goto(url)
  await page.waitForSelector('body[data-mode=ready]', { state: 'attached' })
  const state = () => page.evaluate(() => window.inspectLot())
  const frames = async (n) => {
    for (let i = 0; i < n; i++) await page.clock.fastForward(50)
    return state()
  }
  const snap = (name) => page.screenshot({ path: out + '/' + name + '.jpg', quality: 92 })
  const key = (k) => page.keyboard.press(k)
  await frames(2)
  return { page, key, frames, state, snap }
}

async function desktop() {
  const { page, key, frames, state, snap } = await open(false)
  const { mouse, keyboard } = page
  const right = { button: 'right' }
  await gear({ page, key, frames, state, snap })
  await snap('keys')
  await key('Enter')
  await mouse.move(640, 360)
  const start = await frames(2)
  await mouse.down(right)
  const aimed = await frames(4)
  assert.equal(aimed.controls.zoom, 1.42)
  assert.equal(aimed.controls.shots, 0)
  await snap('aim')
  await mouse.down()
  await mouse.up()
  const fired = await frames(4)
  assert.equal(fired.controls.shots, 1)
  assert.equal(fired.controls.focus, 1)
  await mouse.up(right)
  assert.equal((await frames(4)).controls.zoom, 1)
  await mouse.down(right)
  assert.equal((await frames(4)).controls.reload, 0)
  await key('r')
  await key('Enter')
  const reload = await frames(9)
  assert.equal(reload.controls.focus, 0)
  assert(reload.controls.reload > 0 && reload.controls.shots === 1)
  await snap('reload')
  assert.equal((await frames(16)).controls.focus, 1)
  assert.equal(await page.textContent('#count'), '08')
  await key('p')
  await frames(1)
  await snap('pause')
  await page.locator('#speed').fill('75')
  assert.equal(await page.textContent('#speed-value'), '75%')
  await mouse.up(right)
  await key('p')
  const resumed = await frames(4)
  assert.equal(resumed.controls.focus, 0)
  assert.equal(resumed.controls.zoom, 1)
  await keyboard.down('ArrowRight')
  const turn = await frames(2)
  await keyboard.up('ArrowRight')
  assert(Math.abs(resumed.yaw - turn.yaw - 0.0023 * 720 * 0.1 * 0.75) < 0.0001)

  await key('t')
  await key('Enter')
  await keyboard.down('w')
  const walk = await frames(4)
  await keyboard.down('Shift')
  const run = await frames(4)
  assert.equal(run.controls.sprint, 1)
  assert(walk.position[2] - run.position[2] > 1.5 * (start.position[2] - walk.position[2]))
  await snap('sprint')
  await key('c')
  const crouch = await frames(4)
  assert.equal(crouch.controls.sprint, 0)
  assert(crouch.position[1] < 1.05)
  assert(run.position[2] - crouch.position[2] < 0.6 * (start.position[2] - walk.position[2]))
  await keyboard.up('Shift')
  await keyboard.up('w')
  await snap('crouch')
  await key('Space')
  const jump = await frames(5)
  assert(jump.position[1] > 1.9)
  assert.equal(jump.controls.shots, 0)
  await key('Space')
  await snap('jump')
  assert.equal((await frames(6)).controls.height, 0)
  await keyboard.down('Control')
  assert.equal((await frames(4)).controls.duck, 1)
  await keyboard.up('Control')
  assert.equal((await frames(4)).controls.duck, 0)

  // Wait for the clerk to close in, then make room during a partial reload.
  const gap = (s) => Math.hypot(s.cast[0].body[0] - s.position[0], s.cast[0].body[2] - s.position[2])
  let before = await state()
  for (let n = 0; n < 50 && gap(before) > 1.4; n++) before = await frames(1)
  assert(gap(before) <= 1.4)
  await key('Enter')
  await key('r')
  await key('v')
  await frames(2)
  await snap('shove')
  const after = await frames(4)
  assert(gap(after) > gap(before) + 0.9)
  assert.equal(after.cast[0].hp, 9)
  assert(after.controls.reload > 0)
  await key('v')
  assert.equal((await state()).controls.shove, after.controls.shove)
  await frames(14)
  assert.equal(await page.textContent('#count'), '08')
  await key('t')
  const reset = await frames(2)
  assert.deepEqual(reset.controls, start.controls)
  // Exercise the no-pointer-lock path too. A right drag can turn and fire
  // without a second shot on release or an unintended reload.
  await page.evaluate(() => { document.querySelector('#scene').requestPointerLock = undefined })
  await key('Enter')
  await frames(2)
  await mouse.move(640, 360)
  await mouse.down(right)
  const zoomed = await frames(4)
  const target = zoomed.cast[1]
  const dragSpeed = (2.3 * 0.0023 * 0.75) / zoomed.controls.zoom
  await mouse.move(
    640 + (zoomed.yaw - target.yaw) / dragSpeed,
    360 + (zoomed.pitch - target.pitch) / dragSpeed,
  )
  await mouse.down()
  await mouse.up()
  await mouse.up(right)
  const drag = await frames(5)
  assert(drag.yaw < -0.1 && drag.controls.focus === 0)
  assert.equal(drag.controls.shots, 1)
  assert.equal(drag.cast[1].hp, 6)
  assert.equal(drag.controls.reload, 0)
  await mouse.click(710, 360, { button: 'middle' })
  assert((await state()).controls.shove > 0)
  await frames(8)
  await keyboard.down('s')
  await keyboard.down('Shift')
  assert.equal((await frames(4)).controls.sprint, 0)
  await keyboard.up('s')
  await keyboard.down('w')
  await keyboard.down('q')
  const focus = await frames(5)
  assert.equal(focus.controls.focus, 1)
  assert.equal(focus.controls.sprint, 0)
  await keyboard.up('q')
  assert.equal((await frames(4)).controls.sprint, 1)
  await keyboard.up('w')
  await keyboard.up('Shift')
  await key('t')
  await key('Enter')
  await frames(1)
  for (let i = 0; i < 8; i++) {
    await key('Enter')
    await frames(4)
  }
  assert.equal(await page.textContent('#count'), '00')
  assert((await state()).controls.reload > 0)
  await frames(20)
  assert.equal(await page.textContent('#count'), '08')
  await page.close()
}

async function touch() {
  const { page, frames, state, snap } = await open(true)
  const tap = async (id) => {
    const { x, y, width, height } = await page.locator('#' + id).boundingBox()
    await page.touchscreen.tap(x + width / 2, y + height / 2)
  }
  await tap('trigger')
  await frames(2)
  await snap('phone')
  for (const i of [2,3,4,5,1]) {
    await tap('slots button:nth-child('+i+')')
    assert.equal((await frames(5)).loadout.visible,i)
    assert.equal(await page.textContent('#fire'),i===4?'Slash':i===5?'Throw':'Fire')
    assert.equal(await page.locator('#aim').isVisible(),i<4)
    await snap('phone-slot'+i)
    if (i === 2 || i === 3) {
      await tap('aim')
      assert.equal((await frames(4)).controls.focus, 1)
      await snap('phone-sights'+i)
      await tap('aim')
      assert.equal((await frames(4)).controls.focus, 0)
    }
  }
  // Send a sustained thumb drag beyond the top of Move, then release.
  const touch = await page.context().newCDPSession(page)
  const drag = (type, points) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  const box = await page.locator('#walk').boundingBox()
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await drag('touchStart', [{ x, y }])
  await drag('touchMove', [{ x, y: y - 60 }])
  assert.equal((await frames(4)).controls.sprint, 1)
  await drag('touchEnd', [])
  assert.equal((await frames(4)).controls.sprint, 0)
  await tap('aim')
  await tap('duck')
  const low = await frames(4)
  assert.equal(low.controls.focus, 1)
  assert.equal(low.controls.duck, 1)
  await snap('phone-aim')
  await tap('fire')
  assert.equal((await state()).controls.shots, 1)
  await tap('ammo')
  await tap('jump')
  await tap('shove')
  const active = await frames(4)
  assert(active.controls.shove && active.controls.reload && active.controls.height)
  await tap('pause')
  await frames(1)
  await snap('phone-pause')
  await page.setViewportSize({ width: 844, height: 390 })
  // Mobile orientation changes cross a compositor frame before the resize
  // event reaches the paused game loop.
  await page.waitForFunction(() => document.querySelector('#fx').width === 844)
  await frames(2)
  await snap('landscape-pause')
  await tap('resume')
  await frames(20)
  await snap('landscape')
  await tap('slots button:nth-child(3)')
  assert.equal((await frames(5)).loadout.visible,3)
  await snap('touch-rifle')
  await tap('tally')
  assert(await page.locator('#scoreboard').isVisible())
  await snap('touch-team')
  await tap('tally')
  assert(await page.locator('#scoreboard').isHidden())
  // Replay the exchange using only the tap controls in both orientations.
  for (const width of [844,390]) {
    await page.keyboard.press('t')
    if (width === 390) await page.setViewportSize({width,height:844})
    await page.waitForFunction(w=>document.querySelector('#fx').width === w,width)
    await frames(2)
    await tap('trigger')
    await tap('slots button:nth-child(3)')
    await frames(5)
    await tap('fire')
    const { brass } = (await frames(2)).loadout
    assert.equal(brass.length, 1)
    const [[x, y, z]] = brass
    assert(x > 0 && x < .95 && Math.abs(y) < .95 && Math.abs(z) < 1, 'Brass left the ' + width + 'px view')
    await snap('touch-brass-'+width)
    await tap('ammo')
    assert((await frames(5)).controls.reload > 0)
    await snap('touch-drop-'+width)
    await frames(6)
    await snap('touch-exchange-'+width)
    const label = await page.locator('#reload').boundingBox()
    const ammo = await page.locator('#ammo').boundingBox()
    assert(label.x > width/2 && label.y+label.height <= ammo.y+3)
    assert.equal((await frames(14)).loadout.stock[2],24)
  }
  await page.close()
}

try {
  await balanceTests()
  await desktop()
  await touch()
  assert.deepEqual(errors, [])
  console.log('Offline desktop and touch controls passed.')
} finally {
  await browser.close()
}
