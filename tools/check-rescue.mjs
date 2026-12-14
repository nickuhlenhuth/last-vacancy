import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const dir = '.test/aid'
mkdirSync(dir, {recursive:true})
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({offline:true,viewport:{width:1366,height:768}})
  const errors = []
  page.on('pageerror',e=>{errors.push(e.message); console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  const time = Date.now()
  await page.clock.install({time})
  await page.clock.pauseAt(time+10000)
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href+'#survival-qa')
  await page.waitForSelector('body[data-mode=book]')
  const key = k=>page.keyboard.press(k)
  const frame = (dt=0,look)=>page.evaluate(([t,p])=>{stepRun(t,p); return inspectRun()},[dt,look])
  const snap = async name=>page.screenshot({path:dir+'/'+name+'.jpg', quality:95})
  const pickupShot = async name=>{
    await snap(name)
    await key('h')
    await frame(0)
    await snap(name+'-clean')
    await key('h')
    await frame(0)
  }
  const down = (distance=2.9)=>page.evaluate(distance=>{
    const {run,player} = profileLot
    run.ally.body.copy(player)
    run.ally.body.z -= distance
    run.ally.hp = 0
  },distance)
  const fresh = async () => {
    await key('t')
    await key('Enter')
    await frame(5)
    await page.evaluate(()=>{
      const {run,actors} = profileLot
      for (const a of actors) { a.hp=0; a.root.visible=false }
      run.phase='break'
      run.wait=15
      run.left=0
    })
    await frame(2)
  }
  await key('Enter')
  await key('Enter')
  await fresh()
  // Inspect the actual stock in the level and collect it at its spawn.
  for (const kind of ['aid','power','shield']) {
    await frame(1.5)
    const pos = await page.evaluate(kind=>{
      const {run,player,hurt}=profileLot
      const f=run.pickups.finds.find(f=>f.kind===kind)
      player.copy(f.pos)
      if (kind==='shield') player.x -= 2.05
      else player.z += kind==='aid' ? -2.4 : 2.45
      if(kind==='aid') hurt()
      return f.pos.toArray()
    },kind)
    await frame(.5,[pos[0],kind==='shield' ? 1.06 : .67,pos[2]])
    await frame(.1)
    await pickupShot(kind)
    await page.evaluate(pos=>profileLot.player.fromArray(pos),pos)
    const got = await frame(1/60)
    assert(!got.finds.some(([type,x,y,z])=>type===kind && x===pos[0] && y===pos[1] && z===pos[2]),
      'Uncollected '+kind+' at '+pos)
    if(kind==='aid') assert.equal(got.hp,120)
    else if(kind==='power') assert.equal(got.power,15)
    else assert.equal(got.barrier,12)
  }
  await fresh()
  await page.evaluate(()=>{
    const {run,player}=profileLot
    const p=player.clone()
    p.z-=2.6
    run.ally.body.x = 3.8
    run.pickups.drop({joints:{hips:{child:{getWorldPosition:v=>v.copy(p)}}}}, .5, 0)
  })
  await frame(.38,[0,.52,4.3])
  await frame(.04)
  assert.equal((await frame()).drops.length,1)
  await pickupShot('cash')
  await fresh()
  await down()
  let info=await frame(.6,[0,1,4])
  assert.equal(info.rescue.target,'ally')
  assert.equal(info.ally.hp,0)
  assert.equal(await page.textContent('#rescue-time'),'20s')
  await snap('down')
  await key('e')
  assert.equal((await frame(.1)).display,'playing')
  await key('p')
  const frozen=await frame(4)
  await key('p')
  assert.equal((await frame(0)).rescue.left,frozen.rescue.left)
  await page.evaluate(()=>profileLot.player.z-=1.4)
  await frame(.14)
  assert(await page.isVisible('#revive'))
  await page.keyboard.down('e')
  info=await frame(1.05)
  assert(info.rescue.progress>1 && !info.ally.hp)
  await frame(0,[0,.67,4])
  await snap('saving')
  await page.keyboard.up('e')
  assert.equal((await frame(.1)).rescue.progress,0)
  await page.keyboard.down('e')
  await frame(.4)
  await page.evaluate(()=>profileLot.player.z+=2)
  assert.equal((await frame(.1)).rescue.progress,0)
  await page.keyboard.up('e')
  await page.evaluate(()=>profileLot.player.z-=2)
  await frame(.1)
  await page.keyboard.down('e')
  info=await frame(2.05)
  await page.keyboard.up('e')
  assert.equal(info.ally.hp,60)
  assert.equal(info.rescue.target,null)
  await snap('saved')
  // A wave ending and purchases must never resurrect a downed survivor.
  await fresh()
  await down(1.48)
  await page.evaluate(()=>{profileLot.run.phase='horde';profileLot.run.ally.cash=220})
  info=await frame(.3)
  assert.equal(info.phase,'break')
  assert.equal(info.ally.hp,0)
  info=await frame(15)
  assert.equal(info.wave,2)
  assert.equal(info.ally.hp,0)
  assert.equal(info.ally.armor,false)
  await snap('urgent')
  info=await frame(5)
  assert.equal(info.ally.dead,true)
  assert.equal(info.ally.hp,0)
  await page.keyboard.down('Tab')
  assert.match(await page.textContent('#partner'),/Dead/)
  await page.keyboard.up('Tab')
  await page.evaluate(()=>{profileLot.run.left=0})
  info=await frame(.15)
  assert(info.ally.dead && !info.ally.hp)
  await fresh()
  assert.equal((await frame()).ally.dead,false)
  // Down the player through the game's damage path. Zack has to cross the lot.
  const downMe=()=>page.evaluate(()=>{
    const {hurt,tick,run,player}=profileLot
    for(let i=0;i<5;i++){ hurt(); for(let n=0;n<36;n++)tick(1/60) }
    run.ally.body.copy(player)
    run.ally.body.z-=6
    hurt()
  })
  await downMe()
  info=await frame(.2)
  assert.equal(info.hp,0)
  assert.equal(info.rescue.target,'player')
  assert(!info.rescue.near)
  const stock=info.stock
  await key('Enter')
  await key('e')
  assert.deepEqual((await frame(.1)).stock,stock)
  await snap('player-down')
  info=await frame(1.6)
  assert(info.rescue.near && info.rescue.progress>0)
  await snap('partner-saving')
  info=await frame(2)
  assert.equal(info.hp,60)
  assert.equal(info.rescue.target,null)
  await fresh()
  await downMe()
  await down()
  assert.equal((await frame(.1)).display,'lost')
  await fresh()
  await page.evaluate(()=>profileLot.run.wait=29)
  await downMe()
  // Keep the rescuer far away for the whole clock.
  await page.evaluate(()=>{
    const {tick,run,player}=profileLot
    for(let n=0;n<1200;n++) {
      run.ally.body.copy(player)
      run.ally.body.z-=6
      tick(1/60)
    }
  })
  assert.equal((await frame(.1)).display,'lost')
  assert.equal(await page.textContent('#end-title'),'Rescue time expired')
  await snap('expired')
  await fresh()
  const touch = await page.context().newCDPSession(page)
  await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
  await page.setViewportSize({width:390,height:844})
  await page.waitForFunction(() => document.querySelector('#fx').width === 390)
  await page.clock.fastForward(50)
  await down(1.48)
  await frame(.6,[0,1,5.42])
  async function visibleTimer() {
    const timer=await page.locator('#rescue').boundingBox()
    assert(timer && timer.y >= 0 && timer.y+timer.height <= page.viewportSize().height)
    for (const id of ['slots','chapter','next-wave','tally','revive']) {
      const area = await page.locator('#'+id).boundingBox()
      if (area) assert(timer.y >= area.y+area.height || timer.y+timer.height <= area.y ||
        timer.x >= area.x+area.width || timer.x+timer.width <= area.x, 'Rescue timer overlaps '+id)
    }
  }
  await visibleTimer()
  await snap('phone-down')
  const rect = await page.locator('#revive').boundingBox()
  assert(rect)
  await touch.send('Input.dispatchTouchEvent', {type:'touchStart',
    touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]})
  info=await frame(2.1)
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  assert.equal(info.ally.hp,60)
  await page.setViewportSize({width:844,height:390})
  await page.waitForFunction(() => document.querySelector('#fx').width === 844)
  await down(1.48)
  assert.equal((await frame(.65,[0,.78,5.42])).display,'playing')
  await visibleTimer()
  await snap('landscape-down')
  assert.deepEqual(errors,[])
  console.log('Pickup collection, player and AI rescue, interruption, timer, wave boundary, death and reset passed.')
} finally {await browser.close()}
