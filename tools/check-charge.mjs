// Check the saved artwork and seek the offline player in both directions.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const data = readFileSync('pulp/models/charge.glb')
const model = JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
for (const name of ['ChargeSwing','ReloadWrist']) {
  const clip = model.animations.find(a => a.name === 'Charge_'+name)
  for (const axis of ['rotation','translation']) {
    const track = clip.channels.find(c => c.target.path === axis)
    const times = model.accessors[clip.samplers[track.sampler].input]
    assert(Math.abs(times.max[0]-1.35)<1e-6)
  }
}
for (const mesh of model.meshes) for (const primitive of mesh.primitives)
  for (const channel of ['NORMAL','TEXCOORD_0','COLOR_0']) assert(channel in primitive.attributes)
const out = '.test/charge'
mkdirSync(out, { recursive:true })
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({offline:true, viewport:{width:1152,height:648}})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,750))})
  page.on('request',r=>{if(r.url().startsWith('http')) errors.push(r.url())})
  await page.goto(pathToFileURL('Loadout Study.html').href+'#qa')
  await page.waitForSelector('body[data-ready]')
  const key = k => page.keyboard.press(k)
  const snap = async name => {
    await page.waitForTimeout(90)
    await page.screenshot({path:out+'/'+name+'.jpg',quality:95})
  }
  const seek = f => page.evaluate(f=>{
    const bar = document.querySelector('#scrub')
    bar.value = f
    bar.dispatchEvent(new Event('input'))
    return {...inspectCharge(), ...handPose()}
  },f)
  await key('l')
  await seek(49)
  await snap('tools')
  await key('.')
  assert.equal(await page.locator('#scrub').inputValue(),'50')
  await key('h')
  const base = await seek(0)
  for (let f=0; f<=120; f++) {
    const pose = await seek(f)
    assert.equal(pose.charged, f<49 ? 0 : f<60 ? 2 : 4, 'Lamp count at frame '+f)
    assert(!pose.airborne && pose.active)
    assert(Math.abs(pose.arm-.30)<.0001 && pose.rotation<.002, 'Arm at frame '+f)
    assert(Math.hypot(...pose.local.map((v,i)=>v-base.local[i]))<.0001,'Hand contact at frame '+f)
    if (f>=45 && f<=64) assert(pose.travel>4)
    if (f>=96 || f<=20) assert(pose.travel<.0001)
    if ([22,27,35,44,50,56,61,66,73,77,84,96].includes(f)) await snap('reload-'+f)
  }
  await seek(61)
  await key('g')
  assert.equal(await page.locator('#scrub').inputValue(),'61')
  await key('b')
  for (const [name, ...angle] of [
    ['front',Math.PI,.08,.78], ['left',-1.44,.05,.84], ['right',1.46,.08,.84],
    ['back',.05,.18,1], ['pack',-.14,.37,2], ['reverse',2.73,-.42,1.37],
  ]) {
    await page.evaluate(args=>inspectCharge(...args),angle)
    await snap('orbit-'+name)
  }
  await key('f')
  await key('l')
  for (const [width,height] of [[1152,648],[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    assert.equal((await seek(0)).charged,4)
    assert.equal((await seek(32)).airborne,false)
    const flight = await seek(39)
    assert(flight.airborne && flight.charged===3)
    assert(flight.cell.slice(0,2).every(x=>Math.abs(x)<1),'Cell offscreen at '+width)
    await snap('spent-'+width)
    assert.equal((await seek(62)).airborne,false)
    assert.deepEqual((await seek(39)).cell,flight.cell)
    await key('l')
    for (const f of [49,55,61,64]) {
      const pose = await seek(f)
      assert(pose.points.flat().every(n=>Math.abs(n)<1),'Pack offscreen at '+width+' frame '+f)
    }
    await snap('charged-'+width)
    await key('h')
    await snap('controls-'+width)
    for (const id of ['#tools','#playback','#rack']) {
      const b = await page.locator(id).boundingBox()
      assert(b.x >= -1 && b.x+b.width<=width+1, id+' too wide at '+width)
    }
    await key('h')
    await key('l')
  }
  for (const [stock,reserve,expected] of [[0,1,1],[0,3,3],[2,1,3],[3,8,4]]) {
    const charges = await page.evaluate(([s,r])=>{
      poseGrip(1,{stock:[8,s,24,null,2],reserve:[32,r,96],reload:.5})
      return inspectCharge().charged
    },[stock,reserve])
    assert.equal(charges,expected)
  }
  assert.deepEqual(errors,[])
  console.log('Pack contact, two pulse beats, partial fills, flight, replay and four viewport sizes passed offline.')
} finally { await browser.close() }
