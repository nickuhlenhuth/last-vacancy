// Check the shipped meshes, then play the same curves through the offline viewer.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { Matrix4, Object3D, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { contacts } from './hand-contact.mjs'
import { exchange, fingerPoses, exchangeFrames } from '../pulp/loadout/rifle.js'

async function load(name) {
  const data = readFileSync('pulp/models/'+name+'.glb')
  return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
}
const model = await load('rifle')
for (const name of ['RifleWrist','LeftReach','Magazine','Discard']) {
  const clip = model.animations.find(a=>a.name==='Exchange_'+name)
  assert(clip && clip.tracks.some(t=>t.name.endsWith('.quaternion')))
  assert(Math.abs(clip.duration*60 - (name==='Discard'?31:exchangeFrames))<.001)
}
model.scene.traverse(o=>{
  if (o.isMesh) for (const key of ['normal','color','uv']) assert(o.geometry.attributes[key])
})

// Sample at the turn, the two passes near the curved heel and both contacts.
// Use actual triangles and the runtime finger poses in the palm's local frame.
const rifle = exchange(model)
const {scene} = await load('grips')
const hand = scene.getObjectByName('Support')
const rig = hand.parent
fingerPoses(hand)
const prop = rifle.prop
prop.removeFromParent()
prop.position.set(-.0035,.066,-.048)
prop.scale.setScalar(.0178)
const inverse = new Matrix4(), point = new Vector3()
function surface(root) {
  const result = []
  root.traverseVisible(o=>{
    if (!o.isMesh) return
    const toLocal = new Matrix4().multiplyMatrices(inverse,o.matrixWorld)
    const { index, attributes } = o.geometry
    const points = []
    for (let i=0; i<attributes.position.count; i++) {
      o.getVertexPosition(i,point).applyMatrix4(toLocal)
      points.push(point.x,point.y,point.z)
    }
    for (let i=0; i<index.count; i++) {
      const j = index.getX(i)*3
      result.push(points[j],points[j+1],points[j+2])
    }
  })
  assert(result.length && result.every(Number.isFinite))
  return result
}
for (const f of [5,8,34,45,46,52,57,60,61]) {
  rifle.reload(f/exchangeFrames,new Object3D(),1.7,0)
  rifle.placeHand(rig,hand.morphTargetInfluences)
  rig.updateMatrixWorld(true)
  prop.updateMatrixWorld(true)
  inverse.copy(rig.matrixWorld).invert()
  assert.equal(contacts({hand:surface(hand),art:surface(prop)}),0,'Left hand clipping at frame '+f)
}

const dir = '.test/rifle'
mkdirSync(dir,{recursive:true})
const browser = await chromium.launch({
  channel:existsSync('/Applications/Google Chrome.app')?'chrome':undefined,
  args:['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({offline:true,viewport:{width:1152,height:648}})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,650))})
  page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
  await page.addInitScript(()=>{
    const start = AudioBufferSourceNode.prototype.start
    window.played = []
    AudioBufferSourceNode.prototype.start = function(...args) {
      if (this.buffer?.duration < 2) window.played.push([this.buffer.duration,...args])
      return start.apply(this,args)
    }
  })
  await page.goto(pathToFileURL('Loadout Study.html').href+'#qa')
  await page.waitForSelector('body[data-ready=yes]')
  const key = k=>page.keyboard.press(k)
  const seek = f=>page.evaluate(f=>{
    const bar = document.getElementById('scrub')
    bar.value = f
    bar.dispatchEvent(new Event('input'))
    return {...inspectRifle(), ...handPose()}
  },f)
  async function snap(name) {
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    await page.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  }
  const visible = p=>p && p.every(x=>Math.abs(x)<1)
  await key('3')
  assert.equal((await seek(30)).cases.length,3)
  await key('m')
  await key('l')
  await page.waitForFunction(()=>played.filter(([d])=>d>.9).length>=2,null,{timeout:7000})
  await key('m')
  await seek(49)
  await snap('tools')
  await key('.')
  assert.equal(await page.inputValue('#scrub'),'50')
  await key('h')
  for (let f=0; f<=120; f++) {
    const pose = await seek(f)
    assert(pose.active && !pose.cases.length)
    assert(Math.abs(pose.arm-.30)<.0001)
    assert(Math.abs(pose.weights.reduce((a,b)=>a+b,0)-1)<1e-6)
    if (f>=16 && f<=35) assert(pose.old && !pose.fresh,'Drop at '+f)
    if (f>=42 && f<=65) {
      assert(pose.fresh && pose.contact < .001 && pose.rotation < .002,'Contact at '+f)
      if (f<60) assert(pose.travel>1,'New magazine must be clear before impact')
    }
    if (f>=61 || f<=15) assert(pose.travel<.001 && !pose.old)
    if ([23,29,31,44,49,56,60,61,63,69,74,81].includes(f)) await snap('reload-'+f)
  }
  await seek(49)
  await key('g')
  assert.equal(await page.inputValue('#scrub'),'49')
  await key('b')
  for (const [name,...a] of [
    ['front',Math.PI,.08,.78],['left',-1.48,.14,.76],['right',1.47,.1,.78],
    ['back',.06,.09,.98],['close',-.65,.07,1.45],['under',-1,-.69,1.17],
  ]) {
    await page.evaluate(a=>inspectRifle(...a),a)
    await snap('orbit-'+name)
  }
  await key('f')
  for (const [width,height] of [[1152,648],[390,844],[320,568],[844,390]]) {
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    const ejected = await seek(30)
    assert(visible(ejected.old),'Falling magazine offscreen at '+width)
    await snap('drop-'+width)
    for (const f of [49,55,61,63])
      assert(visible((await seek(f)).fresh),'Incoming magazine offscreen at '+width+' frame '+f)
    await seek(49)
    await snap('incoming-'+width)
    await key('h')
    await snap('controls-'+width)
    for (const id of ['#tools','#rack','#playback','#foley']) {
      const b = await page.locator(id).boundingBox()
      assert(b.x >= -1 && b.x+b.width<=width+1,id+' clipped at '+width)
    }
    await key('h')
    await key('l')
    for (const aim of [false,true]) {
      if (aim) await key('q')
      for (const [f,n] of [[16,0],[17,1],[24,2],[31,3],[56,0],[77,1],[102,0]])
        assert.equal((await seek(f)).cases.length,n,'Brass count at '+f)
      const shot = await seek(26)
      assert(shot.cases.some(visible),'No visible casing at '+width)
      await snap((aim?'aim-':'burst-')+width)
      await seek(93)
      assert.deepEqual((await seek(26)).cases,shot.cases)
    }
    await key('l')
  }
  await seek(45)
  await key('2')
  await key('3')
  assert((await seek(0)).travel<.001)
  assert.deepEqual(errors,[])
  console.log('Rifle curves, hand clearance, two magazines, audio, bursts, aim and four screen sizes passed offline.')
} finally {
  await browser.close()
}
