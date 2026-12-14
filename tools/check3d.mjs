import { build } from 'esbuild'
import { chromium } from 'playwright'
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// Verify the bundled characters against the current full-body exports.
function triangles(path, name) {
  const glb = readFileSync(path)
  const { nodes, meshes, accessors } = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
  const node = nodes.find((n) => n.name === name && n.skin !== undefined)
  return meshes[node.mesh].primitives.reduce((sum, p) => sum + accessors[p.indices].count / 3, 0)
}

// The variants retain their base's neck length and planted ankle height.
const roster = [
  ['clerk','Clerk'], ['waitress','Waitress'],
  ['male','MaleBase'], ['female','FemaleBase'],
  ['garage','Garage'], ['varsity','Varsity'],
  ['tourist','Tourist'], ['rosie','Rosie'],
  ['punk','Punk'], ['jogger','Jogger'],
]
const baseOf = (id) => id < 2 ? id : 2 + (id % 2)

mkdirSync('.test', { recursive: true })
const url = pathToFileURL(process.cwd() + '/Last Vacancy 3D.html').href + '#qa'
const options = existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}
const browser = await chromium.launch({ ...options, args: ['--enable-unsafe-swiftshader'] })
try {
  // Exercise the rig at fixed intervals, independent of browser frame rate.
  // Keep the geometry probe and test-only entry point out of the game.
  const probe = await browser.newPage({ offline: true })
  const { outputFiles } = await build({
    entryPoints: ['tools/check-collar.js'],
    bundle: true,
    write: false,
    globalName: 'collars',
    format: 'iife',
    loader: { '.glb': 'binary', '.webp': 'dataurl' },
  })
  await probe.addScriptTag({ content: outputFiles[0].text })
  const results = await probe.evaluate(() => collars.check())
  const fallBundle = await build({
    entryPoints: ['tools/check-fall.js'],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'fallTest',
    loader: { '.glb': 'binary', '.webp': 'dataurl' },
  })
  await probe.addScriptTag({ content: fallBundle.outputFiles[0].text })
  const falls = await probe.evaluate(() => fallTest.check())
  for (const [, name] of roster)
    assert.equal(falls.filter((f) => f.model === name).length, 4)
  for (const fall of falls) {
    assert.equal(fall.landings, 1)
    assert(
      fall.yMin > -0.035 && fall.headY < 0.55 && fall.hipsY < 0.4 && fall.shift > 0.6,
      JSON.stringify(fall),
    )
  }
  await probe.close()
  for (const result of results) {
    assert.equal(result.failed, 0, 'Neck intersects clothing ' + JSON.stringify(result))
    console.log('Collar passed for actor ' + result.id + ' across ' + result.poses + ' poses.')
  }
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true })
  page.on('pageerror', (e) => {
    console.log(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    console.log(m.text().slice(0, 1300))
  })
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push('Network request')
  })
  const key = (k) => page.keyboard.press(k)
  const state = () => page.evaluate(() => window.inspectLot())
  const mode = (m) => page.waitForSelector('body[data-mode=' + m + ']', { timeout: 35000 })
  const snap = async (n) => {
    await page.waitForTimeout(200)
    await page.screenshot({ path: '.test/' + n + '.jpg', quality: 94 })
  }
  await page.goto(url)
  await mode('ready')
  const ready = await state()
  console.log(ready)
  const full = ready.survivor
  assert.deepEqual(ready.cast.map(({ rig, model, triangles }) => [rig, model, triangles]),
    roster.map(([id, name]) => ['Tripo', name, triangles('comparisons/tripo/' + id + '-motion.glb', name)]))
  assert.equal(await page.textContent('#kill-total'), String(roster.length))
  assert.equal(full.triangles, triangles('pulp/models/nick-tripo.glb', 'Nick'))
  assert(!full.prop)
  await snap('3d')
  assert.notEqual((await state()).survivor.phase, full.phase)
  await page.mouse.move(890, 330)
  await page.mouse.down()
  await page.mouse.move(1070, 330, { steps: 4 })
  await page.mouse.up()
  await mode('ready')
  await snap('select-turn')
  await key('w')
  assert.equal(await page.locator('body').getAttribute('data-mode'), 'ready')
  await page.mouse.click(890, 330)
  await mode('playing')
  await page.waitForFunction(() => window.inspectLot().survivor.prop)
  assert.equal(await page.textContent('#count'), '08')
  await key('t')
  await mode('ready')
  await page.waitForFunction((n) => window.inspectLot().survivor.triangles === n, full.triangles)
  assert(!(await state()).survivor.prop)
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('select-phone')
  assert(await page.locator('#nick-card').isVisible())
  await page.setViewportSize({ width: 1280, height: 720 })
  // Preview animation must never advance the frozen encounter.
  await key('j')
  await mode('frame')
  const start = await state()
  for (let i = 0; i < ready.cast.length * 3; i++) {
    if (i) await key('j')
    const actor = Math.floor(i / 3)
    const initial = (await state()).cast[actor].pose
    assert.equal(initial.length, [12, 15, 10, 10][baseOf(actor)])
    await page.waitForFunction(
      ([id, before]) => {
        const pose = window.inspectLot().cast[id].pose
        return pose
          .slice(0, 9)
          .every((q, j) => q.some((v, k) => Math.abs(v - before[j][k]) > 0.0002))
      },
      [actor, initial],
      { timeout: 5000 },
    )
    await key('Space')
    const still = await state()
    await snap('detail' + i)
    assert.deepEqual((await state()).cast[actor].pose, still.cast[actor].pose)
    // Check fixed neck lengths on each rig and hold the whole expression.
    const { neck, head } = still.cast[actor].joints
    const scale = [1.085 * 1.2, 0.987 * 1.2, 1.065, 0.975][baseOf(actor)]
    const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])) / scale
    const length = 1.7 * [0.06478, 0.04606, 0.07035, 0.07035][baseOf(actor)]
    assert(Math.abs(distance(neck, head) - length) < 0.001)
    const expression = still.cast[actor].pose.at(-1)
    assert.equal(expression.length, 4)
    assert(expression.every((v) => v >= 0 && v <= 1))
    assert.equal(still.time, start.time)
    await key('Space')
  }
  // The full-body study can orbit a held pose. It must not change the
  // actual encounter, or leave the game with a displaced hip or leg.
  await key('v')
  const beforeBodies = (await state()).cast.map((a) => a.joints)
  await key('b')
  for (const id of ready.cast.keys()) {
    const first = (await state()).cast[id].joints
    await page.waitForFunction(
      ([i, initial]) => {
        const live = window.inspectLot().cast[i].joints
        return ['armL', 'elbowR', 'kneeR', 'bootL', 'palmL'].every((name) =>
          live[name].some((v, k) => Math.abs(v - initial[name][k]) > 0.002),
        )
      },
      [id, first],
      { timeout: 5000 },
    )
    await key('Space')
    const held = await state()
    for (let i = 0; i < 4; i++) {
      if (i) await key('b')
      await snap('motion' + id + '-' + i)
      const current = await state()
      assert.deepEqual(current.cast[id].joints, held.cast[id].joints)
      assert.equal(current.time, start.time)
      const { bootL, bootR } = current.cast[id].joints
      assert(Math.abs(Math.min(bootL[1], bootR[1]) - [0.208, 0.191, 0.100, 0.091][baseOf(id)]) < 0.016)
    }
    await key('Space')
    await key('b')
  }
  for (let i = 0; i < 4; i++) await key('b')
  // Freeze the new waitress at full extension. Changing the angle and
  // viewport should preserve the same pose until the scene is restored.
  await key('h')
  await page.waitForFunction(() => {
    const { joints, body } = window.inspectLot().cast[1]
    return Math.max(joints.palmL[2], joints.palmR[2]) > body[2] + 0.75
  })
  await key('Space')
  const reach = (await state()).cast[1].joints
  await page.setViewportSize({ width: 1440, height: 1024 })
  // Already at the first waitress angle after visiting the whole cast.
  await snap('waitress-courtyard')
  await key('b')
  await snap('waitress-reach')
  await page.setViewportSize({ width: 390, height: 844 })
  for (let i = 0; i < ready.cast.length * 4 - 1; i++) await key('b')
  await snap('waitress-phone')
  await page.setViewportSize({ width: 1280, height: 720 })
  assert.deepEqual((await state()).cast[1].joints, reach)
  await key('h')
  await key('v')
  assert.deepEqual((await state()).cast.map((a) => a.joints), beforeBodies)
  await key('c')
  await mode('ready')
  await key('c')
  await mode('frame')
  await key('h')
  for (let n = 0; n < ready.cast.length * 4; n++) {
    await key('v')
    if (n !== 3) await snap('orbit' + n)
  }
  await key('h')
  await key('c')
  await mode('ready')
  await key('p')
  await mode('paused')
  await snap('paused3d')
  await key('3')
  await page.locator('#line').fill('1.35')
  await page.locator('#grain').fill('0.68')
  await key('p')
  await mode('ready')
  await snap('noir3d')
  await key('2')
  await key('t')
  await page.locator('#trigger').click()
  await mode('playing')
  const aim = async (i, torso = false) => {
    const info = await state(),
      target = info.cast[i]
    const [x,y,z] = target.joints.chest.map((v, axis) => v - info.position[axis])
    const yaw = torso ? Math.atan2(-x, -z) : target.yaw
    const pitch = torso ? Math.atan2(y, Math.hypot(x,z)) : target.pitch
    const dx = Math.round((info.yaw - yaw) / 0.0023),
      dy = Math.round((info.pitch - pitch) / 0.0023)
    const locked = await page.evaluate(() => !!document.pointerLockElement)
    if (locked) {
      await page.evaluate(
        ([movementX, movementY]) =>
          document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY })),
        [dx, dy],
      )
    } else {
      await page.mouse.move(640, 360)
      await page.mouse.down()
      await page.mouse.move(640 + dx / 2.3, 360 + dy / 2.3)
      await page.mouse.up()
    }
  }
  const selected = (await state()).survivor
  assert.equal(selected.name, full.name)
  assert(selected.prop && selected.triangles > 2500 && selected.triangles < full.triangles)
  assert(await page.locator('#prompt').isHidden())
  await snap('nick-lot')
  const wound = async id => {
    for (const hp of [6, 3]) {
      await aim(id)
      await key('Enter')
      assert.equal((await state()).cast[id].hp, hp)
      assert.equal(await page.textContent('#kills'), String(id))
      const t = (await state()).time
      await page.waitForFunction(t => window.inspectLot().time > t + .37, t)
    }
  }
  await wound(0)
  await aim(0)
  await page.mouse.click(640, 360)
  await snap('hit3d')
  console.log('Clerk down on third headshot')
  assert.equal(await page.textContent('#kills'), '1')
  await key('r')
  await page.waitForFunction(() => document.querySelector('#count').textContent === '08')
  await snap('after3d')
  const grounded = (await state()).cast[0]
  assert(grounded.fall > 0.9)
  assert(grounded.joints.head[1] < 0.85)
  await key('g')
  await mode('frame')
  const frozenFall = (await state()).cast[0].joints
  await page.waitForTimeout(170)
  assert.deepEqual((await state()).cast[0].joints, frozenFall)
  await key('g')
  await mode('playing')
  await wound(1)
  await aim(1)
  await key('Enter')
  console.log('Waitress down on third headshot')
  assert.equal(await page.textContent('#kills'), '2')
  for (let id = 2; id < roster.length; id++) {
    await mode('playing')
    const t = (await state()).time
    await page.waitForFunction((t) => window.inspectLot().time > t + 0.3, t)
    await page.waitForFunction(() => Number(document.querySelector('#count').textContent) > 0)
    await aim(id)
    await key('Enter')
    assert.equal((await state()).cast[id].hp, 0)
    assert.equal(await page.textContent('#kills'), String(id + 1))
    await snap('base-hit-' + id)
  }
  await mode('won')
  assert.match(await page.textContent('#stats'), /10 \/ 10 kills.*10 headshots/)
  await snap('won3d')
  for (const actor of (await state()).cast) {
    assert(actor.fall > 1)
    for (const v of Object.values(actor.joints)) assert(v.every(Number.isFinite))
    assert(actor.joints.hips[1] < 0.6 && actor.joints.head[1] < 0.75)
    assert(actor.joints.head[1] > -0.03)
  }
  await key('Enter')
  await mode('ready')
  await page.locator('#nick-card').click()
  await page.keyboard.down('d')
  await page.waitForFunction(() => window.inspectLot().position[0] > 0.75)
  await page.keyboard.up('d')
  await key('g')
  await mode('frame')
  const freeze = await state()
  await page.keyboard.down('w')
  await page.waitForFunction((z) => window.inspectLot().position[2] < z - 0.5, freeze.position[2])
  await page.keyboard.up('w')
  assert.equal((await state()).time, freeze.time)
  await key('g')
  await mode('playing')
  await page.waitForFunction(() => window.inspectLot().time > 2)
  await snap('rush3d')
  await page.waitForFunction(() => document.querySelector('#hp').textContent !== '100')
  await snap('attack3d')
  await mode('lost')
  await snap('lost3d')
  await key('t')
  await mode('ready')
  await page.setViewportSize({ width: 1440, height: 900 })
  await snap('wide3d')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.locator('#trigger').click()
  // Forty-two body hits exceed the fixed encounter's pistol supply.
  await key('3')
  for (const id of ready.cast.keys()) {
    if (id === 2) {
      await key('r')
      await page.waitForFunction(() => window.inspectLot().loadout.stock[2] === 24)
    }
    for (let hp = id < 2 ? 9 : 3; hp > 0; hp--) {
      assert.equal(await page.locator('body').getAttribute('data-mode'), 'playing')
      await aim(id, true)
      await key('Enter')
      await page.waitForFunction(
        ([index, hp]) => window.inspectLot().cast[index].hp === hp,
        [id, hp - 1],
        { timeout: 3500 },
      )
      const t = (await state()).time
      await page.waitForFunction((t) => window.inspectLot().time > t + 0.215, t)
    }
    await snap(id ? roster[id][0] + '-fall' : 'body3d')
    assert((await state()).cast[id].fall > 0)
  }
  await key('p')
  await mode('paused')
  await key('p')
  await mode('playing')
  await key('t')
  await mode('ready')
  for (const [id, actor] of (await state()).cast.entries()) {
    assert.equal(actor.fall, 0)
    assert.equal(actor.hp, id < 2 ? 9 : 3)
    assert.deepEqual(actor.body, ready.cast[id].body)
    assert(Math.abs(actor.joints.head[1] - ready.cast[id].joints.head[1]) < 0.03)
  }
  console.log('Offline 3D encounter passed.')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
