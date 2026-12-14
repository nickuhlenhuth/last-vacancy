import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const dir = '.test/ammo'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ offline:true, viewport:{width:1366,height:768} })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (r.url().startsWith('http')) errors.push(r.url()) })
  const time = Date.now()
  await page.clock.install({time})
  await page.clock.pauseAt(time+10000)
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href+'#survival-qa')
  await page.waitForSelector('body[data-mode=book]')
  const key = k => page.keyboard.press(k)
  const snap = async name => {
    await page.waitForTimeout(180)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:95})
  }
  const frame = (t = 0, look) => page.evaluate(([t,look]) => {
    stepRun(t,look)
    return {...inspectRun(), ...inspectLot().controls}
  }, [t,look])
  const go = pos => page.evaluate(pos => profileLot.player.fromArray(pos), pos)
  const cases = s => s.finds.filter(([kind]) => kind === 'ammo').map(([, ...pos]) => pos)
  const buy = page.locator('#items button').filter({hasText:'Ammo case'})
  const startWave = async () => {
    await key('t')
    await key('Enter')
    const opening = await frame(.01)
    assert.equal(cases(opening).length, 0)
    assert.equal((await frame(opening.wait)).wave, 1)
  }
  const fresh = async slot => {
    await startWave()
    // Isolate one inventory slot until the multi-slot pickup checks below.
    await page.evaluate(slot => {
      const {run,actors} = profileLot
      for (const a of actors) { a.hp = 0; a.root.visible = false }
      Object.assign(run, {phase:'break', wait:32, left:0})
      run.owned[0] = slot === 1
      run.owned[slot-1] = true
    }, slot)
    await key(String(slot))
    return frame(2)
  }
  // Exercise all four outcomes with stationary test bodies.
  const drop = (pos, ammoRoll, cashRoll) => page.evaluate(([pos,ammoRoll,cashRoll]) => {
    const {run,player} = profileLot
    const body = player.clone().fromArray(pos)
    run.pickups.drop({body, joints:{hips:{child:{getWorldPosition:v=>v.copy(body)}}}},ammoRoll,cashRoll)
  }, [pos,ammoRoll,cashRoll])
  await key('Enter')
  await key('Enter')
  const start = await fresh(3)
  assert.equal(start.stock[2],24)
  assert.equal(start.reserve[2],48)
  assert.equal(await page.textContent('#reserve'),'48')
  await key('e')
  assert(await buy.isDisabled())
  await key('9')
  await key('e')
  await key('Enter')
  await key('r')
  const falling = await frame(.245)
  assert(falling.reload > 0)
  await snap('rifle-drop')
  await key('p')
  assert.equal((await frame(.52)).reload,falling.reload)
  await key('p')
  await frame(.31)
  await snap('rifle-incoming')
  const label = await page.locator('#reload').boundingBox()
  assert(label.x > .7 * page.viewportSize().width)
  // A switch after the impact still cancels the entire transfer.
  const impact = await frame(.255)
  assert.deepEqual([impact.stock[2],impact.reserve[2]],[23,48])
  await snap('rifle-impact')
  await key('4')
  assert(await page.isHidden('#reserve'))
  await key('3')
  const swapped = await frame(1.3)
  assert.equal(swapped.stock[2],23)
  assert.equal(swapped.reserve[2],48)
  await page.evaluate(()=>{ profileLot.run.quick = true })
  await key('r')
  assert((await frame(.75)).reload > 0)
  const topped = await frame(.04)
  assert.equal(topped.reload,0)
  assert.equal(topped.stock[2],24)
  assert.equal(topped.reserve[2],47)
  await page.evaluate(()=>{ profileLot.run.quick = false })
  await page.keyboard.down('Enter')
  const empty = await frame(13)
  await page.keyboard.up('Enter')
  assert.equal(empty.shots,72)
  assert.equal(empty.stock[2]+empty.reserve[2],0)
  assert.match(await page.textContent('#weapon'),/Out of ammo/)
  await key('r')
  await key('Enter')
  const dry = await frame(2)
  assert.equal(dry.shots,72)
  assert.equal(dry.reload,0)
  await snap('empty')

  const [x,y,z] = [0,0,2.4]
  const previousHint = await page.textContent('#pickup')
  await drop([x,y,z],.10,1/3)
  const neither = await frame()
  assert.equal(neither.drops.length,0)
  assert.equal(neither.ammoDrops.length,0)
  assert.equal(await page.textContent('#pickup'), previousHint)
  await drop([x,y,z],.099,1/3 - Number.EPSILON)
  const bonus = await frame(.4,[x,.86,z])
  assert.equal(bonus.drops.length,1)
  assert.equal(bonus.ammoDrops.length,1)
  assert.match(await page.textContent('#pickup'),/Walk over cash/)
  await frame(.05)
  await snap('bonus')
  await page.evaluate(() => profileLot.run.ally.body.set(0,0,2.4))
  const ai = await frame(.04)
  assert.equal(ai.cash,15)
  assert.equal(ai.drops.length,0)
  assert.equal(ai.ammoDrops.length,1)
  await go([x,y,z])
  const picked = await frame(.1)
  assert.equal(picked.reserve[2],12)
  assert.equal(picked.ammoDrops.length,0)
  assert(picked.reload > 0)
  const half = await frame(1.3)
  assert.equal(half.stock[2],12)
  assert.equal(half.reserve[2],0)
  assert(await page.locator('#ammo').evaluate(meter => {
    const box = meter.getBoundingClientRect()
    return meter.disabled && meter.contains(document.elementFromPoint(box.x + box.width/2, box.y + box.height/2))
  }), 'Tapping the empty reserve should not fire the remaining rounds')
  await key('r')
  assert.equal((await frame(.1)).reload,0)
  await key('e')
  assert(await buy.isEnabled())
  await key('9')
  assert(await buy.isDisabled())
  await key('e')
  const paid = await frame(.1)
  assert.equal(paid.reserve[2],24)
  assert.equal(paid.cash,0)
  assert.equal(paid.ally.cash,15)

  const spots = cases(paid)
  assert.equal(spots.length,6)
  const bridge = spots.find(([,y]) => y > 3)
  await go([bridge[0],0,bridge[2]])
  assert.equal(cases(await frame(.1)).length,6)
  await go([4.6,0,4.1])
  await frame(.3,[4.6,.67,1.25])
  await frame(.05)
  await snap('case')
  for (const [i,pos] of [bridge,spots[0],spots[1],spots[2]].entries()) {
    await go(pos)
    const got = await frame(.1)
    assert.equal(got.reserve[2],Math.min(96,(2+i)*24))
    assert.equal(cases(got).length,Math.max(3,5-i))
  }
  await go([0,0,6.9])
  await page.evaluate(() => {
    const {run} = profileLot
    run.cash = 300
    run.wave = 2
    run.pickups.restock()
  })
  assert.equal(cases(await frame(.05)).length,3)
  await key('e')
  assert(await buy.isDisabled())
  await key('9')
  assert.equal((await frame()).cash,300)
  await key('1')
  await key('2')
  await buy.click()
  const multi = await frame()
  assert.deepEqual(multi.reserve.slice(0,3),[24,12,96])
  assert.equal(multi.stock[4],0)
  assert.equal(multi.cash,155)
  for (const [width,height] of [[1366,768],[844,390],[390,844],[320,568]]) {
    await page.setViewportSize({width,height})
    const sheet = await page.locator('#stock-sheet').boundingBox()
    assert(sheet.y >= 0 && sheet.y+sheet.height <= height, 'Clipped shop at '+width)
    await snap('shop-'+width)
  }
  await page.setViewportSize({width:1366,height:768})
  await key('e')
  await page.evaluate(() => {
    profileLot.run.wave = 3
    profileLot.run.pickups.restock()
  })
  assert.equal(cases(await frame(.01)).length,6)
  await drop([0,0,6.9],.10,0)
  const cashOnly = await frame(.3)
  assert.equal(cashOnly.cash,170)
  assert.deepEqual(cashOnly.reserve,multi.reserve)
  await drop([0,0,6.9],.01,0)
  const both = await frame(.3)
  assert.equal(both.cash,185)
  assert.deepEqual(both.reserve.slice(0,3),[28,14,96])
  await drop([0,0,6.9],.05,1/3)
  const ammoOnly = await frame()
  assert.equal(ammoOnly.drops.length,0)
  assert.equal(ammoOnly.ammoDrops.length,1)
  const reset = await fresh(1)
  assert.equal(reset.cash,0)
  assert.equal(reset.ammoDrops.length,0)
  assert.deepEqual(reset.reserve.slice(0,3),[16,8,48])
  assert.equal(reset.stock[4],0)

  // The four-shot pack follows the real reload clock. A late cancel must
  // leave reserves untouched even after the charge flashes have played.
  const pack = await fresh(2)
  assert.deepEqual([pack.stock[1],pack.reserve[1]],[4,8])
  assert.equal(await page.locator('#rounds i').count(),4)
  for (let left=3; left>=0; left--) {
    await key('Enter')
    const current = await frame(.76)
    assert.equal(current.stock[1],left)
    assert.equal(current.reload>0,left===0)
  }
  const pausedAt = (await frame(.58)).reload
  await key('p')
  assert.equal((await frame(.7)).reload,pausedAt)
  await key('p')
  await frame(.24)
  await snap('charge')
  await key('4')
  const cancel = await frame(.6)
  assert.deepEqual([cancel.stock[1],cancel.reserve[1],cancel.reload],[0,8,0])
  await page.evaluate(()=>{ profileLot.run.quick = true })
  await key('2')
  assert((await frame(.86)).reload>0)
  const quick = await frame(.08)
  assert.deepEqual([quick.stock[1],quick.reserve[1],quick.reload],[4,4,0])
  await key('Enter')
  await frame(.39)
  await snap('cell')
  await key('r')
  const refill = await frame(.94)
  assert.deepEqual([refill.stock[1],refill.reserve[1]],[4,3])

  // Verify the actual kill path and both pickups following the same fall.
  await startWave()
  await frame(.1)
  await page.evaluate(() => {
    const {run,actors,actions,player} = profileLot
    const drop = run.pickups.drop
    run.pickups.drop = actor => drop(actor, 0, 0)
    const a = actors.find(a => a.hp)
    const point = a.joints.chest.child.getWorldPosition(player.clone())
    const dir = point.clone().sub(player).normalize()
    for (let n = a.hp; n > 0; n--) actions.assist(a,point,dir)
    run.pickups.drop = drop
  })
  const fall = await frame(1.65)
  assert.equal(fall.drops.length,1)
  assert.equal(fall.ammoDrops.length,1)
  const [dx,,dz] = fall.drops[0]
  assert.equal(fall.ammoDrops[0][0],dx)
  assert.equal(fall.ammoDrops[0][2],dz)
  await go([dx+.8,0,dz+3.2])
  await frame(.1,[dx+.45,.88,dz])
  await frame(.05)
  await snap('body')
  assert.deepEqual(errors,[])
  console.log('Finite ammo, cancellation, depletion, bonus drops, counter, capacity, both floors and reset passed.')
} finally { await browser.close() }
