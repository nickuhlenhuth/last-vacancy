import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { cars, deck, east } from '../pulp/motel/layout.js'

const dir = '.test/traversal'
mkdirSync(dir,{recursive:true})
const browser = await chromium.launch({
  channel:existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args:['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const page = await browser.newPage({offline:true,viewport:{width:960,height:540}})
  page.on('pageerror',e=>{errors.push(e.message); console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,300))})
  const time=Date.now()
  await page.clock.install({time})
  await page.clock.pauseAt(time+10000)
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href+'#survival-qa')
  await page.waitForSelector('body[data-mode=book]',{timeout:40000})
  const key=k=>page.keyboard.press(k)
  for(let i=0;i<3;i++) await key('Enter')
  await key('h')
  await page.evaluate(()=>{
    const {run,actors}=profileLot
    run.phase='break'
    run.wait=300
    run.ally.hp=0
    run.ally.dead=true
    for(const a of actors) {a.hp=0;a.root.visible=false}
  })
  const place=(pos,yaw,pitch)=>page.evaluate(([pos,yaw,pitch])=>{
    const {player,g,nav}=profileLot
    player.fromArray(pos)
    nav.constrain(player)
    Object.assign(g,{yaw,pitch})
    stepRun(.24)
    return player.toArray()
  },[pos,yaw,pitch])
  const snap=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  const step=t=>page.evaluate(t=>{
    stepRun(t)
    const {player,g,cam}=profileLot
    return {pos:player.toArray(),eye:cam.position.toArray(),kind:g.traversal?.kind,
      duration:g.traversal?.duration,time:g.traversal?.time}
  },t)
  // Render the identical frozen pose with the game's detached camera.
  async function observe(name,at,look) {
    await page.evaluate(([at,look])=>{
      const {g,fly,hand,draw}=profileLot
      const {mode,yaw,pitch}=g
      fly.fromArray(at)
      g.mode='frame'
      g.yaw=Math.atan2(at[0]-look[0],at[2]-look[2])
      g.pitch=Math.atan2(look[1]-at[1],Math.hypot(at[0]-look[0],at[2]-look[2]))
      hand.visible=false
      draw()
      Object.assign(g,{mode,yaw,pitch})
    },[at,look])
    await snap(name)
  }
  const [x,z,h,,yaw] = cars[0]
  const start=[x+(h+.32)*Math.cos(yaw),0,z-(h+.32)*Math.sin(yaw)]
  const carYaw = Math.PI/2+yaw
  for (const kind of ['climb','vault']) {
    const car = kind==='climb'
    await place(car?start:[east.edge+.36,deck,0], car?carYaw:Math.PI/2,car?-.15:-.25)
    await page.keyboard.down('w')
    await step(.12)
    await key('Space')
    const takeoff=await step(.015)
    await page.keyboard.up('w')
    console.log(kind,takeoff)
    assert.equal(takeoff.kind,kind)
    let t=takeoff.time
    for(const part of [.12,.20,.38,.55,.74,.87,1]) {
      const next=takeoff.duration*part
      const state=await step(next-t)
      t=next
      const n=kind+'-'+Math.round(part*100)
      if (part<=.55 || part===1) await snap(n+'-fps')
      const y=state.pos[1]+.85
      await observe(n,car?[-2.75,y+.31,2.5]:[6.3,y+.26,1.08],
        car?[-4.92,y,.28]:[8.95,y,0])
    }
    const landed=await step(.1)
    assert.equal(landed.kind,undefined)
    assert(Math.abs(landed.pos[1]-(car?1.5425:0))<.01)
    if (car) {
      await page.keyboard.down('w')
      const off=await step(1.34)
      await page.keyboard.up('w')
      assert.equal(off.pos[1],0)
    }
  }
  for (const kind of ['climb','vault']) {
    const car = kind==='climb'
    const target = car?[x,1.5425,z]:[4,0,0]
    await place(target,carYaw+Math.PI,-.35)
    const start=car?[x+3*Math.cos(yaw),0,z-3*Math.sin(yaw)]:[east.edge+1.4,deck,0]
    const action=await page.evaluate(start=>{
      const {actors,nav,player}=profileLot
      const actor=actors[0]
      actor.reset()
      actor.root.visible=true
      actor.body.fromArray(start)
      actor.speed=1.5
      actor.delay=0
      actor.roared=true
      window.trackActor=dt=>actor.tick(dt,player,true,nav,()=>{},()=>{})
      for(let i=0;i<240 && !actor.traversal;i++) trackActor(1/60)
      return actor.traversal?.kind
    },start)
    assert.equal(action,kind)
    for (const part of [.24,.47,.65,.94,1]) {
      const y=await page.evaluate(t=>{
        const a=profileLot.actors[0], m=a.traversal
        const dt=t*m.duration-m.time
        for(let left=dt;left>1e-7;left-=1/60) trackActor(Math.min(left,1/60))
        if(t===1)trackActor(.02)
        stepRun(0)
        return a.body.y+.87
      },part)
      await observe('infected-'+kind+'-'+Math.round(part*100),
        car?[-2.34,y+.29,2.25]:[6.1,y+.1,1.05],car?[-4.9,y,.24]:[8.95,y,0])
    }
    const result=await page.evaluate(()=>{
      const a=profileLot.actors[0]
      a.hp=0
      a.root.visible=false
      return {pos:a.body.toArray(),done:!a.traversal}
    })
    assert(result.done && Math.abs(result.pos[1]-target[1])<.02)
  }
  assert.deepEqual(errors,[])
  console.log('First-person and observer traversal passed')
} finally { await browser.close() }
