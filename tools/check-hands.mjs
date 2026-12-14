import { strict as assert } from 'node:assert'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { contacts } from './hand-contact.mjs'

const folder = '.test/hands'
mkdirSync(folder,{recursive:true})

const browser=await chromium.launch({
  ...(existsSync('/Applications/Google Chrome.app') ? {channel:'chrome'} : {}),
  args:['--enable-unsafe-swiftshader'],
})
try {
  const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1520,height:896}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text())})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const key=k=>page.keyboard.press(k)
  const state=()=>page.evaluate(()=>study.state)
  const capture=async name=>{
    await page.evaluate(()=>study.draw())
    await page.screenshot({path:folder+'/'+name+'.jpg',quality:96})
    assert.deepEqual(errors,[])
  }
  const frame=async f=>page.evaluate(f=>{
    const input=document.querySelector('input')
    input.value=f
    input.dispatchEvent(new Event('input'))
  },f)
  const surfaces=(side=1)=>page.evaluate(side=>{
    const {mesh,support,accessory,anchor}=study.pair[side]
    const local=anchor.matrixWorld.clone().invert()
    function collect(root) {
      const result=[]
      root.traverseVisible(o=>{
        if (!o.isMesh) return
        const m=local.clone().multiply(o.matrixWorld)
        const p=o.position.clone()
        const geo=o.geometry
        for(let i=0;i<(geo.index||geo.attributes.position).count;i++){
          o.getVertexPosition(geo.index?geo.index.getX(i):i,p).applyMatrix4(m)
          result.push(p.x,p.y,p.z)
        }
      })
      if (!result.length||!result.every(Number.isFinite)) throw Error('Invalid surface')
      return result
    }
    return {hand:collect(side===0 ? support : mesh),art:collect(accessory)}
  },side)
  await page.goto(pathToFileURL('Nick Hand Study.html').href+'#qa')
  await page.waitForSelector('body[data-ready=yes]',{timeout:18000})
  async function verifyRig(paired) {
    const stats=await page.evaluate(()=>study.pair.map(({mesh,accessory,support})=>{
      const {index,attributes:{skinWeight,uv,uv1}}=mesh.geometry
      if(!uv||!uv1)throw Error('Missing paint or mask')
      for(let i=0;i<skinWeight.count;i++) {
        let sum=0
        for(let j=0;j<4;j++)sum+=skinWeight.getComponent(i,j)
        if(Math.abs(1-sum)>.0001)throw Error('Invalid weights')
      }
      return {triangles:index.count/3+(support?.visible ? support.geometry.index.count/3 : 0),anchor:accessory.matrixWorld.elements,joints:mesh.skeleton.bones.length}
    }))
    console.log('Arm triangles',stats.map(x=>x.triangles))
    assert.deepEqual(stats[0].anchor,stats[1].anchor)
    assert.equal(stats[1].joints,paired?46:23)
    assert.equal(await page.evaluate(()=>study.pair[0].support.visible),paired)
    assert.equal(await page.evaluate(()=>study.pair[0].accessory.name), paired?'Rifle':'Sidearm')
    const prefix=paired?'rifle-':''
    await capture(prefix+'compare')
    if (paired) assert.equal(contacts(await surfaces(0)),0,'Current left hand crosses the artwork')
    const fitted=contacts(await surfaces())
    await key('c')
    await capture(prefix+'bones')
    const raw=contacts(await surfaces())
    console.log((await state()).item, 'Nick-v2 skin intersections, bones only and fitted',raw,fitted)
    assert(raw>0)
    assert.equal(fitted,0)
    await key('c')
  }
  await verifyRig(true)
  for(const [id,name] of [[2,'pov'],[3,'reverse'],[4,'below'],[5,'left'],[6,'right']]){
    await key(String(id))
    await capture('rifle-'+name)
  }
  await key('5')
  await key('t')
  await frame(90)
  await capture('rifle-turn')
  await key('g')
  await capture('rifle-without-prop')
  await key('g')
  await key('1')
  await key('f')
  const leftTip=()=>page.evaluate(()=>{
    const bone=study.pair[1].root.getObjectByName('LeftHandMiddle4')
    return bone.getWorldPosition(bone.position.clone()).toArray()
  })
  await frame(0)
  const closed=await leftTip()
  await frame(90)
  await capture('rifle-open')
  const open=await leftTip()
  assert(Math.hypot(...open.map((v,i)=>v-closed[i]))>1)
  await frame(180)
  assert.deepEqual(await leftTip(),closed)
  await key('i')
  await frame(0)
  await key('q')
  await verifyRig(false)
  await key('2')
  await capture('pov')
  for(const id of ['one','two','both']){
    await page.click('#'+id)
    await capture('player-'+id)
    assert.equal(await page.locator('section:visible').count(),id==='both'?2:1)
  }
  await key('3')
  await capture('reverse')
  await key('4')
  await capture('underside')
  await key('g')
  await capture('underside-empty')
  await key('1')
  await capture('empty')
  await key('g')
  await key('t')
  await frame(90)
  await capture('rolled')
  await key('f')
  const sample=()=>page.evaluate(()=>study.pair.map(h=>{
    const bone=h.root.getObjectByName('RightHandMiddle4')
    return bone.getWorldPosition(bone.position.clone()).toArray()
  }))
  const poses=[]
  for(const f of [0,45,90,135,180]){
    await frame(f)
    poses.push(await sample())
    assert(await page.evaluate(()=>study.pair.every(h=>!h.accessory.visible)))
    await capture('flex-'+f)
  }
  for(let i=0;i<2;i++){
    const diff=(a,b)=>Math.hypot(...poses[a][i].map((x,j)=>x-poses[b][i][j]))
    assert(diff(0,2)>1)
    assert(diff(0,4)<1e-5)
  }
  await frame(0)
  await key('.')
  assert.equal((await state()).frame,1)
  await key('s')
  assert.equal((await state()).speed,.25)
  await key('Space')
  await page.waitForFunction(()=>study.state.frame>1)
  await key('Space')
  assert.equal((await state()).play,false)
  await key('i')
  await frame(0)
  await key('b')
  await capture('paper')
  await key('b')
  await key('h')
  await capture('clean')
  const camera=()=>page.evaluate(()=>study.eye.position.toArray())
  const start=await camera()
  await page.mouse.move(430,430)
  await page.mouse.down()
  await page.mouse.move(830,505,{steps:5})
  await page.mouse.up()
  assert.notDeepEqual(await camera(),start)
  await page.mouse.wheel(0,160)
  await capture('orbit')
  await key('r')
  assert.deepEqual(await camera(),start)
  await key('h')
  await key('w')
  await key('2')
  for(const id of ['one','two','both']){
    await page.click('#'+id)
    await capture('rifle-player-'+id)
  }
  for(const [width,height] of [[390,844],[320,640],[844,390],[720,620],[1024,768],[540,720],[667,375],[1280,720]]){
    await page.setViewportSize({width,height})
    await page.tap('#reverse')
    await capture('narrow-'+width)
    await page.tap('#detail')
    await capture('small-'+width)
    const clipped=await page.evaluate(()=>[...document.querySelectorAll('button:not([hidden]),canvas')]
      .filter(el=>el.offsetWidth>0).filter(el=>{
        const r=el.getBoundingClientRect()
        return r.left< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top< -1
      }).map(el=>el.id||el.tagName))
    assert.deepEqual(clipped,[],width+'px layout')
    await page.tap('#left')
    await page.tap('#sidearm')
    assert.equal((await state()).view,'detail')
    await page.tap('#rifle')
    assert.equal((await state()).item,'rifle')
  }
  console.log('Hand study passed offline.')
}finally{await browser.close()}
