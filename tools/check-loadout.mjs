import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const file = readFileSync('pulp/models/loadout.glb')
const data = JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))
assert.equal(data.meshes.length,6)
for (const name of ['KickRifle','AccentRifle','KickShotgun','AccentShotgun']) {
  const clip=data.animations.find(a=>a.name==='Fire_'+name)
  assert(clip && clip.channels.some(c=>c.target.path==='translation'))
  if(name.startsWith('Kick')) assert(clip.channels.some(c=>c.target.path==='rotation'))
}
for (const mesh of data.meshes) for (const p of mesh.primitives)
  for (const attr of ['NORMAL','COLOR_0','TEXCOORD_0']) assert(attr in p.attributes)
const out = '.test/loadout'
mkdirSync(out,{recursive:true})
const browser = await chromium.launch({channel:existsSync('/Applications/Google Chrome.app')?'chrome':undefined,args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport:{width:920,height:570},offline:true})
  const errors = []
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,450))}})
  await page.goto(pathToFileURL('Loadout Study.html').href+'#qa')
  await page.waitForSelector('body[data-ready]',{timeout:12000})
  const key=k=>page.keyboard.press(k)
  async function snap(name){
    await page.waitForTimeout(130)
    await page.screenshot({path:out+'/'+name+'.jpg',quality:91})
  }
  for(let i=0;i<5;i++){
    await key(''+(i+1))
    await snap(i+'-home')
    await key('h')
    await snap(i+'-clean')
    for(const [label,angle,tilt,zoom] of [
      ['front',Math.PI,.08,1],['left',-1.57,0,1],['right',1.57,0,1],
      ['back',0,-.06,1],['detail',-.92,.44,1.9]]) {
      await page.evaluate(args=>inspectProp(...args),[i,angle,tilt,zoom])
      await snap(i+'-'+label)
    }
    await key('h')
    await key('r')
    await page.locator('#scrub').fill(i<3?'12':'60')
    await snap(i+'-motion')
    await key('.')
    assert.equal(await page.locator('#scrub').inputValue(),i<3?'13':'61')
    await key('b')
  }
  await key('s')
  await key('Space')
  await page.waitForFunction(()=>+document.querySelector('#scrub').value>63)
  await key('Space')
  await page.setViewportSize({width:390,height:844})
  await snap('phone')
  await key('3')
  await snap('phone-rifle')
  assert.deepEqual(errors,[])
  console.log('Loadout study passed offline.')
} finally { await browser.close() }
