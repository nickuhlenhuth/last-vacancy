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
        if (!/Hand|Arm|Spine|Neck|Head|Shoulder/.test(joint.name)) continue
      }
      const start = points.length
      let near = false
      for (let j = i; j < i + 3; j++) {
        o.getVertexPosition(ids ? ids[j] : j, p).applyMatrix4(m)
        near ||= Math.abs(p.x) < .08 && p.y > -.16 && p.y < .2 && p.z < .17 && p.z > -.55
        points.push(p.x, p.y, p.z)
      }
      if (o === skin && !near) points.length = start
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
  for (const [slot, prop] of ['Sidearm', 'Shotgun', 'Rifle'].entries()) {
    await key(String(6 + slot))
    if (slot) {
      await pose(prop + '-left', -1)
      await pose(prop + '-right', 1)
    }
    const mesh = await page.evaluate(surfaces)
    assert(mesh.hand.length > 10000 && mesh.art.length > 500)
    assert(mesh.hand.every(Number.isFinite) && mesh.art.every(Number.isFinite))
    const hits = contacts(mesh)
    console.log(name, prop, 'body triangles crossing artwork', hits)
    assert.equal(hits, 0)
    await page.evaluate(({ slot, prop }) => {
      const { model, draw, view } = study
      const { shell, wrist, accessory } = model.attachment
      const skin = model.asset.getObjectByProperty('isSkinnedMesh', true)
      if (accessory.name !== prop || !accessory.visible ||
          skin.morphTargetInfluences.some((v,i) => v !== Number(i === slot)))
        throw Error('Incorrect attachment or contact shape for ' + prop)
      const v = () => wrist.position.clone()
      const local = bone => shell.worldToLocal(bone.getWorldPosition(v()))
      const tips = []
      for (const side of slot ? ['Left','Right'] : ['Right']) {
        for (const name of ['', 'Middle4', 'Thumb4']) {
          const bone = model.asset.getObjectByName(side + 'Hand' + name)
          tips.push([bone, local(bone)])
        }
      }
      if (slot && tips[0][1].z > -.18) throw Error('Support wrist missed ' + prop)
      for (const clip of model.animations) {
        model.play(clip.name, false)
        for (let i = 0; i < 12; i++) {
          model.asset.rotation.y = view.yaw = i * Math.PI / 6
          model.seek(i / 12)
          const pitch = .86 * Math.cos(i * Math.PI / 6)
          const lift = i % 2 ? .11 : 0
          model.attachment.raise(pitch, lift)
          const up = v().set(0,1,0).applyQuaternion(shell.getWorldQuaternion(shell.quaternion.clone()))
          if (!(Math.abs(up.y - Math.cos(pitch + lift)) < .0001) ||
              tips.some(([bone, ref]) => !(local(bone).distanceTo(ref) < .00001)))
            throw Error('Wrist roll or fingertip drift in ' + prop + ' ' + clip.name + ' frame ' + i)
        }
      }
      model.play('Idle', false)
      model.seek(.12)
      draw(0)
    }, { slot, prop })
  }
  await key('g')
  assert(await page.evaluate(() => {
    const { model, draw } = study
    draw(0)
    const skin = model.asset.getObjectByProperty('isSkinnedMesh', true)
    return !model.attachment.shell.visible && skin.morphTargetInfluences.every(v => v === 0)
  }))
  for (const k of ['r','g','h']) await key(k)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => { study.view.yaw = -1.4; study.draw(0) })
  await snap(name + '-portrait')
  assert(await page.locator('#carry').isVisible())
  assert(await page.evaluate(() => document.querySelector('nav').getBoundingClientRect().right <= innerWidth))
  assert(await page.evaluate(() => {
    const prop = study.model.attachment.accessory
    const tip = prop.localToWorld(prop.position.clone().set(0, 2.18, -26.2))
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
      const { run, tick, player, actors } = profileLot
      stepRun(run.wait)
      // Stage the same ground-level encounter for each portrait. Random
      // upstairs arrivals can put the fourth flash outside this shot.
      const marks = [[-2.3,-1.7], [1.1,-2.8], [4.8,-4.1], [-3.9,-5.2]]
      for (const [i, [x,z]] of marks.entries()) {
        const actor = actors[i]
        actor.entry = null
        actor.body.set(x,0,z)
        actor.root.rotation.y = 0
        actor.delay = .35 + i * .42
      }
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
