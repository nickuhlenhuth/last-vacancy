import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const dir = '.test/nick-v2/'
mkdirSync(dir, { recursive:true })
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      offline: true, isMobile:phone, hasTouch:phone,
      viewport: phone ? {width:390,height:844} : {width:1440,height:900},
    })
    page.on('pageerror', e=>{console.log(e.message);errors.push(e.message)})
    page.on('console', m=>{if(m.type()==='error'){console.log(m.text().slice(0,300));errors.push(m.text().slice(0,170))}})
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    const key = k=>page.keyboard.press(k)
    const pick = id=>phone ? page.tap(id) : page.click(id)
    const snap = async name=>{
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
      await page.screenshot({path:dir+(phone?'phone-':'game-')+name+'.jpg',quality:96})
    }
    const mode=name=>page.waitForSelector('body[data-mode='+name+']')
    async function checkSleeve(name) {
      // The support sleeve is visible with the second slot equipped.
      await page.evaluate(() => {
        stepRun(profileLot.run.wait)
        profileLot.run.cash = 90
      })
      await pick('#interact')
      await mode('store')
      if (name === 'Max') assert.match(await page.textContent('#items'), /Quick hands.*Owned/i)
      await pick('#items button:nth-child(2)')
      await pick('#leave')
      await mode('playing')
      await pick('#slots button:nth-child(2)')
      // Sample the actual support sleeve below the cuff, before the HUD.
      const blueMinusRed = await page.evaluate(() => {
        stepRun(.25)
        const canvas = document.querySelector('#scene')
        const { width, height } = canvas
        const gl = canvas.getContext('webgl2')
        const x = width / 2 - (width < height ? .1 * height : 0)
        const pixels = new Uint8Array(24 * 24 * 4)
        gl.readPixels(x - 12, height * .06 - 12, 24, 24, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        let sum = 0
        for (let i = 0; i < pixels.length; i += 4) sum += pixels[i+2] - pixels[i]
        return sum / (24 * 24)
      })
      await snap(name === 'Nick' ? 'live' : name.toLowerCase()+'-live')
      assert(name === 'Zack' ? blueMinusRed > 20 : blueMinusRed < -10,
        name + ' first-person sleeve has the wrong color, blue minus red = ' + blueMinusRed)
    }
    const checkPartner = async () => {
      assert(await page.evaluate(() => {
        const { avatar, rigs, partner: index } = profileLot.run
        const other = rigs[index].asset.getObjectByProperty('isSkinnedMesh',true)
        const world = avatar.model.asset.parent
        const partner = world.getObjectByProperty('geometry',other.geometry)
        return partner && partner !== other && partner.material === other.material
          && partner.skeleton !== other.skeleton
          && partner.skeleton.bones.every((bone,i) => bone.name === other.skeleton.bones[i].name
            && partner.skeleton.boneInverses[i].equals(other.skeleton.boneInverses[i]))
      }), 'AI must use the other survivor with matching bind pose and independent bones')
    }
    const state=()=>page.evaluate(()=>({
      ...inspectRun(), survivor:inspectLot().survivor, pose:profileLot.run.avatar?.model.name,
      layer:profileLot.run.avatar.model.asset.getObjectByProperty('isSkinnedMesh',true).layers.mask,
      mesh:profileLot.run.avatar.model.asset.getObjectByProperty('isSkinnedMesh',true).name,
      pace:profileLot.run.pace,
    }))
    async function checkSelection(name) {
      const id = '#' + name.toLowerCase()
      const zack = name === 'Zack'
      const data = await state()
      assert.equal(data.survivor.name, name)
      assert.equal(data.mesh, name === 'Nick' ? 'Nick-v2' : name)
      assert.equal(data.survivor.triangles, 94000)
      assert.equal(data.maxHp, name === 'Nick' ? 120 : 100)
      assert.equal(data.quick, name === 'Max')
      assert.equal(data.pace, zack ? 1.15 : 1)
      assert.equal(await page.locator(id+'-card').getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#team-name').textContent(), name)
      assert.match(await page.locator('#partner').textContent(), zack ? /^Nick/ : /^Zack/)
      assert(await page.evaluate(id => {
        const image = selector => getComputedStyle(document.querySelector(selector)).backgroundImage
        const face = image(id+'-photo')
        return face.includes('data:image/png') && face === image('#portrait') && face === image('#team-photo')
          && new Set(['#nick-photo','#zack-photo','#max-photo'].map(image)).size === 3
      },id))
    }
    await page.goto(pathToFileURL('Last Vacancy 3D.html').href+'#survival-qa')
    await mode('book')
    await pick('#front-cover')
    await pick('#survival')
    await mode('ready')
    assert.equal(await page.locator('.check-in .roster-name').count(),3)
    await checkSelection('Nick')
    await pick('#zack-card')
    await checkSelection('Zack')
    await snap('zack')
    await pick('#nick-card')
    await snap('select')
    await checkSelection('Nick')
    if (!phone) {
      await page.setViewportSize({width:1280,height:720})
      await page.mouse.move(1000,210)
      await snap('wide')
      const tips = await page.locator('#prompt .tips').boundingBox()
      const start = await page.locator('#trigger').boundingBox()
      assert(start.y + start.height < tips.y, 'Control legend overlaps start')
      await page.setViewportSize({width:1440,height:900})
    }
    assert.equal((await state()).layer,1)
    assert.equal((await state()).hp,120)
    if (!phone) {
      await key('ArrowRight')
      await checkSelection('Zack')
      await key('ArrowLeft')
      await checkSelection('Nick')
      await key('2')
      await checkSelection('Zack')
      await key('3')
      await checkSelection('Max')
      await key('ArrowRight')
      await checkSelection('Nick')
      await key('ArrowLeft')
      await checkSelection('Max')
      assert.equal(await page.getAttribute('#colors [aria-pressed=true]', 'data-color'), '1')
      await key('1')
      await checkSelection('Nick')
      await snap('key')
      await key('g')
      await mode('frame')
      await snap('inspect')
      await key('g')
      await mode('ready')
    }
    await pick('#trigger')
    await mode('playing')
    await snap('arrival')
    await checkPartner()
    assert.equal((await state()).layer,4)
    if (!phone) {
      await key('g')
      await mode('frame')
      await key('h')
      await snap('lot')
      assert.equal((await state()).layer,1)
      await key('h')
      await key('g')
      await mode('playing')
    }
    await checkSleeve('Nick')
    assert.equal((await state()).wave,1)
    assert.equal((await state()).survivor.name,'Nick')
    if (!phone) {
      await page.keyboard.down('w')
      await page.waitForFunction(()=>profileLot.run.avatar.model.name==='Walk')
      await page.keyboard.down('Shift')
      await page.waitForFunction(()=>profileLot.run.avatar.model.name==='Run')
      await page.keyboard.up('Shift')
      await page.keyboard.up('w')
      await key('c')
      await page.waitForFunction(()=>profileLot.run.avatar.model.name==='Creep')
      await page.waitForFunction(()=>profileLot.run.avatar.model.stable)
      await key('g')
      await mode('frame')
      await snap('crouch')
      await key('g')
      await mode('playing')
      await key('Space')
      await page.waitForFunction(()=>profileLot.run.avatar.model.name==='Jump')
      await page.waitForFunction(()=>profileLot.run.avatar.model.name==='Idle')
      await page.keyboard.down('Tab')
      await snap('team')
      await page.keyboard.up('Tab')
      await key('t')
    } else {
      await pick('#pause')
      await mode('paused')
      await pick('#freeze')
    }
    await mode('ready')
    await checkSelection('Nick')
    await pick('#zack-card')
    await pick('#trigger')
    await mode('playing')
    await snap('zack-arrival')
    await checkPartner()
    assert.equal((await state()).layer,4)
    if (!phone) {
      await key('g')
      await mode('frame')
      await key('h')
      await snap('zack-lot')
      assert.equal((await state()).layer,1)
      assert.equal((await state()).mesh,'Zack')
      await key('h')
      await key('g')
      await mode('playing')
    }
    await checkSleeve('Zack')
    if (phone) {
      await pick('#pause')
      await mode('paused')
      await pick('#freeze')
    } else await key('t')
    await mode('ready')
    await pick('#max-card')
    await checkSelection('Max')
    await snap('max')
    await pick('#trigger')
    await mode('playing')
    await checkPartner()
    assert.equal((await state()).layer,4)
    assert.equal((await state()).quick,true)
    await checkSleeve('Max')
    if (phone) {
      await pick('#pause')
      await mode('paused')
      await pick('#freeze')
      await mode('ready')
      await pick('#to-book')
      await mode('book')
    }
    assert.deepEqual(errors,[])
    console.log('Nick, Zack and Max passed',phone?'touch':'desktop')
    await page.close()
  }
} finally {
  await browser.close()
}
