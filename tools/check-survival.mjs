import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { audioBank } from './audio-bank.mjs'
import { traceClips } from './trace-clips.mjs'

const clips = Object.entries(await audioBank()).flatMap(([id, files]) => files.map(() => id))
const dir = '.test/survival'
mkdirSync(dir, { recursive: true })
const file = pathToFileURL('Last Vacancy 3D.html').href
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []

// Chrome has no iOS ringer switch. Check the requested route at mixer
// creation and measure real samples on the way to the speaker.
function monitorPhoneAudio() {
  Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } })
  window.AudioContext = class extends AudioContext {
    constructor() {
      super()
      window.initialRoute = navigator.audioSession.type
      window.mix = this
    }
    get state() {
      return window.interrupted && super.state === 'suspended' ? 'interrupted' : super.state
    }
  }
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (target, ...args) {
    if (target === this.context.destination) {
      const meter = this.context.createAnalyser()
      meter.fftSize = 16384
      connect.call(this, meter)
      const samples = new Float32Array(meter.fftSize)
      window.audible = () => {
        meter.getFloatTimeDomainData(samples)
        return samples.some(n => Math.abs(n) > .001)
      }
    }
    return connect.call(this, target, ...args)
  }
}

async function checkWave(page, wave, wait = 0) {
  const number = page.locator('#wave-number')
  const timer = page.locator('#next-wave')
  assert(await number.isVisible())
  assert.equal(await number.textContent(), String(wave || 1).padStart(2, '0'))
  assert.equal(await timer.isVisible(), wait > 0)
  if (wait > 0) assert.equal(await timer.textContent(), (wave ? 'Next in ' : 'In ') + Math.ceil(wait) + 's')
  const bounds = await number.boundingBox()
  assert(bounds.y >= 0 && bounds.y + bounds.height <= page.viewportSize().height)
  for (const id of ['tools', 'slots', 'tally', 'banner']) {
    const other = await page.locator('#' + id).boundingBox()
    if (other) assert(bounds.x >= other.x + other.width || bounds.x + bounds.width <= other.x ||
      bounds.y >= other.y + other.height || bounds.y + bounds.height <= other.y, 'Wave obscured by ' + id)
  }
}
async function open(phone = false) {
  const page = await browser.newPage({
    offline: true,
    isMobile: phone,
    hasTouch: phone,
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 500))
    }
  })
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push(r.url())
  })
  if (phone) await page.addInitScript(monitorPhoneAudio)
  else {
    await page.addInitScript(traceClips)
    const time = Date.now()
    await page.clock.install({ time })
    await page.clock.pauseAt(time + 10000)
  }
  await page.goto(file + (phone ? '' : '#survival-qa'))
  await page.waitForSelector('body[data-mode=book]', { timeout: 25000 })
  const snap = async (name) => {
    await page.waitForTimeout(180)
    await page.screenshot({
      path: dir + '/' + (phone ? 'phone-' : '') + name + '.jpg',
      quality: 94,
    })
  }
  const key = (k) => page.keyboard.press(k)
  const pick = (selector) => (phone ? page.tap(selector) : page.click(selector))
  const state = () => page.evaluate(() => inspectRun())
  const frame = async (t = 0, lookAt) =>
    page.evaluate(
      ([t, target]) => {
        stepRun(t, target)
        return inspectRun()
      },
      [t, lookAt],
    )
  const mode = (name) => page.waitForSelector('body[data-mode=' + name + ']', { timeout: 5000 })
  await snap('cover')
  await pick('#front-cover')
  if (phone) {
    assert.equal(await page.evaluate(() => window.initialRoute), 'playback')
    await page.waitForFunction(() => audible(), null, { timeout: 3000 })
  }
  await page.waitForTimeout(950)
  await snap('spread')
  assert.equal(await page.locator('#comic-toggle').isVisible(), phone)
  if (phone) {
    await pick('#comic-toggle')
    await page.waitForTimeout(950)
    await snap('comic')
  }
  const story = page.locator('#story')
  const bounds = await story.boundingBox()
  const { width, height } = page.viewportSize()
  assert(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= height)
  assert.equal(await story.locator('.caption').count(), 3)
  assert.match(await story.innerText(), /Nick.*Zack/i)
  if (phone) {
    await pick('#comic-toggle')
    await page.waitForTimeout(950)
  }
  await pick('#rules')
  assert(await page.locator('#contents').isHidden())
  await snap('guide')
  await pick('#return-page')
  await pick('#survival')
  await mode('ready')
  return { page, key, snap, pick, state, frame, mode }
}

