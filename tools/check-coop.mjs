import assert from 'node:assert/strict'
import { existsSync, mkdirSync, createReadStream } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { audioBank } from './audio-bank.mjs'
import { fakeMic, hear, checkPair, checkParty, checkInGame, checkDeparture, checkExit } from './check-party.mjs'
import { traceClips } from './trace-clips.mjs'
import { cars } from '../pulp/motel/layout.js'

const labels = Object.entries(await audioBank()).flatMap(([id,files]) => files.map(() => id))
const exchanges = async page => (await page.evaluate(() => window.started))
  .map(i => labels[i]).filter(id => /^(zack\/)?T\d+$/.test(id))

const cloud = process.argv.includes('--cloud')
const relay = process.argv.includes('--relay')
if (relay && process.argv.includes('--standalone')) throw new Error('Relay credentials require the hosted version')
const fixture = relay && await (await import('./test-relay.mjs')).testRelay()
const directory = '.test/coop'
mkdirSync(directory, { recursive:true })
// Match the public site. Root-relative requests would hit the personal site.
const mount = '/zombie/'
const server = createServer((req,res) => {
  if (!req.url.startsWith(mount)) return res.writeHead(404).end()
  const path = '/' + (req.url.slice(mount.length) || 'index.html')
  if (fixture && path === '/api/ice') return fixture.ice(req,res)
  if (!/^\/(assets\/)?[\w.-]+$/.test(path) || !existsSync('dist'+path)) return res.writeHead(404).end()
  res.setHeader('Content-Type', {
    '.js':'application/javascript', '.html':'text/html; charset=utf-8', '.gz':'application/gzip',
    '.webp':'image/webp', '.png':'image/png',
  }[extname(path)])
  if (fixture && path === '/index.html') res.end(fixture.index)
  else createReadStream('dist'+path).pipe(res)
})
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
const url = 'http://127.0.0.1:' + server.address().port + mount
const browser = await chromium.launch({
  channel:existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args:['--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'],
})
const errors = []
const sockets = new Map()
// Substitute only the discovery service. PeerJS still negotiates real
// browser RTCDataChannels, and all game messages travel over those channels.
function signal(ws) {
  const src = new URL(ws.url()).searchParams.get('id')
  sockets.set(src,ws)
  ws.onClose(() => sockets.delete(src))
  ws.onMessage(raw => {
    const data = JSON.parse(raw)
    if (data.type === 'HEARTBEAT') return
    const target = sockets.get(data.dst)
    if (target) target.send(JSON.stringify({ ...data, src }))
    else ws.send(JSON.stringify({ type:'EXPIRE', src:data.dst }))
  })
  ws.send(JSON.stringify({type:'OPEN'}))
}
const snap = (page,name) => page.screenshot({ path:directory+'/'+name+'.jpg', quality:92 })
const click = (page,id) => page.locator('#'+id).click()
const mode = (page,name) => page.waitForSelector('body[data-mode='+name+']',{timeout:26000})
const wait = (page,fn) => page.waitForFunction(fn,undefined,{timeout:7000,polling:50})
const key = (page,k) => page.keyboard.press(k)
const step = (page,seconds=.06) => page.evaluate(t=>stepRun(t),seconds)
const state = page => page.evaluate(()=>inspectRun())
async function open(name, phone=false, hash='#survival-qa') {
  const page = await browser.newPage({
    hasTouch:phone, isMobile:phone, viewport:phone ? {width:390,height:844} : {width:1024,height:640},
  })
  await page.addInitScript(traceClips)
  await page.addInitScript(()=>{
    const place=PannerNode.prototype.setPosition
    window.placed=[]
    PannerNode.prototype.setPosition=function(...xyz) {
      window.placed.push(xyz)
      return place.apply(this,xyz)
    }
  })
  await page.addInitScript(fakeMic, { host:440, second:880, third:1320 }[name])
  page.on('pageerror',e=>{errors.push(e.message); console.log(name,e)})
  page.on('console',m=>{
    if (relay && m.text().startsWith('ICE ')) console.log(name,m.text())
    if (m.type() === 'error') {
      console.error(name,m.text().slice(0,400))
      errors.push(m.text().slice(0,400))
    }
  })
  if (!cloud) await page.routeWebSocket(/peerjs\.com/,signal)
  if (!cloud || relay) {
    await page.addInitScript(relay=>{
      const Real = window.RTCPeerConnection
      window.RTCPeerConnection = class extends Real {
        constructor(options) {
          super(relay ? {...options,iceTransportPolicy:'relay'} : {...options,iceServers:[]})
          if (!relay) return
          this.addEventListener('icecandidateerror',e=>console.log('ICE error',e.url,e.errorCode,e.errorText))
          this.addEventListener('icecandidate',e=>console.log('ICE candidate',e.candidate?.type || 'done'))
        }
      }
    },relay)
  }
  if (process.argv.includes('--latency')) {
    // Preserve the real wall clock when stepping the simulation below.
    await page.addInitScript(() => {
      const later = window.setTimeout.bind(window)
      const send = RTCDataChannel.prototype.send
      RTCDataChannel.prototype.send = function (packet) {
        later(() => { if (this.readyState === 'open') send.call(this,packet) }, 55)
      }
    })
  }
  const standalone = process.argv.includes('--standalone') && name === 'second'
  await page.goto((standalone ? pathToFileURL('Last Vacancy 3D.html').href : url)+hash)
  await mode(page,'book')
  if (hash === '#survival-qa') {
    await click(page,'front-cover')
    await page.waitForTimeout(950)
    if (name==='host') await snap(page,'menu')
    await click(page,'coop')
  }
  await snap(page,name+'-online')
  if (fixture) await page.fill('#relay-pass',fixture.pass)
  return page
}
async function join(page,code) {
  await page.fill('#room-code',code.toLowerCase())
  await click(page,'join-room')
  await mode(page,'ready').catch(async e=>{console.error(await page.textContent('#network-status'));throw e})
  await click(page,'trigger')
}
try {
  if (fixture) await fixture.check(url)
  const host = await open('host')
  await click(host,'host-room')
  await mode(host,'ready').catch(async e=>{console.error(await host.textContent('#network-status'));throw e})
  const code = await host.textContent('#invite')
  assert.match(code,/^[A-Z2-9]{8}$/)
  assert(await host.isDisabled('#trigger'))
  const b = await open('second')
  await join(b,code)
  await wait(host,()=>!document.querySelector('#trigger').disabled)
  console.log('Two survivors ready')
  await checkPair(host,b)
  const c = await open('third',true)
  await join(c,code)
  await wait(host,()=>document.querySelectorAll('#party .ready').length === 3)
  assert.match(await host.textContent('#party'), /P3 · Max/)
  await checkParty(host,b,c)
  await snap(host,'lobby')
  await snap(c,'mobile-lobby')
  const extra = await open('extra',false,'#join-'+code)
  assert.equal(await extra.inputValue('#room-code'),code)
  await click(extra,'join-room')
  await wait(extra,()=>document.querySelector('#network-status').textContent.includes('Room full'))
  await extra.close()
  console.log('Invite prefill and fourth-player limit passed')
  const all = [host,b,c]
  await click(host,'trigger')
  await Promise.all(all.map(page=>mode(page,'playing')))
  // Pause browser clocks before the horde so precise targets and rescue
  // deadlines don't depend on the speed of three WebGL renderers.
  for (const page of all) {
    const now = Date.now()
    await page.clock.install({time:now})
    await page.clock.pauseAt(now+200)
  }
  await step(host,.2)
  await snap(host,'countdown')
  await checkInGame(host,b,c)
  for (const page of all) {
    const s = await state(page)
    assert.equal(s.phase,'countdown')
    assert.equal(s.slot,0)
    assert.deepEqual(s.owned,[true,false,false,true,false])
    assert(await page.isHidden('#interact'))
    assert.equal(await page.textContent('#weapon'),'Pistol')
  }
  await step(host,(await state(host)).wait-.05)
  await Promise.all([b,c].map(page=>wait(page,()=>inspectRun().wait < .1)))
  for (const page of all) assert.equal((await state(page)).wave,0)
  await step(host,.12)
  await Promise.all([b,c].map(page=>wait(page,()=>inspectRun().wave===1)))
  const initial = []
  for (const [i,page] of all.entries()) {
    await step(page,.03)
    const s = await state(page)
    initial.push(s)
    assert.equal(s.slot,0)
    assert.equal(s.live.length,4)
    assert.equal(s.hp,i===0 ? 120 : 100)
    assert.equal(s.quick,i===2)
    assert.equal(await page.evaluate(()=>inspectLot().survivor.name), ['Nick','Zack','Max'][i])
    assert.deepEqual(await page.evaluate(()=>profileLot.run.team.members.map(p=>[p.choice,p.bag.quick])),
      [[0,false],[1,false],[2,true]])
    assert.equal(s.left,6)
  }
  console.log('All three started with pistols on the same countdown')
  // Give the guests different room rewards to test independent carry poses.
  await host.evaluate(() => {
    const { run } = profileLot
    const positions = run.team.others.map(p=>p.body.clone())
    for (const [i,p] of run.team.others.entries())
      p.body.copy(run.pickups.finds.find(f=>f.room===[212,202][i]).pos)
    run.pickups.loot(0)
    run.team.others.forEach((p,i)=>p.body.copy(positions[i]))
    run.team.publish(.05)
  })
  await wait(b,()=>inspectRun().owned[1])
  await wait(c,()=>inspectRun().owned[2])
  await key(b,'2')
  await key(c,'3')
  for (const page of [b,c]) await page.evaluate(() => profileLot.run.team.publish(.05))
  const equipped = () => profileLot.run.team.others.every(p => p.hero.slot === p.id)
  await wait(host, equipped)
  await step(host)
  for (const page of [b,c]) {
    await wait(page, equipped)
    await step(page,.016)
  }
  // Inspect the actual visible clones from each seat. Sharing a costume
  // must not apply the other player's hand correction to the local body.
  for (const page of all) {
    const poses = await page.evaluate(() => {
      const { avatar } = profileLot.run
      const world = avatar.model.asset.parent
      const poses = []
      world.traverseVisible(node => {
        if (!node.isSkinnedMesh || node.morphTargetDictionary?.Contact === undefined) return
        const hand = node.skeleton.getBoneByName('RightHand')
        const mount = hand.getObjectByName('Carry')
        const prop = mount?.children.find(p => p.visible)
        const up = prop && prop.position.clone().set(0,1,0).transformDirection(prop.matrixWorld)
        const fit = node.morphTargetInfluences
        if (prop) {
          const slot = mount.children.indexOf(prop)
          if (fit[slot] !== 1) throw Error('Wrong hand shape for ' + prop.name)
          if (slot === 1 || slot === 2) {
            const left = node.skeleton.getBoneByName('LeftHand')
            const p = mount.worldToLocal(left.getWorldPosition(left.position.clone()))
            if (p.z > -.18 || p.z < -.28 || p.y < -.02 || p.y > .07)
              throw Error('Missing support hand on ' + node.name)
          }
        }
        poses.push([node.name, fit.reduce((a,b) => a+b, 0), prop?.name, up?.y])
      })
      return poses
    })
    assert.equal(poses.filter(([,fit]) => !fit).length, 1, 'Local hand must be independent')
    const raised = poses.filter(([,fit]) => fit === 1)
    assert.equal(raised.length, 2)
    assert(raised.every(([, , prop, up]) => prop && up > .8), JSON.stringify(poses))
  }
  await host.keyboard.down('Tab')
  await snap(host,'team')
  await host.keyboard.up('Tab')
  assert(!(await host.textContent('#partner')).includes('AI'))
  await snap(c,'mobile-play')
  await b.keyboard.down('d')
  await step(b,.32)
  await b.keyboard.up('d')
  await wait(host,()=>profileLot.run.team.others[0].body.x>-2.4)
  await wait(host,()=>profileLot.run.team.others[0].hero.footfalls===1)
  await step(host)
  await wait(c,()=>profileLot.run.team.others[1].body.x>-2.4)
  await wait(c,()=>profileLot.run.team.others[1].hero.footfalls===1)
  for(const page of [host,c]) {
    const footsteps=await page.evaluate(()=>window.placed.filter(([,y,z])=>y===.05 && Math.abs(z-3.55)<.5))
    assert.equal(footsteps.length,1,'One foot contact from the moving guest')
  }
  console.log('Movement propagated across both hops')
  // Zack climbs on the guest. Both observers should see his hand contact
  // while the clock is stopped and then see him standing on the roof.
  const origin = await b.evaluate(([x,z,h,,yaw])=>{
    const {player,g} = profileLot
    const original = [player.toArray(),g.yaw]
    player.set(x+(h+.32)*Math.cos(yaw),0,z-(h+.32)*Math.sin(yaw))
    g.yaw = yaw+Math.PI/2
    return original
  },cars[0])
  await key(b,'Space')
  await step(b,.37)
  const climbing = () => profileLot.run.team.others.find(p=>p.id===1).hero.traversal?.kind==='climb'
  await wait(host,climbing)
  await step(host)
  await wait(c,climbing)
  await step(c)
  await step(b,1)
  const onRoof = () => profileLot.run.team.others.some(p=>p.id===1 && p.body.y>1.5 && !p.hero.traversal)
  await wait(host,onRoof)
  await step(host)
  await wait(c,onRoof)
  await b.evaluate(([pos,yaw])=>{
    profileLot.player.fromArray(pos)
    profileLot.g.yaw = yaw
  },origin)
  await step(b)
  await wait(host,()=>profileLot.run.team.others.some(p=>p.id===1 && p.body.y===0))
  console.log('Climb and landing propagated across both hops')
  await step(host,.7)
  const openedDoors=await host.evaluate(()=>profileLot.run.arrivals.frame())
  assert.equal(openedDoors[0][1],1)
  for (const guest of [b,c]) {
    await wait(guest,()=>profileLot.actors[1].delay<0)
    await step(guest,.6)
    assert.deepEqual(await guest.evaluate(()=>profileLot.run.arrivals.frame()),openedDoors)
  }
  const doorSounds = async page => (await page.evaluate(()=>window.started))
    .map(i=>labels[i]).filter(id=>id==='door-open'||id==='door-close')
  for (const page of all) assert.deepEqual(await doorSounds(page),['door-open'])
  for (const page of all) {
    await wait(page,()=>profileLot.actors[1].calls===1)
    const calls=(await page.evaluate(()=>window.started)).map(i=>labels[i])
      .filter(id=>id==='grunt'||id==='growl')
    assert(calls.length>=2 && calls.length<=4,'One voice per active zombie')
  }
  // Use a fixed clear sightline for the guest input and reward checks.
  await host.evaluate(()=>{
    const a=profileLot.actors[1]
    a.entry=null
    a.body.set(1.1,0,-2.8)
    a.root.rotation.y=0
    a.delay=1
  })
  await step(host)
  for (const guest of [b,c]) {
    await wait(guest,()=>profileLot.actors[1].delay>.8)
    await step(guest,.32)
  }
  const shotCue = ['sidearm', 'scatter', 'rapid'][(await state(c)).slot]
  const shotCount = async page => (await page.evaluate(() => window.started)).filter(i => labels[i] === shotCue).length
  const beforeShots = await Promise.all(all.map(shotCount))
  // Aim a guest's own camera at an actual posed face. The host and a
  // second guest must see the same kill, without double-counting.
  const shoot = (page,index) => page.evaluate(index=>{
    const { cast,position:[x,y,z] } = inspectLot()
    const target = cast[index]
    stepRun(0,[x-Math.sin(target.yaw),y+Math.tan(target.pitch),z-Math.cos(target.yaw)])
    profileLot.actions.shoot()
  },index)
  // Force both rewards on the first kill so both guests see the same drops.
  await host.evaluate(() => {
    const { pickups } = profileLot.run
    const drop = pickups.drop
    pickups.drop = a => {
      pickups.drop = drop
      drop(a, .05, 0)
    }
  })
  for (const hp of [6,3]) {
    await shoot(c,1)
    for (const page of all) {
      await page.waitForFunction(n=>inspectLot().cast[1].hp===n,hp,{timeout:7000,polling:50})
      assert.equal((await state(page)).left,6)
      assert.equal((await state(page)).drops.length,0)
    }
    await step(c,.25)
  }
  await shoot(c,1)
  await wait(host,()=>inspectRun().left===5)
  await step(host,.51)
  await wait(c,()=>inspectRun().kills===1 && inspectRun().drops[0]?.[1] > 0)
  await wait(b,()=>inspectRun().left===5)
  for (const [i,page] of all.entries())
    assert.equal(await shotCount(page) - beforeShots[i], 3, 'Each seat hears all three ' + shotCue + ' shots once')
  const originC = await c.evaluate(()=>profileLot.player.toArray())
  for (const page of all) {
    const spatial=await page.evaluate(([x,y,z])=>window.placed.filter(p=>
      Math.hypot(x-p[0],y+1.35-p[1],z-p[2])<.01).length,originC)
    assert.equal(spatial,page===c?0:3,'Only remote reports come from the teammate position')
  }
  assert.equal(await c.evaluate(()=>inspectLot().line),'A1')
  // A guest playing Zack should react to damage reported by the host.
  await host.evaluate(()=>{
    const {team} = profileLot.run
    team.harm(team.others[0].body,40)
  })
  await step(host)
  await wait(b,()=>inspectRun().hp===60)
  assert.equal(await b.evaluate(()=>inspectLot().survivor.name),'Zack')
  assert.match(await b.evaluate(()=>inspectLot().line),/^H[1-6]$/)
  assert.equal((await state(host)).kills,0)
  assert.equal((await state(b)).kills,0)
  assert.equal((await state(c)).stock[2],initial[2].stock[2]-3)
  await step(c)
  const teleport = async(page,position) => {
    await page.evaluate(pos=>profileLot.player.fromArray(pos),position)
    await step(page,.09)
    await host.waitForFunction(pos=>profileLot.run.team.others.some(p=>p.body.distanceTo(p.body.clone().fromArray(pos))<.05),position,{timeout:4000})
  }
  const cash = (await state(c)).drops[0]
  for (const page of all) assert.equal((await state(page)).ammoDrops.length,1)
  await teleport(c,[cash[0],0,cash[2]])
  await step(host)
  for (const page of all) await wait(page,()=>inspectRun().cash===15 &&
    !inspectRun().drops.length && !inspectRun().ammoDrops.length)
  assert.deepEqual((await state(host)).reserve,initial[0].reserve)
  assert.deepEqual((await state(b)).reserve,initial[1].reserve)
  const magazine = initial[2].stock[2]
  const bonus = initial[2].reserve[2] + Math.ceil(magazine/2)
  assert.equal((await state(c)).reserve[2],bonus)
  await teleport(c,[.68,0,3.6])
  await key(c,'r')
  await step(c,1.25)
  assert.equal((await state(c)).reserve[2],bonus-3)
  await key(c,'e')
  await key(c,'9')
  await wait(c,()=>inspectRun().cash===0)
  assert.equal((await state(c)).reserve[2],bonus-3+magazine)
  assert.equal((await state(host)).cash,15)
  await key(c,'e')
  await step(host,.16)
  await wait(b,()=>profileLot.run.team.others.find(p=>p.id===2).bag.cash===0)
  console.log('Guest hit, cash, reload, ammo and individual spending passed')
  // Force a quiet break after settling the remaining pack to isolate
  // simultaneous down timers and the case where the host needs a rescue.
  await step(host,4.5)
  await host.evaluate(()=>{
    const {actions,actors,player} = profileLot
    for (const a of actors.filter(a=>a.hp)) {
      const point=a.joints.chest.child.getWorldPosition(player.clone())
      actions.damage({a,point,side:1},a.hp,point.clone().sub(player).normalize())
    }
  })
  await step(host,.1)
  for (const page of all) await wait(page,()=>inspectRun().phase==='break' && inspectRun().left===0)
  await step(host,.7)
  for (const page of all) {
    await wait(page,()=>profileLot.run.phase==='break' && profileLot.run.wait<14.5)
    assert.deepEqual(await doorSounds(page),['door-open','door-close','door-open','door-close'])
  }
  console.log('Exactly one opening and closing sound per door on all three devices')
  await teleport(b,[-1,0,6.7])
  await teleport(c,[-2.35,0,6.7])
  await host.evaluate(()=>{
    const {team} = profileLot.run
    team.me.hero.hp = team.others[1].hero.hp = 20
    const damage = profileLot.actors[0].attackDamage
    team.harm(team.me.body,damage)
    team.harm(team.others[1].body,damage)
  })
  await step(host,.14)
  await wait(b,()=>inspectRun().rescue.near)
  await wait(c,()=>inspectRun().rescue.target==='player')
  // Nick and Max fell. The host should pick one exchange with the living
  // Zack and the repeated world frames should play it once on each device.
  for (const page of [b,c]) await step(page,2.6)
  for (const page of [b,c]) assert.deepEqual((await exchanges(page)).slice(-2), ['T9','zack/T9'])
  assert.equal((await exchanges(host)).at(-1), 'T9')
  await b.keyboard.down('e')
  await wait(host,()=>profileLot.run.team.others[0].help===0)
  await step(host,.7)
  await wait(b,()=>inspectRun().rescue.progress>.5)
  await step(b,.06)
  await snap(b,'rescue')
  await b.keyboard.up('e')
  await wait(host,()=>profileLot.run.team.others[0].help===null)
  await step(host,.2)
  await wait(b,()=>inspectRun().rescue.progress===0)
  await b.keyboard.down('e')
  await wait(host,()=>profileLot.run.team.others[0].help===0)
  await step(host,2.2)
  await b.keyboard.up('e')
  assert.equal((await state(host)).hp,60)
  await wait(c,()=>profileLot.run.team.others[0].hero.hp===60)
  await wait(b,()=>profileLot.run.rescue.seat===2)
  await b.keyboard.down('e')
  await wait(host,()=>profileLot.run.team.others[0].help===2)
  await step(host,2.2)
  await b.keyboard.up('e')
  await wait(c,()=>inspectRun().hp===60 && !inspectRun().rescue.target)
  assert.deepEqual((await exchanges(host)).slice(-3), ['T9','zack/T9','T13'])
  console.log('Shared wave break and both rescues passed')
  await host.evaluate(()=>{
    const p = profileLot.run.team.others[1]
    p.hero.hp = 0
    p.down = .25
  })
  await step(host,.4)
  await wait(c,()=>profileLot.run.team.me.dead)
  await step(c)
  assert.match(await c.textContent('#waiting'),/Watching P1/)
  await host.evaluate(()=>{for (const p of profileLot.run.team.members) p.hero.hp=0})
  await step(host,.1)
  for (const page of all) {
    await mode(page,'lost')
    assert(!(await page.textContent('#stats')).includes('AI'))
  }
  await checkDeparture(host,b,c)
  await mode(c,'book')
  await wait(host,()=>document.querySelector('#party').innerText.includes('VACANT'))
  // A guest can switch to Max in a different seat for the next run.
  await key(b,'3')
  await wait(host,()=>document.querySelector('#party').textContent.includes('P2 · Max'))
  await key(b,'Enter')
  await wait(host,()=>!document.querySelector('#trigger').disabled)
  await key(host,'Enter')
  await mode(host,'playing')
  await mode(b,'playing')
  for (const page of [host,b]) {
    const fresh = await state(page)
    assert.equal(fresh.wait,5)
    assert.equal(fresh.slot,0)
    assert.deepEqual(fresh.owned,[true,false,false,true,false])
  }
  await step(host,5.2)
  await wait(b,()=>inspectRun().wave===1)
  assert.equal((await state(b)).cash,0)
  assert.equal((await state(b)).hp,100)
  assert.equal((await state(b)).quick,true)
  assert.equal(await b.evaluate(()=>inspectLot().survivor.name),'Max')
  await Promise.all([key(host,'k'),key(b,'k')])
  await Promise.all([hear(host,[880]),hear(b,[440])])
  await key(host,'p')
  await snap(host,'mic-settings')
  await step(host,.4)
  await wait(b,()=>profileLot.actors[0].delay < .3)
  await host.locator('#retry').dispatchEvent('click')
  await mode(b,'book')
  assert.match(await b.textContent('#network-status'),/host left/i)
  await checkExit(host,b)
  console.log('Loss, rematch, two-player game and host exit passed')
  assert.deepEqual(errors,[])
} finally {
  server.close()
  if (fixture) await fixture.close()
  await Promise.allSettled(browser.contexts().map(context => context.close()))
  await browser.close()
}
