import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { contacts } from './hand-contact.mjs'

const dir = '.test/teammate'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
const page = await browser.newPage({ offline: true, viewport: { width: 1080, height: 800 } })
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
page.on('request', r => { if (r.url().startsWith('http')) errors.push(r.url()) })
const key = k => page.keyboard.press(k)
const snap = name => page.screenshot({ path: dir + '/' + name + '.jpg', quality: 97 })

// Read the actual posed full-body skin after the print shader's Contact
// morph and skinning. Include both sides of UV splits and the whole cuff.
function surfaces() {
  const { asset, attachment: { accessory, shell } } = study.model
  const local = shell.matrixWorld.clone().invert()
  const skin = asset.getObjectByProperty('isSkinnedMesh', true)
  const hand = [], art = []
  function collect(o, points) {
    const m = local.clone().multiply(o.matrixWorld)
    const { index, attributes: a } = o.geometry
    const p = o.position.clone()
    const ids = index?.array
    for (let i = 0; i < (ids?.length ?? a.position.count); i += 3) {
      if (o === skin) {
        const joint = o.skeleton.bones[a.skinIndex.getX(ids[i])]
        if (!/^Right(Hand|ForeArm)/.test(joint.name)) continue
      }
      for (let j = i; j < i + 3; j++) {
        o.getVertexPosition(ids ? ids[j] : j, p).applyMatrix4(m)
        points.push(p.x, p.y, p.z)
      }
    }
  }
  collect(skin, hand)
  accessory.traverseVisible(o => { if (o.isMesh) collect(o, art) })
  return { hand, art }
}

async function review(name) {
  await page.setViewportSize({ width: 1080, height: 800 })
  await page.goto(pathToFileURL(name + ' Study.html').href + '#qa')
  await page.waitForSelector('body[data-ready=yes]')
  for (const k of ['p','g','h']) await key(k)
  const pose = async (label, side, close = false) => {
    await page.evaluate(([side,close]) => {
      const { model, view, draw } = study
      Object.assign(view, { yaw: side * Math.PI / 2, pitch: 0,
        x: side * (close ? .585 : .295), y: close ? .64 : .625, zoom: close ? .138 : .47 })
      model.seek(.12)
      draw(0)
    }, [side, close])
    await snap(name + '-' + label)
  }
  await pose('profile', -1)
  await pose('reverse', 1)
  await pose('palm', -1, true)
  await pose('knuckles', 1, true)
  const mesh = await page.evaluate(surfaces)
  assert(mesh.hand.length > 10000 && mesh.art.length > 500)
  assert(mesh.hand.every(Number.isFinite) && mesh.art.every(Number.isFinite))
  const hits = contacts(mesh)
  console.log(name, 'hand triangles crossing artwork', hits)
  assert.equal(hits, 0)
  await page.evaluate(() => {
    const { model, draw, view } = study
    const { shell, wrist } = model.attachment
    const tip = model.asset.getObjectByName('RightHandMiddle4')
    const v = () => wrist.position.clone()
    const reference = shell.worldToLocal(tip.getWorldPosition(v()))
    for (const clip of model.animations) {
      model.play(clip.name, false)
      for (let i = 0; i < 12; i++) {
        view.yaw = i * Math.PI / 6
        model.seek(i / 12)
        model.update(0)
        const pitch = .86 * Math.cos(i * Math.PI / 6)
        const lift = i % 2 ? .11 : 0
        model.attachment.raise(pitch, lift)
        const up = v().set(0,1,0).applyQuaternion(shell.getWorldQuaternion(shell.quaternion.clone()))
        const here = shell.worldToLocal(tip.getWorldPosition(v()))
        if (!(Math.abs(up.y - Math.cos(pitch + lift)) < .0001 && here.distanceTo(reference) < .00001))
          throw Error('Wrist roll or fingertip drift in ' + clip.name + ' frame ' + i)
      }
    }
    model.play('Idle', false)
    model.seek(.12)
    draw(0)
  })
  await key('g')
  assert(await page.evaluate(() => {
    const { model, draw } = study
    draw(0)
    const skin = model.asset.getObjectByProperty('isSkinnedMesh', true)
    return !model.attachment.shell.visible && !skin.morphTargetInfluences[0]
  }))
  for (const k of ['r','g','h']) await key(k)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => { study.view.yaw = -1.4; study.draw(0) })
  await snap(name + '-portrait')
  assert(await page.locator('#carry').isVisible())
  assert(await page.evaluate(() => document.querySelector('nav').getBoundingClientRect().right <= innerWidth))
  assert(await page.evaluate(() => {
    const prop = study.model.attachment.accessory
    const tip = prop.localToWorld(prop.position.clone().set(0, 2.14, -8.42))
    return Math.abs(tip.project(study.eye).x) < .96
  }), 'Phone cropped the equipped hand')
}

async function lot() {
  await page.setViewportSize({ width: 1800, height: 1100 })
  const time = Date.now()
  await page.clock.install({ time })
  await page.clock.pauseAt(time + 10000)
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href + '#survival-qa')
  await page.waitForSelector('body[data-mode=book]')
  for (const k of ['Enter','Enter']) await key(k)
  for (const [slot,name] of [['1','Zack'],['2','Nick-v2']]) {
    for (const k of [slot,'Enter']) await key(k)
    const result = await page.evaluate(() => {
      const { run, tick, player } = profileLot
      stepRun(run.wait)
      const { shell, wrist } = run.carry
      for (let i = 0; i < 240 && run.ally.shots < 4; i++) tick(1/60)
      const hand = wrist.getWorldPosition(player.clone())
      const up = player.clone().set(0,1,0).applyQuaternion(shell.getWorldQuaternion(shell.quaternion.clone()))
      stepRun(0, hand.toArray())
      const body = run.avatar.model.asset.parent.getObjectByProperty('geometry',
        run.rigs[1 - run.role].asset.getObjectByProperty('isSkinnedMesh',true).geometry)
      return [body.name, run.ally.shots, up.y, body.morphTargetInfluences[0]]
    })
    assert.equal(result[0], name)
    assert(result[1] === 4 && result[2] > .95 && result[3] === 1, JSON.stringify(result))
    await snap(name + '-flash')
    // Freeze the same frame, then move only the observer for a profile view.
    await page.evaluate(() => {
      const { run, player } = profileLot
      const { shell, wrist } = run.carry
      const hand = wrist.getWorldPosition(player.clone())
      const side = player.clone().set(-1,0,0).transformDirection(shell.matrixWorld)
      player.copy(hand).addScaledVector(side, 1.32).setY(0)
      hand.y -= .08
      stepRun(0, hand.toArray())
    })
    await snap(name + '-near')
    await key('t')
  }
}
try {
  await review('Nick-v2')
  await review('Zack')
  await lot()
  assert.deepEqual(errors, [])
  console.log('Both teammate poses passed offline, in motion and during the courtyard flash.')
} finally {
  await browser.close()
}