async function phone() {
  const { page, snap, pick, mode } = await open(true)
  await page.evaluate(async () => {
    await mix.suspend()
    window.interrupted = true
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForFunction(() => mix.state === 'running', null, { timeout: 3000 })
  // The browser may still require a gesture. Character selection plays a
  // sound without explicitly waking the mixer.
  await page.waitForFunction(() => !audible())
  await page.evaluate(async () => {
    window.interrupted = false
    await mix.suspend()
  })
  await pick('#zack-card')
  await page.waitForFunction(() => mix.state === 'running' && audible(), null, { timeout: 3000 })
  console.log('Phone playback session, audible cover, interruption and touch recovery passed.')
  await snap('select')
  await pick('#trigger')
  await mode('playing')
  assert.equal(await page.textContent('#weapon'), 'Pistol')
  assert(await page.isHidden('#interact'))
  assert(await page.isVisible('#fire'))
  await snap('arrival')
  await page.waitForSelector('body[data-phase=horde]', { timeout: 20000 })
  await snap('start')
  await checkWave(page, 1)
  await pick('#interact')
  await snap('shop')
  await page.setViewportSize({ width: 844, height: 390 })
  await snap('shop-wide')
  await pick('#leave')
  await mode('playing')
  await snap('wide')
  await checkWave(page, 1)
  await page.close()
  console.log('Touch opening and supply counter passed.')
}

async function desktop() {
  const { page, key, snap, pick, state, frame, mode } = await open()
  const lot = () => page.evaluate(() => inspectLot())
  await frame(0.1)
  await snap('select')
  await pick('#zack-card')
  assert.equal((await state()).maxHp, 100)
  await frame(0.1)
  await snap('zack')
  await key('1')
  assert.equal((await frame(8)).wait, 5, 'Selection should not spend the countdown')
  await key('Enter')
  const empty = await frame()
  assert.equal(empty.hp, 120)
  assert.equal(empty.live.length, 0)
  assert.equal(empty.wave, 0)
  assert.equal(empty.phase, 'countdown')
  assert.equal(await page.textContent('#kill-total'), '6')
  assert.equal(empty.slot, 0)
  assert.deepEqual(empty.owned, [true, false, false, true, false])
  assert.deepEqual([empty.stock[0], empty.reserve[0], empty.stock[4]], [8, 16, 0])
  assert.equal(await page.textContent('#weapon'), 'Pistol')
  assert(await page.isHidden('#interact'))
  await checkWave(page, 0, 5)
  await snap('arrival')
  await key('e')
  await mode('playing')
  await frame(1)
  await checkWave(page, 0, 4)
  await key('p')
  const paused = await state()
  assert.equal((await frame(6)).wait, paused.wait)
  await key('p')
  await key('3')
  const almost = await frame(3.99, [1, 1, -3])
  assert.equal(almost.wave, 0)
  assert.equal(almost.live.length, 0)
  await checkWave(page, 0, 1)
  const {yaw, pitch} = await lot()
  const start = await frame(.01)
  assert.equal(start.slot, 0)
  assert.equal(start.wave, 1)
  assert.equal(start.wait, 0)
  assert.equal((await lot()).yaw, yaw)
  assert.equal((await lot()).pitch, pitch)
  assert.equal(start.left, 6)
  assert.deepEqual(start.live.map(a => a[2]), [9, 9, 3, 3])
  assert.equal(new Set(start.live.map((a) => a[0])).size, 3)
  await snap('start')
  await key('p')
  await mode('paused')
  assert.deepEqual((await frame(3)).live, start.live)
  await key('p')
  await mode('playing')
  // A compact group keeps the timed streak, register walk and partner
  // checks reproducible regardless of which wing the real wave picked.
  const closeGroup = (wait=0) => page.evaluate(wait => {
    const { actors } = profileLot
    const positions = wait ? [[1.1,.2],[3.6,.65],[-.16,.32],[2.3,-1.25]]
      : [[-2.3,-1.7],[1.1,-2.8],[4.8,-4.1],[-3.9,-5.2]]
    for (const [i,[x,z]] of positions.entries()) {
      const a = actors[i]
      a.entry = null
      a.body.set(x,0,z)
      a.root.rotation.y = 0
      a.delay = wait+.75+i*.42
    }
  },wait)
  await closeGroup(4)
  await frame(2.5)
  await snap('horde')
  assert(await page.locator('#banner').isHidden())
  await checkWave(page, 1)
  await key('e')
  await mode('store')
  await snap('shop')
  await key('6')
  assert.equal((await state()).quick, false)
  await page.keyboard.down('Escape')
  // The browser's pointer release can arrive late. It belongs to the
  // preceding mode change, never to the game we are resuming.
  await page.evaluate(() => document.dispatchEvent(new Event('pointerlockchange')))
  await page.keyboard.up('Escape')
  await page.waitForTimeout(250)
  assert.equal((await state()).display, 'playing')
  await key('Escape')
  await mode('paused')
  await key('p')
  await mode('playing')
  // Steer the view at a live rig and dispatch the actual fire input.
  let triple = false
  async function clearWave(max) {
    let index = 0
    for (let i = 0; i < max; i++) {
      const info = await lot(),
        run = await state()
      if (run.phase === 'break' || run.display !== 'playing') return run
      // Allow distant arrivals time to clear the door, gate and overhang.
      const clear = await page.evaluate(() => {
        const {actors, player, nav} = profileLot
        return actors.map(a => a.hp && !a.entry && player.distanceTo(a.body)<9 && nav.clear(player,a.body))
      })
      const live = info.cast.filter((a,i) => a.hp && clear[i])
      if (live.length && !info.controls.reload) {
        const target = live[index++ % live.length]
        const [x, y, z] = info.position
        await frame(0, [
          x - Math.sin(target.yaw),
          y + Math.tan(target.pitch),
          z - Math.cos(target.yaw),
        ])
        await key('Enter')
      }
      const next = await frame(live.length || run.wave === 1 ? 0.235 : 0.42)
      if (!triple && (await page.locator('#pow').isVisible())) {
        triple = (await page.innerText('#pow')).includes('TRIPLE KILL')
        await snap('triple')
      }
      if (next.phase === 'break') return next
    }
    return state()
  }
  // Guarantee enough bills for the purchase and AI upgrade checks.
  const drop = await page.evaluateHandle(() => profileLot.run.pickups.drop)
  await page.evaluate(drop => {
    profileLot.run.pickups.drop = a => drop(a, undefined, 0)
  }, drop)
  const cleared = await clearWave(150)
  console.log('First wave', cleared.phase, cleared.wait)
  assert.equal(cleared.phase, 'break')
  assert.equal(cleared.kills + cleared.ally.kills, 6)
  assert(cleared.wait > 14.65 && cleared.wait <= 15)
  assert(triple)
  const rest = await frame(1.12, [0, 0.65, 0])
  await checkWave(page, 1, rest.wait)
  await snap('break')
  assert.equal(rest.cash, rest.ally.cash)
  assert.equal(rest.cash + rest.drops.length * 15, 90)
  async function walk(x, z, sprint = false) {
    const [px, , pz] = (await lot()).position
    if (sprint) await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    const result = await frame(Math.hypot(x - px, z - pz) / (sprint ? 5.35 : 3.05), [x, 0.9, z])
    await page.keyboard.up('w')
    if (sprint) await page.keyboard.up('Shift')
    return result
  }
  // Keep the trip to the register on the ground. An upstairs arrival
  // can now leave a bill on the balcony, beyond a straight walk.
  await walk(0.45, 2.9)
  for (let i = 0; i < 5; i++) {
    const run = await state()
    if (!run.drops.length || run.cash >= 80) break
    const [px, , pz] = (await lot()).position
    const dist = ([x, , z]) => Math.hypot(x - px, z - pz)
    const nearest = run.drops.filter(([,y])=>y<1.25).sort((a, b) => dist(a) - dist(b))[0]
    if (!nearest) break
    const [x, , z] = nearest
    await walk(x, z)
  }
  const money = await state()
  console.log('Collected', money.cash, money.wait)
  assert(money.cash >= 60)
  await snap('pickup')
  await walk(0.32, 4.68)
  await key('e')
  await mode('store')
  await snap('purchases')
  const balance = await state()
  assert.equal(balance.cash, balance.ally.cash)
  assert.equal(balance.cash, balance.collected)
  console.log('AI picked up', balance.ally.scooped, 'of', balance.cash)
  const price = balance.cash >= 80 ? 80 : 60,
    buy = price === 80 ? '6' : '8'
  await key(buy)
  const bought = await frame(4)
  assert.equal(bought.cash, balance.cash - price)
  assert.equal(bought.ally.cash, balance.cash)
  assert.equal(bought.quick, price === 80)
  await key(buy)
  assert.equal((await state()).cash, bought.cash)
  await key('e')
  await mode('playing')
  // Exercise the room reward for the later waves, skipping the trip upstairs.
  await page.evaluate(() => {
    const { player, run, tick } = profileLot
    const here = player.clone()
    player.copy(run.pickups.finds.find(f => f.room === 202).pos)
    tick(1/60)
    player.copy(here)
  })
  await key('3')
  assert.equal((await state()).slot, 2)
  const next = await frame(bought.wait + 0.2, [0, 1.1, -2])
  assert.equal(next.wave, 2)
  assert.equal(next.ally.quick, next.collected >= 80)
  assert.equal(next.ally.cash, next.collected - (next.ally.quick ? 80 : 0))
  assert.equal(next.cash, next.collected - price)
  await page.keyboard.down('Tab')
  await snap('team')
  assert((await page.innerText('#partner')).includes('$' + next.ally.cash))
  await page.keyboard.up('Tab')
  assert.equal(next.left, 9)
  assert.equal(next.phase, 'horde')
  await snap('wave2')
  // Go past the ten-rig pool size. Late waves must reuse the fall rigs
  // without losing kills, leaving phantom shadows or moving old pickups.
  await walk(0, 1)
  for (let w = 2; w <= 5; w++) {
    const finished = await clearWave(150)
    console.log(
      'Wave',
      w,
      finished.phase,
      finished.hp,
      'HP',
      finished.kills,
      'kills',
      finished.ally.kills,
      'AI',
    )
    if (finished.phase !== 'break') console.log(finished)
    assert.equal(finished.phase, 'break')
    assert.equal(finished.wave, w)
    await checkWave(page, w, finished.wait)
    assert.equal(finished.left, 0)
    // The larger pair can exhaust the initial reserve before wave five.
    // Use a real courtyard case before it restocks, independent of random drops.
    let rest = finished
    if (w === 2 || w === 4) {
      const stocked = await walk(4.6, 1.25)
      assert(stocked.stock[2] + stocked.reserve[2] > finished.stock[2] + finished.reserve[2])
      rest = await walk(0, 1)
    }
    await frame(rest.wait + 0.15, [0, 1, -7])
    await checkWave(page, w + 1)
    assert.equal((await state()).left, 6 + 3 * w)
  }
  await frame(5)
  await snap('press')
  const lost = await frame(60)
  console.log('End of run', lost.display, lost.wave, lost.ally)
  await snap('result')
  assert.equal(lost.display, 'lost')
  assert(lost.ally.scooped > 0)
  assert(lost.ally.quick && lost.ally.armor)
  assert(lost.collected > lost.ally.scooped)
  assert.equal(lost.ally.cash, lost.collected - 180)
  assert.equal(lost.cash, lost.collected - price)
  assert(lost.ally.minGaze > 0.998 && lost.ally.minAim > 0.995)

  await pick('#end-book')
  assert.equal((await state()).cash, 0)
  assert.equal((await state()).drops.length, 0)
  assert.match(await page.locator('#best').textContent(), /05/)
  assert.equal(await page.locator('#stamps .earned').count(), 4)
  await snap('record')
  await key('Enter')
  await key('Enter')
  const replay = await frame()
  await checkWave(page, 0, 5)
  assert.deepEqual(replay.owned, [true, false, false, true, false])
  await key('5')
  await key('Enter')
  const active = await frame(1)
  assert.equal(active.slot, 0)
  assert.equal(active.stock[0], 7)
  await frame(4)
  await checkWave(page, 1)
  // This time only the second kill should leave cash, even for AI kills.
  await page.evaluate(drop => {
    let kills = 0
    profileLot.run.pickups.drop = a => drop(a, undefined, ++kills === 2 ? .2 : .8)
  }, drop)
  // Let the two regular arrivals lead so the entire exchange, including
  // the partner's reply, fits inside the twelve-second listening window.
  const beforeShots = (await state()).ally.shots
  await closeGroup()
  await page.evaluate(() => {
    for(const [i,delay] of [4.5,6,.2,.4].entries()) profileLot.actors[i].delay=delay
    window.started.length = 0
  })
  const covered = await frame(12)
  console.log('AI kills', covered.ally.kills, 'money drops', covered.drops.length)
  assert(covered.ally.kills >= 2)
  assert(covered.ally.shots >= 8)
  const played = (await page.evaluate(() => window.started)).map(i => clips[i])
  const partnerShots = played.filter(id => id === 'sidearm')
  assert.equal(partnerShots.length, covered.ally.shots - beforeShots, 'One pistol recording per AI shot')
  const praise = played.filter(id => /^(zack\/)?T[12]$/.test(id))
  assert.equal(praise.length, 2, 'Nick praises the AI streak and Zack answers')
  assert.equal(praise[1], 'zack/' + praise[0])
  assert.equal(covered.ally.cash, covered.cash)
  assert.equal(covered.drops.length * 15 + covered.cash, 15)
  await page.evaluate(drop => { profileLot.run.pickups.drop = drop }, drop)
  await drop.dispose()
  await snap('partner')
  await key('t')
  await key('Enter')
  await frame(5)
  // The pack can push the player off the line to the pickup.
  await walk(5.95, 4.4, true)
  let power
  for (let i = 0; i < 3; i++) {
    power = await walk(6.57, -9.4, true)
    if (power.power > 0) break
  }
  console.log('Power pickup', (await lot()).position, power.power)
  assert(power.power > 12)
  await snap('power')
  await key('t')
  await key('Enter')
  await frame(5)
  await walk(-3.8, 6.45, true)
  await walk(-8.6, 4.72, true)
  for (let i = 0; i < 3; i++) {
    const found = await walk(-8.6, 0.55, true)
    if (found.owned[1]) break
  }
  console.log('Hidden weapon', (await lot()).position, (await state()).owned)
  assert.equal((await state()).owned[1], true)
  await key('2')
  assert.equal((await state()).slot, 1)
  await snap('found')

  // Compare all four rigs at one distance in the courtyard, then let
  // the opening pair strike the player and the AI on the same beat.
  await key('t')
  await key('Enter')
  await frame(5)
  await page.evaluate(() => {
    const { actors, player } = profileLot
    player.set(0, 0, 4.8)
    for (const [i, x] of [-.67, .67, -1.92, 1.92].entries()) {
      const a = actors[i]
      a.entry = null
      a.body.set(x, 0, -.83)
      a.root.rotation.y = 0
      a.animate()
    }
  })
  await frame(.02, [0, 1.51, 0])
  await key('g')
  await key('h')
  await frame(0, [0, 1.32, 0])
  await snap('strong-infected')
  await key('h')
  await key('g')
  await page.evaluate(() => {
    const { actors, player, run } = profileLot
    player.set(-.67, 0, .25)
    run.ally.body.set(.67, 0, .25)
    for (const [i, victim] of [player, run.ally.body].entries())
      Object.assign(actors[i], { swing: .8, victim, delay: 0 })
  })
  const struck = await frame(.05)
  assert.equal(struck.hp, 80)
  assert.equal(struck.ally.hp, 60)
  await page.close()
  console.log('Desktop run, reward, shopping, escalation, loss and replay passed.')
}
try {
  await phone()
  await desktop()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
