import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const character = process.argv.includes('--max') ? 'Max' : process.argv.includes('--zack') ? 'Zack' : 'Nick-v2'
const folder = '.test/' + character.toLowerCase()
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({
  ...(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const page = await browser.newPage({
    offline: true,
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('INVALID_')) errors.push(m.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const key = (k) => page.keyboard.press(k)
  const status = () => page.evaluate(() => study.status())
  const snap = async (name) => {
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 96 })
  }
  const frame = (yaw, phase = 0) =>
    page.evaluate(
      ([yaw, phase]) => {
        study.view.yaw = yaw
        study.model.seek(phase)
        study.draw(0)
      },
      [yaw, phase],
    )
  await page.goto(pathToFileURL(character + ' Study.html').href + '#qa')
  await page.waitForSelector('body[data-ready=yes]')
  assert.equal((await status()).name, 'Idle')
  await snap('start')
  await key('p')
  assert.equal((await status()).paused, true)
  assert.equal(await page.evaluate(()=>study.model.asset.getObjectByProperty('isSkinnedMesh',true).name),character)
  const check = await page.evaluate(() => {
    const { asset, animations } = study.model
    const names = []
    let vertices = 0
    asset.traverse((o) => {
      if (o.isBone) names.push(o.name)
      if (!o.isMesh) return
      if (!o.isSkinnedMesh) throw Error('Detached mesh ' + o.name)
      const { skinWeight: w, skinIndex, position, uv, uv1 } = o.geometry.attributes
      if (!uv || !uv1 || !position || !w) throw Error('Missing print attributes on ' + o.name)
      const pads = new Set()
      const iris = new Map()
      for (let i = 0; i < w.count; i++) {
        const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)
        if (!Number.isFinite(sum) || Math.abs(sum - 1) > 0.00025)
          throw Error('Invalid weights on ' + o.name)
        const joint = o.skeleton.bones[skinIndex.getX(i)].name
        if (position.getY(i)<.10 && !joint.endsWith('Foot')) throw Error('Sole moved with ' + joint)
        if (w.getX(i)>.9 && /Hand(Thumb|Index|Middle|Ring|Pinky)3$/.test(joint)) pads.add(joint)
        // A split UV on the left iris used to cut a white streak through it.
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
        if (x > .020 && x < .035 && y > 1.657 && y < 1.665 && z > .08) {
          const key = [x,y,z].join()
          const texel = [uv.getX(i),uv.getY(i)].join()
          if (iris.has(key) && iris.get(key) !== texel) throw Error('UV seam through left iris')
          iris.set(key, texel)
        }
      }
      if (iris.size < 3) throw Error('Missing left iris landmarks')
      if (pads.size !== 10) throw Error('Missing fingertip weights ' + [...pads])
      vertices += w.count
    })
    for (const clip of animations)
      for (const track of clip.tracks) {
        const { values } = track,
          n = track.getValueSize()
        if (!values.every(Number.isFinite)) throw Error('Invalid track ' + track.name)
        for (let i = 0; i < n; i++)
          if (Math.abs(values[i] - values[values.length - n + i]) > 0.0002)
            throw Error('Loop discontinuity in ' + clip.name + ' ' + track.name)
      }
    return { names, vertices, clips: animations.map((a) => a.name).sort() }
  })
  console.log(check.names.length, 'joints,', check.vertices, 'exported vertices')
  assert.deepEqual(check.clips, ['Creep', 'Idle', 'Jump', 'Run', 'Walk'])
  for (const j of [
    'Head',
    'Spine2',
    'Satchel',
    'LeftFoot',
    'RightFoot',
    'LeftHandIndex1',
    'RightHandThumb3',
  ])
    assert(check.names.includes(j))
  // Sweep the exported soles and check the jaw silhouette as the head turns.
  const { contacts, projection } = await page.evaluate(() => {
    const { model } = study
    const skin = model.asset.getObjectByProperty('isSkinnedMesh', true)
    const p = model.asset.position.clone()
    const pos = skin.geometry.attributes.position
    const soles = []
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.125) soles.push(i)
    const forward = p.clone().set(0, 0, 1)
    function landmark(height, width) {
      let sample,
        front = -Infinity
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getX(i)) > width || Math.abs(pos.getY(i) - height) > 0.008) continue
        const distance = p.fromBufferAttribute(pos, i).dot(forward)
        if (distance <= front) continue
        front = distance
        sample = (inverse) =>
          skin
            .getVertexPosition(i, p)
            .applyMatrix4(skin.matrixWorld)
            .applyMatrix4(inverse)
            .dot(forward)
      }
      if (!sample) throw Error('Missing profile landmark at ' + height)
      return sample
    }
    const chin = landmark(1.568, 0.05)
    const throat = landmark(1.526, 0.035)
    const { bones, boneInverses } = skin.skeleton
    const headBind = boneInverses[bones.indexOf(model.head)]
    const inverse = model.head.matrixWorld.clone()
    const contacts = {},
      projection = {}
    for (const clip of model.animations) {
      model.play(clip.name, false)
      const heights = []
      let minimum = Infinity
      for (let f = 0; f < 60; f++) {
        model.seek(f / 60)
        inverse.multiplyMatrices(model.head.matrixWorld, headBind).invert()
        minimum = Math.min(minimum, 1000 * (chin(inverse) - throat(inverse)))
        let y = Infinity
        skin.skeleton.update()
        for (const i of soles) {
          skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld)
          y = Math.min(y, p.y)
        }
        heights.push((y * 1000) / model.asset.scale.x)
      }
      contacts[clip.name] = [Math.min(...heights), Math.max(...heights)]
      projection[clip.name] = minimum
    }
    model.play('Idle', false)
    return { contacts, projection }
  })
  console.log('Lowest sole over each cycle (mm)', contacts)
  console.log('Minimum chin projection beyond throat (mm)', projection)
  for (const [name, [low, high]] of Object.entries(contacts)) {
    assert(projection[name] > 45, name + ' lost chin definition in profile')
    assert(Number.isFinite(low) && low > -3, name + ' below floor')
    if (name === 'Jump') assert(high > 200)
    else if (name === 'Run') assert(high > 8 && high < 160)
    else assert(high < 3, name + ' lost floor contact')
  }
  await key('c')
  await snap('reference')
  await key('c')
  await key('b')
  await key('b')
  await key('h')
  // Sample the exported paint at landmarks in the rest pose, in mm.
  const samplePaint = points =>
    page.evaluate(points => {
      const mesh = study.model.asset.getObjectByProperty('isSkinnedMesh',true)
      const { position, uv } = mesh.geometry.attributes
      const map = mesh.material.uniforms.baseMap.value.image
      const ctx = new OffscreenCanvas(map.width,map.height).getContext('2d')
      ctx.drawImage(map,0,0)
      return points.map(point=>{
        const target = mesh.position.clone().fromArray(point).multiplyScalar(.001)
        const p = target.clone()
        let nearest = 0, distance = Infinity
        for (let i=0;i<position.count;i++) {
          const d = p.fromBufferAttribute(position,i).distanceToSquared(target)
          if (d<distance) { nearest=i; distance=d }
        }
        const x = Math.floor(uv.getX(nearest)*map.width), y = Math.floor(uv.getY(nearest)*map.height)
        return [...ctx.getImageData(x,y,1,1).data.slice(0,3)]
      })
    }, points)
  if (character === 'Max') {
    const height = await page.evaluate(() => {
      const mesh = study.model.asset.getObjectByProperty('isSkinnedMesh',true)
      return mesh.geometry.boundingBox.max.y
    })
    assert(height > 1.76 && height < 1.79, 'Expected a close crop below the other two crowns')
    for (const side of [-1,1]) {
      const samples = await samplePaint([[64,1625,55],[61,1610,57],[55,1600,73],
        [40,1558,87],[0,1552,100]].map(([x,y,z])=>[side*x,y,z]))
      for (const [r,g,b] of samples.slice(0,3))
        assert(r>143 && g>75 && r>b+62, 'Max needs clear cheeks: '+[r,g,b])
      for (const [r] of samples.slice(3)) assert(r<122, 'Missing chinstrap: '+r)
      // Follow each half of the mustache from the lip down into the chinstrap.
      const hair = await samplePaint([[8,1601,113],[19,1600,109],[28,1597,105],
        ...[1593,1588,1583,1578,1573,1568].map(y=>[33,y,101])]
        .map(([x,y,z])=>[side*x-4,y,z]))
      // Ginger highlights at the lip are lighter than the vertical strips.
      // Check contrast against bare skin just outside the mustache.
      const [[skin]] = await samplePaint([[side*33-4,1608,99]])
      for (const [i,[r]] of hair.entries())
        assert(r < (i < 3 ? .8*skin : 134), 'Gap between mustache and beard: '+r)
    }
  }
  // The survivors share the thumb UVs. Check the wrist too, where
  // Zack's cuff color used to cover the skin even after the UV repair.
  const ridge = [[464,975,53],[475,969,54],[493,959,63],[510,945,70],[522,934,80],[531,927,84]]
  for (const sign of [-1,1]) {
    const skin = await samplePaint(ridge.map(([x,y,z]) => [sign*x,y,z]))
    for (const [i,[r,g,b]] of skin.entries())
      assert(r > 175 && r-b > 85, `${character} ${sign < 0 ? 'right' : 'left'} thumb sample ${i} discolored: ${[r,g,b]}`)
  }
  if (character !== 'Nick-v2') {
    // Check the two yoke crossings, shoulder and strap over the back emblem.
    const leather = await samplePaint([[-150,1410,78],[-150,1511,-30],[-140,1410,-136],[-120,1234,-147]])
    // Use ratios so that the stitching shadow can still be dark leather.
    for (const [r,g,b] of leather) assert(r>1.1*g && g>1.15*b, 'Jacket paint on strap: '+[r,g,b])
    // The satchel crosses the yoke, sleeve and back emblem. Inspect the
    // full strap over the shoulder and under the arm on the exported rig.
    for (const [name,yaw,pitch,phase] of [
      ['strap-front',.55,.08,.12], ['strap-back',2.63,.06,.17],
      ['strap-top',2.15,1.08,.02], ['strap-side',1.32,.04,.34],
    ]) {
      await page.evaluate(([pitch,side]) => {
        study.model.play(side ? 'Run' : 'Idle', false)
        Object.assign(study.view,{x:0,y:.46,pitch,zoom:.31})
      },[pitch,name==='strap-side'])
      await frame(yaw,phase)
      await snap(name)
    }
    await page.evaluate(()=>Object.assign(study.view,{x:0,y:0}))
  }
  for (const [name,yaw,phase,clip='Idle',portrait=false,pitch=.045] of [
    ['idle', .26,0],['front',.13,.125],['back',Math.PI,.17],['left',1.57,.16],['right',-1.57,.13],
    ['walk',-.42,.01,'Walk'],['run',.84,.42,'Run'],['sprint',-.57,.27,'Run'],
    ['low',-.87,.13,'Creep'],['jump',.79,.49,'Jump'],['land',-1.25,.76,'Jump'],
    ['face',.12,.05,'Idle',true],['profile',1.57,.24,'Idle',true],
    ['profile2',-1.26,.71,'Idle',true],['chin',.76,.71,'Idle',true,-.53],
    ['look',-.59,.33,'Walk',true],
  ]) {
    await page.evaluate(([clip,portrait,pitch])=>{
      study.model.play(clip,false)
      Object.assign(study.view,{portrait,pitch,zoom:portrait ? .31 : .96})
    },[clip,portrait,pitch])
    await frame(yaw,phase)
    await snap(name)
  }
  await page.evaluate(() => {
    study.model.play('Idle', false)
    Object.assign(study.view, { pitch: .045, portrait: true, zoom: .071, x: .004, y: .014 })
  })
  await frame(.12, .05)
  await snap('eyes')
  // The knuckle view hides the thumb ridges visible in the selector.
  for (const [name,bone,yaw,zoom] of [
    ['hand','RightHandMiddle1',1.56,.195],
    ['thumb-right','RightHandThumb2',.48,.13],
    ['thumb-left','LeftHandThumb2',-.48,.13],
  ]) {
    await page.evaluate(([bone,yaw,zoom]) => {
      const { model, view, draw } = study
      model.play('Idle', false)
      model.seek(.16)
      Object.assign(view, { yaw, pitch: .06, portrait: true, zoom, x: 0, y: 0 })
      draw(0)
      const joint = model.asset.getObjectByName(bone)
      const anchor = joint.getWorldPosition(joint.position.clone())
      const head = model.head.getWorldPosition(joint.position.clone())
      view.x = (anchor.x - head.x) / 5
      view.y = (anchor.y - head.y - .19) / 5
      draw(0)
    }, [bone,yaw,zoom])
    await snap(name)
  }
  // The selection and HUD use square renders of the playable skins.
  await page.setViewportSize({width:384,height:384})
  await page.waitForFunction(()=>study.eye.aspect===1)
  await page.evaluate(() => {
    study.model.play('Idle',false)
    Object.assign(study.view, { pitch:.003, portrait:true, zoom:.18, x:0, y:.008 })
  })
  await frame(.38,.14)
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  await page.screenshot({path:folder+'/portrait.png'})
  await key('h')
  await key('r')
  await key('1')
  await key('p')
  for (const motion of ['3','5','2','4','1']) {
    await key(motion)
    await page.waitForTimeout(215)
  }
  await key('p')
  await key('s')
  await key('.')
  await page.setViewportSize({width:360,height:740})
  await snap('phone')
  assert.equal((await status()).config.speed, .25)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  // Produce a comparison from the actual clean study frames without any UI.
  const gallery = await browser.newPage({offline:true,viewport:{width:2000,height:900}})
  const panels = ['look','idle','back','run']
  const images = panels.map(name=>'data:image/jpeg;base64,' + readFileSync(folder+'/'+name+'.jpg').toString('base64'))
  await gallery.evaluate(async images=>{
    document.body.style.cssText='margin:0;display:flex;background:#09121e;gap:4px'
    for (const [i,url] of images.entries()) {
      const img = new Image()
      img.src = url
      img.style.cssText='object-fit:cover;height:900px;width:' + [558,410,410,610][i] + 'px'
      if(i===3) img.style.objectPosition='55% center'
      document.body.append(img)
      await img.decode()
    }
  },images)
  await gallery.screenshot({path:folder+'/turnaround.jpg',quality:96})
  await gallery.close()
  assert.deepEqual(errors,[])
  console.log(character,'passed offline.')
} finally {
  await browser.close()
}
