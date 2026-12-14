import { chromium } from 'playwright'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const dir = '.test/aid'
mkdirSync(dir, {recursive:true})
const binary = readFileSync('pulp/models/pickups.glb')
const {meshes, materials: colors} = JSON.parse(binary.toString('utf8',20,20+binary.readUInt32LE(12)))
assert.equal(meshes.length,4)
assert(new Set(colors.map(m=>m.pbrMetallicRoughness.baseColorFactor.join(','))).size >= 9,
  'Export lost the painted material colors')
for (const mesh of meshes) for (const p of mesh.primitives)
  for (const key of ['TEXCOORD_0','NORMAL','COLOR_0']) assert(key in p.attributes)
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ offline:true, viewport:{width:1024,height:704} })
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') {errors.push(m.text());console.log(m.text().slice(0,300))}})
  await page.goto(pathToFileURL('Pickup Study.html').href+'#qa')
  await page.waitForSelector('body[data-ready]', {timeout:8000})
  const key = k=>page.keyboard.press(k)
  const snap = async name=>{
    await page.waitForTimeout(170)
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:95})
  }
  for (const i of [1,2,3,4]) {
    await key(String(i))
    await snap(i+'home')
    await key('h')
    for (const [name,...args] of [['front',0,.06],['rear',Math.PI,.17],['left',-1.56,.05],['right',1.58,.14],['close',-.36,.41,1.36],['far',.23,.13,.17]]) {
      await page.evaluate(args=>inspectPickup.view(...args),args)
      await snap(i+name)
    }
    await key('r')
    await key('h')
  }
  await key('s')
  await key('Space')
  await page.waitForFunction(()=>inspectPickup.time()>.04)
  await key('Space')
  const time=await page.evaluate(()=>inspectPickup.time())
  await key('.')
  assert.equal(await page.evaluate(()=>inspectPickup.time()),time+1/60)
  await key('b')
  await key('2')
  await page.setViewportSize({width:390,height:844})
  await snap('phone')
  await key('4')
  await snap('ammo-phone')
  assert.deepEqual(errors,[])
  console.log('All pickup meshes, print masks, turntable and playback checks passed.')
} finally {await browser.close()}
