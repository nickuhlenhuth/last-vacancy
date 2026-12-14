import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { audioBank } from './audio-bank.mjs'
import { traceClips } from './trace-clips.mjs'

const bank = await audioBank()
const labels = Object.entries(bank).flatMap(([name, files]) => files.map(() => name))
const clipCount = labels.length
const illustratedCount = Object.values(await audioBank(['nick'])).flat().length
const output = '.test/effects/'
mkdirSync(output, { recursive: true })
const options = existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}
const browser = await chromium.launch({ ...options, args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1440, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' || m.text().includes('Could not decode')) errors.push(m.text())
  })
  page.on('request', r => { if (r.url().startsWith('http')) errors.push('Unexpected network request') })
  await page.addInitScript(traceClips)
  await page.addInitScript(() => {
    // Drive the encounter at a known time so a slow test host never misses the spray.
    const raf = requestAnimationFrame
    let time = 0, loop
    window.requestAnimationFrame = (callback) => {
      if (callback.name === 'loop') loop = callback
      else return raf(callback)
    }
    window.advance = (dt) => {
      while (dt > 0) {
        const step = Math.min(50, dt)
        loop(time += step)
        dt -= step
      }
    }
    window.seed = (n) => { Math.random = () => (n = n * 16807 % 2147483647) / 2147483647 }
  })
  const key = (k) => page.keyboard.press(k)
  const snap = async (name) => {
    await page.waitForTimeout(75)
    await page.screenshot({ path: output + name + '.jpg', quality: 95 })
  }
  const advance = (dt) => page.evaluate((dt) => window.advance(dt), dt)
  const load = async (file) => {
    await page.goto(pathToFileURL(file).href + '#qa')
    await page.waitForFunction(n => document.body.dataset.mode === 'ready' &&
      (window.decoded ?? 0) === n, file === 'Last Vacancy.html' ? illustratedCount : clipCount, { timeout: 20000 })
    await advance(50)
  }
  await load('Last Vacancy.html')
  await page.mouse.click(489, 425)
  await advance(160)
  await snap('illustrated')
  assert.equal(await page.textContent('#kills'), '1')
  if (bank.shoot && bank.kill) assert.equal(await page.evaluate(() => started.length), bank.A1 ? 3 : 2)
  const voice = page.getByRole('switch', { name: 'Player voice' })
  const ambience = page.getByRole('switch', { name: 'Ambience' })
  await key('p')
  assert(await ambience.isChecked())
  await ambience.click()
  assert(await voice.isChecked())
  await voice.click()
  assert(!await voice.isChecked())
  await page.goto('about:blank')
  await load('Last Vacancy.html')
  await key('p')
  assert(!await voice.isChecked())
  assert(!await ambience.isChecked())
  await ambience.click()
  assert(!await voice.isChecked())
  await key('p')
  await page.mouse.click(489, 425)
  await advance(160)
  assert.equal(await page.textContent('#kills'), '1')
  if (bank.shoot && bank.kill) assert.equal(await page.evaluate(() => started.length), 2)
  await key('p')
  await voice.press('Space')
  assert(await voice.isChecked())
  await load('Last Vacancy 3D.html')
  const state = () => page.evaluate(() => window.inspectLot())
  // Use the game's drag controls even when headless Chrome declines pointer lock.
  await page.evaluate(() => { document.getElementById('scene').requestPointerLock = undefined })
  await key('Enter')
  await advance(50)
  const aim = async (body, index = 0, offset = 0) => {
    const info = await state(), target = info.cast[index]
    const [x,y,z] = target.joints.chest.map((v, i) => v - info.position[i])
    const yaw = body ? Math.atan2(-x, -z) + offset : target.yaw
    const pitch = body ? Math.atan2(y, Math.hypot(x,z)) : target.pitch
    await page.mouse.move(720, 450)
    await page.mouse.down()
    await page.mouse.move(720 + (info.yaw - yaw) / 0.00529, 450 + (info.pitch - pitch) / 0.00529)
    await page.mouse.up()
  }
  await key('Enter')
  await advance(200)
  assert.equal((await state()).blood, 0)
  await aim(true, 0, 0.026)
  await page.evaluate(() => seed(153))
  await key('Enter')
  await advance(150)
  const body = await state()
  assert.equal(body.cast[0].hp, 8)
  assert.equal(body.cast[0].wounds, 1)
  assert(body.blood > 50)
  await snap('body')
  if (bank.shoot?.length > 1) {
    const played = await page.evaluate(() => started)
    assert.notEqual(played[0], played[1])
  }
  await key('p')
  await advance(200)
  assert.equal((await state()).blood, body.blood)
  await voice.click()
  assert(!await voice.isChecked())
  assert(await ambience.isChecked())
  await ambience.click()
  await snap('voice-off')
  await key('p')
  await advance(1250)
  await snap('wound')
  await key('g')
  await key('h')
  await page.keyboard.down('w')
  await advance(515)
  await page.keyboard.up('w')
  await snap('wound-close')
  for (let angle = 0; angle < 4; angle++) {
    await key('v')
    await advance(40)
    assert.equal((await state()).cast[0].wounds, 1)
    await snap('wound-' + angle)
  }
  await key('h')
  await key('g')
  await advance(20)
  for (const hp of [5, 2]) {
    await aim(false)
    await key('Enter')
    await advance(380)
    assert.equal((await state()).cast[0].hp, hp)
  }
  await aim(false)
  await page.evaluate(() => seed(331))
  await key('Enter')
  await advance(80)
  await snap('flash')
  await advance(90)
  assert.equal((await state()).cast[0].hp, 0)
  assert.equal((await state()).line, '')
  assert.equal((await state()).cast[0].wounds, 4)
  assert((await state()).blood > body.blood)
  await snap('critical')
  await advance(155)
  await snap('breakup')
  await advance(365)
  await snap('rain')
  await advance(1150)
  const landed = await state()
  assert(landed.blood > 0 && landed.blood < body.blood)
  assert.equal(landed.cast[0].wounds, 4)
  await snap('stains')
  await key('t')
  await advance(40)
  assert.equal((await state()).blood, 0)
  assert.equal((await state()).cast[0].wounds, 0)
  // Use a regular infected for the three-hit torso fall.
  await key('Enter')
  await advance(80)
  for (const offset of [0.012, -0.012, 0]) {
    await aim(true, 2, offset)
    await key('Enter')
    await advance(240)
  }
  const down = (await state()).cast[2]
  assert.equal(down.hp, 0)
  assert.equal(down.wounds, 3)
  await snap('third-mark')
  if (bank.A1 && bank.B1 && bank.B15) {
    // Start a fresh session so a previous headshot cannot change the first brag.
    await page.goto('about:blank')
    await load('Last Vacancy 3D.html')
    await page.evaluate(() => { document.getElementById('scene').requestPointerLock = undefined })
    await key('p')
    assert(!await voice.isChecked())
    assert(!await ambience.isChecked())
    await ambience.click()
    await key('m')
    await key('m')
    assert(!await voice.isChecked())
    await voice.click()
    assert(await voice.isChecked())
    await key('p')
    await key('Enter')
    await advance(80)
    for (let i = 0; i < 3; i++) {
      await aim(false)
      await key('Enter')
      if (i < 2) await advance(380)
    }
    await advance(1800)
    assert.equal((await state()).line, 'A1')
    await page.mouse.move(720, 450)
    await page.mouse.down()
    await page.mouse.move(720, 340)
    await page.mouse.up()
    for (let i = 0; i < 3; i++) {
      await key('Enter')
      await advance(230)
    }
    await advance(520)
    assert.equal((await state()).line, 'B1')
    await aim(true, 1)
    await key('Enter')
    await advance(3300)
    assert.equal((await state()).line, 'B15')
    assert.equal((await state()).cast[1].wounds, 1)
  }
  // Identify actual AudioBufferSource playback by the order in which the
  // bundled MP3s were decoded. A valid cue ID alone cannot prove who spoke.
  await page.goto('about:blank')
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href + '#survival-qa')
  await page.waitForFunction(n => document.body.dataset.mode === 'book' && window.decoded === n, clipCount)
  // Tap the final mix. The page turn should be audible, then the menu should
  // go quiet with sound still enabled.
  await page.evaluate(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        const meter = this.context.createAnalyser()
        connect.call(this, meter)
        const samples = new Float32Array(meter.fftSize)
        window.peak = () => {
          meter.getFloatTimeDomainData(samples)
          return Math.max(...samples) - Math.min(...samples)
        }
      }
      return connect.call(this, target, ...args)
    }
  })
  await key('Enter')
  await page.waitForFunction(() => window.peak?.() > .001, null, { polling:20, timeout:3000 })
  await page.waitForTimeout(900)
  assert(await page.evaluate(() => peak()) < .00001, 'Continuous background noise after page turn')
  await key('Enter')
  const choose = async role => {
    await key(role)
    await key('Enter')
    await page.evaluate(() => { stepRun(profileLot.run.wait + .05); window.started.length = 0 })
  }
  const spoken = async () => (await page.evaluate(() => window.started)).map(i => labels[i])
    .filter(id => /^(zack\/)?[A-Z]\d+$/.test(id))
  await choose('2')
  await page.evaluate(() => profileLot.hurt())
  assert.match((await state()).line, /^H[1-6]$/)
  assert.deepEqual(await spoken(), ['zack/' + (await state()).line])
  await key('t')
  await choose('1')
  await page.evaluate(() => { profileLot.run.ally.hp -= 20; stepRun(.05) })
  assert.match((await spoken()).join(','), /^zack\/H[1-6]$/)
  await page.evaluate(() => profileLot.hurt())
  assert.match((await spoken())[1], /^H[1-6]$/)
  const fresh = async role => { await key('t'); await choose(role) }
  const pairs = async () => (await spoken()).filter(id => /^(zack\/)?T\d+$/.test(id))
  await fresh('1')
  await page.evaluate(() => {
    profileLot.run.ally.kills += 2
    stepRun(.05)
    profileLot.hurt()
    stepRun(1)
  })
  assert.deepEqual(await spoken(), ['T1'])
  await page.evaluate(() => stepRun(2.1))
  assert.deepEqual(await spoken(), ['T1','zack/T1'])
  await fresh('2')
  await page.evaluate(() => {
    const { actors, player } = profileLot
    for (const [i,a] of actors.slice(0,3).entries()) {
      a.delay = 0
      a.stun = 4
      a.body.copy(player)
      a.body.z -= 2
      a.body.x += (i-1) * 1.2
    }
    stepRun(3.4)
  })
  assert.deepEqual(await pairs(), ['zack/T7','T7'])
  // Give the downed AI partner time to get an answer, then revive him.
  await fresh('1')
  await page.evaluate(() => {
    const { run, player } = profileLot
    run.left = run.ally.hp = 0
    run.ally.body.copy(player).z -= 1.2
    stepRun(2.4)
  })
  assert.deepEqual(await pairs(), ['zack/T11','T11'])
  await page.keyboard.down('e')
  await page.evaluate(() => stepRun(2.1))
  await page.keyboard.up('e')
  await page.evaluate(() => stepRun(3.4))
  assert.deepEqual(await pairs(), ['zack/T11','T11','zack/T15','T15'])
  // At arm's length the AI saves Nick before a plea needs a reply.
  await fresh('1')
  await page.evaluate(() => {
    const { run, player, hurt } = profileLot
    run.left = 0
    run.ally.body.copy(player).z -= 1.2
    hurt(120)
    stepRun(4.8)
  })
  assert.deepEqual(await pairs(), ['T9','T13','zack/T13'])
  await fresh('2')
  await page.evaluate(() => { profileLot.run.left = 0; stepRun(3.4) })
  assert.deepEqual(await pairs(), ['zack/T17','T17'])
  await fresh('1')
  await page.evaluate(() => { profileLot.run.left = 0; stepRun(.2) })
  await key('p')
  await key('p')
  await page.evaluate(() => stepRun(4))
  assert.deepEqual(await pairs(), ['T18'])
  console.log('Verified both halves of praise, help, down, revival and wave dialogue, quick rescue and pause.')
  await key('p')
  await voice.click()
  await key('p')
  await key('t')
  await choose('2')
  await page.evaluate(() => { profileLot.hurt(); profileLot.run.ally.hp = 0; stepRun(3.2) })
  assert.deepEqual(await spoken(), [])
  console.log('Verified Zayhawk for Zack, AI dialogue, switching back to Nick and muted playback.')
  await page.goto(pathToFileURL('Blood Study.html').href)
  await page.waitForSelector('body[data-ready]')
  await key('Space')
  await key('3')
  await snap('study')
  for (const color of ['Green', 'Purple', 'Red']) {
    await key('c')
    assert.equal(await page.textContent('#color'), color)
    await snap('study-' + color)
  }
  await key('b')
  await key('h')
  for (let i = 0; i < 4; i++) {
    await snap('paper-' + i)
    await page.mouse.move(800, 500)
    await page.mouse.down()
    await page.mouse.move(1025, 500, { steps: 3 })
    await page.mouse.up()
  }
  await key('h')
  await key('b')
  await key('2')
  await key('.')
  await key('s')
  await page.setViewportSize({ width: 390, height: 844 })
  await key('r')
  await snap('phone')
  assert.deepEqual(errors, [])
  console.log('Passed offline playback (' + clipCount + ' clips), impacts, pause, stains, reset and study.')
} finally {
  await browser.close()
}
